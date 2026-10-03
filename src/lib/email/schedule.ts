import 'server-only';

import { after } from 'next/server';
import { logOperationalEvent } from '@/lib/operations/log';
import { processPublicationEmailQueue } from './worker';

export function schedulePublicationEmails() {
  after(async () => {
    try {
      await processPublicationEmailQueue(50);
    } catch {
      // The story/poll is already saved. Preserve the durable outbox for retry.
      logOperationalEvent('notification_queue_failed');
    }
  });
}
