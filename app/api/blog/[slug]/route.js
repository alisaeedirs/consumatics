// GET /api/blog/[slug] → a single published post by slug.
import { sql } from '../../../../lib/db';

export async function GET(_req, { params }) {
  const rows = (await sql`
    SELECT p.*, c.name AS category, sc.name AS subcategory, u.name AS author
    FROM posts p
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN subcategories sc ON sc.id = p.subcategory_id
    LEFT JOIN users u ON u.id = p.author_id
    WHERE p.slug = ${params.slug} AND p.status = 'published';`).rows;
  if (!rows[0]) return Response.json({ error: 'Not found' }, { status: 404 });
  return Response.json({ post: rows[0] });
}
