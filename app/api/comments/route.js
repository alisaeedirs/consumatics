// GET  /api/comments?postId=1  → list comments for a post
// POST /api/comments           → add a comment (signed-in; <= 250 words)
import { sql } from '../../../lib/db';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../lib/auth';

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const postId = searchParams.get('postId');
  const rows = (await sql`
    SELECT c.id, c.body, c.created_at, u.name AS author, u.image
    FROM comments c JOIN users u ON u.id = c.user_id
    WHERE c.post_id = ${postId} ORDER BY c.created_at DESC;`).rows;
  return Response.json({ comments: rows });
}

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id)
    return Response.json({ error: 'Sign in to comment' }, { status: 401 });

  const { postId, body } = await req.json();
  const wordCount = (body || '').trim().split(/\s+/).filter(Boolean).length;
  if (wordCount === 0) return Response.json({ error: 'Empty comment' }, { status: 400 });
  if (wordCount > 250) return Response.json({ error: 'Comment exceeds 250 words' }, { status: 400 });

  const { rows } = await sql`INSERT INTO comments (post_id, user_id, body)
    VALUES (${postId}, ${session.user.id}, ${body}) RETURNING id, created_at;`;
  return Response.json({ comment: { ...rows[0], author: session.user.name, body } });
}
