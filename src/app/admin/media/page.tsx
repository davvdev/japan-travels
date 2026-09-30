import Image from 'next/image';
import Link from 'next/link';

import {
  correctMediaCity,
  removeMediaIngest,
  retryMediaIngest,
} from '@/app/admin/media/actions';
import { MediaIngestUploader } from '@/components/media-ingest-uploader';
import { requireAdmin } from '@/lib/auth/dal';
import { japanCityCatalog } from '@/lib/geocoding/japan-city-catalog';
import { describeLocationReview } from '@/lib/media/location-status';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { getSupabasePublicConfig } from '@/lib/supabase/config';

type MediaPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const resultMessages: Record<string, string> = {
  'city-failed': 'The city correction could not be saved.',
  'city-updated': 'The city suggestion was corrected.',
  deleted: 'The intake record and all of its private files were removed.',
  'delete-failed': 'The photo could not be completely removed.',
  'invalid-city': 'Enter a city and a two-letter country code.',
  'invalid-item': 'That upload record could not be found.',
  limited:
    'Photo processing is temporarily limited. Please wait and try again.',
  processed: 'The photo is processed and its temporary original is gone.',
  'retry-failed': 'The retry did not complete. Its error remains below.',
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export default async function MediaPage({ searchParams }: MediaPageProps) {
  await requireAdmin();
  const admin = createAdminSupabaseClient();
  const { data: jobs, error } = await admin
    .from('media_ingests')
    .select(
      'id, original_filename, state, created_at, captured_local_at, exact_latitude, exact_longitude, suggested_city, suggested_region, suggested_country_code, suggestion_source, width, height, last_error_message',
    )
    .is('attached_media_id', null)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error('Could not load private photo intake records.');
  }

  const config = getSupabasePublicConfig();
  const parameters = await searchParams;
  const result =
    typeof parameters.result === 'string' ? parameters.result : null;

  return (
    <main className="admin-shell media-admin-shell">
      <header className="admin-header admin-header--compact">
        <div>
          <p className="eyebrow">Private workspace / Photos</p>
          <h1>Photo intake</h1>
          <p>
            Private processing before any place or journal entry is published.
          </p>
        </div>
        <nav aria-label="Administrator navigation">
          <Link href="/admin">Admin home</Link>
          <Link href="/admin/posts">Stories</Link>
          <Link href="/">View journal</Link>
        </nav>
      </header>

      {result ? (
        <p
          className={`notice ${['city-updated', 'deleted', 'processed'].includes(result) ? 'notice--success' : 'notice--error'}`}
          role="status"
        >
          {resultMessages[result] ?? 'The photo intake was updated.'}
        </p>
      ) : null}

      <MediaIngestUploader
        supabaseUrl={config.url}
        publishableKey={config.publishableKey}
      />

      <section className="media-library" aria-labelledby="intake-heading">
        <div className="section-heading section-heading--small">
          <div>
            <p className="eyebrow">Processing ledger</p>
            <h2 id="intake-heading">Private intake items</h2>
          </div>
          <p>{jobs.length} unattached</p>
        </div>

        {jobs.length === 0 ? (
          <p className="empty-state">
            No photos yet. Choose a small test batch above.
          </p>
        ) : (
          <div className="media-card-grid">
            {jobs.map((job) => (
              <article className="media-card" key={job.id}>
                {job.state === 'ready' ? (
                  <Image
                    src={`/api/admin/media/${job.id}/preview?size=thumbnail`}
                    alt=""
                    width={560}
                    height={560}
                    sizes="(max-width: 700px) 100vw, 280px"
                    unoptimized
                  />
                ) : (
                  <div className="media-card-placeholder" aria-hidden="true">
                    <span>{job.state.replace('_', ' ')}</span>
                  </div>
                )}
                <div className="media-card-body">
                  <div className="media-card-heading">
                    <div>
                      <h3>{job.original_filename}</h3>
                      <p>
                        {job.captured_local_at
                          ? `Captured ${job.captured_local_at.replace('T', ' ')}`
                          : `Added ${formatDate(job.created_at)}`}
                      </p>
                    </div>
                    <span className={`status-tag status-tag--${job.state}`}>
                      {job.state.replace('_', ' ')}
                    </span>
                  </div>

                  {job.last_error_message ? (
                    <p className="field-error">{job.last_error_message}</p>
                  ) : null}

                  {job.state === 'ready' ? (
                    <form className="city-correction" action={correctMediaCity}>
                      <input type="hidden" name="ingestId" value={job.id} />
                      <label>
                        City
                        <input
                          name="city"
                          list="japan-city-options"
                          required
                          defaultValue={job.suggested_city ?? ''}
                          placeholder="Nara"
                        />
                      </label>
                      <label>
                        Region / prefecture
                        <input
                          name="region"
                          defaultValue={job.suggested_region ?? ''}
                          placeholder="Nara"
                        />
                      </label>
                      <label>
                        Country
                        <input
                          name="countryCode"
                          required
                          pattern="[A-Za-z]{2}"
                          maxLength={2}
                          defaultValue={job.suggested_country_code ?? ''}
                          placeholder="JP"
                        />
                      </label>
                      <button className="text-button" type="submit">
                        Save location
                      </button>
                      <small>
                        {describeLocationReview({
                          hasGps:
                            job.exact_latitude !== null &&
                            job.exact_longitude !== null,
                          source: job.suggestion_source,
                        })}
                      </small>
                    </form>
                  ) : null}

                  <div className="media-card-actions">
                    {job.state === 'failed' ||
                    job.state === 'cleanup_pending' ? (
                      <form action={retryMediaIngest}>
                        <input type="hidden" name="ingestId" value={job.id} />
                        <button className="text-button" type="submit">
                          Retry
                        </button>
                      </form>
                    ) : null}
                    <form action={removeMediaIngest}>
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
        )}
      </section>

      <datalist id="japan-city-options">
        {japanCityCatalog.map((city) => (
          <option key={`${city.name}-${city.region}`} value={city.name}>
            {city.region}, Japan
          </option>
        ))}
      </datalist>
    </main>
  );
}
