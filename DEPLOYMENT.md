# DEPLOYMENT.md — CONSUMATICS on Vercel

Step-by-step: provision the database, Cloudinary and Google sign-in, then deploy.
You'll run the commands; nothing here needs code changes.

## 0. Prerequisites
- Node 18.17+ and `npm`
- A GitHub account (to host the repo) and a Vercel account
- A Cloudinary account (free tier is fine)
- A Google Cloud project (for OAuth)

```
npm install -g vercel
cd design_handoff_consumatics
npm install
```

## 1. Push to GitHub
Create a new GitHub repo and push this folder to it. Vercel deploys from GitHub.

## 2. Create the Vercel project + Postgres
1. On vercel.com → **Add New → Project** → import your GitHub repo. Framework
   auto-detects as **Next.js**. Don't deploy yet (it'll fail without env vars).
2. In the project, go to **Storage → Create Database → Postgres** → create it and
   **Connect** it to the project. Vercel injects all `POSTGRES_*` env vars
   automatically (Production, Preview, Development).

## 3. Google OAuth (sign-in)
1. Google Cloud Console → **APIs & Services → Credentials → Create Credentials →
   OAuth client ID → Web application**.
2. **Authorized redirect URIs** — add both:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://YOUR-APP.vercel.app/api/auth/callback/google`
3. Copy the **Client ID** and **Client secret**.

## 4. Cloudinary
1. Cloudinary Dashboard → copy **Cloud name**, **API Key**, **API Secret**.
2. **Settings → Upload → Upload presets → Add** an **unsigned** preset named
   `consumatics_unsigned` (used by the client image widget). Signed CSV uploads
   use the server API secret and need no preset.

## 5. Environment variables
Add these in **Vercel → Settings → Environment Variables** (all environments),
using `.env.example` as the checklist:
- `POSTGRES_*` — added automatically in step 2.
- `NEXTAUTH_SECRET` — generate: `openssl rand -base64 32`
- `NEXTAUTH_URL` — `https://YOUR-APP.vercel.app` (and `http://localhost:3000` locally)
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` — from step 3
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` — step 4
- `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` — same cloud name
- `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` — `consumatics_unsigned`
- `CRON_SECRET` — any long random string (protects the engine cron)
- `SUPERADMIN_EMAILS` — your email(s), comma-separated (granted Super Admin)

## 6. Initialise the database
Pull the env vars locally and run the schema + seed once:
```
vercel link           # link this folder to the Vercel project
vercel env pull .env.local
npm run db:setup      # creates all tables from db/schema.sql
npm run db:seed       # seeds taxonomy, engine params, home content
```

## 7. Run locally
```
npm run dev           # http://localhost:3000
```
Visit `/rankings` — it loads from the API (empty until responses exist). Sign in
via Google at `/api/auth/signin`. Your `SUPERADMIN_EMAILS` account becomes Super
Admin on first sign-in.

## 8. Deploy
```
vercel --prod         # or push to your main branch; Vercel auto-deploys
```
Update Google's redirect URI and `NEXTAUTH_URL` with the final production URL if
it changed.

## 9. The calculation engine
- **Automatic:** `vercel.json` schedules `POST /api/engine/run` nightly at 02:00.
  Vercel Cron sends `Authorization: Bearer $CRON_SECRET` so only the scheduler can
  trigger it.
- **Manual:** the admin "Run Engine" button (Data Analyst / Super Admin) hits the
  same route; or run `npm run engine:run` locally.
- It reads valid responses, fits per-sub-category weights, computes Bayesian
  scores, and writes the `rankings` table. The public Rankings page reads from it.

## 10. CSV/Excel upload format
Admin uploads (Rankings engine → upload zones). The raw file is archived in
Cloudinary; rows are parsed into `responses`.
- **Responses CSV** columns: `brand`, one `q<questionId>` column per scored
  question (value 1–5), optional `overall`, optional `duration_sec`.
- **Supplementary CSV** columns: `category, subcategory, brand, Quality, Value,
  Design, Service, Reliability, overall, n, quarter`.
(You can adapt the parser in `app/api/upload/route.js` to your exact columns.)

## Troubleshooting
- **DB errors on setup** — confirm `vercel env pull` populated `.env.local` with
  `POSTGRES_URL`. Re-run `npm run db:setup` (it's idempotent).
- **Auth loop / redirect mismatch** — the Google redirect URI must match
  `NEXTAUTH_URL` exactly (scheme + host + `/api/auth/callback/google`).
- **Cron 403** — `CRON_SECRET` in Vercel must match; the cron header is set by
  Vercel automatically for `vercel.json` schedules.
- **Empty rankings** — you need responses first, then run the engine.
