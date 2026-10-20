import { requireAdmin } from '@/lib/auth/dal';
import { isPublicationEmailEnabled } from '@/lib/email/provider';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';

import { processNotificationsAction } from './actions';

type NotificationsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function displayDate(value: string | null) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-CA', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export default async function NotificationsPage({
  searchParams,
}: NotificationsPageProps) {
  const administrator = await requireAdmin();
  const admin = createAdminSupabaseClient();
  const [parameters, deliveryResult, operationsResult] = await Promise.all([
    searchParams,
    admin
      .from('email_deliveries')
      .select(
        'id, recipient_email, post_title, state, attempt_count, provider_message_id, last_error, created_at, sent_at',
      )
      .order('created_at', { ascending: false })
      .limit(100),
    admin
      .from('operations_runs')
      .select('run_day, state, finished_at')
      .order('run_day', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (deliveryResult.error) {
    throw new Error('Notification delivery history could not be loaded.');
  }

  const deliveries = deliveryResult.data;
  const emailEnabled = isPublicationEmailEnabled();
  const failedRun = parameters.result === 'failed';
  const claimed =
    typeof parameters.claimed === 'string' ? parameters.claimed : null;

  return (
    <main className="admin-shell">
      <h1 className="sr-only">Publication email</h1>

      {!emailEnabled ? (
        <p className="notice" role="status">
          Story and poll emails are paused until a sender is configured. Stories
          and polls can still be posted. Pending deliveries are kept without
          using retry attempts.
        </p>
      ) : null}

      {failedRun ? (
        <p className="notice notice--error" role="status">
          The delivery queue could not be processed. Its pending records were
          kept for another retry.
        </p>
      ) : claimed ? (
        <p className="notice notice--success" role="status">
          Queue run complete: {parameters.sent ?? '0'} sent,{' '}
          {parameters.failed ?? '0'} left for retry, {claimed} claimed.
        </p>
      ) : null}

      <section className="notification-toolbar">
        <div>
          <p className="eyebrow">Publication email</p>
          <h2>Process due deliveries</h2>
          <p>
            {emailEnabled
              ? 'Publishing sends immediately. The daily job retries due emails; this button remains available for manual retries.'
              : 'Email delivery is currently disabled.'}
          </p>
          <p className="operations-summary">
            {operationsResult.data
              ? `Last daily check: ${displayDate(operationsResult.data.finished_at)} · ${operationsResult.data.state === 'ok' ? 'healthy' : 'needs attention'}`
              : 'The first daily check has not completed yet.'}
          </p>
        </div>
        <form action={processNotificationsAction}>
          <button
            className="primary-button"
            type="submit"
            disabled={!emailEnabled}
          >
            Process email queue
          </button>
        </form>
      </section>

      <section className="notification-log">
        <div className="section-heading section-heading--small">
          <div>
            <p className="eyebrow">Audit history</p>
            <h2>Recent deliveries</h2>
          </div>
          <p>{deliveries.length} most recent recipient records.</p>
        </div>

        {deliveries.length === 0 ? (
          <p className="empty-state">
            No one has entered the publication email outbox yet.
          </p>
        ) : (
          <div className="invitation-table-wrap">
            <table className="invitation-table" role="table">
              <thead>
                <tr>
                  <th scope="col">Story or poll / recipient</th>
                  <th scope="col">State</th>
                  <th scope="col">Attempts</th>
                  <th scope="col">Created</th>
                  <th scope="col">Provider / error</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {deliveries.map((delivery) => (
                  <tr key={delivery.id} role="row">
                    <td data-label="Story or poll / recipient" role="cell">
                      {delivery.post_title}
                      <small>
                        {delivery.recipient_email.toLowerCase() ===
                        administrator.email.toLowerCase()
                          ? 'Administrator'
                          : delivery.recipient_email}
                      </small>
                    </td>
                    <td data-label="State" role="cell">
                      <span
                        className={`status-tag status-tag--${delivery.state}`}
                      >
                        {delivery.state}
                      </span>
                      {delivery.sent_at ? (
                        <small>{displayDate(delivery.sent_at)}</small>
                      ) : null}
                    </td>
                    <td data-label="Attempts" role="cell">
                      {delivery.attempt_count}
                    </td>
                    <td data-label="Created" role="cell">
                      {displayDate(delivery.created_at)}
                    </td>
                    <td
                      className="notification-log__detail"
                      data-label="Provider / error"
                      role="cell"
                    >
                      {delivery.provider_message_id ??
                        delivery.last_error ??
                        '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
