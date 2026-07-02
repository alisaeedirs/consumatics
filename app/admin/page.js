'use client';
// Admin panel — role-gated. Mirrors the CONSUMATICS Admin prototype but wired to
// the live API. Sections shown depend on the signed-in user's role (ROLE_ACCESS).
// This implements the core flows; extend with the full prototype styling/sections.
import { useEffect, useState } from 'react';
import { useSession, signIn } from 'next-auth/react';

const ROLE_ACCESS = {
  super_admin: ['dashboard', 'home', 'rankings', 'surveys', 'blog'],
  category_manager: ['dashboard', 'surveys', 'blog'],
  data_analyst: ['dashboard', 'rankings'],
  content_editor: ['dashboard', 'home', 'blog'],
  viewer: ['dashboard'],
};
const NAV = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'home', label: 'Home Page' },
  { id: 'rankings', label: 'Rankings Engine' },
  { id: 'surveys', label: 'Surveys' },
  { id: 'blog', label: 'Blog' },
];

export default function AdminPage() {
  const { data: session, status } = useSession();
  const [page, setPage] = useState('dashboard');

  if (status === 'loading') return <Center>Loading…</Center>;
  if (!session) return <Center><button onClick={() => signIn('google')} style={primaryBtn}>Sign in to access admin</button></Center>;

  const role = session.user.role;
  const allowed = ROLE_ACCESS[role] || [];
  if (!allowed.length) return <Center>Your account ({session.user.email}) has no admin access.</Center>;

  return (
    <div style={{ display: 'flex', minHeight: 'calc(100vh - 60px)' }}>
      <aside style={{ width: 220, background: 'var(--navy)', padding: '18px 10px', flexShrink: 0 }}>
        <div style={{ padding: '6px 12px 14px', color: 'rgba(255,255,255,.5)', fontSize: 12 }}>
          {session.user.name}<br /><span style={{ color: 'var(--amber)', fontWeight: 600 }}>{role.replace('_', ' ')}</span>
        </div>
        {NAV.filter((n) => allowed.includes(n.id)).map((n) => (
          <div key={n.id} onClick={() => setPage(n.id)} style={{
            padding: '10px 12px', borderRadius: 5, cursor: 'pointer', marginBottom: 2, fontSize: 14,
            background: page === n.id ? 'rgba(232,148,26,.18)' : 'transparent',
            color: page === n.id ? 'var(--amber)' : 'rgba(255,255,255,.7)',
          }}>{n.label}</div>
        ))}
      </aside>
      <div style={{ flex: 1, padding: '28px', overflowY: 'auto' }}>
        {page === 'dashboard' && <Dashboard role={role} />}
        {page === 'rankings' && <RankingsEngine />}
        {page === 'surveys' && <SurveyManager />}
        {page === 'home' && <HomeEditor />}
        {page === 'blog' && <BlogManager />}
      </div>
    </div>
  );
}

// ── Dashboard: Taxonomy Manager (single source of truth) ──
function Dashboard() {
  const [tax, setTax] = useState([]);
  const [newCat, setNewCat] = useState('');
  const [subInputs, setSubInputs] = useState({});

  const load = () => fetch('/api/taxonomy').then((r) => r.json()).then((d) => setTax(d.categories || []));
  useEffect(() => { load(); }, []);

  async function addCat() {
    if (!newCat.trim()) return;
    await fetch('/api/taxonomy', { method: 'POST', headers: json, body: JSON.stringify({ type: 'category', name: newCat }) });
    setNewCat(''); load();
  }
  async function addSub(categoryId) {
    const name = (subInputs[categoryId] || '').trim();
    if (!name) return;
    await fetch('/api/taxonomy', { method: 'POST', headers: json, body: JSON.stringify({ type: 'subcategory', categoryId, name }) });
    setSubInputs((s) => ({ ...s, [categoryId]: '' })); load();
  }
  async function delSub(subcategoryId) {
    await fetch(`/api/taxonomy?subcategoryId=${subcategoryId}`, { method: 'DELETE' }); load();
  }
  async function delCat(categoryId) {
    if (!confirm('Delete category and all its sub-categories?')) return;
    await fetch(`/api/taxonomy?categoryId=${categoryId}`, { method: 'DELETE' }); load();
  }

  return (
    <div>
      <h1 style={h1}>Categories &amp; Sub-Categories</h1>
      <p style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 20 }}>Single source of truth — drives Surveys, Blog &amp; Rankings.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 14, marginBottom: 16 }}>
        {tax.map((c) => (
          <div key={c.id} style={card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <b style={{ color: 'var(--navy)' }}>{c.name} <span style={{ fontWeight: 400, color: 'var(--muted)', fontSize: 12 }}>· {c.subcategories.length} sub</span></b>
              <button onClick={() => delCat(c.id)} style={delBtn}>Delete</button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
              {c.subcategories.map((s) => (
                <span key={s.id} style={{ display: 'inline-flex', gap: 6, alignItems: 'center', padding: '4px 10px', borderRadius: 14, background: '#fff', border: '1.5px solid var(--border)', fontSize: 12 }}>
                  {s.name}<span onClick={() => delSub(s.id)} style={{ cursor: 'pointer', color: '#c0392b', fontWeight: 700 }}>×</span>
                </span>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input value={subInputs[c.id] || ''} onChange={(e) => setSubInputs((s) => ({ ...s, [c.id]: e.target.value }))} placeholder="New sub-category…" style={{ ...input, flex: 1, fontSize: 12 }} />
              <button onClick={() => addSub(c.id)} style={miniBtn}>Add</button>
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, maxWidth: 420 }}>
        <input value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="New category name…" style={{ ...input, flex: 1 }} />
        <button onClick={addCat} style={primaryBtn}>+ Add Category</button>
      </div>
    </div>
  );
}

// ── Rankings Engine: params + run button ──
function RankingsEngine() {
  const [status, setStatus] = useState('idle');
  const [result, setResult] = useState(null);

  async function run() {
    setStatus('running');
    const res = await fetch('/api/engine/run', { method: 'POST' });
    const d = await res.json();
    setResult(d); setStatus(res.ok ? 'done' : 'error');
  }

  return (
    <div>
      <h1 style={h1}>Rankings Engine</h1>
      <div style={card}>
        <p style={{ fontSize: 14, color: 'var(--muted)' }}>
          Recomputes per-sub-category weights and Bayesian-shrunk rankings from all valid responses.
          The nightly Vercel Cron runs this automatically; use the button for an on-demand rebuild.
        </p>
        <button onClick={run} disabled={status === 'running'} style={primaryBtn}>
          {status === 'running' ? '⚙ Running…' : '▶ Run Calculation Engine'}
        </button>
        {result && <pre style={{ marginTop: 16, background: '#f0f3f8', padding: 12, borderRadius: 5, fontSize: 12, overflowX: 'auto' }}>{JSON.stringify(result, null, 2)}</pre>}
      </div>

      {/* Two separate data sources → Cloudinary (raw file) → DB (parsed rows) */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 20 }}>
        <UploadCard
          title="Visitor Survey Responses"
          hint="CSV: brand, q<questionId> columns (1–5), optional overall, duration_sec"
          kind="responses"
        />
        <UploadCard
          title="Supplementary Data"
          hint="CSV: category, subcategory, brand, Quality, Value, Design, Service, Reliability, overall, n, quarter"
          kind="supplementary"
        />
      </div>
    </div>
  );
}

// ── CSV/Excel upload card → POST /api/upload (raw file to Cloudinary + rows to DB) ──
function UploadCard({ title, hint, kind }) {
  const [surveys, setSurveys] = useState([]);
  const [surveyId, setSurveyId] = useState('');
  const [state, setState] = useState({ status: 'idle', msg: '' });

  useEffect(() => {
    if (kind !== 'responses') return;
    fetch('/api/surveys').then((r) => r.json()).then((d) => setSurveys(d.surveys || []));
  }, [kind]);

  async function onFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setState({ status: 'uploading', msg: 'Uploading & parsing…' });
    const fd = new FormData();
    fd.append('file', file);
    fd.append('kind', kind);
    if (surveyId) fd.append('surveyId', surveyId);
    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    const d = await res.json();
    if (res.ok) setState({ status: 'done', msg: `Stored in Cloudinary · ${d.rows} rows read${d.inserted ? `, ${d.inserted} inserted` : ''}` });
    else setState({ status: 'error', msg: d.error || 'Upload failed' });
  }

  return (
    <div style={{ ...card, border: '2px dashed #c0c8d8', background: '#f8f9fb' }}>
      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--navy)', marginBottom: 4 }}>📊 {title}</div>
      <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 10 }}>{hint}</div>
      {kind === 'responses' && (
        <select value={surveyId} onChange={(e) => setSurveyId(e.target.value)} style={{ ...input, marginBottom: 10 }}>
          <option value="">Attach to survey…</option>
          {surveys.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
      )}
      <label style={{ ...miniBtn, display: 'inline-block' }}>
        ⬆ Upload CSV
        <input type="file" accept=".csv,.xlsx" onChange={onFile} style={{ display: 'none' }} />
      </label>
      {state.msg && <div style={{ fontSize: 12, marginTop: 10, color: state.status === 'error' ? '#c0392b' : '#1a7a3c' }}>{state.msg}</div>}
    </div>
  );
}

// ── Survey Manager: list + create with attribute-tagged questions ──
function SurveyManager() {
  const [surveys, setSurveys] = useState([]);
  const [tax, setTax] = useState([]);
  const [editing, setEditing] = useState(null);

  const load = () => fetch('/api/surveys').then((r) => r.json()).then((d) => setSurveys(d.surveys || []));
  useEffect(() => { load(); fetch('/api/taxonomy').then((r) => r.json()).then((d) => setTax(d.categories || [])); }, []);

  if (editing) return <SurveyEditor survey={editing} tax={tax} onDone={() => { setEditing(null); load(); }} />;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h1 style={h1}>Surveys</h1>
        <button onClick={() => setEditing({ questions: [] })} style={primaryBtn}>+ New Survey</button>
      </div>
      {surveys.map((s) => (
        <div key={s.id} style={{ ...card, display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600 }}>{s.title}</div>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>{s.category}{s.subcategory ? ` · ${s.subcategory}` : ''} · {s.quarter} · {s.status}</div>
          </div>
          <button onClick={() => setEditing(s)} style={miniBtn}>Edit</button>
        </div>
      ))}
      {!surveys.length && <p style={{ color: 'var(--muted)' }}>No surveys yet.</p>}
    </div>
  );
}

function SurveyEditor({ survey, tax, onDone }) {
  const [title, setTitle] = useState(survey.title || '');
  const [categoryId, setCategoryId] = useState(survey.category_id || tax[0]?.id || '');
  const [subcategoryId, setSubcategoryId] = useState(survey.subcategory_id || '');
  const [quarter, setQuarter] = useState(survey.quarter || 'Q3 2026');
  const [status, setStatus] = useState(survey.status || 'draft');
  const [questions, setQuestions] = useState(survey.questions || []);
  const [q, setQ] = useState({ text: '', qtype: 'likert5', attribute: 'Quality', options: '' });
  const subs = tax.find((c) => c.id === Number(categoryId))?.subcategories || [];
  const scored = q.qtype === 'likert5' || q.qtype === 'stars';

  function addQuestion() {
    if (!q.text.trim()) return;
    setQuestions((qs) => [...qs, { ...q, attribute: scored ? q.attribute : null, options: q.options ? q.options.split(',').map((x) => x.trim()) : [] }]);
    setQ({ text: '', qtype: 'likert5', attribute: 'Quality', options: '' });
  }
  async function save() {
    await fetch('/api/surveys', {
      method: 'POST', headers: json,
      body: JSON.stringify({ id: survey.id, title, categoryId: Number(categoryId), subcategoryId: subcategoryId ? Number(subcategoryId) : null, quarter, status, questions }),
    });
    onDone();
  }

  return (
    <div>
      <button onClick={onDone} style={{ ...miniBtn, marginBottom: 16 }}>← Back</button>
      <h1 style={h1}>{survey.id ? 'Edit Survey' : 'New Survey'}</h1>
      <div style={card}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 12 }}>
          <div><label style={label}>Title</label><input value={title} onChange={(e) => setTitle(e.target.value)} style={input} /></div>
          <div><label style={label}>Category</label>
            <select value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setSubcategoryId(''); }} style={input}>
              {tax.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div><label style={label}>Sub-Category</label>
            <select value={subcategoryId} onChange={(e) => setSubcategoryId(e.target.value)} style={input}>
              <option value="">— Select —</option>
              {subs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
          <div><label style={label}>Quarter</label><input value={quarter} onChange={(e) => setQuarter(e.target.value)} style={input} /></div>
          <div><label style={label}>Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} style={input}>
              <option value="draft">draft</option><option value="active">active</option><option value="closed">closed</option>
            </select>
          </div>
        </div>

        <b style={{ color: 'var(--navy)' }}>Questions</b>
        {questions.map((qq, i) => (
          <div key={i} style={{ border: '1.5px solid var(--border)', borderRadius: 6, padding: 12, margin: '8px 0', background: '#f8f9fb', display: 'flex', justifyContent: 'space-between' }}>
            <span>Q{i + 1}. {qq.text} <span style={{ fontSize: 11, color: 'var(--muted)' }}>[{qq.qtype}{qq.attribute ? ` · ${qq.attribute}` : ''}]</span></span>
            <span onClick={() => setQuestions((qs) => qs.filter((_, j) => j !== i))} style={{ cursor: 'pointer', color: '#c0392b' }}>×</span>
          </div>
        ))}

        <div style={{ border: '2px dashed var(--border)', borderRadius: 6, padding: 14, margin: '10px 0' }}>
          <input value={q.text} onChange={(e) => setQ({ ...q, text: e.target.value })} placeholder="Question text…" style={{ ...input, marginBottom: 8 }} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
            <select value={q.qtype} onChange={(e) => setQ({ ...q, qtype: e.target.value })} style={input}>
              <option value="radio">Radio</option><option value="checkbox">Checkbox</option>
              <option value="likert5">Likert 1-5</option><option value="stars">Rating Stars</option>
              <option value="dropdown">Dropdown</option><option value="short_text">Short Text</option>
              <option value="long_text">Long Text</option><option value="attention">Attention Check</option>
            </select>
            <select value={q.attribute} onChange={(e) => setQ({ ...q, attribute: e.target.value })} disabled={!scored} style={{ ...input, background: scored ? '#fff' : '#f0f3f8', color: scored ? 'var(--text)' : '#aab0c0' }}>
              {['Quality', 'Value', 'Design', 'Service', 'Reliability'].map((a) => <option key={a}>{a}</option>)}
            </select>
          </div>
          {!scored && <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 8 }}>Only Likert / Stars questions feed the engine (attribute N/A).</div>}
          <input value={q.options} onChange={(e) => setQ({ ...q, options: e.target.value })} placeholder="Options (comma separated — radio/checkbox/dropdown; put correct answer first for attention check)" style={{ ...input, marginBottom: 8 }} />
          <button onClick={addQuestion} style={miniBtn}>+ Add Question</button>
        </div>

        <button onClick={save} style={primaryBtn}>Save Survey</button>
      </div>
    </div>
  );
}

function Placeholder({ title, note }) {
  return <div><h1 style={h1}>{title}</h1><div style={card}><p style={{ color: 'var(--muted)', fontSize: 14 }}>{note}</p></div></div>;
}

// ── Home Editor: About / methodology tiles / custom sections / contact ──
function HomeEditor() {
  const [tab, setTab] = useState('about');
  const [content, setContent] = useState(null);
  const [saved, setSaved] = useState('');

  useEffect(() => { fetch('/api/site-content').then((r) => r.json()).then((d) => setContent(d.content || {})); }, []);
  if (!content) return <p>Loading…</p>;

  const about = content.about || { text: '' };
  const methodology = content.methodology || [];
  const custom = content.custom_sections || [];
  const contact = content.contact || { address: '', email: '', phone: '' };

  async function save(key, value) {
    setContent((c) => ({ ...c, [key]: value }));
    await fetch('/api/site-content', { method: 'POST', headers: json, body: JSON.stringify({ key, value }) });
    setSaved(key); setTimeout(() => setSaved(''), 2000);
  }

  const tabs = [['about', 'About Us'], ['methodology', 'Methodology'], ['custom_sections', 'Custom Sections'], ['contact', 'Contact']];
  return (
    <div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 20 }}>
        {tabs.map(([id, l]) => (
          <button key={id} onClick={() => setTab(id)} style={{ ...miniBtn, ...(tab === id ? { background: 'var(--navy)', color: '#fff', borderColor: 'var(--navy)' } : {}) }}>{l}</button>
        ))}
      </div>
      {saved && <div style={{ fontSize: 13, color: '#1a7a3c', marginBottom: 12 }}>✓ Saved “{saved.replace('_', ' ')}”</div>}

      {tab === 'about' && (
        <div style={card}>
          <label style={label}>About Us Body Text</label>
          <textarea defaultValue={about.text} onBlur={(e) => save('about', { text: e.target.value })} rows={6} style={{ ...input, lineHeight: 1.6 }} />
          <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 8 }}>Saves on blur. Team photo upload can attach to Cloudinary the same way as blog images.</p>
        </div>
      )}

      {tab === 'methodology' && (
        <MethodologyEditor tiles={methodology} onSave={(t) => save('methodology', t)} />
      )}

      {tab === 'custom_sections' && (
        <CustomSectionsEditor sections={custom} onSave={(s) => save('custom_sections', s)} />
      )}

      {tab === 'contact' && (
        <div style={card}>
          {[['address', 'Address'], ['email', 'Email'], ['phone', 'Phone']].map(([k, l]) => (
            <div key={k} style={{ marginBottom: 14 }}>
              <label style={label}>{l}</label>
              <input defaultValue={contact[k]} onBlur={(e) => save('contact', { ...contact, [k]: e.target.value })} style={input} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function MethodologyEditor({ tiles, onSave }) {
  const [list, setList] = useState(tiles);
  const upd = (i, field, v) => setList((l) => l.map((t, j) => (j === i ? { ...t, [field]: v } : t)));
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 14, marginBottom: 14 }}>
        {list.map((t, i) => (
          <div key={i} style={{ ...card, borderTop: '3px solid var(--amber)' }}>
            <input value={t.number} onChange={(e) => upd(i, 'number', e.target.value)} style={{ ...input, marginBottom: 8, width: 60 }} />
            <input value={t.title} onChange={(e) => upd(i, 'title', e.target.value)} placeholder="Title" style={{ ...input, marginBottom: 8 }} />
            <textarea value={t.shortDesc} onChange={(e) => upd(i, 'shortDesc', e.target.value)} rows={3} placeholder="Short description" style={input} />
            <button onClick={() => setList((l) => l.filter((_, j) => j !== i))} style={{ ...delBtn, marginTop: 8 }}>Remove</button>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={() => setList((l) => [...l, { number: `0${l.length + 1}`, title: '', shortDesc: '' }])} style={miniBtn}>+ Add Tile</button>
        <button onClick={() => onSave(list)} style={primaryBtn}>Save Methodology</button>
      </div>
    </div>
  );
}

function CustomSectionsEditor({ sections, onSave }) {
  const [list, setList] = useState(sections);
  const upd = (i, field, v) => setList((l) => l.map((s, j) => (j === i ? { ...s, [field]: v } : s)));
  return (
    <div>
      {list.map((s, i) => (
        <div key={i} style={{ ...card, marginBottom: 12 }}>
          <input value={s.title} onChange={(e) => upd(i, 'title', e.target.value)} placeholder="Section heading" style={{ ...input, marginBottom: 8 }} />
          <textarea value={s.body} onChange={(e) => upd(i, 'body', e.target.value)} rows={4} placeholder="Body text" style={input} />
          <button onClick={() => setList((l) => l.filter((_, j) => j !== i))} style={{ ...delBtn, marginTop: 8 }}>Delete Section</button>
        </div>
      ))}
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={() => setList((l) => [...l, { title: '', body: '' }])} style={miniBtn}>+ Add Section</button>
        <button onClick={() => onSave(list)} style={primaryBtn}>Save Sections</button>
      </div>
    </div>
  );
}

// ── Blog Manager: list + editor with Cloudinary image + taxonomy category/sub ──
function BlogManager() {
  const [posts, setPosts] = useState([]);
  const [tax, setTax] = useState([]);
  const [editing, setEditing] = useState(null);

  const load = () => fetch('/api/blog?status=published').then((r) => r.json()).then(async (d) => {
    const drafts = await fetch('/api/blog?status=draft').then((r) => r.json());
    setPosts([...(d.posts || []), ...(drafts.posts || [])]);
  });
  useEffect(() => { load(); fetch('/api/taxonomy').then((r) => r.json()).then((d) => setTax(d.categories || [])); }, []);

  if (editing) return <BlogEditor post={editing} tax={tax} onDone={() => { setEditing(null); load(); }} />;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h1 style={h1}>Blog</h1>
        <button onClick={() => setEditing({ tags: [], status: 'draft' })} style={primaryBtn}>+ New Post</button>
      </div>
      {posts.map((p) => (
        <div key={p.id} style={{ ...card, display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>{p.title} {p.featured && <span style={{ color: 'var(--amber)' }}>★</span>}</div>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>{p.category}{p.subcategory ? ` · ${p.subcategory}` : ''} · {p.status}</div>
          </div>
          <button onClick={() => setEditing(p)} style={miniBtn}>Edit</button>
        </div>
      ))}
      {!posts.length && <p style={{ color: 'var(--muted)' }}>No posts yet.</p>}
    </div>
  );
}

function BlogEditor({ post, tax, onDone }) {
  const [f, setF] = useState({
    id: post.id, title: post.title || '', categoryId: post.category_id || tax[0]?.id || '',
    subcategoryId: post.subcategory_id || '', tags: (post.tags || []).join(', '),
    excerpt: post.excerpt || '', content: post.content || '', readTime: post.read_time || '5 min',
    imageUrl: post.image_url || '', featured: !!post.featured, status: post.status || 'draft',
  });
  const [uploading, setUploading] = useState(false);
  const subs = tax.find((c) => c.id === Number(f.categoryId))?.subcategories || [];
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  async function uploadImage(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    // Unsigned Cloudinary upload straight from the browser.
    const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
    const preset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;
    const fd = new FormData();
    fd.append('file', file); fd.append('upload_preset', preset);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: 'POST', body: fd });
    const d = await res.json();
    if (d.secure_url) set('imageUrl', d.secure_url);
    setUploading(false);
  }

  async function save() {
    await fetch('/api/blog', {
      method: 'POST', headers: json,
      body: JSON.stringify({
        ...f, categoryId: Number(f.categoryId), subcategoryId: f.subcategoryId ? Number(f.subcategoryId) : null,
        tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean),
      }),
    });
    onDone();
  }

  return (
    <div>
      <button onClick={onDone} style={{ ...miniBtn, marginBottom: 16 }}>← Back</button>
      <h1 style={h1}>{post.id ? 'Edit Post' : 'New Post'}</h1>
      <div style={card}>
        <label style={label}>Title</label>
        <input value={f.title} onChange={(e) => set('title', e.target.value)} style={{ ...input, marginBottom: 14 }} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
          <div><label style={label}>Category</label>
            <select value={f.categoryId} onChange={(e) => { set('categoryId', e.target.value); set('subcategoryId', ''); }} style={input}>
              {tax.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div><label style={label}>Sub-Category (optional)</label>
            <select value={f.subcategoryId} onChange={(e) => set('subcategoryId', e.target.value)} style={input}>
              <option value="">— None —</option>
              {subs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
          <div><label style={label}>Tags (comma separated)</label><input value={f.tags} onChange={(e) => set('tags', e.target.value)} placeholder="Samsung, Rankings, 2026" style={input} /></div>
          <div><label style={label}>Read Time</label><input value={f.readTime} onChange={(e) => set('readTime', e.target.value)} style={input} /></div>
        </div>
        <label style={label}>Cover Image</label>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 14 }}>
          <label style={miniBtn}>{uploading ? 'Uploading…' : '📁 Upload Image'}<input type="file" accept="image/*" onChange={uploadImage} style={{ display: 'none' }} /></label>
          {f.imageUrl && <img src={f.imageUrl} alt="" style={{ height: 40, borderRadius: 4 }} />}
        </div>
        <label style={label}>Excerpt</label>
        <textarea value={f.excerpt} onChange={(e) => set('excerpt', e.target.value)} rows={2} style={{ ...input, marginBottom: 14 }} />
        <label style={label}>Full Content</label>
        <textarea value={f.content} onChange={(e) => set('content', e.target.value)} rows={10} style={{ ...input, marginBottom: 14, lineHeight: 1.65 }} />
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 18 }}>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}>
            <input type="checkbox" checked={f.featured} onChange={(e) => set('featured', e.target.checked)} /> Featured
          </label>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}>
            <input type="checkbox" checked={f.status === 'published'} onChange={(e) => set('status', e.target.checked ? 'published' : 'draft')} /> Published
          </label>
        </div>
        <button onClick={save} style={primaryBtn}>Save Post</button>
      </div>
    </div>
  );
}
function Center({ children }) {
  return <div style={{ minHeight: 'calc(100vh - 60px)', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>{children}</div>;
}

const json = { 'Content-Type': 'application/json' };
const h1 = { fontFamily: 'DM Serif Display, Georgia, serif', fontSize: 28, color: 'var(--navy)', margin: '0 0 16px' };
const card = { background: '#fff', borderRadius: 7, padding: 20, boxShadow: '0 1px 4px rgba(0,0,0,.06)' };
const input = { width: '100%', padding: '9px 12px', border: '1.5px solid var(--border)', borderRadius: 5, fontSize: 14, outline: 'none' };
const label = { display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '.5px', marginBottom: 6 };
const primaryBtn = { padding: '10px 22px', borderRadius: 5, border: 'none', background: 'var(--amber)', color: '#fff', fontSize: 14, fontWeight: 600, cursor: 'pointer' };
const miniBtn = { padding: '7px 14px', borderRadius: 5, border: '1.5px solid var(--border)', background: '#fff', color: 'var(--text)', fontSize: 13, cursor: 'pointer' };
const delBtn = { padding: '3px 9px', borderRadius: 4, border: '1.5px solid #fca5a5', background: '#fef2f2', color: '#c0392b', fontSize: 11, cursor: 'pointer' };
