// ═══════════════════════════════════════════════════════════════
// CONSUMATICS — Calculation Engine (server-side)
// Pure functions, no DB dependency, so they are unit-testable.
// The DB glue lives in scripts/run-engine.mjs and /api/engine/run.
//
// Pipeline (see METHODOLOGY.md for the full write-up):
//   1. attribute score  = mean of that attribute's 2–3 items (per respondent)
//   2. quality filter   = drop attention-fail / straight-line / speeders
//   3. key-driver weights= regression per SUB-CATEGORY (OLS → ridge fallback)
//   4. brand raw score  = Σ(weight_a × brand_mean_a)
//   5. Bayesian shrink  = n/(n+C)·brand_mean + C/(n+C)·category_mean
//   6. rank + tie-break + eligibility
//   7. category aggregate = brand across all its sub-categories (response-weighted)
// ═══════════════════════════════════════════════════════════════

export const ATTRS = ['Quality', 'Value', 'Design', 'Service', 'Reliability'];

export const DEFAULT_PARAMS = {
  C: 40,               // Bayesian shrinkage constant
  min_sample: 30,      // below this a brand does not appear
  emerging_threshold: 100, // below this a brand is flagged "emerging"
  r2_gate: 0.5,        // regression must explain >= this to leave "provisional"
  provisional_n: 200,  // and have at least this many responses
};

// ── 1. Attribute score: mean of a respondent's items for one attribute ──
// items = array of numeric answers (1–5) belonging to that attribute.
export function attributeScore(items) {
  const vals = items.filter((v) => typeof v === 'number' && !Number.isNaN(v));
  if (!vals.length) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

// Build {Quality, Value, ...} for one respondent from question metadata + answers.
// questions: [{id, attribute, qtype}], answers: {questionId: value}
export function respondentAttrScores(questions, answers) {
  const buckets = {};
  ATTRS.forEach((a) => (buckets[a] = []));
  for (const q of questions) {
    if (!q.attribute) continue;
    const v = Number(answers[q.id]);
    if (!Number.isNaN(v)) buckets[q.attribute].push(v);
  }
  const out = {};
  for (const a of ATTRS) out[a] = attributeScore(buckets[a]);
  return out;
}

// ── 2. Response quality filter ──
// A response is valid if it passed the attention check, is not a straight-line
// (zero variance across scored answers) and is not a speeder (< 1/3 median time).
export function filterQuality(responses, medianDuration) {
  const speedFloor = medianDuration ? medianDuration / 3 : 0;
  return responses.filter((r) => {
    if (r.quality_ok === false) return false;
    if (r.attentionFail) return false;
    const scores = ATTRS.map((a) => r.attr_scores?.[a]).filter((v) => v != null);
    if (scores.length > 1 && Math.max(...scores) === Math.min(...scores)) return false; // straight-line
    if (speedFloor && r.duration_sec && r.duration_sec < speedFloor) return false;
    return true;
  });
}

// ── Winsorise a numeric array at the 1st/99th percentile ──
export function winsorize(vals) {
  if (vals.length < 3) return vals.slice();
  const s = [...vals].sort((a, b) => a - b);
  const p1 = s[Math.floor(s.length * 0.01)];
  const p99 = s[Math.min(s.length - 1, Math.ceil(s.length * 0.99) - 1)];
  return vals.map((v) => Math.min(Math.max(v, p1), p99));
}

// ── 3. Key-driver weights via OLS regression (per sub-category) ──
// rows: [{ attrs:{Quality,Value,...}, overall }]  (one per valid respondent)
// Returns { weights:{...}, r2, n }. Betas standardized, negatives floored, rescaled to sum 1.
// Falls back to equal weights when data is too thin.
export function keyDriverWeights(rows) {
  const n = rows.length;
  const equal = Object.fromEntries(ATTRS.map((a) => [a, 1 / ATTRS.length]));
  if (n < 30) return { weights: equal, r2: 0, n, provisional: true };

  // Standardize predictors + target.
  const cols = {};
  for (const a of ATTRS) cols[a] = rows.map((r) => r.attrs[a] ?? 0);
  const y = rows.map((r) => r.overall ?? 0);
  const mean = (arr) => arr.reduce((s, x) => s + x, 0) / arr.length;
  const sd = (arr, m) => Math.sqrt(arr.reduce((s, x) => s + (x - m) ** 2, 0) / arr.length) || 1;

  const yMean = mean(y), ySd = sd(y, yMean);
  const zY = y.map((v) => (v - yMean) / ySd);
  const Z = {};
  for (const a of ATTRS) {
    const m = mean(cols[a]);
    const s = sd(cols[a], m);
    Z[a] = cols[a].map((v) => (v - m) / s);
  }

  // Solve normal equations (X'X)b = X'y via Gaussian elimination.
  const k = ATTRS.length;
  const XtX = Array.from({ length: k }, () => new Array(k).fill(0));
  const Xty = new Array(k).fill(0);
  for (let i = 0; i < k; i++) {
    for (let j = 0; j < k; j++)
      for (let r = 0; r < n; r++) XtX[i][j] += Z[ATTRS[i]][r] * Z[ATTRS[j]][r];
    for (let r = 0; r < n; r++) Xty[i] += Z[ATTRS[i]][r] * zY[r];
  }
  // Ridge nudge on the diagonal keeps it stable under collinearity (VIF>5 proxy).
  const ridge = 1e-3 * n;
  for (let i = 0; i < k; i++) XtX[i][i] += ridge;

  const beta = solveLinear(XtX, Xty);
  if (!beta) return { weights: equal, r2: 0, n, provisional: true };

  // R² from standardized fit.
  let ssRes = 0;
  for (let r = 0; r < n; r++) {
    let pred = 0;
    for (let i = 0; i < k; i++) pred += beta[i] * Z[ATTRS[i]][r];
    ssRes += (zY[r] - pred) ** 2;
  }
  const ssTot = zY.reduce((s, v) => s + v * v, 0) || 1;
  const r2 = Math.max(0, 1 - ssRes / ssTot);

  // Floor negatives at 0, rescale to sum 1.
  const pos = beta.map((b) => Math.max(0, b));
  const total = pos.reduce((s, x) => s + x, 0) || 1;
  const weights = {};
  ATTRS.forEach((a, i) => (weights[a] = pos[i] / total));

  const provisional = r2 < DEFAULT_PARAMS.r2_gate || n < DEFAULT_PARAMS.provisional_n;
  return { weights: provisional ? equal : weights, r2, n, provisional };
}

// Gaussian elimination for small dense systems. Returns null if singular.
function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
    if (Math.abs(M[piv][col]) < 1e-12) return null;
    [M[col], M[piv]] = [M[piv], M[col]];
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r][col] / M[col][col];
      for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

// ── 4 + 5. Weighted brand score + Bayesian shrinkage ──
// brandMeans: {brand: {Quality, Value, ...}}, brandN: {brand: n}
// weights: {Quality, ...}. categoryMean: scalar (grand mean of raw scores).
export function scoreBrands(brandMeans, brandN, weights, C) {
  const raw = {};
  for (const b of Object.keys(brandMeans)) {
    raw[b] = ATTRS.reduce((s, a) => s + (weights[a] || 0) * (brandMeans[b][a] ?? 0), 0);
  }
  const rawVals = Object.values(raw);
  const catMean = rawVals.length ? rawVals.reduce((s, x) => s + x, 0) / rawVals.length : 0;
  const out = {};
  for (const b of Object.keys(raw)) {
    const n = brandN[b] || 0;
    const shrunk = (n / (n + C)) * raw[b] + (C / (n + C)) * catMean;
    out[b] = { raw: raw[b], score: shrunk, n, ci: 1.96 * (0.8 / Math.sqrt(Math.max(n, 1))) };
  }
  return out;
}

// ── 6. Rank a sub-category with eligibility + tie-breaker cascade ──
// entries: [{ brand, score, n, ci, recency }]
export function rankSubcategory(entries, params = DEFAULT_PARAMS) {
  const eligible = entries.filter((e) => e.n >= params.min_sample);
  eligible.sort((a, b) =>
    b.score - a.score ||        // 1. score
    b.n - a.n ||                // 2. larger sample
    a.ci - b.ci ||              // 3. narrower CI
    (b.recency || 0) - (a.recency || 0) || // 4. more recent
    a.brand.localeCompare(b.brand)         // 5. alphabetical
  );
  return eligible.map((e, i) => ({
    ...e,
    rank: i + 1,
    status_flag: e.n < params.emerging_threshold ? 'emerging' : 'confirmed',
  }));
}

// ── 7. Category aggregate: each brand across ALL its sub-categories ──
// subRankings: [{ subcategory, brand, rating, reviews, attr_means }]
// Response-weighted by reviews. Dawlance(fridge+microwave+…) vs PEL(…).
export function aggregateCategory(subRankings) {
  const byBrand = {};
  for (const row of subRankings) {
    const b = (byBrand[row.brand] ||= { brand: row.brand, reviews: 0, wRating: 0, wAttrs: {}, subs: 0 });
    const w = row.reviews || 1;
    b.reviews += row.reviews || 0;
    b.subs += 1;
    b.wRating += (row.rating || 0) * w;
    for (const a of ATTRS) b.wAttrs[a] = (b.wAttrs[a] || 0) + (row.attr_means?.[a] || 0) * w;
    b._w = (b._w || 0) + w;
  }
  const list = Object.values(byBrand).map((b) => {
    const attr_means = {};
    for (const a of ATTRS) attr_means[a] = +(b.wAttrs[a] / b._w).toFixed(2);
    return {
      brand: b.brand,
      rating: +(b.wRating / b._w).toFixed(2),
      reviews: b.reviews,
      subcategories: b.subs,
      attr_means,
    };
  });
  list.sort((x, y) => y.rating - x.rating || y.reviews - x.reviews);
  return list.map((b, i) => ({ ...b, rank: i + 1 }));
}
