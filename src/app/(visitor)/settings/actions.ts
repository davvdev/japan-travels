'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireUser } from '@/lib/auth/dal';
import { setNotificationPreferences } from '@/lib/email/subscriptions';

export async function updateSubscriptionAction(formData: FormData) {
  const profile = await requireUser();
  const stories = formData.getAll('stories');
  const polls = formData.getAll('polls');
  if (
    stories.length > 1 ||
    polls.length > 1 ||
    stories.some((value) => value !== 'on') ||
    polls.some((value) => value !== 'on')
  ) {
    redirect('/settings?result=invalid');
  }

  try {
    await setNotificationPreferences(profile.id, {
      stories: stories.length === 1,
      polls: polls.length === 1,
    });
  } catch {
    redirect('/settings?result=failed');
  }

  revalidatePath('/settings');
  redirect('/settings?result=preferences-saved');
}
