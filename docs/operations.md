# Local hardening and later launch

> This document includes the historical local checks. The website is now hosted
> on Vercel/Supabase with Gmail and verified weekly encrypted Drive backups.
> See [hosted-backups.md](hosted-backups.md) and
> [daily-operations.md](daily-operations.md) for current hosted operation.

Phase 7 is implemented and verified locally. Hosted launch is a separate step:
no production accounts, domain, or external monitoring have been provisioned.

## Private access and abuse limits

All journal pages require a verified session and an active database profile.
RLS and private storage protect database/API access independently of the UI.
Revocation is rechecked for every request. Maps are public geographic data,
not a tile service: country outlines are bundled locally and visited markers
contain city-level locations only. Photo GPS does not become a public marker.

The PostgreSQL limiter is shared across processes and survives server restarts.
Only the server role can inspect or consume generic quotas. It stores opaque
HMAC keys rather than email addresses or IPs. Expired buckets are removed on
subsequent limiter calls. Failed limiter access denies mutations safely.

| Operation                  | Local/default quota                               |
| -------------------------- | ------------------------------------------------- |
| Sign-in email              | 5 requests per email per 15 minutes; 100 globally |
| Invite or resend           | 30 per administrator per hour                     |
| Photo upload authorization | 120 per administrator per hour                    |
| Photo processing           | 120 per administrator per hour                    |
| Vote/change choice         | 30 per active account per minute, inside the RPC  |

Sign-in returns the same acknowledgement for unknown, invited, and throttled
addresses. Supabase Auth's own limits and disabled public signup also apply.
Hosted edge/DDoS protection is still required; application quotas are not a
substitute for it. Administrative revocation is intentionally never throttled.

Responses use anti-framing, no-referrer, no-index, and no-sniff headers. A fresh
nonce protects scripts on each dynamically rendered page. Production excludes
`unsafe-eval`; local Next debugging allows it. MapLibre needs inline styles for
marker positions, but inline scripts remain blocked. Its module worker and shared
module are prepared by `predev`/`prebuild` and served from `/maplibre/`, excluded
from the authentication proxy because they contain only public library code.
Workers are restricted to the same origin. Basemap connections are restricted
to CARTO's basemap domains; these requests contain map tile coordinates, not
private story content or photo GPS. YouTube embeds are limited to the
privacy-enhanced embed origin. No visitor analytics are added.

## Operational diagnostics

Next's server error hook emits JSON records to server stderr. Allowed fields
are timestamp, event, bounded error code/digest, scope, and elapsed time. It
does not record raw exceptions, URLs, query tokens, emails, request headers,
GPS, or content. Photo-processing failures and limiter failures use the same
format. Development framework diagnostics may be more verbose; do not expose
the local dev console or logs publicly.

`GET /api/admin/health` checks database access and latency. It is administrator
only, uncached, and contains no keys or account information. Anonymous requests
are redirected to login; visitor requests return 404. On this workstation,
inspect application service logs with:

```bash
systemctl --user status japan-travels-dev.service
journalctl --user -u japan-travels-dev.service --since '10 minutes ago'
```

This workstation keeps its pinned Node runtime in Git-ignored `.local-tools/`
rather than `/tmp`, so the binary survives restarts. In a fresh terminal here:

```bash
export PATH="$PWD/.local-tools/node-v24.21.0-linux-x64/bin:$PATH"
systemctl --user start podman.socket
npm run local:start
npm run dev
```

The background development service remains available for this testing session;
it is not configured to start automatically after a computer reboot.

## Backup and export

Pause editing/uploads and wait for processing/email jobs before a backup so
the database snapshot, readable JSON export, and storage objects agree.

```bash
npm run local:backup
npm run local:restore-check -- EXACT_BACKUP_ID_PRINTED_ABOVE
```

Backups are stored in Git-ignored `local-backups/` with private directory/file
permissions. Each contains:

- `database.dump`: PostgreSQL custom-format dump, including local users,
  authentication, application tables, migrations, functions, permissions, and storage index.
- `content.json`: readable export of stories, sections, city records, media,
  invites, subscription preferences, polls/votes, and publication-email records.
- `media/*.bin`: every object from both private media buckets.
- `manifest.json`: original bucket/path/content type, byte size, table row
  counts, and SHA-256 checksums.

These are sensitive: they contain private content, account details, auth data,
and potentially GPS on unprocessed originals. Encrypt off-device copies, never
commit them, and do not share them as debugging attachments. No `.env` values
or managed Vault secret values are exported. Store deployment secrets in a
separate encrypted password manager. Processed full-resolution originals are
not retained by this app: keep your own camera-photo backup too.

The restore check validates checksums, restores the database into a newly
generated `davidoko_restore_*` database, compares 53 current table counts and
checks restored RLS/grants and private bucket settings, then uploads each media
object into a newly generated private test bucket and
downloads it to verify bytes. It removes only its own temporary database and
bucket afterward. It never overwrites the running journal. The rehearsal proves
database and storage restoration separately, not a hosted provider migration.

For an actual recovery, use a new isolated Supabase environment compatible with
the dump's PostgreSQL/extensions/schema versions. Restore the database archive
with `pg_restore`, upload media bytes at their manifest bucket/path in private
buckets using a secret-key client, configure separately backed-up secrets,
and rerun privacy/publishing tests before changing the app's database URL.
Provider-managed auth/storage permissions may need their supported recovery
workflow; never point a local restore command at production. Production data
must not be copied to ordinary local/preview environments.

This workstation's rehearsal passed for 53 tables and 4 media objects. Backups
are on-demand, not yet scheduled. Before hosting, arrange daily off-device
encrypted backups, retention, and alerts on failed backups, and rehearse
recovery in a dedicated protected recovery environment.

## Quality checks

```bash
npm run check
npm run test:db
npm run test:e2e
npm run launch:check -- --local
```

Browser tests cover anonymous page/database/media denial, visitor role denial,
revocation, map dragging/zooming, consistent Read colors, Android-sized overflow,
upload quotas, administrator health, and the complete authoring/poll/email flow.
An Android-sized administrator test uploads 4000x3000 synthetic JPEGs with and
without EXIF GPS and verifies city suggestions, bounded previews, and cleanup.
Automated axe checks cover home, journal, settings, login, and mobile photo intake on desktop and
Pixel-sized Chrome. Decorative kanji watermarks have been removed; headings,
labels, links, and controls are included in the contrast checks, including map
search hover/focus states. Camera gestures cover right-button rotation/tilt and
Android two-finger rotation/tilt.
Automated audits do not replace keyboard/screen-reader and physical Android
tests, especially HEIC uploads, EXIF-on/off images, and pinch gestures.

## Hosted launch checklist (not performed locally)

- Choose hosting, production domain, and separate production/preview Supabase
  projects. Use Node 24, HTTPS, encrypted environment settings, and separate keys.
- Set a real sole-administrator email. Disable public signup; configure the
  invitation/sign-in redirect allowlist to exact HTTPS app origins.
- Configure authentication SMTP with a verified sender, plus Resend publication
  delivery with verified `EMAIL_FROM`, SPF/DKIM/DMARC, and a distinct random
  `UNSUBSCRIBE_SIGNING_SECRET` (at least 32 characters).
- Apply migrations without resetting data; verify all buckets private and all
  tables' RLS. Do not reuse local auth users or keys.
- Schedule publication-queue retries and encrypted daily database/media backups.
  Verify delivery failures and unsubscribe behavior with real test recipients.
- Connect privacy-safe log/error monitoring and uptime alerts; redact auth URLs,
  emails, tokens, and storage paths in hosting/access logs. Restrict retention
  and operator access. Add provider edge abuse protection and TLS/HSTS policy.
- Rehearse recovery against production-compatible managed permissions. Establish
  recovery objectives, retention, encryption, and an off-device backup location.
- Run `npm run launch:check -- --env .env.production.local` (or with provider
  environment variables). This validates configuration only; it does not prove
  DNS, sender verification, SMTP, monitoring, or private access.
- Repeat clean-browser privacy, revoked-session, role, mobile upload, map,
  polling, publication-email, and accessibility tests on the HTTPS deployment
  using dedicated synthetic accounts. Do not run local stateful tests against
  real production data. Invite friends only after this checklist passes.
