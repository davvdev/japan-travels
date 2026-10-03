# Publication email

## Behavior

Publication notifications are explicit opt-in. The preference in `/settings`
is independent of invitation and access state. Unsubscribing disables future
publication email and cancels unsent delivery rows; it never changes the
profile's active access status.

The database creates one `publication_events` row only when a story is first
published. An insert trigger snapshots every currently opted-in active account
into `email_deliveries`, whose unique event/recipient key prevents duplicate
work. Previewing, editing, unpublishing, and republishing do not create another
event or delivery.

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

The first publication processes its queue immediately. The administrator can
retry due records and inspect provider/error history at `/admin/notifications`.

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

Set these secrets independently in preview and production:

- `EMAIL_TRANSPORT=resend`
- `RESEND_API_KEY`
- `EMAIL_FROM`, using a verified sending domain
- `UNSUBSCRIBE_SIGNING_SECRET`, a random value of at least 32 characters
- `NEXT_PUBLIC_APP_URL`, using the environment's canonical HTTPS origin

Before sending to real visitors, verify the sender domain in Resend and publish
the provider-supplied SPF and DKIM records. Add a DMARC policy for the same
domain and confirm alignment in a test message. The local Mailpit transport
requires no sender-domain DNS configuration.

Email logs intentionally contain recipient, story title, provider identifier,
state, attempts, and a bounded error message. They never store story bodies,
authentication links, image content, or precise photo coordinates.
