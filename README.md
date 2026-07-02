# Handoff: CONSUMATICS — Consumer Brand Rankings Platform

## Overview
CONSUMATICS is an independent consumer-research website that ranks and rates
brands, goods and services across five categories (Electronics, Appliances,
Mobile, FMCG, Services) and their sub-categories. Visitors browse rankings and
trend charts, take Google-verified surveys, and read/comment on analysis
articles. Admins manage taxonomy, surveys, content and blog posts, upload data,
and run a statistical **calculation engine** that turns survey answers into
rankings.

This bundle contains **two things**:
1. A **deployable backend scaffold** — a real Next.js 14 + Vercel Postgres +
   Cloudinary app (schema, API routes, auth, calculation engine, cron).
2. **Design-reference prototypes** — the HTML/JS files that define the exact UI.

## About the design files
`CONSUMATICS Front-End.dc.html`, `CONSUMATICS Admin.dc.html` and
`CONSUMATICS Methodology.dc.html` are **design references created in HTML** —
high-fidelity prototypes of the intended look and behaviour. They use the
browser's `localStorage` as a stand-in database. **They are not production code
to ship directly.** The task is to recreate them as React components inside this
Next.js app, replacing `localStorage` with the provided `/api/*` endpoints and
Postgres. Keep the exact colours, typography, spacing, copy and interactions.

## Fidelity
**High-fidelity.** Colours, type (DM Sans / DM Serif Display), spacing and
interactions are final. Recreate pixel-for-pixel. Design tokens: navy `#0f1f45`,
amber `#e8941a`, page bg `#f0f3f8`, border `#e0e5ef`, text `#1a2035`, muted
`#6b7a99`.

## Tech stack
- **Next.js 14** (App Router, React 18) — deploys to Vercel.
- **Vercel Postgres** — relational store (`@vercel/postgres`).
- **Cloudinary** — image + raw CSV/Excel file storage.
- **NextAuth** — Google sign-in, role loaded from Postgres.
- **Vercel Cron** — nightly ranking rebuild.

## Repository layout
```
design_handoff_consumatics/
  CLAUDE.md            ← build brief for Claude Code (read first)
  README.md            ← this file
  DEPLOYMENT.md        ← step-by-step Vercel + Postgres + Cloudinary + Google setup
  package.json         ← scripts & deps
  next.config.js  vercel.json  .env.example  .gitignore
  db/schema.sql        ← Postgres schema (the data model)
  lib/
    engine.js          ← calculation engine (pure functions)
    db.js  cloudinary.js  auth.js
  app/
    layout.js  page.js  globals.css
    rankings/page.js    ← WIRED sample page (API → UI pattern to copy)
    api/
      auth/[...nextauth]/route.js
      taxonomy/route.js  surveys/route.js  responses/route.js
      rankings/route.js  engine/run/route.js  upload/route.js
      blog/route.js  comments/route.js  site-content/route.js
  scripts/
    db-setup.mjs  db-seed.mjs  run-engine.mjs
  # design references (do not ship as-is):
  CONSUMATICS Front-End.dc.html
  CONSUMATICS Admin.dc.html
  CONSUMATICS Methodology.dc.html
```

## Screens / views (from the prototypes)
**Public site** (`CONSUMATICS Front-End.dc.html`)
- **Home** — stats bar, hero + intellisense search, About Us (text wraps around
  team photo), Research Methodology tiles, admin-added custom sections, Contact.
- **Rankings** — category tabs → sub-category pills; a table (rank, brand, rating,
  reviews, Δrank) + trend line chart with a brand-named legend; each row expands
  to a detailed report with attribute bars, survey details, CSV/PDF download and a
  "Detailed Analysis" button linking to tagged blog articles. "All (Aggregate)"
  shows the cross-sub-category brand aggregate; a sub-category shows like-for-like.
- **Surveys** — quarter/category/sub-category tabs; Google sign-in gate; take-survey
  form (radio, Likert, stars, text…); one response per person per survey.
- **Blog** — category (+ optional sub-category) filters, featured post, tile grid,
  article view with 250-word signed-in comments.

**Admin** (`CONSUMATICS Admin.dc.html`) — role-based login; Dashboard with the
**Taxonomy Manager** (single source of truth) + engine status; Home editor
(About/methodology tiles/contact/custom sections); Rankings engine (params,
per-sub-category weights table with category aggregate, two Cloudinary upload
zones, run button, quarterly snapshots); Survey manager (builder with an
**attribute tag per question** + coverage meter); Blog manager (posts + tags).

Roles: Super Admin, Category Manager, Data Analyst, Content Editor, Viewer
(see `lib/auth.js` → `ROLE_ACCESS`).

## The calculation engine (what makes a ranking)
See `CONSUMATICS Methodology.dc.html` for the full white-paper and `lib/engine.js`
for the code. Pipeline: attribute score (mean of items) → quality filter →
key-driver regression **per sub-category** → weighted brand score → Bayesian
shrinkage (`n/(n+C)`) → rank + tie-breakers → category aggregate across
sub-categories. Defaults: C=40, min sample 30, emerging <100, R² gate 0.5.

## Data sources (two, kept separate)
1. **Web** — visitor survey submissions (`source='web'`).
2. **Upload** — admin CSV/Excel batches: the raw file goes to Cloudinary; rows are
   parsed into `responses` (`source='upload'`). Both feed the same engine.

## Getting started
Read **CLAUDE.md**, then **DEPLOYMENT.md**. TL;DR:
```
npm install
# provision Postgres + Cloudinary + Google OAuth (DEPLOYMENT.md)
vercel env pull .env.local
npm run db:setup && npm run db:seed
npm run dev            # http://localhost:3000  → /rankings works immediately
```

## Files that contain the design
- `CONSUMATICS Front-End.dc.html` — public site
- `CONSUMATICS Admin.dc.html` — admin panel
- `CONSUMATICS Methodology.dc.html` — methodology white-paper
