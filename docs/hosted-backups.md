# Encrypted hosted backups

The owner selected their projects Google Drive as the backup destination. The
Google Cloud project and Drive API have been created/enabled manually. The owner
reports OAuth is in production. Desktop-app owner authorization has completed;
offline token refresh and the app-marked, owner-only Drive folder have been
verified. The owner confirmed a separate protected recovery-key copy. The
hosted database password and private storage authorization have been verified.
Encrypted hosted exports are implemented, with a private GitHub Actions weekly
schedule and manual-run option. The private recovery identity is never sent to
GitHub or Vercel. Activation requires a successful hosted workflow run and the
isolated recovery checks below, not merely an OAuth connection.

As of 2026-10-03, local export/recovery checks passed for 52 source tables and
a temporary synthetic photo, including private local storage upload/read-back.
The synthetic production test photo was removed; no user photo was deleted.
The owner approved encrypted backups of private website records and photos to
the connected Drive folder and selected a weekly schedule. After the execution
guard blocked agent activation, the owner enabled the workflow and initiated
its first hosted run. The weekly workflow is now active.

Hosted run `37164367410`
succeeded for commit `0d205c602d6e24f1580b336dcd479ea649ea4660`. Recovery of that
exact encrypted manifest passed for all 52 source table counts, authentication
records, migration history and privacy permissions. Its live photo buckets had
zero objects. The separate synthetic photo recovery check above exercises the
photo path; it does not claim a real user-photo recovery from this hosted run.
Folder ownership and owner-only permissions were rechecked successfully.
Temporary local recovery data was removed; production data was not replaced.

## OAuth publishing prerequisite

Google requires public application information and privacy disclosures before
external production publishing. These exact, text-only routes do not require
authentication or read private website data:

- Homepage: `/backup-info` at the configured production origin
- Privacy: `/privacy` at the configured production origin
- Optional terms: `/backup-info#terms` at the configured production origin

The regular map, journal, photo endpoints and administration remain protected.
Proxy allows only these exact public information paths, with the same CSP,
no-store and no-index headers. They do not call Supabase Auth, so they remain
readable if the database is paused. Public pages use English; visitor language
support and navigation are unchanged.

The Google OAuth app display name is managed separately in its Branding settings.
Use **Life in Japan Backups** there. Changing the site title does not change that
hosted setting or rename an existing Drive folder.

New backup folders use the neutral `journalBackup` metadata key. Existing
connections preserve their current metadata key through the private
`drive.markerKey` configuration field. Keep that field in both the saved Drive
authorization and hosted configuration so existing recovery copies stay usable.

In Google Auth Platform Branding, use the app name **Life in Japan Backups**, the
owner's projects Gmail as support/contact, and the URLs above. If an authorized
domain is requested, use only the configured hosting subdomain, never claim ownership of
`vercel.app`. Google may require verifying the hosted subdomain in Search
Console. Do not promise that adding URLs alone guarantees publishing or
verification.

Use only `https://www.googleapis.com/auth/drive.file`, not full Drive access or
Gmail/Photos scopes. Personal-use backups are not a public Google sign-in flow
for site visitors. Create a **Desktop app** OAuth client for a future one-time
owner setup with a local loopback callback. The owner must grant access in their
own browser. Never request credentials/tokens pasted into chat or committed to
Git. Do not use service-account uploads into a personal Drive as a shortcut.

External **Testing** refresh tokens with Drive scopes expire after seven days;
finish production publishing before obtaining the durable refresh token. Tokens
can still be revoked/expire for other reasons, so failure handling is required.

## One-time owner connection

Run from the repository on the same computer where the owner will use their
browser:

```bash
npm run backup:connect-drive -- --client /path/to/downloaded-client.json --email projects@gmail.com
```

The helper listens only on `127.0.0.1`, requests offline `drive.file` with PKCE
and a random validated state, and prints the Google consent URL (never the
client secret, verification code, access token or refresh token). The session
expires after ten minutes. The owner authorizes Google in their own browser.
It checks the selected Drive account matches the supplied email before creating
or reusing its own app-marked **Life in Japan Backups** folder. It does not share
that folder or upload website data.

Offline credentials are saved with owner-only file permissions in the
Git-ignored `.local-tools/backups/google-drive-authorization.json`. Never paste
or display the file contents. Existing credentials are not overwritten by a
new session. If authorization succeeds but folder setup fails, the helper
preserves the credentials with `connectionStatus: authorization-saved` and
`folderId: null`; finish checking the account/folder before automation uses
them. Only `connectionStatus: connected` and a valid folder ID indicate a
finished connection. This step alone does not enable backups.

Run `npm run test:tools` for synthetic permission/state/token/folder tests;
those tests never use real Google credentials or make external API calls.

## Recovery encryption setup

`npm run backup:setup-encryption` uses the checksum-verified age v1.3.2 Linux
amd64 release in `.local-tools/age-v1.3.2/age`. Its official archive SHA-256 is
`cbe24006683f8eb669266162894b9a522a1af52f2665fbc63a4bb032ed26ac10`. The helper
privately generates `.local-tools/backups/recovery-key.txt` and
`.local-tools/backups/recovery-recipient.txt`, verifies a random probe can be
encrypted and recovered, and refuses to overwrite an existing identity or
mismatched recipient. Re-running verifies and reuses the existing key. Nothing
is uploaded. Both initial generation and re-use have been verified locally.
See the [age release](https://github.com/FiloSottile/age/releases/tag/v1.3.2)
and [encryption usage](https://github.com/FiloSottile/age/tree/v1.3.2#usage).

Encryption helper unit tests use synthetic data only. The local real-tool check
uses a random probe, not private website content. This is not a hosted export or
database recovery rehearsal.

## Hosted setup and operation

`npm run backup:prepare-hosted` creates owner-only, Git-ignored
`.local-tools/backups/hosted-config.json` from the existing Drive authorization,
database password, full production storage secret key, public encryption
recipient and official Supabase CA certificate. It generates a separate secret
index key for opaque media-version fingerprints. Never copy the API key's
display `prefix` field instead of its full `api_key` field. Do not print the
configuration or send the recovery identity to automation.

Store this configuration through standard input as the repository secret
`JOURNAL_BACKUP_CONFIG`. The workflow is
`.github/workflows/hosted-backups.yml`, restricted to the configured repository ID
on `main` through `JOURNAL_AUTOMATION_REPOSITORY_ID`. Set that variable to this
repository's numeric GitHub ID. It uses pinned official checkout/Node actions, Node 24, a
PostgreSQL 17 client and checksum-pinned age 1.3.2. No npm dependencies,
plaintext artifacts, SMTP credentials or photo caches are needed. Production
credentials are supplied only to the export step, not third-party actions.

The job is configured for Sundays at `07:23 UTC` (02:23 Montreal in winter,
03:23 in summer), once the workflow is enabled.
GitHub may delay or skip scheduled jobs; the Actions page also supports **Run
workflow**. Concurrency prevents overlapping hosted runs; timeout is ten
minutes. Avoid running a local export concurrently with the hosted job.
Failure is reported in the private workflow using redacted fixed error
messages. Enable email notifications for failed GitHub Actions runs in the
owner's GitHub notification settings; this uses GitHub, not website SMTP.

The database export uses a repeatable-read, read-only PostgreSQL snapshot shared
between the metadata/count query and `pg_dump`. Native connections use
`sslmode=verify-full` and the official Supabase root certificate. A pooler's
backend `pg_stat_ssl` result is not the TLS status of the client-to-pooler
connection. The archive covers `public`, `auth`, `storage`,
`supabase_migrations`, and extension definitions in the extension namespace;
application migration SQL is included. Secrets from Vault and deployment
configuration are excluded. Supabase provider settings/API keys and built-in
database role passwords must be configured separately after a real disaster.
The dump is never restored into production by any automated script.

Photo metadata comes from the same database snapshot. New/changed objects from
the two private media buckets are downloaded with the production secret key,
checked against snapshot size/ETag, encrypted, and uploaded. Unchanged encrypted
objects are reused. All filenames and object-version indices on Drive are
opaque; actual bucket names, photo paths and MIME types are in the encrypted
manifest, never plaintext Drive filenames. Drive upload MD5 checks verify
ciphertext transport; SHA-256 checks and age authentication protect recovery.

The encrypted database bundle is uploaded after photos, and the encrypted
restore manifest is uploaded **last** as the commit point. It references exact
archive/photo file IDs and ciphertext hashes. The manifest is downloaded again
to verify its checksum. Partial runs leave reusable encrypted photos, not a
completed recovery point. Account ownership, narrow scope, folder permissions
and app markers are checked before each run.

## Retention and free-tier guardrails

- Keep completed recovery points from approximately the last 30 days, always
  retaining at least the newest seven even after long outages. Weekly successful
  runs therefore keep roughly seven weeks of recovery history. A failure can
  lose changes since the last successful backup; use a manual run after a large
  upload when hosted automation is active.
- Retire unreferenced encrypted photo versions only after 45 days and before
  the oldest retained recovery point. Old orphaned database bundles are also
  eligible after 45 days. Only resolved, app-marked files in the designated
  folder are moved to Drive trash. Unrelated Drive files are untouched.
- Stop at 3 GiB of active app backup files or less than 500 MiB of remaining
  account storage. Drive trash still counts toward Google's quota; the owner
  controls when to empty it.
- Limit new photo downloads to 100 MiB per run and approximately 2 GiB per
  calendar month, accounting for completed ciphertext uploads including files
  in trash. Retries/interrupted downloads and recovery drills may consume
  additional provider transfer; these are operational guardrails, not exact
  billing meters.
- Limit a photo object to 32 MiB and the compressed database snapshot to
  128 MiB. If these become too small, review free-tier use before changing them.
- GitHub's standard Linux runners use the included private-repository Actions
  allowance. No paid tiers, credit card or public repository are required. Keep
  GitHub Actions spending at zero if a payment method is ever added. Quotas are
  account-wide and can change; exhausting them can interrupt backups.

## Recovery verification and disaster recovery

Run `npm run backup:restore-check` on the owner's computer with the local
Supabase stack available. It downloads the newest committed encrypted backup,
checks hashes, and decrypts privately using `.local-tools/backups/recovery-key.txt`.
It permits only the two expected bundle filenames and only app-owned Drive IDs.
The restore destination is hard-coded to a newly created local database; no
production restore destination argument exists.

The rehearsal prepares standard Supabase extension dependencies (including
`citext`) and omits only the already-created extension schema's CREATE entry
from the archive's restore list. It restores application/managed schemas and
data, compares all 52 current source table counts, and checks RLS, anonymous
read denial, invited-reader privileges, profile-edit denial and private media
buckets. Each photo is decrypted, checked, uploaded into a temporary **private
local** bucket and read back. Temporary database/container/plaintext files and
the bucket are removed afterward. The live journal is not replaced.

The private report is `.local-tools/backups/recovery-check.json`. Repeat a
rehearsal after major schema or media changes. A local rehearsal verifies
recoverability, but moving to a fresh hosted Supabase project also requires
reconfiguring project URLs/API keys, invite-only Auth, SMTP, external provider
settings and any platform version differences. Never run a reset/restore
against the existing production project as a test.

Daily protected email retries are implemented separately; the
existing first-publication/poll delivery and admin fallback remain unchanged.
Maintenance/backups may help with database activity, but Supabase Free does not
guarantee protection against inactivity pausing.

References: [Google branding](https://support.google.com/cloud/answer/15549049),
[Drive scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth),
[refresh token expiration](https://developers.google.com/identity/protocols/oauth2#expiration),
[Supabase backup guidance](https://supabase.com/docs/guides/platform/backups).
