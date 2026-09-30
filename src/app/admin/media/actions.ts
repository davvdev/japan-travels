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

function mediaRedirect(result: string): never {
  revalidatePath('/admin/media');
  redirect(`/admin/media?result=${result}`);
}

export async function retryMediaIngest(formData: FormData) {
  const administrator = await requireAdmin();
  const id = ingestIdSchema.safeParse(formData.get('ingestId'));

  if (!id.success) {
    mediaRedirect('invalid-item');
  }

  if (!(await consumeRequestLimit('processing', administrator.id))) {
    mediaRedirect('limited');
  }

  try {
    await processMediaIngest(id.data, administrator.id);
  } catch {
    mediaRedirect('retry-failed');
  }

  mediaRedirect('processed');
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
    mediaRedirect('invalid-city');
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
    .eq('state', 'ready');

  if (error) {
    mediaRedirect('city-failed');
  }

  mediaRedirect('city-updated');
}

export async function removeMediaIngest(formData: FormData) {
  const administrator = await requireAdmin();
  const id = ingestIdSchema.safeParse(formData.get('ingestId'));

  if (!id.success) {
    mediaRedirect('invalid-item');
  }

  try {
    await deleteMediaIngest(id.data, administrator.id);
  } catch {
    mediaRedirect('delete-failed');
  }

  mediaRedirect('deleted');
}
