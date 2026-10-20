# Story and poll email

## Behavior

Publication notifications are explicit opt-in. The preference in `/settings`
is independent of invitation and access state. Unsubscribing disables future
story/poll email and cancels unsent delivery rows; it never changes the
profile's active access status.

The database creates one `publication_events` row only when a story is first
published. An insert trigger snapshots every currently opted-in active account
into `email_deliveries`, whose unique event/recipient key prevents duplicate
work. Previewing, editing, unpublishing, and republishing do not create another
event or delivery. Creating a new open destination poll snapshots the same
opted-in active recipients into this outbox. Editing, closing or reopening a
poll does not resend. Existing polls are not backfilled by the migration.
Queued polls that close or get archived are cancelled before delivery.
The historical `post_title` field holds either the story title or poll question;
each row references exactly one publication event or poll.

The worker leases due rows before sending. Successful sends retain the provider
message ID and timestamp. Temporary failures use exponential backoff for up to
five attempts. An abandoned processing lease becomes claimable after ten
minutes. Resend requests use the delivery UUID as a stable idempotency key.

## Local testing

No email-provider account is needed locally. Publication messages use the
loopback-only Mailpit API and appear at http://127.0.0.1:54324 alongside invite
and sign-in messages. To exercise the complete flow:

1. Sign in as an invited account and turn email on at `/settings`.
2. First-publish a new story as the administrator.
3. Open the captured publication message in Mailpit.
4. Follow its unsubscribe link and confirm the preference changes without
   losing journal access.

First publication and poll creation schedule a 50-recipient queue run after
the publishing response. Three deliveries run concurrently, each with a single
recipient and no CC/BCC. The administrator can
retry due records and inspect provider/error history at `/admin/notifications`.
A protected daily GitHub job calls `/api/operations/run` to retry up to 50 due
deliveries and check aggregate database/storage health. It runs after activation
with `OPERATIONS_TOKEN` in Vercel, the matching repository secret, and the
repository variable `JOURNAL_OPERATIONS_ENABLED=true`. The endpoint accepts
only an exact server-only bearer token at the canonical production origin;
previews and anonymous callers are rejected. See [daily-operations.md](daily-operations.md).
The manual admin button remains available. New publishing also runs due retries.
SMTP exchanges have a 15-second overall timeout; attempts remain capped at five.

## Hosted configuration

Email setup can be deferred by setting `EMAIL_TRANSPORT=disabled`. Publishing
still works, while the delivery worker returns without claiming pending rows,
using retries, or contacting a provider. The admin page shows that delivery is
paused. Pending deliveries may be sent when email is enabled later; review the
outbox before enabling it. Sender credentials and an unsubscribe signing secret
are not required while delivery is disabled.

This setting does not disable or configure Supabase Auth emails. Keep public
signup disabled and use the manually confirmed administrator password account
until the invitation/sign-in email transport is configured separately.

### Gmail (chosen free setup)

The site is now named **Life in Japan**. The deployed URL is unchanged. Existing
hosted configuration is independent of these source files: update the
`EMAIL_FROM` display name in Vercel, and the sender name, subjects and invitation /
sign-in templates in Supabase, to apply the new name to hosted email.

Apply migration `202610030006_poll_notifications.sql` before deploying the new
notification worker. Review any old pending deliveries before enabling email.
Do not use real Gmail credentials in local or preview environments.

Set these variables in Vercel Production:

- `EMAIL_TRANSPORT=smtp`
- `SMTP_HOST=smtp.gmail.com`
- `SMTP_PORT=587` (STARTTLS required; 465 is also supported with immediate TLS)
- `SMTP_USER`, the sender's full Gmail address
- `SMTP_PASSWORD`, a Google App Password without spaces; mark Sensitive
- `EMAIL_FROM=Life in Japan <the-same-gmail-address@gmail.com>`
- `UNSUBSCRIBE_SIGNING_SECRET`, at least 32 random characters; mark Sensitive
- `NEXT_PUBLIC_APP_URL=https://journal.example.com`

Never put credentials in `NEXT_PUBLIC_*` variables, templates, source code, or
chat. Supabase Auth SMTP and its Invite/Magic Link templates are configured
separately in the dashboard. SMTP credentials are never logged, and raw SMTP
errors are replaced with a generic message in the outbox.

Gmail is best-effort and shares sending limits with the owner's personal mail.
Unlike Resend, SMTP offers no idempotency guarantee. Stable Message-IDs and
database leases reduce duplicate work but a rare crash after acceptance and
before the sent audit update can still lead to a duplicate on retry.

Settings has independent checkboxes for new stories (including journal entries)
and new destination polls. Both start off for new accounts. Existing subscribers
keep both of their previous opt-ins when the categories are introduced. Saving
preferences cancels pending/retry deliveries only for disabled categories; the
worker checks the same preference before claiming a delivery. Re-enabling a
category does not send cancelled historical notifications. Email unsubscribe
links turn off both categories and preserve the account and invitation.

Publication Email remains the administrator's delivery history and manual retry
page. Normal publishing and the daily retry job do not require visiting it.

Friends must enable the corresponding category before new content is posted.
Notifications include a signed unsubscribe link and link to the private story
or homepage. They contain no login credentials or auto-login links. The body
uses the same dark/red styling as the invitation and magic-link templates.

### Resend (optional alternative)

Set these variables independently in preview and production:

- `EMAIL_TRANSPORT=resend`
- `RESEND_API_KEY`
- `EMAIL_FROM`, using a verified sending domain
- `UNSUBSCRIBE_SIGNING_SECRET`, a random value of at least 32 characters
- `NEXT_PUBLIC_APP_URL`, using the environment's canonical HTTPS origin

Before sending to real visitors, verify the sender domain in Resend and publish
the provider-supplied SPF and DKIM records. Add a DMARC policy for the same
domain and confirm alignment in a test message. The local Mailpit transport
requires no sender-domain DNS configuration.

Email logs intentionally contain recipient, story title or poll question, provider identifier,
state, attempts, and a bounded error message. They never store story bodies,
authentication links, image content, or precise photo coordinates.
