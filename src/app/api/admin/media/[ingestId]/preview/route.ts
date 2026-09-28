import { NextResponse } from 'next/server';

import { requireAdminForRoute } from '@/lib/auth/route-guards';
import { ingestIdSchema } from '@/lib/media/schemas';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';

export const runtime = 'nodejs';

type PreviewRouteContext = {
  params: Promise<{ ingestId: string }>;
};

export async function GET(request: Request, context: PreviewRouteContext) {
  const auth = await requireAdminForRoute();

  if (auth.response) {
    return auth.response;
  }

  const parsedId = ingestIdSchema.safeParse((await context.params).ingestId);
  const size = new URL(request.url).searchParams.get('size');

  if (!parsedId.success || (size !== 'thumbnail' && size !== 'display')) {
    return NextResponse.json(
      { error: 'Invalid preview request.' },
      { status: 400 },
    );
  }

  const admin = createAdminSupabaseClient();
  const { data: job, error: jobError } = await admin
    .from('media_ingests')
    .select('thumbnail_storage_path, display_storage_path, state')
    .eq('id', parsedId.data)
    .eq('uploaded_by', auth.profile.id)
    .eq('state', 'ready')
    .maybeSingle();
  const storagePath =
    size === 'thumbnail'
      ? job?.thumbnail_storage_path
      : job?.display_storage_path;

  if (jobError || !storagePath) {
    return NextResponse.json({ error: 'Preview not found.' }, { status: 404 });
  }

  const { data, error } = await admin.storage
    .from('media-display')
    .download(storagePath);

  if (error || !data) {
    return NextResponse.json({ error: 'Preview not found.' }, { status: 404 });
  }

  return new NextResponse(data.stream(), {
    headers: {
      'Cache-Control': 'private, no-store',
      'Content-Type': 'image/webp',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
