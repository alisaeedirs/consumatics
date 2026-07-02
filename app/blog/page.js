// Blog listing. Server component: fetches published posts and renders the
// prototype's filter + featured + tile grid. Category/sub-category come from
// each post; filtering is done client-side in BlogFilter.
import BlogGrid from './BlogGrid';

async function getPosts() {
  try {
    const base = process.env.NEXTAUTH_URL || 'http://localhost:3000';
    const res = await fetch(`${base}/api/blog?status=published`, { cache: 'no-store' });
    const { posts } = await res.json();
    return posts || [];
  } catch {
    return [];
  }
}

export default async function BlogPage() {
  const posts = await getPosts();
  return (
    <main style={{ maxWidth: 1060, margin: '0 auto', padding: '36px 24px' }}>
      <h1 style={{ fontFamily: 'DM Serif Display, Georgia, serif', fontSize: 34, color: 'var(--navy)', margin: '0 0 22px' }}>
        Research &amp; Insights
      </h1>
      <BlogGrid posts={posts} />
    </main>
  );
}
