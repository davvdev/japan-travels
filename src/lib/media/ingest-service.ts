import 'server-only';

import { suggestNearestJapaneseCity } from '@/lib/geocoding/japan-city-catalog';
import {
  assertDerivativeIsMetadataFree,
  processPhoto,
} from '@/lib/media/image-processor';
import { MAX_PHOTO_BYTES } from '@/lib/media/schemas';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import type { Tables } from '@/lib/supabase/database.types';

const ORIGINALS_BUCKET = 'media-originals';
const DISPLAY_BUCKET = 'media-display';

export class MediaIngestError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status = 400,
  ) {
    super(message);
  }
}

function publicJobResult(job: Tables<'media_ingests'>) {
  return {
    id: job.id,
    state: job.state,
    suggestedCity: job.suggested_city,
    suggestedRegion: job.suggested_region,
    suggestedCountryCode: job.suggested_country_code,
    suggestionSource: job.suggestion_source,
    capturedLocalAt: job.captured_local_at,
    detectedFormat: job.detected_format,
    width: job.width,
    height: job.height,
    hasGps: job.exact_latitude !== null && job.exact_longitude !== null,
    error: job.last_error_message,
  };
}

async function readOwnedJob(ingestId: string, administratorId: string) {
  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from('media_ingests')
    .select('*')
    .eq('id', ingestId)
    .eq('uploaded_by', administratorId)
    .maybeSingle();

  if (error) {
    throw new MediaIngestError(
      'job_read_failed',
      'The upload record could not be read.',
      500,
    );
  }

  if (!data) {
    throw new MediaIngestError(
      'job_not_found',
      'The upload record was not found.',
      404,
    );
  }

  return data;
}

async function finishOriginalCleanup(job: Tables<'media_ingests'>) {
  const admin = createAdminSupabaseClient();
  const { error: removalError } = await admin.storage
    .from(ORIGINALS_BUCKET)
    .remove([job.original_storage_path]);

  if (removalError) {
    throw new MediaIngestError(
      'original_cleanup_failed',
      'The private original is awaiting cleanup. Retry this item.',
      500,
    );
  }

  const completedAt = new Date().toISOString();
  const { data, error } = await admin
    .from('media_ingests')
    .update({
      state: 'ready',
      original_deleted_at: completedAt,
      processed_at: completedAt,
      last_error_code: null,
      last_error_message: null,
    })
    .eq('id', job.id)
    .eq('state', 'cleanup_pending')
    .select('*')
    .maybeSingle();

  if (error || !data) {
    throw new MediaIngestError(
      'cleanup_state_failed',
      'The original was removed, but its record needs another retry.',
      500,
    );
  }

  return publicJobResult(data);
}

async function markFailed(
  job: Tables<'media_ingests'>,
  error: MediaIngestError,
  derivativePaths: string[],
) {
  const admin = createAdminSupabaseClient();

  if (derivativePaths.length > 0) {
    await admin.storage.from(DISPLAY_BUCKET).remove(derivativePaths);
  }

  await admin
    .from('media_ingests')
    .update({
      state: 'failed',
      last_error_code: error.code,
      last_error_message: error.message,
      display_storage_path: null,
      thumbnail_storage_path: null,
    })
    .eq('id', job.id)
    .neq('state', 'cleanup_pending');
}

export async function processMediaIngest(
  ingestId: string,
  administratorId: string,
) {
  const initialJob = await readOwnedJob(ingestId, administratorId);

  if (initialJob.state === 'ready') {
    return publicJobResult(initialJob);
  }

  if (initialJob.state === 'cleanup_pending') {
    return finishOriginalCleanup(initialJob);
  }

  if (initialJob.state === 'processing') {
    throw new MediaIngestError(
      'already_processing',
      'This photo is already being processed.',
      409,
    );
  }

  const admin = createAdminSupabaseClient();
  const { data: job, error: claimError } = await admin
    .from('media_ingests')
    .update({
      state: 'processing',
      attempt_count: initialJob.attempt_count + 1,
      last_error_code: null,
      last_error_message: null,
    })
    .eq('id', initialJob.id)
    .eq('state', initialJob.state)
    .select('*')
    .maybeSingle();

  if (claimError || !job) {
    throw new MediaIngestError(
      'claim_failed',
      'This photo changed while processing began. Retry it.',
      409,
    );
  }

  const derivativePaths = [
    `${administratorId}/${job.id}/display.webp`,
    `${administratorId}/${job.id}/thumbnail.webp`,
  ];
  let cleanupCommitted = false;

  try {
    const { data: original, error: downloadError } = await admin.storage
      .from(ORIGINALS_BUCKET)
      .download(job.original_storage_path);

    if (downloadError || !original) {
      throw new MediaIngestError(
        'original_missing',
        'The temporary upload was not found. Upload this file again.',
      );
    }

    if (
      original.size !== job.size_bytes ||
      original.size < 1 ||
      original.size > MAX_PHOTO_BYTES
    ) {
      throw new MediaIngestError(
        'size_mismatch',
        'The uploaded file size did not match its authorization.',
      );
    }

    const result = await processPhoto(
      Buffer.from(await original.arrayBuffer()),
    );
    const suggestion =
      result.metadata.latitude !== null && result.metadata.longitude !== null
        ? suggestNearestJapaneseCity(
            result.metadata.latitude,
            result.metadata.longitude,
          )
        : null;
    const uploads = [
      admin.storage
        .from(DISPLAY_BUCKET)
        .upload(derivativePaths[0], result.display.buffer, {
          cacheControl: '31536000',
          contentType: 'image/webp',
          upsert: true,
        }),
      admin.storage
        .from(DISPLAY_BUCKET)
        .upload(derivativePaths[1], result.thumbnail.buffer, {
          cacheControl: '31536000',
          contentType: 'image/webp',
          upsert: true,
        }),
    ] as const;
    const [displayUpload, thumbnailUpload] = await Promise.all(uploads);

    if (displayUpload.error || thumbnailUpload.error) {
      throw new MediaIngestError(
        'derivative_upload_failed',
        'The optimized photo could not be stored. Retry this item.',
        500,
      );
    }

    const verifiedDownloads = await Promise.all(
      derivativePaths.map((path) =>
        admin.storage.from(DISPLAY_BUCKET).download(path),
      ),
    );

    if (verifiedDownloads.some(({ data, error }) => error || !data)) {
      throw new MediaIngestError(
        'derivative_verification_failed',
        'The optimized photo could not be verified. Retry this item.',
        500,
      );
    }

    await Promise.all(
      verifiedDownloads.map(async ({ data }) => {
        if (!data) {
          return;
        }

        await assertDerivativeIsMetadataFree(
          Buffer.from(await data.arrayBuffer()),
        );
      }),
    );

    const { data: cleanupJob, error: updateError } = await admin
      .from('media_ingests')
      .update({
        captured_at: result.metadata.capturedAt,
        captured_local_at: result.metadata.capturedLocalAt,
        capture_timezone: result.metadata.captureTimezone,
        checksum_sha256: result.checksumSha256,
        detected_format: result.detectedFormat,
        display_storage_path: derivativePaths[0],
        exact_latitude: result.metadata.latitude,
        exact_longitude: result.metadata.longitude,
        height: result.display.info.height,
        state: 'cleanup_pending',
        suggested_city: suggestion?.name ?? null,
        suggested_country_code: suggestion?.countryCode ?? null,
        suggested_region: suggestion?.region ?? null,
        suggestion_distance_km: suggestion?.distanceKm ?? null,
        suggestion_source: suggestion?.source ?? 'none',
        thumbnail_storage_path: derivativePaths[1],
        width: result.display.info.width,
      })
      .eq('id', job.id)
      .eq('state', 'processing')
      .select('*')
      .maybeSingle();

    if (updateError || !cleanupJob) {
      throw new MediaIngestError(
        'metadata_save_failed',
        'The processed photo could not be recorded. Retry this item.',
        500,
      );
    }

    cleanupCommitted = true;
    return await finishOriginalCleanup(cleanupJob);
  } catch (cause) {
    const ingestError =
      cause instanceof MediaIngestError
        ? cause
        : new MediaIngestError(
            'processing_failed',
            'This photo could not be processed. Check its format and retry.',
          );

    if (cleanupCommitted) {
      throw ingestError;
    }

    await markFailed(job, ingestError, derivativePaths);
    throw ingestError;
  }
}

export async function deleteMediaIngest(
  ingestId: string,
  administratorId: string,
) {
  const job = await readOwnedJob(ingestId, administratorId);

  if (job.attached_media_id) {
    throw new MediaIngestError(
      'intake_in_use',
      'Remove this photo from its story before deleting the intake item.',
      409,
    );
  }

  const admin = createAdminSupabaseClient();
  const displayPaths = [
    job.display_storage_path,
    job.thumbnail_storage_path,
  ].filter((path): path is string => Boolean(path));
  const removals = [
    admin.storage.from(ORIGINALS_BUCKET).remove([job.original_storage_path]),
  ];

  if (displayPaths.length > 0) {
    removals.push(admin.storage.from(DISPLAY_BUCKET).remove(displayPaths));
  }

  const results = await Promise.all(removals);

  if (results.some(({ error }) => error)) {
    throw new MediaIngestError(
      'asset_delete_failed',
      'The private photo files could not all be removed.',
      500,
    );
  }

  const { error } = await admin
    .from('media_ingests')
    .delete()
    .eq('id', job.id)
    .eq('uploaded_by', administratorId);

  if (error) {
    throw new MediaIngestError(
      'job_delete_failed',
      'The photo record could not be removed.',
      500,
    );
  }
}
