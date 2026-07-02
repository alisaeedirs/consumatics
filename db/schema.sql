-- ═══════════════════════════════════════════════════════════════
-- CONSUMATICS — PostgreSQL schema (Vercel Postgres)
-- Run once via `npm run db:setup` (executes this file).
-- Safe to re-run: uses IF NOT EXISTS / ON CONFLICT patterns.
-- ═══════════════════════════════════════════════════════════════

-- ── Users & roles ────────────────────────────────────────────
-- Roles: super_admin, category_manager, data_analyst, content_editor, viewer, respondent
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT UNIQUE NOT NULL,
  name          TEXT,
  image         TEXT,
  role          TEXT NOT NULL DEFAULT 'respondent',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Taxonomy: categories → sub-categories ────────────────────
-- The single source of truth that drives surveys, blog, rankings.
CREATE TABLE IF NOT EXISTS categories (
  id            SERIAL PRIMARY KEY,
  name          TEXT UNIQUE NOT NULL,
  sort_order    INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS subcategories (
  id            SERIAL PRIMARY KEY,
  category_id   INT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  sort_order    INT NOT NULL DEFAULT 0,
  UNIQUE (category_id, name)
);

-- ── Brands ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS brands (
  id            SERIAL PRIMARY KEY,
  name          TEXT UNIQUE NOT NULL
);

-- ── Surveys ──────────────────────────────────────────────────
-- A survey is designed PER SUB-CATEGORY (the unit of ranking).
CREATE TABLE IF NOT EXISTS surveys (
  id             SERIAL PRIMARY KEY,
  title          TEXT NOT NULL,
  category_id    INT NOT NULL REFERENCES categories(id),
  subcategory_id INT REFERENCES subcategories(id),
  quarter        TEXT NOT NULL,            -- e.g. 'Q2 2026'
  status         TEXT NOT NULL DEFAULT 'draft', -- draft | active | closed
  deadline       DATE,
  created_by     INT REFERENCES users(id),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Survey questions ─────────────────────────────────────────
-- attribute: Quality | Value | Design | Service | Reliability | NULL (non-scored)
-- qtype: radio | checkbox | likert5 | stars | dropdown | short_text | long_text | attention
CREATE TABLE IF NOT EXISTS questions (
  id            SERIAL PRIMARY KEY,
  survey_id     INT NOT NULL REFERENCES surveys(id) ON DELETE CASCADE,
  position      INT NOT NULL,
  text          TEXT NOT NULL,
  qtype         TEXT NOT NULL,
  attribute     TEXT,                      -- only for likert5 / stars
  options       JSONB,                     -- array of choice labels
  is_attention  BOOLEAN NOT NULL DEFAULT false
);

-- ── Uploaded data batches (CSV/Excel via Cloudinary) ─────────
CREATE TABLE IF NOT EXISTS upload_batches (
  id            SERIAL PRIMARY KEY,
  kind          TEXT NOT NULL,             -- 'responses' | 'supplementary'
  cloudinary_id TEXT NOT NULL,             -- Cloudinary public_id of the raw file
  cloudinary_url TEXT NOT NULL,
  filename      TEXT,
  row_count     INT,
  uploaded_by   INT REFERENCES users(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Survey responses ─────────────────────────────────────────
-- One row per respondent per survey. `answers` maps question_id -> value.
-- `attr_scores` caches the per-attribute mean (2–3 items averaged) at submit time.
-- source: 'web' (visitor) or 'upload' (CSV/Excel batch) — kept separate per spec.
CREATE TABLE IF NOT EXISTS responses (
  id            SERIAL PRIMARY KEY,
  survey_id     INT NOT NULL REFERENCES surveys(id) ON DELETE CASCADE,
  brand_id      INT NOT NULL REFERENCES brands(id),
  respondent_id INT REFERENCES users(id),  -- NULL for uploaded rows
  source        TEXT NOT NULL DEFAULT 'web',
  answers       JSONB NOT NULL,
  attr_scores   JSONB NOT NULL,            -- {Quality:4.3, Value:4.0, ...}
  overall       NUMERIC(3,2),              -- respondent overall satisfaction (1-5)
  duration_sec  INT,
  quality_ok    BOOLEAN NOT NULL DEFAULT true, -- passed attention/straight-line/speed checks
  upload_batch  INT REFERENCES upload_batches(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (survey_id, respondent_id)        -- one web response per person per survey
);

-- ── Attribute weights (key-driver regression), per sub-category ─
CREATE TABLE IF NOT EXISTS subcategory_weights (
  id             SERIAL PRIMARY KEY,
  subcategory_id INT NOT NULL REFERENCES subcategories(id) ON DELETE CASCADE,
  weights        JSONB NOT NULL,           -- {Quality:0.27, Value:0.26, ...} sums to 1
  r2             NUMERIC(4,3),
  n              INT,
  provisional    BOOLEAN NOT NULL DEFAULT true,
  model_version  TEXT,
  computed_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (subcategory_id)
);

-- ── Published rankings (current) ─────────────────────────────
-- Written by the engine. Sub-category level; the "All" category
-- aggregate is computed at read time (or materialised here too).
CREATE TABLE IF NOT EXISTS rankings (
  id             SERIAL PRIMARY KEY,
  subcategory_id INT NOT NULL REFERENCES subcategories(id) ON DELETE CASCADE,
  brand_id       INT NOT NULL REFERENCES brands(id),
  score          NUMERIC(4,3) NOT NULL,    -- Bayesian-shrunk score
  rating         NUMERIC(3,2) NOT NULL,    -- raw weighted rating (display)
  rank           INT NOT NULL,
  prev_rank      INT,
  reviews        INT NOT NULL,
  attr_means     JSONB NOT NULL,
  ci_width       NUMERIC(4,3),
  status_flag    TEXT,                     -- 'emerging' | 'confirmed'
  quarter        TEXT NOT NULL,
  computed_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (subcategory_id, brand_id, quarter)
);

-- ── Immutable quarterly snapshots (for trend charts) ─────────
CREATE TABLE IF NOT EXISTS snapshots (
  id            SERIAL PRIMARY KEY,
  quarter       TEXT NOT NULL,
  payload       JSONB NOT NULL,            -- full ranking table at close of quarter
  brands_ranked INT,
  responses     INT,
  model_version TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (quarter)
);

-- ── Blog ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS posts (
  id             SERIAL PRIMARY KEY,
  title          TEXT NOT NULL,
  slug           TEXT UNIQUE NOT NULL,
  category_id    INT REFERENCES categories(id),
  subcategory_id INT REFERENCES subcategories(id),
  tags           JSONB NOT NULL DEFAULT '[]',
  excerpt        TEXT,
  content        TEXT,
  image_url      TEXT,                     -- Cloudinary URL
  featured       BOOLEAN NOT NULL DEFAULT false,
  status         TEXT NOT NULL DEFAULT 'draft', -- draft | published
  read_time      TEXT,
  author_id      INT REFERENCES users(id),
  published_at   TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS comments (
  id            SERIAL PRIMARY KEY,
  post_id       INT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id       INT NOT NULL REFERENCES users(id),
  body          TEXT NOT NULL,             -- enforced <= 250 words in API
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Editable Home-page content (About, methodology tiles, contact, custom sections) ─
CREATE TABLE IF NOT EXISTS site_content (
  key           TEXT PRIMARY KEY,          -- 'about', 'methodology', 'contact', 'custom_sections'
  value         JSONB NOT NULL,
  updated_by    INT REFERENCES users(id),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Engine parameters (admin-tunable) ────────────────────────
CREATE TABLE IF NOT EXISTS engine_params (
  key           TEXT PRIMARY KEY,          -- 'C', 'min_sample', 'emerging_threshold', 'r2_gate'
  value         NUMERIC NOT NULL
);

-- ── Helpful indexes ──────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_responses_survey ON responses(survey_id);
CREATE INDEX IF NOT EXISTS idx_responses_brand  ON responses(brand_id);
CREATE INDEX IF NOT EXISTS idx_rankings_subcat  ON rankings(subcategory_id, quarter);
CREATE INDEX IF NOT EXISTS idx_posts_status     ON posts(status);
