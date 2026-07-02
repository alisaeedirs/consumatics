'use client';
// Rankings page — live from /api/rankings, with the full prototype experience:
// category tabs → sub-category pills, scope banner (aggregate vs like-for-like),
// a trend line chart, and expandable rows with attribute bars, a real printable
// PDF report, and a "Detailed Analysis" link to tagged blog articles.
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

const CATEGORIES = ['Electronics', 'Appliances', 'Mobile', 'FMCG', 'Services'];
const ATTRS = ['Quality', 'Value', 'Design', 'Service', 'Reliability'];

export default function RankingsPage() {
  const router = useRouter();
  const [category, setCategory] = useState('Appliances');
  const [subcategory, setSubcategory] = useState('All');
  const [subOptions, setSubOptions] = useState(['All']);
  const [rows, setRows] = useState([]);
  const [scope, setScope] = useState('aggregate');
  const [expanded, setExpanded] = useState(null);
  const [posts, setPosts] = useState([]);

  useEffect(() => {
    fetch('/api/blog?status=published').then((r) => r.json()).then((d) => setPosts(d.posts || []));
  }, []);

  useEffect(() => {
    fetch('/api/taxonomy').then((r) => r.json()).then((d) => {
      const cat = d.categories.find((c) => c.name === category);
      setSubOptions(['All', ...(cat?.subcategories.map((s) => s.name) || [])]);
      setSubcategory('All'); setExpanded(null);
    });
  }, [category]);

  useEffect(() => {
    const q = new URLSearchParams({ category, subcategory });
    fetch(`/api/rankings?${q}`).then((r) => r.json()).then((d) => { setRows(d.rows || []); setScope(d.scope); setExpanded(null); });
  }, [category, subcategory]);

  // Articles tagged to a brand: title/tags mention brand, OR category (+ optional sub) match.
  const relatedFor = (brand) => posts.filter((p) => {
    const hay = `${p.title} ${(p.tags || []).join(' ')}`.toLowerCase();
    const brandHit = hay.includes(brand.toLowerCase());
    const catHit = (p.category || '').toLowerCase() === category.toLowerCase()
      && (subcategory === 'All' || !p.subcategory || (p.subcategory || '').toLowerCase() === subcategory.toLowerCase());
    return brandHit || catHit;
  });

  return (
    <main style={{ maxWidth: 1060, margin: '0 auto', padding: '36px 24px' }}>
      <h1 style={{ fontFamily: 'DM Serif Display, Georgia, serif', fontSize: 34, color: 'var(--navy)', margin: '0 0 20px' }}>Rankings &amp; Ratings</h1>

      <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
        {CATEGORIES.map((c) => <button key={c} onClick={() => setCategory(c)} style={tab(category === c)}>{c}</button>)}
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '.6px' }}>Sub-category:</span>
        {subOptions.map((s) => <button key={s} onClick={() => setSubcategory(s)} style={pill(subcategory === s)}>{s === 'All' ? 'All (Aggregate)' : s}</button>)}
      </div>
      <div style={{ fontSize: 12.5, color: 'var(--muted)', background: '#f4f6fa', borderLeft: '3px solid var(--amber)', borderRadius: 4, padding: '9px 14px', marginBottom: 16, lineHeight: 1.5 }}>
        {scope === 'aggregate'
          ? 'Category aggregate — each brand scored across all its sub-categories (response-weighted), so multi-line brands are compared on their whole portfolio.'
          : `Like-for-like — only ${subcategory} models are compared against each other.`}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
        <button onClick={() => downloadTableCSV(rows, category, subcategory)} style={miniBtn}>⬇ Download CSV</button>
      </div>

      {/* Trend chart (top 3) */}
      {rows.length > 0 && <TrendChart rows={rows.slice(0, 3)} />}

      {/* Table */}
      <div style={{ background: '#fff', borderRadius: 6, boxShadow: '0 1px 4px rgba(0,0,0,.07)', overflow: 'hidden' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '56px 1fr 150px 90px 80px 170px', padding: '11px 20px', background: '#f8f9fb', borderBottom: '2px solid var(--border)', fontSize: 11, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '.6px' }}>
          <div>Rank</div><div>Brand</div><div>Rating</div><div>Reviews</div><div>Δ</div><div></div>
        </div>
        {rows.map((r) => {
          const related = relatedFor(r.brand);
          const isOpen = expanded === r.brand;
          return (
            <div key={r.brand} style={{ borderBottom: '1px solid #f0f3f8' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '56px 1fr 150px 90px 80px 170px', padding: '14px 20px', alignItems: 'center' }}>
                <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'var(--navy)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>{r.rank}</div>
                <div style={{ fontSize: 16, fontWeight: 600 }}>{r.brand}{r.subcategories ? <span style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 400 }}> · {r.subcategories} sub-cat</span> : ''}</div>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>{Number(r.rating).toFixed(2)} / 5.0</div>
                  <div style={{ fontSize: 14, color: 'var(--amber)', letterSpacing: 2 }}>{stars(r.rating)}</div>
                </div>
                <div style={{ fontSize: 14, color: 'var(--muted)' }}>{(r.reviews || 0).toLocaleString()}</div>
                <div>{delta(r)}</div>
                <button onClick={() => setExpanded(isOpen ? null : r.brand)} style={{ ...miniBtn, whiteSpace: 'nowrap' }}>{isOpen ? 'Close ▲' : 'Read Detailed Report ▼'}</button>
              </div>

              {isOpen && (
                <div style={{ background: '#f8f9fb', borderTop: '1px solid #e8edf5', padding: '24px 20px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 220px', gap: 32 }}>
                    <div>
                      <SectionLabel>Score Breakdown</SectionLabel>
                      {ATTRS.map((a) => {
                        const v = Number(r.attr_means?.[a] || 0);
                        return (
                          <div key={a} style={{ marginBottom: 12 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5, fontSize: 13 }}><span style={{ color: '#3a4560' }}>{a}</span><span style={{ fontWeight: 600 }}>{v.toFixed(2)}</span></div>
                            <div style={{ height: 7, background: '#e0e5ef', borderRadius: 4, overflow: 'hidden' }}><div style={{ width: `${Math.round(v / 5 * 100)}%`, height: '100%', background: 'var(--amber)', borderRadius: 4 }} /></div>
                          </div>
                        );
                      })}
                    </div>
                    <div>
                      <SectionLabel>Survey Details</SectionLabel>
                      <div style={{ fontSize: 14, color: '#3a4560', lineHeight: 1.9 }}>
                        <div><b>Sample:</b> {(r.reviews || 0).toLocaleString()} verified respondents</div>
                        <div><b>Scope:</b> {scope === 'aggregate' ? `${category} (aggregate)` : `${category} · ${subcategory}`}</div>
                        <div><b>Rank:</b> #{r.rank}{r.status_flag ? ` (${r.status_flag})` : ''}</div>
                        <div><b>Method:</b> Bayesian shrinkage + key-driver weights</div>
                      </div>
                    </div>
                    <div>
                      <SectionLabel>Download &amp; Analysis</SectionLabel>
                      <button onClick={() => downloadBrandCSV(r)} style={{ ...miniBtn, width: '100%', marginBottom: 8 }}>⬇ CSV Report</button>
                      <button onClick={() => printPDF(r, category, subcategory, related)} style={{ ...miniBtn, width: '100%', marginBottom: 8, background: 'var(--navy)', color: '#fff', border: 'none' }}>⬇ PDF Report</button>
                      <button
                        onClick={() => related[0] && router.push(`/blog/${related[0].slug}`)}
                        disabled={!related.length}
                        style={{ width: '100%', padding: 10, borderRadius: 4, border: '1.5px solid var(--amber)', background: '#fef3e2', color: '#b8740f', fontWeight: 600, cursor: related.length ? 'pointer' : 'default', opacity: related.length ? 1 : 0.55 }}>
                        Detailed Analysis{related.length ? ` (${related.length})` : ''}
                      </button>
                      {!related.length && <div style={{ fontSize: 11, color: '#aab0c0', marginTop: 6, textAlign: 'center' }}>No tagged article yet</div>}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {!rows.length && <div style={{ padding: 20, color: 'var(--muted)' }}>No rankings yet — run the engine after collecting responses.</div>}
      </div>
    </main>
  );
}

function TrendChart({ rows }) {
  const colors = ['var(--amber)', 'var(--navy)', '#6b7a99'];
  const dash = ['', '6,3', ''];
  // Synthetic upward paths anchored on each brand's current rating (demo trend
  // until quarterly snapshots accumulate; replace points with snapshot history).
  const paths = rows.map((r, i) => {
    const end = 145 - (Number(r.rating) - 3) / 2 * 135;
    return `80,${end + 30} 230,${end + 22} 380,${end + 15} 530,${end + 8} 680,${end + 3} 830,${end}`;
  });
  return (
    <div style={{ background: '#fff', borderRadius: 6, boxShadow: '0 1px 4px rgba(0,0,0,.07)', padding: 20, marginBottom: 16 }}>
      <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--navy)', marginBottom: 12 }}>Rating Trend — Top 3</div>
      <div style={{ display: 'flex', gap: 20, marginBottom: 10, flexWrap: 'wrap' }}>
        {rows.map((r, i) => (
          <div key={r.brand} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <svg width="32" height="10"><line x1="0" y1="5" x2="32" y2="5" stroke={colors[i]} strokeWidth="2.5" strokeDasharray={dash[i]} strokeLinecap="round" /></svg>
            <span style={{ fontSize: 13, fontWeight: 600 }}>{r.brand}</span><span style={{ fontSize: 12, color: 'var(--muted)' }}>(#{r.rank})</span>
          </div>
        ))}
      </div>
      <svg viewBox="0 0 900 170" width="100%" height="170" style={{ display: 'block' }}>
        {[10, 45, 80, 115, 145].map((y) => <line key={y} x1="55" y1={y} x2="880" y2={y} stroke="#f0f3f8" />)}
        {['5.0', '4.5', '4.0', '3.5', '3.0'].map((t, i) => <text key={t} x="4" y={14 + i * 35} fontSize="11" fill="#aab0c0">{t}</text>)}
        {paths.map((pts, i) => <polyline key={i} points={pts} fill="none" stroke={colors[i]} strokeWidth={i === 0 ? 2.5 : 2} strokeDasharray={dash[i]} strokeLinejoin="round" strokeLinecap="round" />)}
        {['Q3 2024', 'Q4 2024', 'Q1 2025', 'Q2 2025', 'Q1 2026', 'Q2 2026'].map((q, i) => <text key={q} x={68 + i * 150} y="162" fontSize="11" fill="#aab0c0">{q}</text>)}
      </svg>
    </div>
  );
}

function SectionLabel({ children }) {
  return <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '.6px', marginBottom: 16 }}>{children}</div>;
}

function stars(r) { const n = Math.round(Number(r)); return '★'.repeat(n) + '☆'.repeat(5 - n); }
function delta(r) {
  if (r.prev_rank == null) return <span style={{ color: '#aab0c0' }}>—</span>;
  const d = r.prev_rank - r.rank;
  if (d > 0) return <span style={{ color: '#1a7a3c', fontWeight: 600 }}>▲ {d}</span>;
  if (d < 0) return <span style={{ color: '#c0392b', fontWeight: 600 }}>▼ {Math.abs(d)}</span>;
  return <span style={{ color: '#aab0c0' }}>—</span>;
}

function downloadTableCSV(rows, cat, sub) {
  const csv = 'Rank,Brand,Rating,Reviews\n' + rows.map((r) => `${r.rank},${r.brand},${r.rating},${r.reviews}`).join('\n');
  triggerDownload(csv, `consumatics-${cat}-${sub}.csv`, 'text/csv');
}
function downloadBrandCSV(r) {
  const csv = 'Attribute,Score\n' + ATTRS.map((a) => `${a},${r.attr_means?.[a] ?? ''}`).join('\n') + `\nOverall,${r.rating}\nReviews,${r.reviews}\nRank,${r.rank}`;
  triggerDownload(csv, `${r.brand}-report.csv`, 'text/csv');
}
function triggerDownload(data, name, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name; a.click();
}

function printPDF(r, category, subcategory, related) {
  const bars = ATTRS.map((a) => {
    const v = Number(r.attr_means?.[a] || 0);
    return `<tr><td style="padding:6px 10px;color:#2a3550">${a}</td><td style="padding:6px 10px"><div style="height:9px;background:#e0e5ef;border-radius:5px;width:220px"><div style="height:9px;width:${Math.round(v / 5 * 100)}%;background:#e8941a;border-radius:5px"></div></div></td><td style="padding:6px 10px;font-weight:700;color:#0f1f45">${v.toFixed(2)} / 5.0</td></tr>`;
  }).join('');
  const artHtml = related.length
    ? related.map((p) => `<div style="margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid #e0e5ef"><div style="font-family:Georgia,serif;font-size:16px;font-weight:700;color:#0f1f45">${p.title}</div><div style="font-size:12px;color:#8a96b0;margin:3px 0">${p.category || ''}${p.subcategory ? ' · ' + p.subcategory : ''}</div><div style="font-size:13px;color:#2a3550;line-height:1.5">${p.excerpt || ''}</div></div>`).join('')
    : '<div style="font-size:13px;color:#8a96b0;font-style:italic">No tagged article currently linked.</div>';
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${r.brand} — CONSUMATICS Report</title><style>@page{margin:18mm}body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#1a2035;margin:0}h1,h2{font-family:Georgia,serif;color:#0f1f45;margin:0}table{border-collapse:collapse}</style></head><body>
    <div style="display:flex;align-items:center;gap:10px;border-bottom:2px solid #0f1f45;padding-bottom:12px;margin-bottom:18px"><div style="width:30px;height:30px;border-radius:7px;background:#e8941a;display:flex;align-items:center;justify-content:center;color:#fff;font-family:Georgia,serif;font-size:20px;font-weight:700">C</div><div><div style="font-family:Georgia,serif;font-size:18px;font-weight:700;color:#0f1f45">CONSUMATICS</div><div style="font-size:11px;color:#8a96b0">Independent Consumer Research · Brand Report</div></div></div>
    <h1 style="font-size:28px;margin-bottom:4px">${r.brand}</h1>
    <div style="font-size:14px;color:#6b7a99;margin-bottom:20px">${category}${subcategory !== 'All' ? ' · ' + subcategory : ' · Category Aggregate'}</div>
    <div style="display:flex;gap:14px;margin-bottom:24px">
      <div style="flex:1;border:1.5px solid #e0e5ef;border-radius:6px;padding:14px;text-align:center"><div style="font-size:24px;font-weight:700;color:#e8941a">${Number(r.rating).toFixed(2)}</div><div style="font-size:11px;color:#6b7a99">Rating</div></div>
      <div style="flex:1;border:1.5px solid #e0e5ef;border-radius:6px;padding:14px;text-align:center"><div style="font-size:24px;font-weight:700;color:#0f1f45">#${r.rank}</div><div style="font-size:11px;color:#6b7a99">Rank</div></div>
      <div style="flex:1;border:1.5px solid #e0e5ef;border-radius:6px;padding:14px;text-align:center"><div style="font-size:24px;font-weight:700;color:#0f1f45">${(r.reviews || 0).toLocaleString()}</div><div style="font-size:11px;color:#6b7a99">Reviews</div></div>
    </div>
    <h2 style="font-size:17px;margin-bottom:10px">Score Breakdown</h2><table style="margin-bottom:24px">${bars}</table>
    <h2 style="font-size:17px;margin-bottom:12px">Tagged Analysis Articles</h2>${artHtml}
    <div style="margin-top:28px;padding-top:12px;border-top:1px solid #e0e5ef;font-size:10px;color:#9aa4bc;text-align:center">© 2026 CONSUMATICS · Generated ${new Date().toLocaleDateString()} · consumatics.pk</div>
  </body></html>`;
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow.document;
  doc.open(); doc.write(html); doc.close();
  const fire = () => { try { iframe.contentWindow.focus(); iframe.contentWindow.print(); } catch (e) {} setTimeout(() => document.body.removeChild(iframe), 1500); };
  iframe.onload = fire; setTimeout(fire, 400);
}

const tab = (active) => ({ padding: '8px 18px', borderRadius: 4, cursor: 'pointer', fontSize: 14, border: `1.5px solid ${active ? 'var(--navy)' : 'var(--border)'}`, background: active ? 'var(--navy)' : '#fff', color: active ? '#fff' : '#3a4560' });
const pill = (active) => ({ padding: '6px 16px', borderRadius: 20, cursor: 'pointer', fontSize: 13, border: `1.5px solid ${active ? 'var(--navy)' : 'var(--border)'}`, background: active ? 'var(--navy)' : '#fff', color: active ? '#fff' : '#3a4560' });
const miniBtn = { padding: '8px 14px', borderRadius: 4, border: '1.5px solid var(--border)', background: '#fff', color: '#3a4560', fontSize: 13, cursor: 'pointer' };
