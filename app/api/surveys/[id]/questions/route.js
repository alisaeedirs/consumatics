// GET /api/surveys/[id]/questions → questions for one survey (public, for taking).
import { sql } from '../../../../../lib/db';

export async function GET(_req, { params }) {
  const rows = (await sql`SELECT id, position, text, qtype, attribute, options, is_attention
    FROM questions WHERE survey_id = ${params.id} ORDER BY position;`).rows;
  return Response.json({ questions: rows });
}
