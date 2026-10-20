# Hosted readiness

Life in Japan is hosted at the production origin configured by
`NEXT_PUBLIC_APP_URL`. GitHub Actions uses the matching `JOURNAL_APP_URL` secret.
The implemented production setup is:

- Vercel for the Next.js app.
- Supabase for the private database, invited accounts, and private photo storage.
- Gmail SMTP for authentication emails and opt-in story/poll notifications.
- MapLibre with an origin-restricted CARTO basemap key.
- Daily private GitHub Actions for email retries and health/usage checks, with
  a manual Publication Email control and owner-only failure alerts.
- Independent weekly encrypted database/media backups in the owner's Google
  Drive, with retention and a verified isolated recovery rehearsal.

No Geoapify, paid provider, custom domain, or additional monitoring service is
needed for the current setup. The editor searches saved places and the bundled
Japan catalog; unmatched worldwide locations can be named and pinned manually.
Free services remain subject to their quotas and availability. The daily job
does not guarantee that Supabase will never pause an otherwise quiet project.

## Verification and acceptance

Automated checks cover the build, types, linting, database access policies,
desktop/Android browser flows, photo metadata enabled/disabled, mobile layout,
custom map locations, invitations/revocation, subscriptions, and polls.
The hosted operations endpoint and keyed CARTO vector map were verified online;
the daily GitHub workflow and weekly backup workflow completed successfully.
See [daily operations](daily-operations.md) and [hosted backups](hosted-backups.md)
for verification records and run links.

Remaining hands-on acceptance is testing actual Android camera photos and
invitation, login, notification/unsubscribe, and voting flows with consenting
invited recipients on phones and computers. Do not point the local stateful
test suite at production or delete real content as test cleanup.

## Ongoing care

- Keep photos within the storage allowance and retain original camera photos
  in the owner's separate backup. The website is not the primary photo archive.
- Watch failure emails and provider usage/pause warnings. Aggregate database
  and storage alerts do not measure provider bandwidth or billing.
- Keep credentials and the offline backup recovery key private. Do not disable
  invitation checks, RLS, or private storage to simplify hosting.

The original provider comparison and pre-deployment checklist are preserved in
[the historical review](archive/launch-readiness-2026-10-02.md), not remaining
implementation requirements.
