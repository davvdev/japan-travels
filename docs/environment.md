# Environment contract

## Environments

| Environment | Purpose                           | Data rule                                           |
| ----------- | --------------------------------- | --------------------------------------------------- |
| Local       | Development and automated tests   | Synthetic/local-only data                           |
| Preview     | Per-branch review deployments     | Separate non-production services and synthetic data |
| Production  | Invited friends and administrator | Production-only private data                        |

Production databases, storage objects, authentication users, and secrets must never be copied into local or preview environments.

## Configuration

`.env.example` is the source of truth for required variable names. Real values belong in `.env.local` for local development and in the deployment provider's encrypted environment settings for preview/production. `.env*` values are ignored by Git except for `.env.example`.

Variables prefixed with `NEXT_PUBLIC_` are included in browser bundles and must never contain secrets. All administrative Supabase operations, secret Mapbox operations, email delivery, and unsubscribe signing happen on the server.

`MAPBOX_SECRET_TOKEN` is optional during local development. Without it, the
story editor searches the bundled Japanese city catalog and saved custom
places; unmatched places can be named and pinned manually. With it, the
administrator-only server route adds worldwide city search; the token is never
sent to the browser.

`NEXT_PUBLIC_CARTO_BASEMAP_KEY` is a browser-visible basemap key, not a database
or storage secret. Restrict it in CARTO to the website origin. Configure it in
Vercel Production and redeploy so Next bundles it into the browser. Every CARTO
style, tile, glyph and sprite request receives this key; other domains never do.
Without a key or during provider failure, the map uses bundled country outlines.
Manual custom places are entered and pinned in the story editor without Geoapify.

When changing the public domain, add the new hostname to the key's allowed
websites in the CARTO Basemaps dashboard. Map requests explicitly send only the
website origin for key authorization; the general site policy still omits
referrers for other requests. Also update Vercel's `NEXT_PUBLIC_APP_URL`, the
GitHub `JOURNAL_APP_URL` secret, and the Supabase site URL and permitted auth
redirects to the new canonical origin.

`OPERATIONS_TOKEN` is a separate, server-only random token of at least 32
characters. Mark it Sensitive in Vercel Production. The daily private GitHub
workflow uses the matching `JOURNAL_OPERATIONS_TOKEN` secret; it receives
no database, storage, SMTP or Drive credentials. Only enable its repository
variable after migration/deployment/configuration checks. See
[daily-operations.md](daily-operations.md).

Publication email uses Mailpit automatically when the application URL is local.
To host before configuring email, set `EMAIL_TRANSPORT=disabled`. The worker
does not claim deliveries or consume retry attempts, and the admin queue button
is disabled. No sender credentials or unsubscribe signing secret are required
in this mode. This controls publication notifications only, not Supabase Auth
emails; use a confirmed password account until SMTP is configured.

To enable hosted story and poll emails with Gmail, set `EMAIL_TRANSPORT=smtp`,
`SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER`, `SMTP_PASSWORD`
(a Google App Password, not the normal account password), `EMAIL_FROM`, and a
unique `UNSUBSCRIBE_SIGNING_SECRET` of at least 32 characters. Never reuse
the unsubscribe secret between preview and production. Keep SMTP credentials
server-only and mark `SMTP_PASSWORD` and the signing secret Sensitive in Vercel.
Configure Supabase Auth's custom SMTP separately for invitations and sign-in;
the same sender account can serve both, but saving Supabase SMTP does not
configure the website's notification sender.

Resend remains an optional alternative with `EMAIL_TRANSPORT=resend`,
`RESEND_API_KEY`, and a verified-domain `EMAIL_FROM`.

## Runtime

- Node.js: 24 LTS, pinned in `.nvmrc`.
- Package manager: npm with a committed lockfile.
- Install: `npm ci` when a lockfile exists.
- Local server: `npm run dev`.
- Full verification: `npm run check` and `npm run test:e2e`.

## Local services

Supabase Postgres, Auth, private Storage, Studio, and Mailpit run locally in
rootless Podman. Use `npm run local:start` to start them and
`npm run local:status` to retrieve the local keys. The launcher rewrites and
then verifies every published port as loopback-only before reporting success.

After adding those keys to `.env.local`, run `npm run local:bootstrap-admin`.
The synthetic `admin@example.test` invitation appears only in Mailpit at
http://127.0.0.1:54324. `npm run local:reset` recreates the local database from
migrations; it must never be pointed at a hosted environment.

Publication notifications also appear in that Mailpit inbox. The application
uses Mailpit's loopback-only HTTP send endpoint locally, so development messages
cannot reach real recipients.

## Provider separation

Create independent provider projects or keys for preview and production. Restrict browser tokens by allowed origin and API scope. Rotate any value that is accidentally printed, committed, or exposed to an unintended environment.
