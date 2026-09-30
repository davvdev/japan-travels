import Link from 'next/link';

import {
  inviteVisitor,
  resendInvitation,
  revokeInvitation,
} from '@/app/admin/invitations/actions';
import { requireAdmin } from '@/lib/auth/dal';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';

type InvitationsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const resultMessages: Record<string, string> = {
  'already-admin': 'That address belongs to the administrator.',
  'invalid-email': 'Enter a valid email address.',
  'invalid-invitation': 'That invitation could not be found.',
  limited:
    'Invitation sending is temporarily limited. Please wait and try again.',
  invited: 'Invitation sent to the local email inbox.',
  'not-active': 'A revoked invitation must be issued again before sending.',
  'not-revocable': 'That account cannot be revoked here.',
  resent: 'A fresh sign-in link was sent.',
  revoked: 'Access was revoked immediately for future requests.',
  'revoke-failed': 'Access could not be revoked. Please try again.',
  'send-failed': 'The local email service could not send that link.',
};

function formatDate(value: string | null) {
  if (!value) {
    return 'Not yet';
  }

  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export default async function InvitationsPage({
  searchParams,
}: InvitationsPageProps) {
  await requireAdmin();
  const admin = createAdminSupabaseClient();
  const { data: invitations, error } = await admin
    .from('invitations')
    .select(
      'id, email, status, auth_user_id, sent_at, accepted_at, revoked_at, send_count',
    )
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error('Could not load invitation records.');
  }

  const parameters = await searchParams;
  const result =
    typeof parameters.result === 'string' ? parameters.result : null;

  return (
    <main className="admin-shell">
      <header className="admin-header admin-header--compact">
        <div>
          <p className="eyebrow">Private access</p>
          <h1>Invitations</h1>
          <p>Every visitor receives an individual, revocable account.</p>
        </div>
        <nav aria-label="Administrator navigation">
          <Link href="/admin">Admin home</Link>
          <Link href="/">View journal</Link>
        </nav>
      </header>

      {result ? (
        <p
          className={`notice ${result === 'invited' || result === 'resent' || result === 'revoked' ? 'notice--success' : 'notice--error'}`}
          role="status"
        >
          {resultMessages[result] ?? 'The invitation was updated.'}
        </p>
      ) : null}

      <section className="invite-panel" aria-labelledby="new-invite-heading">
        <div>
          <p className="eyebrow">Add one person</p>
          <h2 id="new-invite-heading">Send a personal invitation</h2>
          <p>
            Locally, the message appears in Mailpit instead of leaving this
            computer.
          </p>
        </div>
        <form className="invite-form" action={inviteVisitor}>
          <label htmlFor="invite-email">Email address</label>
          <div>
            <input
              id="invite-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="friend@example.com"
            />
            <button className="primary-button" type="submit">
              Send invitation
            </button>
          </div>
        </form>
      </section>

      <section
        className="invitation-list"
        aria-labelledby="invitation-list-heading"
      >
        <div className="section-heading section-heading--small">
          <div>
            <p className="eyebrow">Access ledger</p>
            <h2 id="invitation-list-heading">Invited people</h2>
          </div>
          <p>{invitations.length} total invitation records</p>
        </div>

        {invitations.length === 0 ? (
          <p className="empty-state">No visitors have been invited yet.</p>
        ) : (
          <div className="invitation-table-wrap">
            <table className="invitation-table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Status</th>
                  <th>Last sent</th>
                  <th>Accepted</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {invitations.map((invitation) => (
                  <tr key={invitation.id}>
                    <td>{invitation.email}</td>
                    <td>
                      <span
                        className={`status-tag status-tag--${invitation.status}`}
                      >
                        {invitation.status}
                      </span>
                    </td>
                    <td>
                      {formatDate(invitation.sent_at)}
                      <small>{invitation.send_count} sent</small>
                    </td>
                    <td>{formatDate(invitation.accepted_at)}</td>
                    <td>
                      <div className="table-actions">
                        {invitation.status !== 'revoked' ? (
                          <form action={resendInvitation}>
                            <input
                              type="hidden"
                              name="invitationId"
                              value={invitation.id}
                            />
                            <button className="text-button" type="submit">
                              Send link
                            </button>
                          </form>
                        ) : null}
                        {invitation.status !== 'revoked' ? (
                          <form action={revokeInvitation}>
                            <input
                              type="hidden"
                              name="invitationId"
                              value={invitation.id}
                            />
                            <button
                              className="text-button text-button--danger"
                              type="submit"
                            >
                              Revoke
                            </button>
                          </form>
                        ) : null}
                      </div>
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
