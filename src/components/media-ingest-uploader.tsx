'use client';

import { createClient } from '@supabase/supabase-js';
import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import {
  MAX_PHOTO_BYTES,
  normalizePhotoMimeType,
  supportedPhotoTypes,
} from '@/lib/media/schemas';

type UploadStage =
  'waiting' | 'authorizing' | 'uploading' | 'processing' | 'ready' | 'failed';

type UploadItem = {
  clientId: string;
  file: File;
  stage: UploadStage;
  progress: number;
  ingestId?: string;
  error?: string;
  location?: string;
  blocked?: boolean;
};

type MediaIngestUploaderProps = {
  supabaseUrl: string;
  publishableKey: string;
};

const stageLabels: Record<UploadStage, string> = {
  waiting: 'Waiting',
  authorizing: 'Securing upload',
  uploading: 'Uploading privately',
  processing: 'Reading metadata and optimizing',
  ready: 'Ready for a future post',
  failed: 'Needs attention',
};

async function readError(response: Response) {
  const body = (await response.json().catch(() => null)) as {
    error?: string;
  } | null;

  return body?.error ?? 'The request did not complete.';
}

export function MediaIngestUploader({
  supabaseUrl,
  publishableKey,
}: MediaIngestUploaderProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<UploadItem[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const storageClient = useMemo(
    () =>
      createClient(supabaseUrl, publishableKey, {
        auth: {
          autoRefreshToken: false,
          detectSessionInUrl: false,
          persistSession: false,
        },
      }),
    [publishableKey, supabaseUrl],
  );

  function updateItem(clientId: string, update: Partial<UploadItem>) {
    setItems((current) =>
      current.map((item) =>
        item.clientId === clientId ? { ...item, ...update } : item,
      ),
    );
  }

  function chooseFiles(files: FileList | null) {
    if (!files) {
      return;
    }

    const nextItems = Array.from(files).map<UploadItem>((file) => {
      const mimeType = normalizePhotoMimeType(file.name, file.type);
      const validationError = !mimeType
        ? 'Use JPEG, PNG, WebP, AVIF, HEIC, or HEIF.'
        : file.size > MAX_PHOTO_BYTES
          ? 'This photo is larger than 30 MB.'
          : file.size < 1
            ? 'This photo is empty.'
            : undefined;

      return {
        clientId: crypto.randomUUID(),
        file,
        stage: validationError ? 'failed' : 'waiting',
        progress: validationError ? 0 : 5,
        error: validationError,
        blocked: Boolean(validationError),
      };
    });

    setItems((current) => [...current, ...nextItems]);

    if (inputRef.current) {
      inputRef.current.value = '';
    }
  }

  async function processItem(item: UploadItem) {
    const mimeType = normalizePhotoMimeType(item.file.name, item.file.type);

    if (!mimeType || item.error) {
      return;
    }

    let ingestId: string | undefined;

    try {
      updateItem(item.clientId, {
        stage: 'authorizing',
        progress: 15,
        error: undefined,
        blocked: false,
      });
      const authorizationResponse = await fetch('/api/admin/media/uploads', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: item.file.name,
          mimeType,
          size: item.file.size,
        }),
      });

      if (!authorizationResponse.ok) {
        throw new Error(await readError(authorizationResponse));
      }

      const authorization = (await authorizationResponse.json()) as {
        ingestId: string;
        path: string;
        token: string;
      };
      ingestId = authorization.ingestId;
      updateItem(item.clientId, {
        ingestId,
        stage: 'uploading',
        progress: 40,
      });
      const { error: uploadError } = await storageClient.storage
        .from('media-originals')
        .uploadToSignedUrl(authorization.path, authorization.token, item.file, {
          contentType: mimeType,
        });

      if (uploadError) {
        await fetch(`/api/admin/media/${ingestId}`, {
          method: 'DELETE',
          credentials: 'same-origin',
        });
        ingestId = undefined;
        throw new Error('The private file upload failed. Try it again.');
      }

      updateItem(item.clientId, {
        stage: 'processing',
        progress: 75,
      });
      const processingResponse = await fetch(
        `/api/admin/media/${authorization.ingestId}/process`,
        { method: 'POST', credentials: 'same-origin' },
      );

      if (!processingResponse.ok) {
        throw new Error(await readError(processingResponse));
      }

      const result = (await processingResponse.json()) as {
        suggestedCity: string | null;
        suggestedRegion: string | null;
      };
      const location = [result.suggestedCity, result.suggestedRegion]
        .filter(Boolean)
        .join(', ');
      updateItem(item.clientId, {
        stage: 'ready',
        progress: 100,
        location: location || 'Choose a city below',
      });
      router.refresh();
    } catch (cause) {
      updateItem(item.clientId, {
        ingestId,
        stage: 'failed',
        error:
          cause instanceof Error
            ? cause.message
            : 'This photo could not be processed.',
        blocked: false,
      });

      if (ingestId) {
        router.refresh();
      }
    }
  }

  async function uploadWaitingItems() {
    setIsRunning(true);

    for (const item of items) {
      if (item.stage === 'waiting') {
        await processItem(item);
      }
    }

    setIsRunning(false);
  }

  async function retryItem(item: UploadItem) {
    setIsRunning(true);

    if (item.ingestId) {
      try {
        updateItem(item.clientId, {
          stage: 'processing',
          progress: 75,
          error: undefined,
        });
        const response = await fetch(
          `/api/admin/media/${item.ingestId}/process`,
          { method: 'POST', credentials: 'same-origin' },
        );

        if (!response.ok) {
          throw new Error(await readError(response));
        }

        const result = (await response.json()) as {
          suggestedCity: string | null;
          suggestedRegion: string | null;
        };
        updateItem(item.clientId, {
          stage: 'ready',
          progress: 100,
          location:
            [result.suggestedCity, result.suggestedRegion]
              .filter(Boolean)
              .join(', ') || 'Choose a city below',
        });
        router.refresh();
      } catch (cause) {
        updateItem(item.clientId, {
          stage: 'failed',
          error:
            cause instanceof Error ? cause.message : 'The retry did not work.',
          blocked: false,
        });
      }
    } else {
      await processItem({ ...item, error: undefined, stage: 'waiting' });
    }

    setIsRunning(false);
  }

  const waitingCount = items.filter((item) => item.stage === 'waiting').length;

  return (
    <section className="media-upload-panel" aria-labelledby="upload-heading">
      <div className="media-upload-copy">
        <p className="eyebrow">Private photo intake</p>
        <h2 id="upload-heading">Add a batch from your camera</h2>
        <p>
          Originals are temporary. Capture time and GPS are read locally on the
          server, city suggestions stay approximate, and publishable copies have
          embedded metadata removed.
        </p>
      </div>

      <label className="photo-picker">
        <span>Choose photos</span>
        <small>JPEG, PNG, WebP, AVIF, HEIC, or HEIF · up to 30 MB each</small>
        <input
          ref={inputRef}
          type="file"
          accept={Object.keys(supportedPhotoTypes).join(',')}
          multiple
          onChange={(event) => chooseFiles(event.target.files)}
        />
      </label>

      {items.length > 0 ? (
        <div className="upload-queue" aria-live="polite">
          {items.map((item) => (
            <article className="upload-item" key={item.clientId}>
              <div>
                <strong>{item.file.name}</strong>
                <span>{stageLabels[item.stage]}</span>
                {item.location ? <small>{item.location}</small> : null}
                {item.error ? (
                  <small className="field-error">{item.error}</small>
                ) : null}
              </div>
              <progress value={item.progress} max="100">
                {item.progress}%
              </progress>
              {item.stage === 'failed' ? (
                <button
                  className="text-button"
                  type="button"
                  disabled={isRunning || item.blocked}
                  onClick={() => retryItem(item)}
                >
                  Retry
                </button>
              ) : null}
            </article>
          ))}
          {waitingCount > 0 ? (
            <button
              className="primary-button"
              type="button"
              disabled={isRunning}
              onClick={uploadWaitingItems}
            >
              {isRunning
                ? 'Working through photos…'
                : `Upload ${waitingCount} ${waitingCount === 1 ? 'photo' : 'photos'}`}
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
