// NextAuth configuration — Google sign-in, with role loaded from Postgres.
// On first sign-in a user row is created; emails in SUPERADMIN_EMAILS get super_admin.
import GoogleProvider from 'next-auth/providers/google';
import { sql } from './db';

export const authOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
  ],
  secret: process.env.NEXTAUTH_SECRET,
  callbacks: {
    async signIn({ user }) {
      const superAdmins = (process.env.SUPERADMIN_EMAILS || '')
        .split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
      const role = superAdmins.includes((user.email || '').toLowerCase())
        ? 'super_admin' : 'respondent';
      await sql`
        INSERT INTO users (email, name, image, role)
        VALUES (${user.email}, ${user.name}, ${user.image}, ${role})
        ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, image = EXCLUDED.image;
      `;
      return true;
    },
    async session({ session }) {
      const { rows } = await sql`SELECT id, role FROM users WHERE email = ${session.user.email};`;
      if (rows[0]) {
        session.user.id = rows[0].id;
        session.user.role = rows[0].role;
      }
      return session;
    },
  },
};

// Role gate for API routes. Usage: requireRole(session, ['super_admin','data_analyst'])
export function hasRole(session, allowed) {
  return !!session?.user?.role && allowed.includes(session.user.role);
}

// Which sections each role may access (mirrors the admin UI).
export const ROLE_ACCESS = {
  super_admin:      ['dashboard', 'home', 'rankings', 'surveys', 'blog', 'users'],
  category_manager: ['dashboard', 'surveys', 'blog'],
  data_analyst:     ['dashboard', 'rankings'],
  content_editor:   ['dashboard', 'home', 'blog'],
  viewer:           ['dashboard'],
  respondent:       [],
};
