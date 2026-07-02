// GET  /api/surveys?status=active   → list surveys (public sees active only)
// POST /api/surveys                  → create/update survey + questions (admin)
import { sql } from '../../../lib/db';
import { getServerSession } from 'next-auth';
import { authOptions, hasRole } from '../../../lib/auth';

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');
  const quarter = searchParams.get('quarter');

  let rows;
  if (status && quarter) {
    rows = (await sql`SELECT s.*, c.name AS category, sc.name AS subcategory
      FROM surveys s JOIN categories c ON c.id = s.category_id
      LEFT JOIN subcategories sc ON sc.id = s.subcategory_id
      WHERE s.status = ${status} AND s.quarter = ${quarter}
      ORDER BY s.created_at DESC;`).rows;
  } else if (status) {
    rows = (await sql`SELECT s.*, c.name AS category, sc.name AS subcategory
      FROM surveys s JOIN categories c ON c.id = s.category_id
      LEFT JOIN subcategories sc ON sc.id = s.subcategory_id
      WHERE s.status = ${status} ORDER BY s.created_at DESC;`).rows;
  } else {
    rows = (await sql`SELECT s.*, c.name AS category, sc.name AS subcategory
      FROM surveys s JOIN categories c ON c.id = s.category_id
      LEFT JOIN subcategories sc ON sc.id = s.subcategory_id
      ORDER BY s.created_at DESC;`).rows;
  }
  return Response.json({ surveys: rows });
}

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!hasRole(session, ['super_admin', 'category_manager']))
    return Response.json({ error: 'Forbidden' }, { status: 403 });

  const b = await req.json();
  // Upsert the survey.
  const { rows } = b.id
    ? await sql`UPDATE surveys SET title=${b.title}, category_id=${b.categoryId},
        subcategory_id=${b.subcategoryId}, quarter=${b.quarter}, status=${b.status},
        deadline=${b.deadline} WHERE id=${b.id} RETURNING *;`
    : await sql`INSERT INTO surveys (title, category_id, subcategory_id, quarter, status, deadline, created_by)
        VALUES (${b.title}, ${b.categoryId}, ${b.subcategoryId}, ${b.quarter},
        ${b.status || 'draft'}, ${b.deadline}, ${session.user.id}) RETURNING *;`;
  const survey = rows[0];

  // Replace questions if provided.
  if (Array.isArray(b.questions)) {
    await sql`DELETE FROM questions WHERE survey_id = ${survey.id};`;
    for (let i = 0; i < b.questions.length; i++) {
      const q = b.questions[i];
      await sql`INSERT INTO questions (survey_id, position, text, qtype, attribute, options, is_attention)
        VALUES (${survey.id}, ${i + 1}, ${q.text}, ${q.qtype}, ${q.attribute || null},
        ${JSON.stringify(q.options || [])}, ${q.qtype === 'attention'});`;
    }
  }
  return Response.json({ survey });
}
