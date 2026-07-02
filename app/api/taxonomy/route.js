// GET  /api/taxonomy           → { categories:[{id,name,subcategories:[...]}] }
// POST /api/taxonomy           → add category | subcategory (admin only)
// DELETE /api/taxonomy?...      → remove category | subcategory (admin only)
import { sql } from '../../../lib/db';
import { getServerSession } from 'next-auth';
import { authOptions, hasRole } from '../../../lib/auth';

export async function GET() {
  const cats = await sql`SELECT id, name FROM categories ORDER BY sort_order, name;`;
  const subs = await sql`SELECT id, category_id, name FROM subcategories ORDER BY sort_order, name;`;
  const byCat = cats.rows.map((c) => ({
    ...c,
    subcategories: subs.rows.filter((s) => s.category_id === c.id),
  }));
  return Response.json({ categories: byCat });
}

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!hasRole(session, ['super_admin', 'category_manager']))
    return Response.json({ error: 'Forbidden' }, { status: 403 });

  const { type, name, categoryId } = await req.json();
  if (type === 'category') {
    const { rows } = await sql`INSERT INTO categories (name) VALUES (${name})
      ON CONFLICT (name) DO NOTHING RETURNING *;`;
    return Response.json({ category: rows[0] });
  }
  if (type === 'subcategory') {
    const { rows } = await sql`INSERT INTO subcategories (category_id, name)
      VALUES (${categoryId}, ${name})
      ON CONFLICT (category_id, name) DO NOTHING RETURNING *;`;
    return Response.json({ subcategory: rows[0] });
  }
  return Response.json({ error: 'Bad type' }, { status: 400 });
}

export async function DELETE(req) {
  const session = await getServerSession(authOptions);
  if (!hasRole(session, ['super_admin', 'category_manager']))
    return Response.json({ error: 'Forbidden' }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const catId = searchParams.get('categoryId');
  const subId = searchParams.get('subcategoryId');
  if (subId) await sql`DELETE FROM subcategories WHERE id = ${subId};`;
  else if (catId) await sql`DELETE FROM categories WHERE id = ${catId};`;
  return Response.json({ ok: true });
}
