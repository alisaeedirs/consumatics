'use client';
// Single article view + comments. Comments require Google sign-in and are capped
// at 250 words (enforced client-side for UX and server-side in /api/comments).
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useSession, signIn } from 'next-auth/react';

export default function ArticlePage() {
  const { slug } = useParams();
  const { data: session } = useSession();
  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    fetch(`/api/blog/${slug}`).then((r) => r.json()).then((d) => setPost(d.post || null));
  }, [slug]);

  useEffect(() => {
    if (!post?.id) return;
    fetch(`/api/comments?postId=${post.id}`).then((r) => r.json()).then((d) => setComments(d.comments || []));
  }, [post?.id]);

  if (!post) return <main style={{ maxWidth: 720, margin: '0 auto', padding: '48px 24px' }}>Loading…</main>;

  const words = draft.trim() ? draft.trim().split(/\s+/).length : 0;
  const over = words > 250;

  async function submit() {
    if (!words || over) return;
    const res = await fetch('/api/comments', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postId: post.id, body: draft }),
    });
    if (res.ok) { const d = await res.json(); setComments((c) => [d.comment, ...c]); setDraft(''); }
    else { const e = await res.json(); alert(e.error); }
  }

  return (
    <main style={{ maxWidth: 720, margin: '0 auto', padding: '48px 24px' }}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        <span style={tag}>{post.category}</span>
        {post.subcategory && <span style={tag}>{post.subcategory}</span>}
        {(post.tags || []).map((t) => <span key={t} style={{ ...tag, background: '#fef3e2', color: '#b8740f' }}>{t}</span>)}
      </div>
      <h1 style={{ fontFamily: 'DM Serif Display, Georgia, serif', fontSize: 34, color: 'var(--navy)', margin: '0 0 10px', lineHeight: 1.25 }}>{post.title}</h1>
      <p style={{ fontSize: 13, color: '#aab0c0', margin: '0 0 24px' }}>
        {post.author ? `${post.author} · ` : ''}{fmtDate(post.published_at)} · {post.read_time || '5 min'} read
      </p>
      {post.image_url && <img src={post.image_url} alt="" style={{ width: '100%', borderRadius: 8, marginBottom: 24 }} />}
      <article style={{ fontSize: 16, lineHeight: 1.8, color: '#2a3550', whiteSpace: 'pre-wrap', textAlign: 'justify' }}>
        {post.content || post.excerpt}
      </article>

      {/* Comments */}
      <section style={{ marginTop: 48, borderTop: '1px solid var(--border)', paddingTop: 28 }}>
        <h2 style={{ fontSize: 18, color: 'var(--navy)', margin: '0 0 18px' }}>Comments ({comments.length})</h2>

        {session ? (
          <div style={{ marginBottom: 24 }}>
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} placeholder="Write your comment…"
              style={{ width: '100%', padding: '10px 14px', border: '1.5px solid var(--border)', borderRadius: 4, fontSize: 14, outline: 'none', resize: 'vertical' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
              <span style={{ fontSize: 12, color: over ? '#c0392b' : words > 220 ? '#e8941a' : 'var(--muted)' }}>{words} / 250 words</span>
              <button onClick={submit} disabled={!words || over} style={{ padding: '8px 20px', borderRadius: 4, border: 'none', background: 'var(--amber)', color: '#fff', fontWeight: 600, cursor: 'pointer', opacity: (!words || over) ? 0.5 : 1 }}>Post Comment</button>
            </div>
          </div>
        ) : (
          <div style={{ background: '#f8f9fb', border: '1.5px dashed var(--border)', borderRadius: 4, padding: 16, textAlign: 'center', marginBottom: 24 }}>
            <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 10 }}>Sign in to post a comment</div>
            <button onClick={() => signIn('google')} style={{ padding: '8px 20px', borderRadius: 4, border: '1.5px solid var(--border)', background: '#fff', fontWeight: 600, cursor: 'pointer' }}>Sign in with Google</button>
          </div>
        )}

        {comments.map((c) => (
          <div key={c.id} style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
            <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'var(--navy)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, flexShrink: 0 }}>
              {(c.author || '?')[0].toUpperCase()}
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{c.author} <span style={{ fontSize: 11, color: '#aab0c0', fontWeight: 400 }}>{fmtDate(c.created_at)}</span></div>
              <p style={{ fontSize: 14, color: '#3a4560', lineHeight: 1.6, margin: '4px 0 0' }}>{c.body}</p>
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}

const tag = { background: '#f0f3f8', color: 'var(--muted)', fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 3 };
function fmtDate(d) { return d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; }
