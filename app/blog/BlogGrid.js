'use client';
// Client filter + grid for the blog. Filters by category (and optional
// sub-category). Featured post spans full width; the rest are tiles linking to
// /blog/[slug].
import { useState, useMemo } from 'react';
import Link from 'next/link';

export default function BlogGrid({ posts }) {
  const [cat, setCat] = useState('All');
  const categories = useMemo(
    () => ['All', ...Array.from(new Set(posts.map((p) => p.category).filter(Boolean)))],
    [posts]
  );
  const filtered = cat === 'All' ? posts : posts.filter((p) => p.category === cat);
  const featured = filtered.find((p) => p.featured) || filtered[0];
  const rest = filtered.filter((p) => p.id !== featured?.id);

  return (
    <div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 22, flexWrap: 'wrap' }}>
        {categories.map((c) => (
          <button key={c} onClick={() => setCat(c)} style={{
            padding: '7px 16px', borderRadius: 4, fontSize: 13, fontWeight: 500, cursor: 'pointer',
            border: `1.5px solid ${cat === c ? 'var(--navy)' : 'var(--border)'}`,
            background: cat === c ? 'var(--navy)' : '#fff', color: cat === c ? '#fff' : '#3a4560',
          }}>{c}</button>
        ))}
      </div>

      {featured && (
        <Link href={`/blog/${featured.slug}`} style={{ textDecoration: 'none', color: 'inherit' }}>
          <div style={{ background: '#fff', borderRadius: 6, boxShadow: '0 1px 4px rgba(0,0,0,.07)', overflow: 'hidden', marginBottom: 24, display: 'grid', gridTemplateColumns: '300px 1fr' }}>
            <div style={{ background: '#dde3ee', minHeight: 200, backgroundImage: featured.image_url ? `url(${featured.image_url})` : 'none', backgroundSize: 'cover', backgroundPosition: 'center' }} />
            <div style={{ padding: '32px 36px' }}>
              <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                <span style={{ background: 'var(--amber)', color: '#fff', fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 3 }}>FEATURED</span>
                <span style={tagStyle}>{featured.category}</span>
                {featured.subcategory && <span style={tagStyle}>{featured.subcategory}</span>}
              </div>
              <h2 style={{ fontFamily: 'DM Serif Display, Georgia, serif', fontSize: 26, margin: '0 0 10px', color: 'var(--navy)', lineHeight: 1.3 }}>{featured.title}</h2>
              <p style={{ fontSize: 13, color: '#aab0c0', margin: '0 0 14px' }}>{fmtDate(featured.published_at)} · {featured.read_time || '5 min'} read</p>
              <p style={{ fontSize: 15, color: '#3a4560', lineHeight: 1.65, margin: 0 }}>{featured.excerpt}</p>
            </div>
          </div>
        </Link>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 20 }}>
        {rest.map((p) => (
          <Link key={p.id} href={`/blog/${p.slug}`} style={{ textDecoration: 'none', color: 'inherit' }}>
            <div style={{ background: '#fff', borderRadius: 6, boxShadow: '0 1px 4px rgba(0,0,0,.07)', overflow: 'hidden', height: '100%', display: 'flex', flexDirection: 'column' }}>
              <div style={{ height: 130, background: '#dde3ee', backgroundImage: p.image_url ? `url(${p.image_url})` : 'none', backgroundSize: 'cover', backgroundPosition: 'center' }} />
              <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', flex: 1 }}>
                <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                  <span style={tagStyle}>{p.category}</span>
                  {p.subcategory && <span style={tagStyle}>{p.subcategory}</span>}
                </div>
                <h3 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)', margin: '0 0 6px', lineHeight: 1.4 }}>{p.title}</h3>
                <p style={{ fontSize: 12, color: '#aab0c0', margin: '0 0 10px' }}>{fmtDate(p.published_at)} · {p.read_time || '4 min'} read</p>
                <p style={{ fontSize: 13, color: '#3a4560', lineHeight: 1.55, margin: 0, flex: 1 }}>{p.excerpt}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

const tagStyle = { background: '#f0f3f8', color: 'var(--muted)', fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 3 };
function fmtDate(d) { return d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; }
