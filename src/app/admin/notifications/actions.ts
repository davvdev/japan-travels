'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/dal';
import { processPublicationEmailQueue } from '@/lib/email/worker';

export async function processNotificationsAction() {
  await requireAdmin();
  let destination: string;

  try {
    const result = await processPublicationEmailQueue(50);
    revalidatePath('/admin/notifications');
    destination = `/admin/notifications?claimed=${result.claimed}&sent=${result.sent}&failed=${result.failed}`;
  } catch {
    destination = '/admin/notifications?result=failed';
  }

  redirect(destination);
}
