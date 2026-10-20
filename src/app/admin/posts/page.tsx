import Link from 'next/link';

import { requireAdmin } from '@/lib/auth/dal';
import { listAdminPosts } from '@/lib/content/admin-dal';
import { StoryActions } from '@/components/story-actions';
import { storyStatus } from '@/lib/content/story-status';

const resultMessages: Record<string, string> = {
  archived: 'The story was moved into the archive.',
  unarchived: 'The story was restored as a draft.',
  deleted:
    'The story was permanently deleted. Its uploaded photos remain available to reuse.',
  'published-first':
    'The story is published. Its one-time publication event was created.',
  'published-again':
    'The story is published again. No second publication event was created.',
};

function formatUpdated(value: string) {
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export default async function PostsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const [allPosts, parameters] = await Promise.all([
    listAdminPosts(),
    searchParams,
  ]);
  const showArchives = parameters.archives === '1';
  const posts = allPosts.filter((post) => showArchives || !post.archived_at);
  const result =
    typeof parameters.result === 'string' ? parameters.result : null;

  return (
    <main className="admin-shell content-admin-shell">
      <header className="admin-page-heading">
        <h1 id="story-list-heading">Stories</h1>
      </header>
      {result && resultMessages[result] ? (
        <p className="notice notice--success" role="status">
          {resultMessages[result]}
        </p>
      ) : null}
      <div className="admin-page-actions">
        <span className="admin-page-count">
          {posts.length} {posts.length === 1 ? 'story' : 'stories'}
        </span>
        <Link
          className="secondary-button button-link"
          href={showArchives ? '/admin/posts' : '/admin/posts?archives=1'}
        >
          {showArchives ? 'Hide archives' : 'Show archives'}
        </Link>
        <Link className="primary-button button-link" href="/admin/posts/new">
          New story
        </Link>
      </div>

      <section className="story-index" aria-labelledby="story-list-heading">
        {posts.length === 0 ? (
          <div className="empty-state empty-state--action">
            <p>
              {allPosts.length
                ? 'No current stories. Show archives to see archived stories.'
                : 'No stories yet. Start with a title; everything else can wait.'}
            </p>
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
              <article className="story-list-record" key={post.id}>
                <Link
                  className="story-list-item"
                  href={`/admin/posts/${post.id}`}
                >
                  <div>
                    <span
                      className={`status-tag status-tag--${storyStatus(post)}`}
                    >
                      {storyStatus(post)}
                    </span>
                    <h2>{post.title}</h2>
                    <p>{post.summary || 'No summary yet.'}</p>
                  </div>
                  <div className="story-list-meta">
                    <span>/{post.slug}</span>
                    <span>Updated {formatUpdated(post.updated_at)}</span>
                  </div>
                </Link>
                <StoryActions post={post} returnToList />
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
