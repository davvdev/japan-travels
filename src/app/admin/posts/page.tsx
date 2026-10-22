import { AdminStories } from '@/components/admin-stories';

import { requireAdmin } from '@/lib/auth/dal';
import { listAdminPosts } from '@/lib/content/admin-dal';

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

const updatedFormatter = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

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
      <AdminStories
        posts={allPosts.map((post) => ({
          ...post,
          updatedLabel: updatedFormatter.format(new Date(post.updated_at)),
        }))}
      />
    </main>
  );
}
