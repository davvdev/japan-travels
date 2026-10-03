import { MediaIngestUploader } from '@/components/media-ingest-uploader';
import {
  removeMediaIngest,
  retryMediaIngest,
} from '@/app/admin/posts/photo-actions';
import { requireAdmin } from '@/lib/auth/dal';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { getSupabasePublicConfig } from '@/lib/supabase/config';

export async function StoryPhotoUploads({ postId }: { postId: string }) {
  const administrator = await requireAdmin();
  const admin = createAdminSupabaseClient();
  const { data: jobs, error } = await admin
    .from('media_ingests')
    .select('id, original_filename, state, last_error_message')
    .eq('uploaded_by', administrator.id)
    .is('attached_media_id', null)
    .neq('state', 'ready')
    .order('created_at', { ascending: false });
  if (error) throw new Error('Could not load photo processing records.');
  const config = getSupabasePublicConfig();
  return (
    <>
      <MediaIngestUploader
        supabaseUrl={config.url}
        publishableKey={config.publishableKey}
      />
      {jobs.length ? (
        <details className="photo-processing-ledger">
          <summary>Processing / needs attention ({jobs.length})</summary>
          <div className="media-card-grid">
            {jobs.map((job) => (
              <article className="media-card" key={job.id}>
                <div className="media-card-body">
                  <h3>{job.original_filename}</h3>
                  <span className={`status-tag status-tag--${job.state}`}>
                    {job.state.replaceAll('_', ' ')}
                  </span>
                  {job.last_error_message ? (
                    <p className="field-error">{job.last_error_message}</p>
                  ) : null}
                  <div className="media-card-actions">
                    {job.state === 'failed' ||
                    job.state === 'cleanup_pending' ? (
                      <form action={retryMediaIngest}>
                        <input type="hidden" name="postId" value={postId} />
                        <input type="hidden" name="ingestId" value={job.id} />
                        <button className="text-button" type="submit">
                          Retry
                        </button>
                      </form>
                    ) : null}
                    <form action={removeMediaIngest}>
                      <input type="hidden" name="postId" value={postId} />
                      <input type="hidden" name="ingestId" value={job.id} />
                      <button
                        className="text-button text-button--danger"
                        type="submit"
                      >
                        Remove
                      </button>
                    </form>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </details>
      ) : null}
    </>
  );
}
