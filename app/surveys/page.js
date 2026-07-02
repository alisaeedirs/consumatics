'use client';
// Surveys page. Shows active surveys (public), gates "Take Survey" behind Google
// sign-in, renders the questionnaire, and submits to /api/responses. Attribute
// scoring happens server-side; the client just collects answers.
import { useEffect, useState } from 'react';
import { useSession, signIn } from 'next-auth/react';

export default function SurveysPage() {
  const { data: session } = useSession();
  const [surveys, setSurveys] = useState([]);
  const [openId, setOpenId] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [brand, setBrand] = useState('');
  const [done, setDone] = useState({});
  const [startedAt, setStartedAt] = useState(null);

  useEffect(() => {
    fetch('/api/surveys?status=active').then((r) => r.json()).then((d) => setSurveys(d.surveys || []));
  }, []);

  async function openSurvey(sv) {
    if (!session) { signIn('google'); return; }
    if (openId === sv.id) { setOpenId(null); return; }
    setOpenId(sv.id); setAnswers({}); setBrand(''); setStartedAt(Date.now());
    // In a full build, add GET /api/surveys/[id]/questions. Here we read from an
    // embedded list if present, else leave empty for the developer to wire.
    const res = await fetch(`/api/surveys/${sv.id}/questions`).catch(() => null);
    if (res && res.ok) { const d = await res.json(); setQuestions(d.questions || []); }
    else setQuestions(sv.questions || []);
  }

  async function submit(sv) {
    const durationSec = startedAt ? Math.round((Date.now() - startedAt) / 1000) : null;
    const res = await fetch('/api/responses', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ surveyId: sv.id, brand, answers, durationSec }),
    });
    if (res.ok) { setDone((d) => ({ ...d, [sv.id]: true })); setOpenId(null); }
    else { const e = await res.json(); alert(e.error || 'Submission failed'); }
  }

  return (
    <main style={{ maxWidth: 820, margin: '0 auto', padding: '36px 24px' }}>
      <h1 style={{ fontFamily: 'DM Serif Display, Georgia, serif', fontSize: 34, color: 'var(--navy)', margin: '0 0 8px' }}>Active Surveys</h1>
      <p style={{ fontSize: 15, color: 'var(--muted)', margin: '0 0 28px' }}>Shape the rankings by participating in our ongoing consumer surveys.</p>

      {!session && (
        <div style={{ background: '#fff', borderRadius: 8, padding: 36, textAlign: 'center', marginBottom: 24, border: '1.5px dashed var(--border)' }}>
          <div style={{ fontSize: 19, fontWeight: 600, color: 'var(--navy)', marginBottom: 8 }}>Sign in to participate</div>
          <div style={{ fontSize: 14, color: 'var(--muted)', marginBottom: 24 }}>Google sign-in ensures one response per person per survey.</div>
          <button onClick={() => signIn('google')} style={primaryBtn}>Sign in with Google</button>
        </div>
      )}

      {surveys.map((sv) => (
        <div key={sv.id} style={{ background: '#fff', borderRadius: 6, boxShadow: '0 1px 4px rgba(0,0,0,.07)', marginBottom: 16, overflow: 'hidden' }}>
          <div style={{ padding: '20px 24px', display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', gap: 8, marginBottom: 7 }}>
                <span style={badge('var(--navy)')}>{sv.category}</span>
                {sv.subcategory && <span style={badge('#555')}>{sv.subcategory}</span>}
              </div>
              <div style={{ fontSize: 17, fontWeight: 600, color: 'var(--text)' }}>{sv.title}</div>
              <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 5 }}>Closes: {sv.deadline || '—'}</div>
            </div>
            {done[sv.id]
              ? <span style={{ color: '#1a7a3c', fontWeight: 600, fontSize: 14 }}>✓ Submitted</span>
              : <button onClick={() => openSurvey(sv)} style={primaryBtn}>Take Survey</button>}
          </div>

          {openId === sv.id && (
            <div style={{ borderTop: '1px solid var(--border)', padding: 24, background: '#f8f9fb' }}>
              <label style={label}>Which brand are you rating?</label>
              <input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="e.g. Dawlance" style={input} />
              {questions.map((q) => (
                <div key={q.id} style={{ marginTop: 18 }}>
                  <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 8 }}>
                    {q.text} {q.attribute && <span style={{ fontSize: 11, color: 'var(--muted)' }}>({q.attribute})</span>}
                  </div>
                  {renderQuestion(q, answers[q.id], (v) => setAnswers((a) => ({ ...a, [q.id]: v })))}
                </div>
              ))}
              <div style={{ marginTop: 22 }}>
                <button onClick={() => submit(sv)} disabled={!brand} style={{ ...primaryBtn, opacity: brand ? 1 : 0.5 }}>Submit Response</button>
              </div>
            </div>
          )}
        </div>
      ))}
    </main>
  );
}

function renderQuestion(q, value, onChange) {
  if (q.qtype === 'likert5' || q.qtype === 'stars') {
    return (
      <div style={{ display: 'flex', gap: 10 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} onClick={() => onChange(n)} style={{
            width: 40, height: 40, borderRadius: 6, cursor: 'pointer',
            border: `1.5px solid ${value === n ? 'var(--amber)' : 'var(--border)'}`,
            background: value === n ? 'var(--amber)' : '#fff', color: value === n ? '#fff' : 'var(--text)',
          }}>{q.qtype === 'stars' ? '★' : n}</button>
        ))}
      </div>
    );
  }
  if (q.qtype === 'radio' || q.qtype === 'dropdown') {
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {(q.options || []).map((o) => (
          <button key={o} onClick={() => onChange(o)} style={{
            padding: '8px 16px', borderRadius: 4, cursor: 'pointer',
            border: `1.5px solid ${value === o ? 'var(--navy)' : 'var(--border)'}`,
            background: value === o ? 'var(--navy)' : '#fff', color: value === o ? '#fff' : 'var(--text)', fontSize: 14,
          }}>{o}</button>
        ))}
      </div>
    );
  }
  return <textarea value={value || ''} onChange={(e) => onChange(e.target.value)} rows={2} style={{ ...input, resize: 'vertical' }} />;
}

const primaryBtn = { padding: '10px 22px', borderRadius: 5, border: 'none', background: 'var(--amber)', color: '#fff', fontSize: 14, fontWeight: 600, cursor: 'pointer' };
const badge = (bg) => ({ background: bg, color: '#fff', fontSize: 12, fontWeight: 600, padding: '3px 10px', borderRadius: 3 });
const label = { display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '.6px', marginBottom: 7 };
const input = { width: '100%', padding: '11px 14px', border: '1.5px solid var(--border)', borderRadius: 4, fontSize: 15, outline: 'none', color: 'var(--text)' };
