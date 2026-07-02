// POST /api/upload  (multipart) → admin uploads a CSV/Excel batch.
//   1. Store the raw file in Cloudinary (audit trail, separate per spec).
//   2. Parse rows and insert into `responses` with source='upload'.
// kind = 'responses' | 'supplementary'.
import { sql } from '../../../lib/db';
import { uploadRaw } from '../../../lib/cloudinary';
import { getServerSession } from 'next-auth';
import { authOptions, hasRole } from '../../../lib/auth';
import { respondentAttrScores } from '../../../lib/engine';
import Papa from 'papaparse';

export const runtime = 'nodejs';

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!hasRole(session, ['super_admin', 'data_analyst']))
    return Response.json({ error: 'Forbidden' }, { status: 403 });

  const form = await req.formData();
  const file = form.get('file');
  const kind = form.get('kind') || 'responses';
  const surveyId = form.get('surveyId');
  if (!file) return Response.json({ error: 'No file' }, { status: 400 });

  const buf = Buffer.from(await file.arrayBuffer());

  // 1. Raw file → Cloudinary (folder keeps the two sources separate).
  const folder = kind === 'responses' ? 'consumatics/responses' : 'consumatics/supplementary';
  const up = await uploadRaw(buf, folder, `${Date.now()}-${file.name}`);

  const parsed = Papa.parse(buf.toString('utf8'), { header: true, skipEmptyLines: true });
  const rows = parsed.data;

  const batch = (await sql`INSERT INTO upload_batches (kind, cloudinary_id, cloudinary_url, filename, row_count, uploaded_by)
    VALUES (${kind}, ${up.public_id}, ${up.secure_url}, ${file.name}, ${rows.length}, ${session.user.id})
    RETURNING id;`).rows[0];

  // 2. Insert rows. Expected columns documented in DEPLOYMENT.md.
  let inserted = 0;
  if (kind === 'responses' && surveyId) {
    const qs = (await sql`SELECT id, attribute, qtype, is_attention, options
      FROM questions WHERE survey_id = ${surveyId};`).rows;
    for (const row of rows) {
      const brand = row.brand || row.Brand;
      if (!brand) continue;
      // answers columns are keyed by question id (q<ID>) or by attribute item name.
      const answers = {};
      for (const q of qs) {
        const v = row[`q${q.id}`];
        if (v !== undefined) answers[q.id] = Number(v);
      }
      const attrScores = respondentAttrScores(qs, answers);
      const vals = Object.values(attrScores).filter((v) => v != null);
      const overall = row.overall ? Number(row.overall)
        : (vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null);
      const brandRow = (await sql`INSERT INTO brands (name) VALUES (${brand})
        ON CONFLICT (name) DO UPDATE SET name=EXCLUDED.name RETURNING id;`).rows[0];
      await sql`INSERT INTO responses
        (survey_id, brand_id, source, answers, attr_scores, overall, upload_batch, quality_ok)
        VALUES (${surveyId}, ${brandRow.id}, 'upload', ${JSON.stringify(answers)},
        ${JSON.stringify(attrScores)}, ${overall}, ${batch.id}, true);`;
      inserted++;
    }
  }
  return Response.json({ ok: true, batchId: batch.id, cloudinaryUrl: up.secure_url, rows: rows.length, inserted });
}
