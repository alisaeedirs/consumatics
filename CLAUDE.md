# CLAUDE.md — CONSUMATICS build brief (for Claude Code)

You are implementing **CONSUMATICS**, an independent consumer brand-ranking
platform, as a deployable **Next.js 14 (App Router) + Vercel Postgres + Cloudinary**
application. This folder already contains a working backend scaffold (schema, API
routes, calculation engine, auth, upload) plus two **design-reference prototypes**.
Your job is to finish wiring the UI and ship it.

## What exists (use it, don't rebuild it)
- `db/schema.sql` — full Postgres schema. Source of truth for the data model.
- `lib/engine.js` — the calculation engine (Bayesian shrinkage, per-sub-category
  key-driver regression, category aggregation, quality filters). **Pure functions.**
- `lib/db.js`, `lib/cloudinary.js`, `lib/auth.js` — infra glue.
- `app/api/*` — REST routes: taxonomy, surveys, surveys/[id]/questions, responses,
  rankings, engine/run, upload, blog, blog/[slug], comments, site-content, auth.
- `scripts/` — `db:setup`, `db:seed`, `engine:run`.
- **Wired UI (Stage 2 — done):**
  - `app/layout.js` + `app/providers.js` + `app/components/Nav.js` — shell + session.
  - `app/page.js` — Home (reads `/api/site-content`).
  - `app/rankings/page.js` — Rankings with sub-category vs category-aggregate.
  - `app/surveys/page.js` — sign-in gate → take survey → `POST /api/responses`.
  - `app/blog/page.js` + `BlogGrid.js` + `app/blog/[slug]/page.js` — list + article
    + 250-word signed-in comments.
  - `app/admin/page.js` — role-gated admin: taxonomy manager, survey builder
    (attribute-tagged questions), engine run. Home/Blog editors stubbed with notes.

## What's left for you to finish
The app is feature-complete against the prototypes. Remaining work is optional
hardening: pagination on long lists, richer chart data once quarterly snapshots
accumulate (the trend chart currently anchors on the live rating), rate-limiting,
and automated tests. Everything the user specified is wired.

## Design references (DO NOT ship as-is)
- `CONSUMATICS Front-End.dc.html` — the public site (Home, Rankings, Surveys, Blog).
- `CONSUMATICS Admin.dc.html` — the admin panel (Dashboard/taxonomy, Home editor,
  Rankings engine, Survey manager, Blog manager, role-based login).
- `CONSUMATICS Methodology.dc.html` — the methodology white-paper (informational).

These are **HTML/JS prototypes** that use `localStorage` as a mock database. They
are pixel-level references for look, copy, and behaviour. **Recreate their UI as
React route components**, replacing every `localStorage` read/write with the
matching `/api/*` call. Keep the exact colours, type, spacing, and interactions.

## The one hard rule the design encodes
Rankings are **sub-category-first**. A survey is authored for a *sub-category*
(e.g. Inverter AC). Regression weights are learned per sub-category. A **category**
view (e.g. Appliances) is the **response-weighted aggregate of a brand across all
its sub-categories** — never a separately-surveyed thing. `lib/engine.js`
(`aggregateCategory`) and `/api/rankings` already implement this; keep it intact.

## Attribute scoring
Every scored question is tagged with one attribute (Quality, Value, Design,
Service, Reliability). A respondent's attribute score = **mean of that attribute's
2–3 items**. `respondentAttrScores()` does this; the response + upload routes call it.

## Build order (suggested)
1. `npm i`, provision Postgres + Cloudinary + Google OAuth (see DEPLOYMENT.md),
   `npm run db:setup && npm run db:seed`, `npm run dev`. Confirm `/rankings` loads.
2. Port **public site**: Home (`/`), Rankings (extend the sample), Surveys
   (`/surveys` — Google sign-in gate → take survey → POST /api/responses),
   Blog (`/blog`, `/blog/[slug]` with 250-word comments).
3. Port **admin** (`/admin`, gated to non-respondent roles): taxonomy manager,
   home editor, survey builder (attribute tag per question), blog manager,
   rankings engine (params + upload zones + "Run engine" → POST /api/engine/run).
4. Wire **Cloudinary upload** widget for blog images + CSV batches.
5. Verify the nightly cron (`vercel.json`) and role gating end-to-end.

## Conventions
- App Router, server components for data reads where possible; `'use client'` for
  interactive pieces. API routes return `Response.json`.
- Never trust the client for roles — every mutating route re-checks `hasRole`.
- Keep the two data sources separate: web responses (`source='web'`) and uploaded
  batches (`source='upload'`, raw file in Cloudinary) both flow into `responses`.
- Currency is `Rs.`; locale/content is Pakistan.
