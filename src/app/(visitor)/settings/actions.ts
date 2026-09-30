'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireUser } from '@/lib/auth/dal';
import { setSubscription } from '@/lib/email/subscriptions';

export async function updateSubscriptionAction(formData: FormData) {
  const profile = await requireUser();
  const preference = formData.get('preference');

  if (preference !== 'subscribe' && preference !== 'unsubscribe') {
    redirect('/settings?result=invalid');
  }

  try {
    await setSubscription(profile.id, preference === 'subscribe');
  } catch {
    redirect('/settings?result=failed');
  }

  revalidatePath('/settings');
  redirect(
    preference === 'subscribe'
      ? '/settings?result=subscribed'
      : '/settings?result=unsubscribed',
  );
}
