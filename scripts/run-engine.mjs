// Standalone engine trigger for local runs / manual rebuilds.
// Usage: `npm run engine:run`  (hits the same logic as the cron route).
import 'dotenv/config';

const url = process.env.NEXTAUTH_URL || 'http://localhost:3000';
const res = await fetch(`${url}/api/engine/run`, {
  method: 'POST',
  headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
});
console.log(await res.json());
