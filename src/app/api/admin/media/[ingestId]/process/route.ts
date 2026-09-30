import { NextResponse } from 'next/server';

import {
  rejectCrossOriginRequest,
  requireAdminForRoute,
} from '@/lib/auth/route-guards';
import {
  MediaIngestError,
  processMediaIngest,
} from '@/lib/media/ingest-service';
import { ingestIdSchema } from '@/lib/media/schemas';
import { logOperationalEvent } from '@/lib/operations/log';
import {
  consumeRequestLimit,
  rateLimitedResponse,
} from '@/lib/operations/rate-limit';

export const runtime = 'nodejs';
export const maxDuration = 60;

type ProcessRouteContext = {
  params: Promise<{ ingestId: string }>;
};

export async function POST(request: Request, context: ProcessRouteContext) {
  const crossOriginResponse = rejectCrossOriginRequest(request);

  if (crossOriginResponse) {
    return crossOriginResponse;
  }

  const auth = await requireAdminForRoute();

  if (auth.response) {
    return auth.response;
  }

  const parsedId = ingestIdSchema.safeParse((await context.params).ingestId);

  if (!parsedId.success) {
    return NextResponse.json({ error: 'Invalid upload ID.' }, { status: 400 });
  }

  if (!(await consumeRequestLimit('processing', auth.profile.id))) {
    return rateLimitedResponse();
  }

  try {
    const result = await processMediaIngest(parsedId.data, auth.profile.id);
    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (cause) {
    const error =
      cause instanceof MediaIngestError
        ? cause
        : new MediaIngestError(
            'processing_failed',
            'The photo could not be processed.',
            500,
          );

    logOperationalEvent('photo_processing_failed', {
      scope: 'processing',
      code: error.code,
    });
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status },
    );
  }
}
