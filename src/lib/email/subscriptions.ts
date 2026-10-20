import 'server-only';

import { createAdminSupabaseClient } from '@/lib/supabase/admin';

import { readUnsubscribeToken } from './unsubscribe-token';

export async function getSubscription(userId: string) {
  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from('subscriptions')
    .select(
      'enabled, stories_enabled, polls_enabled, subscribed_at, unsubscribed_at, updated_at',
    )
    .eq('user_id', userId)
    .single();

  if (error) {
    throw new Error('The notification preference could not be loaded.');
  }

  return data;
}

export async function setSubscription(userId: string, enabled: boolean) {
  await setNotificationPreferences(userId, {
    stories: enabled,
    polls: enabled,
  });
}

export async function setNotificationPreferences(
  userId: string,
  preferences: { stories: boolean; polls: boolean },
) {
  const admin = createAdminSupabaseClient();
  const timestamp = new Date().toISOString();
  const enabled = preferences.stories || preferences.polls;
  const { error } = await admin.from('subscriptions').upsert(
    {
      user_id: userId,
      enabled,
      stories_enabled: preferences.stories,
      polls_enabled: preferences.polls,
      subscribed_at: enabled ? timestamp : null,
      unsubscribed_at: enabled ? null : timestamp,
    },
    { onConflict: 'user_id' },
  );

  if (error) {
    throw new Error('The notification preference could not be saved.');
  }

  // The database cancels queued deliveries for disabled categories in the
  // same transaction, including changes made through unsubscribe links.
}

export async function unsubscribeWithToken(token: string) {
  const payload = readUnsubscribeToken(token);

  if (!payload) return false;

  const admin = createAdminSupabaseClient();
  const { data: delivery, error } = await admin
    .from('email_deliveries')
    .select('id')
    .eq('id', payload.deliveryId)
    .eq('recipient_user_id', payload.userId)
    .maybeSingle();

  if (error || !delivery) return false;

  await setSubscription(payload.userId, false);
  return true;
}
