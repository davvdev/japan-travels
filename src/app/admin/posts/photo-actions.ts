'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/dal';
import {
  deleteMediaIngest,
  processMediaIngest,
} from '@/lib/media/ingest-service';
import { ingestIdSchema, manualCitySchema } from '@/lib/media/schemas';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { consumeRequestLimit } from '@/lib/operations/rate-limit';
import { contentIdSchema } from '@/lib/content/schemas';

function mediaRedirect(formData: FormData, result: string): never {
  const postId = contentIdSchema.safeParse(formData.get('postId'));
  const destination = postId.success
    ? `/admin/posts/${postId.data}`
    : '/admin/posts';
  revalidatePath('/admin/posts', 'layout');
  redirect(`${destination}?photoResult=${result}#story-photos`);
}

export async function retryMediaIngest(formData: FormData) {
  const administrator = await requireAdmin();
  const id = ingestIdSchema.safeParse(formData.get('ingestId'));

  if (!id.success) {
    mediaRedirect(formData, 'invalid-item');
  }

  if (!(await consumeRequestLimit('processing', administrator.id))) {
    mediaRedirect(formData, 'limited');
  }

  try {
    await processMediaIngest(id.data, administrator.id);
  } catch {
    mediaRedirect(formData, 'retry-failed');
  }

  mediaRedirect(formData, 'processed');
}

export async function correctMediaCity(formData: FormData) {
  const administrator = await requireAdmin();
  const parsed = manualCitySchema.safeParse({
    ingestId: formData.get('ingestId'),
    city: formData.get('city'),
    region: formData.get('region'),
    countryCode: formData.get('countryCode'),
  });

  if (!parsed.success) {
    mediaRedirect(formData, 'invalid-city');
  }

  const admin = createAdminSupabaseClient();
  const { error } = await admin
    .from('media_ingests')
    .update({
      suggested_city: parsed.data.city,
      suggested_region: parsed.data.region || null,
      suggested_country_code: parsed.data.countryCode,
      suggestion_source: 'manual',
      suggestion_distance_km: null,
    })
    .eq('id', parsed.data.ingestId)
    .eq('uploaded_by', administrator.id)
    .is('attached_media_id', null)
    .eq('state', 'ready');

  if (error) {
    mediaRedirect(formData, 'city-failed');
  }

  mediaRedirect(formData, 'city-updated');
}

export async function removeMediaIngest(formData: FormData) {
  const administrator = await requireAdmin();
  const id = ingestIdSchema.safeParse(formData.get('ingestId'));

  if (!id.success) {
    mediaRedirect(formData, 'invalid-item');
  }

  try {
    await deleteMediaIngest(id.data, administrator.id);
  } catch {
    mediaRedirect(formData, 'delete-failed');
  }

  mediaRedirect(formData, 'deleted');
}
