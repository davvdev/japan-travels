'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/dal';
import { schedulePublicationEmails } from '@/lib/email/schedule';
import { listPollBuilderPlaces } from '@/lib/polls/admin-dal';
import { matchingPollPlace } from '@/lib/polls/place-matching';
import {
  createPollInputSchema,
  pollTransitionSchema,
} from '@/lib/polls/schemas';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';

function pollsRedirect(result: string): never {
  revalidatePath('/admin');
  revalidatePath('/admin/polls');
  revalidatePath('/');
  redirect(`/admin/polls?result=${result}`);
}

export async function createPollAction(formData: FormData) {
  const administrator = await requireAdmin();
  const labels = formData.getAll('optionLabel');
  const placeIds = formData.getAll('optionPlaceId');
  const parsed = createPollInputSchema.safeParse({
    question: formData.get('question'),
    description: formData.get('description'),
    closesAt: formData.get('closesAt') || null,
    options: labels.map((label, index) => ({
      label,
      placeId: placeIds[index] || null,
    })),
  });

  if (!parsed.success) {
    pollsRedirect('invalid');
  }

  const admin = createAdminSupabaseClient();
  const places = await listPollBuilderPlaces();
  const { error } = await admin.rpc('create_poll', {
    p_actor_id: administrator.id,
    p_question: parsed.data.question,
    p_description: parsed.data.description,
    p_closes_at: parsed.data.closesAt,
    p_option_labels: parsed.data.options.map(({ label }) => label),
    p_option_place_ids: parsed.data.options.map(({ label, placeId }) =>
      matchingPollPlace(label, places, placeId),
    ),
  });

  if (error) {
    pollsRedirect('create-failed');
  }

  schedulePublicationEmails();
  pollsRedirect('created');
}

export async function closePollAction(formData: FormData) {
  const administrator = await requireAdmin();
  const parsed = pollTransitionSchema.safeParse({
    pollId: formData.get('pollId'),
  });

  if (!parsed.success) {
    pollsRedirect('invalid');
  }

  const admin = createAdminSupabaseClient();
  const { error } = await admin.rpc('close_poll', {
    p_actor_id: administrator.id,
    p_poll_id: parsed.data.pollId,
  });

  if (error) {
    pollsRedirect('close-failed');
  }

  pollsRedirect('closed');
}

export async function archivePollAction(formData: FormData) {
  const administrator = await requireAdmin();
  const parsed = pollTransitionSchema.safeParse({
    pollId: formData.get('pollId'),
  });

  if (!parsed.success) {
    pollsRedirect('invalid');
  }

  const admin = createAdminSupabaseClient();
  const { error } = await admin.rpc('archive_poll', {
    p_actor_id: administrator.id,
    p_poll_id: parsed.data.pollId,
  });

  if (error) {
    pollsRedirect('archive-failed');
  }

  pollsRedirect('archived');
}

export async function unarchivePollAction(formData: FormData) {
  const administrator = await requireAdmin();
  const parsed = pollTransitionSchema.safeParse({
    pollId: formData.get('pollId'),
  });
  if (!parsed.success) pollsRedirect('invalid');
  const { error } = await createAdminSupabaseClient().rpc('unarchive_poll', {
    p_actor_id: administrator.id,
    p_poll_id: parsed.data.pollId,
  });
  if (error) pollsRedirect('unarchive-failed');
  pollsRedirect('unarchived');
}

export async function deletePollAction(formData: FormData) {
  const administrator = await requireAdmin();
  const parsed = pollTransitionSchema.safeParse({
    pollId: formData.get('pollId'),
  });
  if (!parsed.success || formData.get('confirmDelete') !== 'yes')
    pollsRedirect('invalid');
  const { error } = await createAdminSupabaseClient().rpc(
    'delete_archived_poll',
    {
      p_actor_id: administrator.id,
      p_poll_id: parsed.data.pollId,
    },
  );
  if (error) pollsRedirect('delete-failed');
  revalidatePath('/admin/polls');
  revalidatePath('/');
  redirect('/admin/polls?archives=1&result=deleted');
}
