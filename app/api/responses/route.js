// POST /api/responses  → a signed-in visitor submits a survey response.
// Enforces one-response-per-person, computes attribute scores server-side,
// and flags obvious low-quality responses. source = 'web'.
import { sql } from '../../../lib/db';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../lib/auth';
import { respondentAttrScores } from '../../../lib/engine';

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id)
    return Response.json({ error: 'Sign in required' }, { status: 401 });

  const { surveyId, brand, answers, durationSec } = await req.json();

  // Load question metadata to score attributes and check the attention item.
  const qs = (await sql`SELECT id, attribute, qtype, is_attention, options
    FROM questions WHERE survey_id = ${surveyId};`).rows;

  const attrScores = respondentAttrScores(qs, answers);

  // Attention check: the correct answer convention is options[0].
  const attn = qs.find((q) => q.is_attention);
  let qualityOk = true;
  if (attn) {
    const correct = (attn.options?.[0]) ?? null;
    if (correct != null && String(answers[attn.id]) !== String(correct)) qualityOk = false;
  }

  // Overall satisfaction: mean of all five attribute scores (fallback if no explicit item).
  const vals = Object.values(attrScores).filter((v) => v != null);
  const overall = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;

  // Resolve/insert brand.
  const brandRow = (await sql`INSERT INTO brands (name) VALUES (${brand})
    ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id;`).rows[0];

  try {
    await sql`INSERT INTO responses
      (survey_id, brand_id, respondent_id, source, answers, attr_scores, overall, duration_sec, quality_ok)
      VALUES (${surveyId}, ${brandRow.id}, ${session.user.id}, 'web',
      ${JSON.stringify(answers)}, ${JSON.stringify(attrScores)}, ${overall},
      ${durationSec || null}, ${qualityOk});`;
  } catch (e) {
    if (String(e).includes('duplicate key'))
      return Response.json({ error: 'You have already responded to this survey.' }, { status: 409 });
    throw e;
  }
  return Response.json({ ok: true, attrScores, overall, qualityOk });
}
