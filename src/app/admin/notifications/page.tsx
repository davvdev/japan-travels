import Link from 'next/link';

import { requireAdmin } from '@/lib/auth/dal';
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
  await requireAdmin();
  const admin = createAdminSupabaseClient();
  const [parameters, deliveryResult] = await Promise.all([
    searchParams,
    admin
      .from('email_deliveries')
      .select(
        'id, recipient_email, post_title, state, attempt_count, provider_message_id, last_error, created_at, sent_at',
      )
      .order('created_at', { ascending: false })
      .limit(100),
  ]);

  if (deliveryResult.error) {
    throw new Error('Notification delivery history could not be loaded.');
  }

  const deliveries = deliveryResult.data;
  const failedRun = parameters.result === 'failed';
  const claimed =
    typeof parameters.claimed === 'string' ? parameters.claimed : null;

  return (
    <main className="admin-shell">
      <header className="admin-header admin-header--compact">
        <div>
          <p className="eyebrow">Phase 5 / delivery log</p>
          <h1>Publication email</h1>
          <p>
            First-publication notifications, provider receipts, and retry state.
          </p>
        </div>
        <nav aria-label="Administrator navigation">
          <Link href="/admin">Journal desk</Link>
          <Link href="/settings">My preference</Link>
        </nav>
      </header>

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
          <p className="eyebrow">Retryable worker</p>
          <h2>Process due deliveries</h2>
          <p>
            First publication runs this automatically. Use this control after a
            temporary provider or network failure.
          </p>
        </div>
        <form action={processNotificationsAction}>
          <button className="primary-button" type="submit">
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
            <table className="invitation-table">
              <thead>
                <tr>
                  <th>Story / recipient</th>
                  <th>State</th>
                  <th>Attempts</th>
                  <th>Created</th>
                  <th>Provider / error</th>
                </tr>
              </thead>
              <tbody>
                {deliveries.map((delivery) => (
                  <tr key={delivery.id}>
                    <td>
                      {delivery.post_title}
                      <small>{delivery.recipient_email}</small>
                    </td>
                    <td>
                      <span
                        className={`status-tag status-tag--${delivery.state}`}
                      >
                        {delivery.state}
                      </span>
                      {delivery.sent_at ? (
                        <small>{displayDate(delivery.sent_at)}</small>
                      ) : null}
                    </td>
                    <td>{delivery.attempt_count}</td>
                    <td>{displayDate(delivery.created_at)}</td>
                    <td className="notification-log__detail">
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
