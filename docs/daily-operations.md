# Daily operational checks

The app implements a small daily job using the existing private GitHub
repository and Vercel app. No Geoapify, additional monitoring provider, paid
plan or credit card is needed. This is best-effort operation within provider
quotas, not a guarantee of zero downtime or successful email delivery.

## Verified hosted status

Activated on 2026-10-03 (Montreal time). The production migration was applied
without resetting data, both Vercel configuration values are deployed, and
`JOURNAL_OPERATIONS_ENABLED=true` enables the daily schedule.
The first GitHub-hosted run (`37166913854`)
completed successfully. An earlier direct authorized run returned healthy;
the workflow safely reused its completed daily lease rather than repeating work.
Anonymous POST requests returned 401 with no-store headers. A signed-in,
read-only production browser check loaded the CARTO style and vector tiles,
with the configured key on every CARTO request and no failed CARTO responses.
The owner confirmed Actions notifications are set to failed workflows only.

Verification also passed the production build, lint/type/format checks,
159 unit tests, 21 backup-tool tests, 171 local database assertions and
23 desktop/Android browser tests (five complementary-device skips).
Local browser coverage includes photo metadata enabled/disabled, invitations,
revocation, subscriptions, polls, mobile layouts and custom location pinning,
reuse and saved-place search. These automated checks do not replace testing
with the owner's actual Android photos and consenting invited recipients.

## Work and privacy boundaries

- Retry at most 50 due story/poll deliveries. The existing worker rechecks
  active access and opt-in preferences, cancels ineligible notifications,
  leases rows, limits concurrency to three, and caps attempts at five.
- Record aggregate database physical size, storage object sizes, overdue
  original cleanup, recent terminal email failures and remaining due mail.
- Warn the owner at approximately 400 MiB database / 800 MiB photo storage,
  overdue cleanup or mail problems. These are approximate snapshots, not
  provider billing/egress meters. Vercel/Supabase bandwidth and Gmail/Drive
  allowances still need occasional provider-dashboard review.
- Do not automatically delete stories or photos to reduce usage. Stalled
  original cleanup is reported so its existing retry control can be used.
- The owner notice contains fixed explanations only: no visitor identities,
  stories, email addresses, photo paths, login links or GPS. Healthy runs send
  no owner email. Publication Email shows the latest daily result, and its
  manual processing button remains available.
- Daily database work is legitimate queue/health activity, but it does not
  guarantee Supabase will never pause an otherwise low-activity free project.
  Watch provider warnings and resume through its dashboard if needed.

The new `operations_runs` table and its aggregate RPCs are service-role-only,
with RLS and no anonymous/authenticated grants. A UTC-day lease prevents
overlapping or completed daily work from sending again. Abandoned leases can
recover after ten minutes; SMTP still cannot guarantee exactly-once delivery
after a crash. Only aggregate results are retained, for approximately 90 days.

The exact POST endpoint `/api/operations/run` bypasses cookie-session middleware
only to authenticate its own server-only bearer token. Missing/short tokens,
wrong origins, previews, and anonymous calls fail closed before data access or
sending. Sibling paths retain normal session protection. No GET mutation exists.
Responses contain only coarse status, never queue contents or usage data.

## Activation

1. Apply `202610040001_daily_operations.sql` without resetting production.
2. Run `node scripts/setup-daily-operations.mjs`. It creates or verifies an
   owner-only, Git-ignored `.local-tools/operations-token.txt` and never prints
   its contents.
3. Add its value to Vercel **Production** as Sensitive `OPERATIONS_TOKEN`.
4. Store the same value as the private repository secret
   `JOURNAL_OPERATIONS_TOKEN`. Do not send SMTP or database credentials
   to this workflow. Deploy the new code.
   Set the `JOURNAL_APP_URL` secret to the canonical HTTPS production origin and
   `JOURNAL_AUTOMATION_REPOSITORY_ID` to this repository's numeric GitHub ID.
   The repository ID guard keeps forked or copied workflows from running against
   the production service and remains valid when the repository is renamed.
5. Verify the endpoint's authenticated run, then set repository variable
   `JOURNAL_OPERATIONS_ENABLED=true`. Until then scheduled/manual jobs
   are skipped rather than exporting data or consuming mail retries.
6. Enable Actions email notifications for **failed workflows** in the owner's
   GitHub settings. That preference cannot be verified by the app. It covers
   weekly-backup and daily-job failures even if Vercel, Supabase or Gmail is
   unavailable. Subscribe to provider incident/warning emails as appropriate.

The workflow is `.github/workflows/daily-operations.yml`, daily at `13:41 UTC`
(08:41 Montreal winter / 09:41 summer), with manual **Run workflow** support,
pinned official actions, no npm installation, a seven-minute timeout and no
overlapping runs. GitHub can delay/skip scheduled jobs and its free runner
allowance is shared with other workflows in the owner's account.

Weekly encrypted backups remain independent and unchanged.

## Map and custom locations

The detailed map needs `NEXT_PUBLIC_CARTO_BASEMAP_KEY`, a browser-visible key
restricted to site origins, supplied as Production configuration in Vercel.
The owner requests this themselves at [CARTO](https://www.carto.com/basemaps/apikey/).
Keep CARTO/OpenStreetMap attribution visible. The API key is added only to
HTTPS CARTO resource URLs, never unrelated requests. New browser bundles need
a deployment after this value changes. This key grants no journal, photo,
database or Google Drive access.

The story editor's **Add a custom place** accepts a city/name, region and
two-letter country code. Click/drag the red map pin or enter coordinates by
keyboard. Empty/out-of-range coordinates cannot be saved. Matching existing
name/region/country records are reused rather than duplicated. Do not place
pins at private home addresses; map locations should be city-level.

Search includes saved custom places and the bundled Japan catalog unless
another optional geocoding provider is deliberately configured. No Geoapify
account is required. The map
and manual pin picker fall back to local country geography if detailed tiles
are unavailable.
