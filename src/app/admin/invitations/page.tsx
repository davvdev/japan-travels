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
  invited: 'Invitation sent. Ask them to check their inbox and spam folder.',
  'not-active': 'A revoked invitation must be issued again before sending.',
  'not-revocable': 'That account cannot be revoked here.',
  resent: 'A fresh sign-in link was sent.',
  revoked: 'Access was revoked immediately for future requests.',
  'revoke-failed': 'Access could not be revoked. Please try again.',
  'send-failed':
    'The invitation could not be sent. Please try again; if it continues, check Supabase Auth email logs and SMTP settings.',
  'send-limited':
    'Email sending is temporarily rate-limited. Wait before requesting another link.',
  'send-disabled':
    'Email-link access is disabled in Supabase. Check the Email provider settings.',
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
  const administrator = await requireAdmin();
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
      <h1 className="sr-only">Invitations</h1>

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
          <p className="eyebrow">Invitations</p>
          <h2 id="new-invite-heading">Send an invitation</h2>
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
            <table className="invitation-table" role="table">
              <thead>
                <tr>
                  <th scope="col">Email</th>
                  <th scope="col">Status</th>
                  <th scope="col">Last sent</th>
                  <th scope="col">Accepted</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {invitations.map((invitation) => (
                  <tr key={invitation.id} role="row">
                    <td data-label="Email" role="cell">
                      {invitation.email.toLowerCase() ===
                      administrator.email.toLowerCase()
                        ? 'Administrator'
                        : invitation.email}
                    </td>
                    <td data-label="Status" role="cell">
                      <span
                        className={`status-tag status-tag--${invitation.status}`}
                      >
                        {invitation.status}
                      </span>
                    </td>
                    <td data-label="Last sent" role="cell">
                      {formatDate(invitation.sent_at)}
                      <small>{invitation.send_count} sent</small>
                    </td>
                    <td data-label="Accepted" role="cell">
                      {formatDate(invitation.accepted_at)}
                    </td>
                    <td data-label="Actions" role="cell">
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
