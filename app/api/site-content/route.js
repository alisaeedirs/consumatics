// GET  /api/site-content            → all editable home content (public)
// POST /api/site-content            → upsert a content key (content_editor+)
// Keys: about, methodology, contact, custom_sections
import { sql } from '../../../lib/db';
import { getServerSession } from 'next-auth';
import { authOptions, hasRole } from '../../../lib/auth';

export async function GET() {
  const rows = (await sql`SELECT key, value FROM site_content;`).rows;
  const out = {};
  for (const r of rows) out[r.key] = r.value;
  return Response.json({ content: out });
}

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!hasRole(session, ['super_admin', 'content_editor']))
    return Response.json({ error: 'Forbidden' }, { status: 403 });

  const { key, value } = await req.json();
  await sql`INSERT INTO site_content (key, value, updated_by, updated_at)
    VALUES (${key}, ${JSON.stringify(value)}, ${session.user.id}, now())
    ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_by=EXCLUDED.updated_by, updated_at=now();`;
  return Response.json({ ok: true });
}
