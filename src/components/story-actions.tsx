import {
  archivePostAction,
  deletePostAction,
  publishPostAction,
  unarchivePostAction,
} from '@/app/admin/posts/actions';
import { AdminContentLink } from './admin-content-link';
import type { AdminPostSummary } from '@/lib/content/admin-dal';
import { storyStatus } from '@/lib/content/story-status';
import { ConfirmDeleteForm } from './confirm-delete-form';

export function StoryActions({
  post,
  returnToList = false,
}: {
  post: AdminPostSummary;
  returnToList?: boolean;
}) {
  const status = storyStatus(post);
  const fields = (
    <>
      <input type="hidden" name="postId" value={post.id} />
      {returnToList ? (
        <input type="hidden" name="returnTo" value="list" />
      ) : null}
    </>
  );
  return (
    <div className="story-actions">
      {returnToList ? (
        <AdminContentLink
          className="secondary-button button-link"
          href={`/admin/posts/${post.id}/preview`}
        >
          Preview
        </AdminContentLink>
      ) : null}
      {status === 'archived' ? (
        <form action={unarchivePostAction}>
          {fields}
          <button className="secondary-button" type="submit">
            Unarchive
          </button>
        </form>
      ) : (
        <>
          {status === 'draft' ? (
            <form action={publishPostAction}>
              {fields}
              <button className="primary-button" type="submit">
                Publish
              </button>
            </form>
          ) : null}
          <form action={archivePostAction}>
            {fields}
            <button className="secondary-button" type="submit">
              Archive
            </button>
          </form>
        </>
      )}
      {status !== 'published' ? (
        <ConfirmDeleteForm
          action={deletePostAction}
          field="postId"
          id={post.id}
          label="Delete"
          message={`Permanently delete "${post.title}" and its sections? This cannot be undone. Uploaded photos will remain available for reuse.`}
        />
      ) : null}
    </div>
  );
}
