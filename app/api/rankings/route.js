// GET /api/rankings?category=Appliances&subcategory=Refrigerator
//   - subcategory given  → like-for-like sub-category ranking (from `rankings`)
//   - subcategory 'All'  → category aggregate computed across all sub-categories
import { sql } from '../../../lib/db';
import { aggregateCategory } from '../../../lib/engine';

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get('category');
  const subcategory = searchParams.get('subcategory') || 'All';
  const quarter = searchParams.get('quarter') || currentQuarter();

  if (subcategory !== 'All') {
    const rows = (await sql`
      SELECT r.rank, b.name AS brand, r.rating, r.reviews, r.prev_rank,
             r.attr_means, r.status_flag
      FROM rankings r
      JOIN brands b ON b.id = r.brand_id
      JOIN subcategories sc ON sc.id = r.subcategory_id
      JOIN categories c ON c.id = sc.category_id
      WHERE c.name = ${category} AND sc.name = ${subcategory} AND r.quarter = ${quarter}
      ORDER BY r.rank;`).rows;
    return Response.json({ scope: 'subcategory', rows });
  }

  // Aggregate: pull every sub-category ranking in the category, fold per brand.
  const sub = (await sql`
    SELECT sc.name AS subcategory, b.name AS brand, r.rating, r.reviews, r.attr_means
    FROM rankings r
    JOIN brands b ON b.id = r.brand_id
    JOIN subcategories sc ON sc.id = r.subcategory_id
    JOIN categories c ON c.id = sc.category_id
    WHERE c.name = ${category} AND r.quarter = ${quarter};`).rows;

  const rows = aggregateCategory(sub.map((x) => ({
    subcategory: x.subcategory, brand: x.brand,
    rating: Number(x.rating), reviews: x.reviews, attr_means: x.attr_means,
  })));
  return Response.json({ scope: 'aggregate', rows });
}

function currentQuarter() {
  const d = new Date();
  return `Q${Math.floor(d.getMonth() / 3) + 1} ${d.getFullYear()}`;
}
