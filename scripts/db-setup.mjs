// Runs db/schema.sql against the linked Vercel Postgres.
// Usage: `npm run db:setup`  (after `vercel env pull .env.local`)
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { sql } from '@vercel/postgres';

const schema = readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8');

// Split on semicolons that end a statement. Simple and sufficient for this schema.
const statements = schema
  .split(/;\s*\n/)
  .map((s) => s.trim())
  .filter((s) => s && !s.startsWith('--'));

const run = async () => {
  for (const stmt of statements) {
    try {
      await sql.query(stmt);
    } catch (e) {
      console.error('Failed:', stmt.slice(0, 70), '\n', e.message);
      throw e;
    }
  }
  console.log(`✓ Applied ${statements.length} statements.`);
  process.exit(0);
};
run();
