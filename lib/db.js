// Thin wrapper around @vercel/postgres. Import { sql } anywhere server-side.
// Vercel injects POSTGRES_* env vars automatically once a Postgres store is linked.
import { sql } from '@vercel/postgres';

export { sql };

// Small helper for parameterised queries returning rows.
export async function query(text, params = []) {
  const { rows } = await sql.query(text, params);
  return rows;
}
