import 'server-only';

import { getAppUrl } from '@/lib/supabase/config';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';

import { isPublicationEmailEnabled, sendPublicationEmail } from './provider';
import { buildPollEmail, buildPublicationEmail } from './publication-template';
import { createUnsubscribeToken } from './unsubscribe-token';

const maximumAttempts = 5;

export type DeliveryRunResult = {
  claimed: number;
  failed: number;
  sent: number;
};

function retryAt(attemptCount: number) {
  const delaySeconds = Math.min(60 * 2 ** Math.max(0, attemptCount - 1), 3600);
  return new Date(Date.now() + delaySeconds * 1000).toISOString();
}

function safeError(error: unknown) {
  return (
    error instanceof Error ? error.message : 'Unknown delivery error'
  ).slice(0, 500);
}

export async function processPublicationEmailQueue(
  limit = 20,
): Promise<DeliveryRunResult> {
  // Do not claim leases, consume retries, or require email secrets while
  // delivery is deliberately deferred. Pending deliveries remain untouched.
  if (!isPublicationEmailEnabled()) {
    return { claimed: 0, failed: 0, sent: 0 };
  }

  const admin = createAdminSupabaseClient();
  const { data: deliveries, error } = await admin.rpc(
    'claim_email_deliveries',
    { p_limit: limit },
  );

  if (error) {
    throw new Error('The publication email queue could not be claimed.');
  }

  const result: DeliveryRunResult = {
    claimed: deliveries.length,
    failed: 0,
    sent: 0,
  };
  const appUrl = getAppUrl().replace(/\/$/, '');

  async function deliver(delivery: NonNullable<typeof deliveries>[number]) {
    try {
      const unsubscribeToken = createUnsubscribeToken({
        deliveryId: delivery.id,
        userId: delivery.recipient_user_id,
      });
      const unsubscribeUrl = `${appUrl}/unsubscribe?token=${encodeURIComponent(unsubscribeToken)}`;
      const oneClickUnsubscribeUrl = `${appUrl}/api/unsubscribe?token=${encodeURIComponent(unsubscribeToken)}`;
      const template = delivery.poll_id
        ? buildPollEmail({
            question: delivery.post_title,
            pollUrl: appUrl,
            unsubscribeUrl,
          })
        : buildPublicationEmail({
            postTitle: delivery.post_title,
            storyUrl: `${appUrl}/journal/${delivery.post_slug}`,
            unsubscribeUrl,
          });
      const sent = await sendPublicationEmail({
        ...template,
        to: delivery.recipient_email,
        idempotencyKey: `publication/${delivery.id}`,
        headers: {
          'List-Unsubscribe': `<${oneClickUnsubscribeUrl}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        },
      });
      const { error: updateError } = await admin
        .from('email_deliveries')
        .update({
          state: 'sent',
          sent_at: new Date().toISOString(),
          claimed_at: null,
          provider_message_id: `${sent.provider}:${sent.providerMessageId}`,
          last_error: null,
        })
        .eq('id', delivery.id)
        .eq('state', 'processing');

      if (updateError) {
        throw new Error(
          'The provider accepted the email, but its audit record could not be updated.',
        );
      }

      result.sent += 1;
    } catch (deliveryError) {
      const terminal = delivery.attempt_count >= maximumAttempts;
      await admin
        .from('email_deliveries')
        .update({
          state: terminal ? 'failed' : 'retry',
          claimed_at: null,
          next_attempt_at: terminal
            ? delivery.next_attempt_at
            : retryAt(delivery.attempt_count),
          last_error: safeError(deliveryError),
        })
        .eq('id', delivery.id)
        .eq('state', 'processing');
      result.failed += 1;
    }
  }

  // Small batches limit Gmail connection pressure while keeping 50 recipients
  // within a serverless invocation. Each email has exactly one recipient.
  for (let index = 0; index < deliveries.length; index += 3) {
    await Promise.all(deliveries.slice(index, index + 3).map(deliver));
  }

  return result;
}
