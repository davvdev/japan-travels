# Historical launch review (2026-10-02)

> Historical pre-deployment review below. The live Vercel/Supabase/Gmail setup
> and verified weekly encrypted Drive backups supersede its provider selection
> and backup items. Geoapify is not being used. Current custom-location and
> daily retry/monitoring operation is documented in
> [daily-operations.md](../daily-operations.md); backup operation is in
> [hosted-backups.md](../hosted-backups.md). Do not treat every item below as still
> unfinished or provision another paid provider based on this historical list.

Reviewed locally on 2026-10-02. No hosted services have been provisioned by this
review, and no provider migration is authorized or performed.

## Where the app stands

The local invitation, story editor, private photo processing/delivery, journal,
interactive MapLibre map, multilingual visitor UI, subscriptions, and voting
flows are implemented. The remaining milestone is a verified hosted deployment,
not another major visitor feature phase. Physical Android testing and the hosted
checks below are still required. A passing local suite is not proof of a safe
production deployment.

## Free-tier options

- **Web app:** Vercel Hobby is free for personal/non-commercial use, and supports
  the current server-rendered Next.js application. It can deploy from GitHub.
  Usage exhaustion can pause features rather than provide unlimited hosting.
  [Hobby plan](https://vercel.com/docs/plans/hobby)
- **Database, invited accounts, initial private photo storage:** Supabase Free
  includes a 500 MB database, 1 GB file storage, 5 GB uncached egress and a
  separate 5 GB cached egress allowance. Free projects pause after a week of
  inactivity, and automatic database backups are not included.
  [Supabase pricing](https://supabase.com/pricing)
- **Larger photo allowance:** Cloudflare R2 Standard includes 10 GB-month of
  storage, 1 million write-class operations, and 10 million read-class operations
  monthly, with no R2 egress charge. It is a metered service, not an unlimited
  free plan; storage/operations beyond the allowance cost money. Setting it up
  requires a subscription checkout. Application-host bandwidth/functions are
  still relevant if photos are streamed through the app.
  [R2 pricing](https://developers.cloudflare.com/r2/pricing/),
  [setup](https://developers.cloudflare.com/r2/get-started/)
- **Email:** Resend's free transactional allowance is 3,000 emails/month and
  100/day, shared by sign-in/invitation and publication mail if one account is
  used for both. Real sending requires a domain you own and verify. A provider's
  free website hostname does not give you control of its email-domain DNS.
  [Resend pricing](https://resend.com/pricing),
  [domain verification](https://resend.com/docs/dashboard/domains/introduction)
- **GitHub Pages:** GitHub provides static hosting, but not the server runtime
  needed by this app's protected pages, server actions, private-photo routes,
  processing and administrative operations. It is not a drop-in deployment
  target. Keep GitHub for private source control and deployment integration, not
  as a public photo archive.
  [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)

The smallest change is Vercel + Supabase Free storage + Resend. For a long-term,
photo-heavy journal, consider Vercel + Supabase Auth/database + private R2 photos
before launch. R2 is not integrated yet: uploads, processing, private delivery,
deletion, backups and restore tests must use a new storage adapter. Do not make
the bucket public merely to simplify delivery.

Free hosting/storage is realistic for a small invite list within quotas, but
cannot be guaranteed indefinitely. If no sender domain is already available,
the current email design prevents a fully zero-cost launch without changing the
email provider or authentication flow. Such a change needs a separate decision.

## Required before inviting friends

1. **Final local acceptance:** test on the actual Android phone with large
   photos, EXIF enabled/disabled, rotation, batch uploads, interrupted-network
   retry, map gestures, keyboard navigation and all three UI languages. Use
   synthetic invite accounts for permission, poll and email lifecycle checks.
2. **Finish repository handoff:** review and commit approved changes, keep
   secrets/photos/backups out of Git, update historical documentation to match
   the current UI, and verify GitHub CI. Keep the user's temporary visual/map
   note files out of the deployment changes unless explicitly requested.
3. **Choose providers and a photo budget:** decide whether the initial 1 GB is
   enough or integrate private R2 now. Measure real optimized photo sizes,
   establish storage/download alerts, and retain full-resolution camera photos
   in an independent backup. Limit long-term growth and pending-original buildup.
4. **Provision isolated hosted services:** create production and synthetic-only
   preview environments; apply migrations without resetting production data;
   configure private storage, server secrets, Node runtime, HTTPS and app URL.
5. **Configure real identity:** replace the local test admin email, bootstrap the
   sole hosted administrator safely, disable open signup and restrict magic-link
   redirects to exact trusted origins. Do not blindly migrate local auth users.
6. **Deliver real email:** configure custom SMTP for Supabase invitations/login;
   the built-in sender cannot mail arbitrary invited friends. Verify sender DNS,
   configure Resend publication mail and separate unsubscribe secrets, and test
   spam-folder delivery, unsubscribe and revoked-user behavior with consenting
   test recipients.
   [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
7. **Finish hosted map/geocoding configuration:** keep MapLibre; review the
   basemap provider's current hosting terms/quotas and attribution. Editor city
   search and photo reverse lookup are separate from map rendering. The current
   no-token search/reverse suggestions use a limited Japan catalog; an optional
   Mapbox token adds worldwide manual search, not worldwide reverse lookup.
   Select a compliant city lookup provider if arbitrary cities/outside-Japan
   metadata suggestions are required, including permission to persist results.
8. **Validate hosted media behavior and costs:** test signed direct uploads,
   Sharp/HEIC processing memory and execution limits, metadata removal, retry
   and original cleanup. Current private photo responses are authenticated,
   uncached streams: every view can use storage egress and hosting bandwidth.
   Do not loosen revocation/privacy guarantees solely to improve caching.
9. **Automate email retries and maintenance:** add a protected queue runner,
   quota-aware retry behavior, cleanup scheduling and job-failure visibility.
   Initial publication already attempts delivery, but unattended retries are
   not scheduled. Vercel Hobby cron supports daily execution, not minute-level
   retries; choose the retry cadence/runner deliberately.
   [Cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing)
10. **Backups and monitoring:** schedule encrypted off-device database and private
    media backups, configure retention, rehearse recovery on the managed stack,
    and add privacy-safe error/uptime alerts and resource-usage warnings. Local
    backup/restore commands already exist, but hosted recovery is not verified.
11. **Hosted launch verification:** verify production dependencies/security
    settings, CSP, private buckets/RLS, anonymous access denial, revoked sessions,
    draft isolation, GPS stripping, voting deadlines, email idempotency and
    browser/mobile accessibility on HTTPS. Use a dedicated synthetic environment,
    never local destructive/stateful tests against real production accounts.
12. **Content and cutover:** agree which local drafts/photos to migrate, remove
    only identified synthetic test fixtures, publish the first real story and
    invite a small pilot group. A custom website domain is optional; YouTube
    embeds remain unlisted, not truly private, and their links can be reshared.

See [operations.md](../operations.md) for current security and recovery steps,
and [hosted readiness](../launch-readiness.md) for the live deployment status.
