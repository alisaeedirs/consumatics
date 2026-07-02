'use client';
// Wraps the app in a NextAuth SessionProvider so client components can call
// useSession(). Imported by app/layout.js.
import { SessionProvider } from 'next-auth/react';

export default function Providers({ children }) {
  return <SessionProvider>{children}</SessionProvider>;
}
