import { NextResponse } from 'next/server';

import {
  rejectCrossOriginRequest,
  requireAdminForRoute,
} from '@/lib/auth/route-guards';
import {
  deleteMediaIngest,
  MediaIngestError,
} from '@/lib/media/ingest-service';
import { ingestIdSchema } from '@/lib/media/schemas';

export const runtime = 'nodejs';

type MediaRouteContext = {
  params: Promise<{ ingestId: string }>;
};

export async function DELETE(request: Request, context: MediaRouteContext) {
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

  try {
    await deleteMediaIngest(parsedId.data, auth.profile.id);
    return new NextResponse(null, { status: 204 });
  } catch (cause) {
    const error =
      cause instanceof MediaIngestError
        ? cause
        : new MediaIngestError(
            'delete_failed',
            'The upload could not be removed.',
            500,
          );

    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status },
    );
  }
}
