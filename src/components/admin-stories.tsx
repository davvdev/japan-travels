'use client';

import { AdminArchiveToggle, useShowArchives } from './admin-archives';
import { AdminContentLink } from './admin-content-link';
import { StoryActions } from './story-actions';
import type { AdminPostSummary } from '@/lib/content/admin-dal';
import { storyStatus } from '@/lib/content/story-status';

export function AdminStories({
  posts: allPosts,
}: {
  posts: (AdminPostSummary & { updatedLabel: string })[];
}) {
  const showArchives = useShowArchives();
  const posts = allPosts.filter((post) => showArchives || !post.archived_at);
  return (
    <>
      <div className="admin-page-actions">
        <span className="admin-page-count">
          {posts.length} {posts.length === 1 ? 'story' : 'stories'}
        </span>
        <AdminArchiveToggle />
        <AdminContentLink
          className="primary-button button-link"
          href="/admin/posts/new"
        >
          New story
        </AdminContentLink>
      </div>

      <section className="story-index" aria-labelledby="story-list-heading">
        {posts.length === 0 ? (
          <div className="empty-state empty-state--action">
            <p>
              {allPosts.length
                ? 'No current stories. Show archives to see archived stories.'
                : 'No stories yet. Start with a title; everything else can wait.'}
            </p>
            <AdminContentLink
              className="primary-button button-link"
              href="/admin/posts/new"
            >
              Create the first draft
            </AdminContentLink>
          </div>
        ) : (
          <div className="story-list">
            {posts.map((post) => (
              <article className="story-list-record" key={post.id}>
                <AdminContentLink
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
                    <span>Updated {post.updatedLabel}</span>
                  </div>
                </AdminContentLink>
                <StoryActions post={post} returnToList />
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
