import { NextResponse } from 'next/server';

import {
  rejectCrossOriginRequest,
  requireAdminForRoute,
} from '@/lib/auth/route-guards';
import {
  createMediaUploadSchema,
  supportedPhotoTypes,
} from '@/lib/media/schemas';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { logOperationalEvent } from '@/lib/operations/log';
import {
  consumeRequestLimit,
  rateLimitedResponse,
} from '@/lib/operations/rate-limit';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const crossOriginResponse = rejectCrossOriginRequest(request);

  if (crossOriginResponse) {
    return crossOriginResponse;
  }

  const auth = await requireAdminForRoute();

  if (auth.response) {
    return auth.response;
  }

  let input: unknown;

  try {
    input = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request.' },
      { status: 400 },
    );
  }

  const parsed = createMediaUploadSchema.safeParse(input);

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Choose a supported photo no larger than 30 MB.' },
      { status: 400 },
    );
  }

  if (!(await consumeRequestLimit('upload', auth.profile.id))) {
    return rateLimitedResponse();
  }
  const admin = createAdminSupabaseClient();
  const ingestId = crypto.randomUUID();
  const extension = supportedPhotoTypes[parsed.data.mimeType];
  const originalPath = `${auth.profile.id}/${ingestId}/original.${extension}`;
  const { error: insertError } = await admin.from('media_ingests').insert({
    id: ingestId,
    uploaded_by: auth.profile.id,
    original_filename: parsed.data.filename,
    original_storage_path: originalPath,
    declared_mime_type: parsed.data.mimeType,
    size_bytes: parsed.data.size,
  });

  if (insertError) {
    logOperationalEvent('upload_authorization_failed', {
      scope: 'upload',
      code: insertError.code,
    });
    return NextResponse.json(
      { error: 'The upload could not be authorized.' },
      { status: 500 },
    );
  }

  const { data, error } = await admin.storage
    .from('media-originals')
    .createSignedUploadUrl(originalPath, { upsert: false });

  if (error || !data) {
    logOperationalEvent('upload_url_failed', {
      scope: 'upload',
      code: error?.name,
    });
    await admin.from('media_ingests').delete().eq('id', ingestId);
    return NextResponse.json(
      { error: 'The private upload URL could not be created.' },
      { status: 500 },
    );
  }

  return NextResponse.json(
    {
      ingestId,
      path: data.path,
      token: data.token,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
