# Hosted Google Drive backups: setup in progress

The owner selected their projects Google Drive as the backup destination. The
Google Cloud project and Drive API have been created/enabled manually. No
hosted backup export, Drive authorization, scheduled backup workflow or recovery
key has been configured yet. Do not describe backups as active.

## OAuth publishing prerequisite

Google requires public application information and privacy disclosures before
external production publishing. These exact, text-only routes do not require
authentication or read private website data:

- Homepage: `https://david-abroad.vercel.app/backup-info`
- Privacy: `https://david-abroad.vercel.app/privacy`
- Optional terms: `https://david-abroad.vercel.app/backup-info#terms`

The regular map, journal, photo endpoints and administration remain protected.
Proxy allows only these exact public information paths, with the same CSP,
no-store and no-index headers. They do not call Supabase Auth, so they remain
readable if the database is paused. Public pages use English; visitor language
support and navigation are unchanged.

In Google Auth Platform Branding, use the app name **David Abroad Backups**, the
owner's projects Gmail as support/contact, and the URLs above. If an authorized
domain is requested, use only `david-abroad.vercel.app`, never claim ownership of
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

## Remaining implementation

1. Finish Google publishing and owner authorization using only `drive.file`.
2. Generate a recovery encryption key privately. Keep only the public recipient
   key in automation, with a separate protected copy of the private recovery key
   retained by the owner.
3. Export hosted database/schema/migration history and account data using a
   production-safe supported backup path. Photo objects need separate export.
   Never call local reset/restore against the hosted project.
4. Upload encrypted daily database snapshots and incrementally copy encrypted
   new/changed photo objects, with checksums and an encrypted restore manifest.
   Exclude deployment secrets and plaintext working files from stored exports.
5. Use a private GitHub Actions workflow with production credentials in private
   secrets, no plaintext artifacts, concurrency control, runtime/download/
   storage budgets, privacy-safe failure notifications and explicit retention.
   Respect all GitHub, Drive and Supabase free quotas. The computer need not run.
6. Rehearse restoring an encrypted hosted export into an isolated recovery
   environment before declaring backups operational. Update both disclosures
   to reflect the actual runner, retention and enabled status.

Daily protected email retries are a separate remaining implementation; the
existing first-publication/poll delivery and admin fallback remain unchanged.
Maintenance/backups may help with database activity, but Supabase Free does not
guarantee protection against inactivity pausing.

References: [Google branding](https://support.google.com/cloud/answer/15549049),
[Drive scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth),
[refresh token expiration](https://developers.google.com/identity/protocols/oauth2#expiration),
[Supabase backup guidance](https://supabase.com/docs/guides/platform/backups).
