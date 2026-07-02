// POST/GET /api/engine/run
//   - Vercel Cron calls this nightly (Authorization: Bearer $CRON_SECRET).
//   - A Data Analyst / Super Admin can also trigger it from the admin UI.
// Rebuilds sub-category weights + rankings from valid responses, writes `rankings`.
import { sql } from '../../../../lib/db';
import { getServerSession } from 'next-auth';
import { authOptions, hasRole } from '../../../../lib/auth';
import {
  ATTRS, DEFAULT_PARAMS, filterQuality, keyDriverWeights,
  scoreBrands, rankSubcategory, winsorize,
} from '../../../../lib/engine';

export async function GET(req) { return run(req); }
export async function POST(req) { return run(req); }

async function run(req) {
  // Authorise: cron secret OR an analyst/admin session.
  const auth = req.headers.get('authorization') || '';
  const isCron = auth === `Bearer ${process.env.CRON_SECRET}`;
  if (!isCron) {
    const session = await getServerSession(authOptions);
    if (!hasRole(session, ['super_admin', 'data_analyst']))
      return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  const params = await loadParams();
  const quarter = currentQuarter();

  const subs = (await sql`SELECT sc.id, sc.name, c.name AS category
    FROM subcategories sc JOIN categories c ON c.id = sc.category_id;`).rows;

  let written = 0;
  for (const sub of subs) {
    // All valid responses for surveys in this sub-category.
    const resp = (await sql`
      SELECT r.attr_scores, r.overall, r.duration_sec, r.quality_ok,
             b.name AS brand, r.created_at
      FROM responses r
      JOIN surveys s ON s.id = r.survey_id
      JOIN brands b ON b.id = r.brand_id
      WHERE s.subcategory_id = ${sub.id};`).rows;
    if (!resp.length) continue;

    const durations = resp.map((r) => r.duration_sec).filter(Boolean).sort((a, b) => a - b);
    const median = durations.length ? durations[Math.floor(durations.length / 2)] : 0;
    const valid = filterQuality(
      resp.map((r) => ({ ...r, attr_scores: r.attr_scores })), median
    );
    if (!valid.length) continue;

    // Winsorise each attribute across the sub-category.
    const wins = {};
    for (const a of ATTRS) {
      const vals = valid.map((r) => r.attr_scores?.[a]).filter((v) => v != null);
      const w = winsorize(vals);
      let i = 0;
      wins[a] = valid.map((r) => (r.attr_scores?.[a] != null ? w[i++] : null));
    }

    // Key-driver weights for this sub-category.
    const rows = valid.map((r, idx) => ({
      attrs: Object.fromEntries(ATTRS.map((a) => [a, wins[a][idx]])),
      overall: Number(r.overall),
    }));
    const { weights, r2, n, provisional } = keyDriverWeights(rows);
    await sql`INSERT INTO subcategory_weights (subcategory_id, weights, r2, n, provisional, model_version)
      VALUES (${sub.id}, ${JSON.stringify(weights)}, ${r2}, ${n}, ${provisional}, 'v1.5-ridge')
      ON CONFLICT (subcategory_id) DO UPDATE SET weights=EXCLUDED.weights, r2=EXCLUDED.r2,
        n=EXCLUDED.n, provisional=EXCLUDED.provisional, computed_at=now();`;

    // Brand means + counts.
    const brandMeans = {}, brandN = {}, brandRecency = {};
    const grouped = {};
    valid.forEach((r, idx) => {
      (grouped[r.brand] ||= []).push(idx);
      brandRecency[r.brand] = Math.max(brandRecency[r.brand] || 0, new Date(r.created_at).getTime());
    });
    for (const [brand, idxs] of Object.entries(grouped)) {
      brandN[brand] = idxs.length;
      brandMeans[brand] = Object.fromEntries(ATTRS.map((a) => {
        const vals = idxs.map((i) => wins[a][i]).filter((v) => v != null);
        return [a, vals.length ? vals.reduce((s, x) => s + x, 0) / vals.length : 0];
      }));
    }

    const scored = scoreBrands(brandMeans, brandN, weights, params.C);
    const ranked = rankSubcategory(
      Object.entries(scored).map(([brand, s]) => ({
        brand, score: s.score, n: s.n, ci: s.ci, recency: brandRecency[brand],
      })), params
    );

    // Persist. rating = weighted brand mean (display); prev_rank from last run.
    for (const e of ranked) {
      const rating = ATTRS.reduce((s, a) => s + weights[a] * (brandMeans[e.brand][a] || 0), 0);
      const prev = (await sql`SELECT rank FROM rankings WHERE subcategory_id=${sub.id}
        AND brand_id=(SELECT id FROM brands WHERE name=${e.brand}) AND quarter=${quarter};`).rows[0];
      const brandId = (await sql`SELECT id FROM brands WHERE name=${e.brand};`).rows[0].id;
      await sql`INSERT INTO rankings
        (subcategory_id, brand_id, score, rating, rank, prev_rank, reviews, attr_means, ci_width, status_flag, quarter)
        VALUES (${sub.id}, ${brandId}, ${e.score}, ${rating.toFixed(2)}, ${e.rank},
          ${prev?.rank ?? null}, ${e.n}, ${JSON.stringify(brandMeans[e.brand])},
          ${e.ci}, ${e.status_flag}, ${quarter})
        ON CONFLICT (subcategory_id, brand_id, quarter) DO UPDATE SET
          score=EXCLUDED.score, rating=EXCLUDED.rating, prev_rank=rankings.rank,
          rank=EXCLUDED.rank, reviews=EXCLUDED.reviews, attr_means=EXCLUDED.attr_means,
          ci_width=EXCLUDED.ci_width, status_flag=EXCLUDED.status_flag, computed_at=now();`;
      written++;
    }
  }
  return Response.json({ ok: true, quarter, rowsWritten: written, ranAt: new Date().toISOString() });
}

async function loadParams() {
  const rows = (await sql`SELECT key, value FROM engine_params;`).rows;
  const p = { ...DEFAULT_PARAMS };
  for (const r of rows) p[r.key] = Number(r.value);
  return p;
}

function currentQuarter() {
  const d = new Date();
  return `Q${Math.floor(d.getMonth() / 3) + 1} ${d.getFullYear()}`;
}
