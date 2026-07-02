// GET  /api/blog?status=published   → list posts (public: published only)
// POST /api/blog                     → create/update post (content_editor+)
import { sql } from '../../../lib/db';
import { getServerSession } from 'next-auth';
import { authOptions, hasRole } from '../../../lib/auth';

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 80);

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status') || 'published';
  const rows = (await sql`
    SELECT p.*, c.name AS category, sc.name AS subcategory
    FROM posts p
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN subcategories sc ON sc.id = p.subcategory_id
    WHERE p.status = ${status}
    ORDER BY p.featured DESC, p.published_at DESC NULLS LAST, p.created_at DESC;`).rows;
  return Response.json({ posts: rows });
}

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!hasRole(session, ['super_admin', 'content_editor', 'category_manager']))
    return Response.json({ error: 'Forbidden' }, { status: 403 });

  const b = await req.json();
  const slug = b.slug || slugify(b.title);
  const publishedAt = b.status === 'published' ? new Date().toISOString() : null;

  const { rows } = b.id
    ? await sql`UPDATE posts SET title=${b.title}, slug=${slug}, category_id=${b.categoryId},
        subcategory_id=${b.subcategoryId}, tags=${JSON.stringify(b.tags || [])}, excerpt=${b.excerpt},
        content=${b.content}, image_url=${b.imageUrl}, featured=${!!b.featured}, status=${b.status},
        read_time=${b.readTime}, published_at=COALESCE(published_at, ${publishedAt})
        WHERE id=${b.id} RETURNING *;`
    : await sql`INSERT INTO posts (title, slug, category_id, subcategory_id, tags, excerpt, content,
        image_url, featured, status, read_time, author_id, published_at)
        VALUES (${b.title}, ${slug}, ${b.categoryId}, ${b.subcategoryId}, ${JSON.stringify(b.tags || [])},
        ${b.excerpt}, ${b.content}, ${b.imageUrl}, ${!!b.featured}, ${b.status}, ${b.readTime},
        ${session.user.id}, ${publishedAt}) RETURNING *;`;
  return Response.json({ post: rows[0] });
}
