'use client';
// Shared top navigation used on every public page. Mirrors the prototype's
// navy bar with the amber "C" lettermark, plus a live Google sign-in button.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession, signIn, signOut } from 'next-auth/react';

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/rankings', label: 'Rankings' },
  { href: '/surveys', label: 'Surveys' },
  { href: '/blog', label: 'Blog' },
];

export default function Nav() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role && session.user.role !== 'respondent';

  return (
    <nav style={{
      background: 'var(--navy)', height: 60, padding: '0 48px', position: 'sticky', top: 0, zIndex: 200,
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      boxShadow: '0 2px 12px rgba(0,0,0,.25)',
    }}>
      <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: 11, textDecoration: 'none' }}>
        <span style={{
          width: 34, height: 34, borderRadius: 8, background: 'var(--amber)', color: '#fff',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: 'Georgia, serif', fontSize: 21, fontWeight: 700,
        }}>C</span>
        <span style={{ fontFamily: 'Georgia, serif', fontSize: 21, color: '#fff', letterSpacing: '.5px' }}>CONSUMATICS</span>
      </Link>
      <div style={{ display: 'flex', gap: 28, alignItems: 'center' }}>
        {LINKS.map((l) => {
          const active = pathname === l.href;
          return (
            <Link key={l.href} href={l.href} style={{
              fontSize: 15, fontWeight: 500, textDecoration: 'none',
              color: active ? 'var(--amber)' : 'rgba(255,255,255,.8)',
            }}>{l.label}</Link>
          );
        })}
        {isAdmin && (
          <Link href="/admin" style={{ fontSize: 15, fontWeight: 500, color: 'rgba(255,255,255,.8)', textDecoration: 'none' }}>Admin</Link>
        )}
        {session ? (
          <button onClick={() => signOut()} style={btnStyle}>Sign out</button>
        ) : (
          <button onClick={() => signIn('google')} style={btnStyle}>Sign in</button>
        )}
      </div>
    </nav>
  );
}

const btnStyle = {
  padding: '7px 16px', borderRadius: 5, border: 'none', cursor: 'pointer',
  background: 'var(--amber)', color: '#fff', fontSize: 14, fontWeight: 600,
};
