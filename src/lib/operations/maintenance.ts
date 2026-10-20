import 'server-only';

import { z } from 'zod';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { getAppUrl } from '@/lib/supabase/config';
import { processPublicationEmailQueue } from '@/lib/email/worker';
import {
  isPublicationEmailEnabled,
  sendPublicationEmail,
} from '@/lib/email/provider';

export const metricsSchema = z.object({
  databaseBytes: z.number().finite().nonnegative(),
  storageBytes: z.number().finite().nonnegative(),
  cleanupPending: z.number().int().nonnegative(),
  failedEmails: z.number().int().nonnegative(),
  dueEmails: z.number().int().nonnegative(),
});
export type OperationsMetrics = z.infer<typeof metricsSchema>;

export function operationsWarnings(metrics: OperationsMetrics) {
  const warnings: string[] = [];
  // Conservative thresholds below current Supabase Free allowances. These
  // are snapshots, not provider billing/egress meters.
  if (metrics.databaseBytes >= 400 * 1024 * 1024)
    warnings.push('Database space is approaching the free allowance.');
  if (metrics.storageBytes >= 800 * 1024 * 1024)
    warnings.push('Photo storage is approaching the free allowance.');
  if (metrics.cleanupPending > 0)
    warnings.push(
      'Photo original cleanup has been waiting over a day. Retry affected photos in the story editor.',
    );
  if (metrics.failedEmails > 0)
    warnings.push(
      'Some publication emails exhausted automatic retries. Review Publication Email.',
    );
  if (metrics.dueEmails > 0)
    warnings.push('Some publication emails are still waiting for a due retry.');
  return warnings;
}

export async function runDailyOperations() {
  const day = new Date().toISOString().slice(0, 10);
  const admin = createAdminSupabaseClient();
  const { data: claimed, error: claimError } = await admin.rpc(
    'claim_operations_run',
  );
  if (claimError) throw new Error('Daily operational lease unavailable.');
  if (!claimed) {
    const { data, error } = await admin
      .from('operations_runs')
      .select('state, finished_at')
      .eq('run_day', day)
      .single();
    if (error) throw new Error('Daily operational status unavailable.');
    return {
      status:
        data.finished_at && data.state === 'ok'
          ? ('ok' as const)
          : ('warning' as const),
      skipped: true,
    };
  }

  const delivery = await processPublicationEmailQueue(50);
  const { data, error } = await admin.rpc('operations_metrics');
  if (error) throw new Error('Daily operational metrics unavailable.');
  const metrics = metricsSchema.parse(data);
  const warnings = operationsWarnings(metrics);
  if (delivery.failed > 0 && metrics.dueEmails === 0)
    warnings.push('Some publication emails will be retried on a later run.');
  if (!isPublicationEmailEnabled())
    warnings.push('Publication email delivery is disabled.');

  if (warnings.length && isPublicationEmailEnabled()) {
    const to = process.env.ADMIN_EMAIL?.trim();
    if (!to) throw new Error('Operational alert recipient unavailable.');
    const url = `${getAppUrl().replace(/\/$/, '')}/admin/notifications`;
    const text = [
      'Life in Japan needs attention.',
      '',
      ...warnings,
      '',
      `Administration: ${url}`,
      '',
      'This owner-only report contains no names, email addresses, stories, photo paths or GPS.',
    ].join('\n');
    await sendPublicationEmail({
      to,
      subject: 'Life in Japan: attention needed',
      text,
      html: `<html lang="en"><body style="background:#151515;color:#f4f0e8;font-family:Arial,sans-serif;padding:24px"><div style="max-width:480px;padding:24px;border-top:4px solid #b92330;background:#202020"><h1 style="font-size:20px">LIFE IN JAPAN</h1><p style="color:#ed626d">ADMIN NOTICE</p>${warnings.map((warning) => `<p>${warning}</p>`).join('')}<p>Open Administration on your website to review. This message contains no visitor details or private content.</p></div></body></html>`,
      idempotencyKey: `operations/${day}`,
      headers: {},
    });
  }
  const status = warnings.length ? 'warning' : 'ok';
  const { error: finishError } = await admin
    .from('operations_runs')
    .update({
      state: status,
      finished_at: new Date().toISOString(),
      summary: { ...metrics, ...delivery, warningCount: warnings.length },
    })
    .eq('run_day', day);
  if (finishError) throw new Error('Daily operational result unavailable.');
  return { status, skipped: false };
}
