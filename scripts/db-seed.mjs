// Seeds baseline taxonomy, engine params, and starter home content.
// Usage: `npm run db:seed`
import 'dotenv/config';
import { sql } from '@vercel/postgres';

const taxonomy = {
  Electronics: ['Smart TV', 'Laptop', 'Audio System', 'Air Purifier', 'Camera'],
  Appliances:  ['Refrigerator', 'Washing Machine', 'Microwave Oven', 'Inverter AC', 'Water Heater'],
  Mobile:      ['Flagship', 'Mid-range', 'Budget', 'Tablet'],
  FMCG:        ['Personal Care', 'Home Care', 'Food & Beverages', 'Oral Care'],
  Services:    ['Telecom', 'Banking', 'Insurance', 'E-commerce'],
};

const params = { C: 40, min_sample: 30, emerging_threshold: 100, r2_gate: 0.5 };

const run = async () => {
  let order = 0;
  for (const [cat, subs] of Object.entries(taxonomy)) {
    const c = (await sql`INSERT INTO categories (name, sort_order) VALUES (${cat}, ${order++})
      ON CONFLICT (name) DO UPDATE SET name=EXCLUDED.name RETURNING id;`).rows[0];
    let so = 0;
    for (const s of subs) {
      await sql`INSERT INTO subcategories (category_id, name, sort_order) VALUES (${c.id}, ${s}, ${so++})
        ON CONFLICT (category_id, name) DO NOTHING;`;
    }
  }

  for (const [k, v] of Object.entries(params)) {
    await sql`INSERT INTO engine_params (key, value) VALUES (${k}, ${v})
      ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value;`;
  }

  await sql`INSERT INTO site_content (key, value) VALUES
    ('about', ${JSON.stringify({ text: 'CONSUMATICS is an independent consumer research platform tracking brand performance across major product and service categories in Pakistan.' })}),
    ('contact', ${JSON.stringify({ address: 'Karachi, Pakistan', email: 'hello@consumatics.pk', phone: '+92 300 1234567' })}),
    ('methodology', ${JSON.stringify([
      { number: '01', title: 'Survey Design', shortDesc: 'Category-specific questionnaires, 2–3 items per attribute.' },
      { number: '02', title: 'Verified Collection', shortDesc: 'Google-verified, one response per person per survey.' },
      { number: '03', title: 'Bayesian Weighted Scoring', shortDesc: 'Key-driver weights + Bayesian shrinkage, refit quarterly.' },
    ])}),
    ('custom_sections', ${JSON.stringify([])})
    ON CONFLICT (key) DO NOTHING;`;

  console.log('✓ Seeded taxonomy, engine params, and home content.');
  process.exit(0);
};
run();
