// Home page. Server component: fetches editable content from /api/site-content
// (About text, methodology tiles, custom sections, contact) and renders the
// prototype's Home layout. Falls back to seeded defaults if the API is empty.
async function getContent() {
  try {
    const base = process.env.NEXTAUTH_URL || 'http://localhost:3000';
    const res = await fetch(`${base}/api/site-content`, { cache: 'no-store' });
    const { content } = await res.json();
    return content || {};
  } catch {
    return {};
  }
}

export default async function Home() {
  const c = await getContent();
  const about = c.about?.text || 'CONSUMATICS is an independent consumer research platform tracking brand performance across major product and service categories in Pakistan.';
  const methodology = c.methodology || [];
  const custom = c.custom_sections || [];
  const contact = c.contact || { address: 'Karachi, Pakistan', email: 'hello@consumatics.pk', phone: '+92 300 1234567' };

  return (
    <main>
      {/* Stats bar */}
      <div style={{ background: '#fff', borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', maxWidth: 960, margin: '0 auto' }}>
          {[['4,200+', 'Survey Responses'], ['120+', 'Brands Rated'], ['5', 'Categories'], ['Quarterly', 'Update Cycle']].map(([v, l], i) => (
            <div key={i} style={{ padding: '18px 0', textAlign: 'center', borderRight: i < 3 ? '1px solid var(--border)' : 'none' }}>
              <div style={{ fontSize: 26, fontWeight: 700, color: 'var(--amber)' }}>{v}</div>
              <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 3 }}>{l}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Hero */}
      <div style={{ background: 'var(--navy)', padding: '72px 48px 80px', textAlign: 'center' }}>
        <h1 style={{ fontFamily: 'DM Serif Display, Georgia, serif', fontSize: 52, color: '#fff', lineHeight: 1.15, margin: '0 0 14px' }}>
          Ranking of Brands, Goods &amp; Services
        </h1>
        <p style={{ fontSize: 17, color: 'rgba(255,255,255,.65)', margin: 0 }}>
          Independent research on Electronics · Appliances · Mobile · FMCG · Services
        </p>
        <a href="/rankings" style={{ display: 'inline-block', marginTop: 28, background: 'var(--amber)', color: '#fff', padding: '13px 26px', borderRadius: 6, fontWeight: 600, textDecoration: 'none' }}>
          Explore Rankings →
        </a>
      </div>

      <div style={{ maxWidth: 960, margin: '0 auto', padding: '56px 24px' }}>
        {/* About — text wraps around team photo */}
        <section style={{ marginBottom: 64, overflow: 'hidden' }}>
          <h2 style={h2}>About Us</h2>
          <div style={{ float: 'right', width: 260, margin: '4px 0 20px 36px', background: '#dde3ee', borderRadius: 6, aspectRatio: '4 / 3', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8a96b0', fontSize: 13, fontStyle: 'italic' }}>
            team photo
          </div>
          <p style={p}>{about}</p>
        </section>

        {/* Methodology tiles */}
        {methodology.length > 0 && (
          <section style={{ marginBottom: 64 }}>
            <h2 style={h2}>Research Methodology</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 20 }}>
              {methodology.map((t, i) => (
                <div key={i} style={{ background: '#fff', borderRadius: 6, padding: 28, borderTop: '3px solid var(--amber)', boxShadow: '0 1px 4px rgba(0,0,0,.07)' }}>
                  <div style={{ fontSize: 36, fontWeight: 700, color: 'var(--amber)', fontFamily: 'DM Serif Display, Georgia, serif' }}>{t.number}</div>
                  <div style={{ fontSize: 17, fontWeight: 600, margin: '10px 0', color: 'var(--navy)' }}>{t.title}</div>
                  <div style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.65 }}>{t.shortDesc}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Admin-added custom sections */}
        {custom.map((s, i) => (
          <section key={i} style={{ marginBottom: 64 }}>
            <h2 style={h2}>{s.title}</h2>
            <p style={p}>{s.body}</p>
          </section>
        ))}

        {/* Contact */}
        <section>
          <h2 style={h2}>Contact</h2>
          <div style={{ fontSize: 15, color: '#3a4560', lineHeight: 2 }}>
            <div>📍 {contact.address}</div>
            <div>✉ <span style={{ color: 'var(--amber)' }}>{contact.email}</span></div>
            <div>📞 {contact.phone}</div>
          </div>
        </section>
      </div>

      <footer style={{ background: 'var(--navy)', padding: '22px 48px', textAlign: 'center' }}>
        <div style={{ fontSize: 13, color: 'rgba(255,255,255,.45)' }}>
          © 2026 CONSUMATICS · Independent Consumer Research · {contact.address}
        </div>
      </footer>
    </main>
  );
}

const h2 = { fontFamily: 'DM Serif Display, Georgia, serif', fontSize: 34, margin: '0 0 18px', color: 'var(--navy)' };
const p = { fontSize: 16, lineHeight: 1.75, color: '#3a4560', margin: 0, textAlign: 'justify' };
