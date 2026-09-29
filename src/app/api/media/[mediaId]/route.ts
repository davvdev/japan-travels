import { NextResponse } from 'next/server';

import { requireUserForRoute } from '@/lib/auth/route-guards';
import { contentIdSchema } from '@/lib/content/schemas';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

export async function GET(
  request: Request,
  context: RouteContext<'/api/media/[mediaId]'>,
) {
  const auth = await requireUserForRoute();

  if (auth.response) return auth.response;

  const parsedId = contentIdSchema.safeParse((await context.params).mediaId);
  const size = new URL(request.url).searchParams.get('size');

  if (!parsedId.success || (size !== 'thumbnail' && size !== 'display')) {
    return NextResponse.json(
      { error: 'Invalid media request.' },
      { status: 400 },
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data: asset, error: assetError } = await supabase
    .from('photo_assets')
    .select('media_id, display_storage_path, thumbnail_storage_path')
    .eq('media_id', parsedId.data)
    .maybeSingle();

  if (assetError || !asset) {
    return NextResponse.json({ error: 'Media not found.' }, { status: 404 });
  }

  const { data: media } = await supabase
    .from('media')
    .select('section_id')
    .eq('id', asset.media_id)
    .maybeSingle();
  const { data: section } = media
    ? await supabase
        .from('post_sections')
        .select('post_id')
        .eq('id', media.section_id)
        .maybeSingle()
    : { data: null };
  const { data: publishedPost } = section
    ? await supabase
        .from('posts')
        .select('id')
        .eq('id', section.post_id)
        .eq('state', 'published')
        .maybeSingle()
    : { data: null };

  if (!publishedPost) {
    return NextResponse.json({ error: 'Media not found.' }, { status: 404 });
  }

  const storagePath =
    size === 'thumbnail'
      ? asset.thumbnail_storage_path
      : asset.display_storage_path;
  const admin = createAdminSupabaseClient();
  const { data, error } = await admin.storage
    .from('media-display')
    .download(storagePath);

  if (error || !data) {
    return NextResponse.json({ error: 'Media not found.' }, { status: 404 });
  }

  return new NextResponse(data.stream(), {
    headers: {
      'Cache-Control': 'private, no-store',
      'Content-Type': 'image/webp',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
