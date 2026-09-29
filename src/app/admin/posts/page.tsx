import Link from 'next/link';

import { requireAdmin } from '@/lib/auth/dal';
import { listAdminPosts } from '@/lib/content/admin-dal';

function formatUpdated(value: string) {
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export default async function PostsPage() {
  await requireAdmin();
  const posts = await listAdminPosts();

  return (
    <main className="admin-shell content-admin-shell">
      <header className="admin-header admin-header--compact">
        <div>
          <p className="eyebrow">Phase 3 · publishing</p>
          <h1>Stories</h1>
          <p>Draft, preview, and publish photo-led journeys by place.</p>
        </div>
        <nav aria-label="Administrator navigation">
          <Link href="/admin">Admin home</Link>
          <Link href="/admin/places">Places</Link>
          <Link className="nav-action" href="/admin/posts/new">
            New story
          </Link>
        </nav>
      </header>

      <section className="story-index" aria-labelledby="story-list-heading">
        <div className="section-heading section-heading--small">
          <div>
            <p className="eyebrow">Publishing desk</p>
            <h2 id="story-list-heading">All stories</h2>
          </div>
          <p>{posts.length} total</p>
        </div>

        {posts.length === 0 ? (
          <div className="empty-state empty-state--action">
            <p>No stories yet. Start with a title; everything else can wait.</p>
            <Link
              className="primary-button button-link"
              href="/admin/posts/new"
            >
              Create the first draft
            </Link>
          </div>
        ) : (
          <div className="story-list">
            {posts.map((post) => (
              <Link
                className="story-list-item"
                href={`/admin/posts/${post.id}`}
                key={post.id}
              >
                <div>
                  <span className={`status-tag status-tag--${post.state}`}>
                    {post.state}
                  </span>
                  <h2>{post.title}</h2>
                  <p>{post.summary || 'No summary yet.'}</p>
                </div>
                <div className="story-list-meta">
                  <span>/{post.slug}</span>
                  <span>Updated {formatUpdated(post.updated_at)}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
