# Original Japan Travels implementation plan

> Historical phased plan, preserved as a record of the original decisions.
> The product is now Life in Japan and is hosted on Vercel/Supabase. Later
> changes replaced unpublishing with archiving, added optional passwords and
> poll notifications, moved photo intake into story editing, and use Gmail SMTP,
> saved/custom places, keyed CARTO maps, daily operational jobs, and weekly
> encrypted Drive backups. Refer to [hosted readiness](launch-readiness.md),
> [daily operations](daily-operations.md), and [hosted backups](hosted-backups.md)
> for current status; do not treat this original roadmap as unfinished work.

## 1. Product definition

Japan Travels is a private, invitation-only travel journal. One administrator publishes photo-led stories and occasional YouTube videos. Invited visitors can browse by place or date, subscribe to publication notifications, and vote in destination polls.

The first release prioritizes dependable privacy, a fast photo workflow, and simple administration over visual polish.

### Roles

**Administrator**

- Invite, resend invitations to, and revoke visitors.
- Create, preview, publish, edit, and unpublish posts.
- Upload and organize photos using capture metadata.
- Add YouTube videos.
- Create, close, and archive polls.
- See subscriber status and poll results.

**Visitor**

- Sign in only after a personal invitation.
- Browse the map, place pages, and chronological journal.
- Opt into or out of new-post email notifications.
- Cast or change one vote per open poll.

### Explicitly outside version 1

- Public registration or public pages.
- Comments, reactions, or visitor uploads.
- Native mobile applications.
- Detailed itinerary planning.
- Scheduled publishing.
- Landmark-level map pages and precise public GPS pins.
- Directly hosted video, livestreaming, or video transcoding.
- Treating the website as the primary archive of full-resolution photos.

## 2. Confirmed product behavior

### Access and invitations

- Access is tied to individually invited email addresses.
- Authentication is passwordless through expiring email links.
- Only the administrator can create invitations.
- Registration endpoints are disabled for uninvited addresses.
- Revoking a visitor ends future access without deleting authored site content or aggregate poll history.
- Notification preference is separate from site access.

### Posts, sections, and places

- A post is a chronological story and may span multiple places.
- A post contains ordered sections; each location-specific section links to one
  internal city record.
- Every place has a stable page such as `/places/nara`.
- A place page aggregates relevant post sections and links directly to their anchors, such as `/journal/kyoto-uji-nara#nara`.
- Clicking a map marker opens the place page, never an unrelated earlier location in the post.
- City records are created or reused behind the scenes when the administrator
  confirms a photo suggestion or chooses a city search result. Metadata never
  publishes or creates one without that confirmation.

### Photos

- Uploads are optimized for batches and captions are optional.
- Capture time and GPS metadata are extracted when present.
- Coordinates are reverse-geocoded to propose city groupings.
- The administrator can accept, merge, split, reorder, or manually reassign every suggested group.
- Processed visitor-facing images contain no precise GPS metadata.
- Full-resolution originals remain in the administrator's separate photo backup. Temporary originals uploaded for processing are deleted after verified derivative creation.
- The site stores optimized display images, thumbnails, confirmed place references, capture time, ordering, alt text, and optional captions.

### Video

- Version 1 embeds unlisted YouTube videos.
- The data model stores a provider and provider-specific identifier rather than hard-coding YouTube URLs throughout the application.
- The UI should state the accepted limitation: an unlisted YouTube URL may be reshared outside the private site.

### Publishing and notifications

- Posts move through `draft`, `published`, and `unpublished` states.
- Preview is available only to the administrator.
- Only the first successful publication creates a notification event.
- Later edits and unpublishing do not send another email automatically.
- Visitors explicitly opt in and every notification includes an unsubscribe action that does not revoke site access.

### Polls

- A poll has two or more administrator-defined options and an optional closing time.
- Each active visitor has one vote per poll and may change it while the poll is open.
- Results become visible to a visitor after voting; the administrator can always see them.
- Closing is enforced by the database as well as the interface.
- Results are advisory and never modify posts or an itinerary automatically.

## 3. Proposed technical architecture

The local implementation uses the stack below. Hosted providers remain subject
to the free-tier and privacy decisions in [launch readiness](launch-readiness.md).

| Concern           | Proposed choice                              | Responsibility                                          |
| ----------------- | -------------------------------------------- | ------------------------------------------------------- |
| Web application   | Next.js with TypeScript                      | Server-rendered visitor pages, admin UI, route handlers |
| Hosting           | Vercel                                       | Preview and production deployments                      |
| Database          | Supabase Postgres                            | Content, roles, subscriptions, polls, audit records     |
| Authentication    | Supabase Auth                                | Admin invitations and passwordless email login          |
| Photo storage     | Private Supabase Storage buckets             | Temporary uploads and optimized derivatives             |
| Image processing  | Node runtime using Sharp plus an EXIF parser | Orientation, resizing, thumbnails, metadata removal     |
| Map display       | MapLibre with CARTO Positron                 | Interactive pitched vector map and localized controls   |
| City lookup       | Offline Japan catalog; optional Mapbox       | Local suggestions; worldwide manual search with a token |
| Publication email | Resend                                       | New-post notifications and unsubscribe mail flow        |
| Video             | YouTube embeds                               | Version 1 video delivery                                |
| Testing           | Vitest and Playwright                        | Unit, integration, and end-to-end coverage              |
| CI                | GitHub Actions                               | Type checks, linting, tests, and production build       |

Important architectural rules:

- Secrets and Supabase administrative operations run only on trusted server routes.
- Row-level security is enabled for every exposed application table and storage bucket.
- Authorization is based on a server-controlled profile role, never editable user metadata.
- Visitor pages check authentication on the server before returning content.
- Photo objects stay private; access is authenticated or uses short-lived signed URLs.
- Application code owns provider interfaces for maps, mail, storage, and video to reduce migration cost.

## 4. Information architecture

### Visitor routes

| Route                 | Purpose                                              |
| --------------------- | ---------------------------------------------------- |
| `/login`              | Request an email sign-in link for an invited account |
| `/auth/confirm`       | Complete invitation or sign-in                       |
| `/`                   | Map, optional active poll, shared header and footer  |
| `/journal`            | Reverse-chronological published posts                |
| `/journal/[postSlug]` | Full post with anchored location sections            |
| `/places`             | Searchable/listed place index                        |
| `/places/[placeSlug]` | Place overview and all relevant story sections       |
| `/polls`              | Redirect to the home-page poll                       |
| `/settings`           | Notification preference and sign-out                 |

### Administrator routes

| Route                       | Purpose                                                  |
| --------------------------- | -------------------------------------------------------- |
| `/admin`                    | Redirect to Stories; shared sidebar on every admin route |
| `/admin/posts`              | Story list and new-story entry                           |
| `/admin/posts/new`          | Start a post and batch upload media                      |
| `/admin/posts/[id]`         | Edit, preview, publish, or unpublish                     |
| `/admin/posts/[id]/preview` | Private administrator-only story preview                 |
| `/admin/invitations`        | Invite, resend, revoke, and inspect access               |
| `/admin/notifications`      | Inspect publication delivery state and retry failures    |
| `/admin/polls`              | Create, close, archive, and inspect polls                |

## 5. Data model

All primary keys use UUIDs. All mutable tables include `created_at` and `updated_at`; administrative mutations also record the acting user where useful.

### Identity and access

- `profiles`: auth user ID, email snapshot, display name, role (`admin` or `visitor`), access status.
- `invitations`: normalized email, status, invited-by ID, sent/accepted/expired timestamps. Authentication tokens remain owned by the auth provider.
- `subscriptions`: user ID, enabled flag, subscribed/unsubscribed timestamps.

### Content and geography

- `places`: canonical name, slug, country code, region/prefecture, representative city coordinates, optional summary, active flag.
- `posts`: title, slug, summary, state, trip date range, first-published timestamp, publication version.
- `post_sections`: post ID, place ID when location-specific, heading, body, position, stable anchor.
- `media`: section ID, kind (`photo` or `video`), position, caption, alt text, capture timestamp, processing state.
- `photo_assets`: media ID, private storage paths, dimensions, blur placeholder, source checksum; no public precise coordinates.
- `video_assets`: media ID, provider, external ID, optional start time and thumbnail data.
- `media_ingest_metadata`: temporary admin-only extraction result, including GPS, confidence, and proposed place; removed or reduced after confirmation.

### Notifications

- `publication_events`: one idempotent event per post's first publication.
- `email_deliveries`: event, recipient, provider ID, state, attempt count, and timestamps.

### Polls

- `polls`: question, description, state, opens/closes timestamps.
- `poll_options`: poll ID, label, optional linked place ID, position.
- `poll_votes`: poll ID, option ID, user ID, voted timestamp, with a unique constraint on `(poll_id, user_id)`.

## 6. Photo ingestion workflow

1. The administrator selects a batch and sees local filenames and upload progress.
2. Each source file uploads to a private temporary location using a short-lived upload authorization.
3. A processor normalizes orientation, reads capture time/GPS, creates a display image and thumbnail, strips embedded metadata from derivatives, and calculates a checksum.
4. GPS coordinates are reverse-geocoded at city/place granularity. The raw coordinate is visible only during administrator review.
5. The review screen groups images by suggested place and capture time.
6. The administrator accepts a suggested city or searches for any city inside
   the story editor, reorders images, and optionally supplies captions and alt
   text. Internal place records are created or reused automatically.
7. Confirmation writes durable media records and section assignments.
8. The system verifies derivative files, then deletes the temporary full-resolution upload and precise temporary GPS data.
9. A failed operation remains recoverable and never publishes a partial post.

The completed local spike covers JPEG, HEIC and PNG processing. Before hosting,
verify real Android camera batches, with and without EXIF, orientation, browser
upload reliability, and derivative metadata removal. Video remains on YouTube.

## 7. Delivery phases

### Phase 0: repository and engineering foundation

- Record architecture decisions and environment variable contract.
- Scaffold the web application, formatter, linter, unit tests, and Playwright.
- Configure CI for install, type check, lint, tests, and production build.
- Establish local, preview, and production environment conventions.

**Exit:** A minimal authenticated-shell build can pass CI and deploy to a preview environment without production data.

### Phase 1: identity, invitations, and privacy boundary

- Create database migrations for profiles, invitations, and subscriptions.
- Configure passwordless authentication and disable open signup.
- Implement server-side route protection and admin authorization.
- Add invite, resend, revoke, login, logout, and expired-link flows.
- Add default-deny database and storage policies with policy tests.

**Exit:** An uninvited address cannot create an account or retrieve any private page/data; an invited visitor can sign in; only the administrator can access `/admin`.

### Phase 2: photo metadata and processing spike

- Test representative media formats and metadata conditions.
- Implement temporary private upload, per-file processing, progress, retry, and cleanup.
- Validate that output files do not expose GPS/EXIF data.
- Implement city-level reverse geocoding and manual search fallback.
- Document supported formats and practical upload limits.

**Exit:** A representative batch becomes private optimized images with suggested cities, and temporary originals are safely removed only after successful processing.

The local-first spike uses an offline Japanese city catalog and manual
correction so precise coordinates do not leave the computer. A hosted Mapbox
adapter can replace or extend that provider after the local workflow is proven.

### Phase 3: places and publishing

- Add place, post, section, media, and video migrations.
- Build the draft editor and metadata review/grouping interface.
- Support section ordering, per-photo captions/alt text, and YouTube embeds.
- Build preview, first publication, edit, and unpublish transitions.
- Prevent duplicate slugs, accidental duplicate places, and duplicate publication events.

**Exit:** The administrator can publish a photo-led multi-city story and edit it without triggering a second publication event.

Implemented locally on 2026-09-29. The editor supports one-click photo city
suggestions, inline city search, internal place reuse, ordered anchored sections,
sanitized intake photos, per-item alt text/captions, unlisted YouTube embeds,
private preview, and draft/published/unpublished transitions.
Database tests enforce visitor visibility and first-publication idempotency; the
browser test exercises a GPS-bearing photo through publish, unpublish, and
republish.

### Phase 4: visitor map and journal

- Build the authenticated home page around the place map and exactly one latest
  published story.
- Build chronological journal and post pages.
- Build place index and place pages that aggregate relevant sections.
- Add direct anchored links from a place entry into a multi-location post.
- Add a keyboard- and mobile-accessible Places selector/search as an alternative
  to map navigation.
- Add responsive layouts, loading/error states, and keyboard-accessible controls.

**Exit:** Selecting Nara on the map opens Nara's page, and choosing a multi-city story lands directly on its Nara section.

Implemented locally on 2026-09-29. The home map and latest record link to stable
visitor routes; the journal is reverse chronological; city pages aggregate
their published sections and link back to the exact story anchor. A searchable
Places menu and full directory provide keyboard/mobile alternatives to the map.
Authenticated photo delivery rechecks publication state and never exposes
storage paths or precise photo coordinates. Loading, error, empty, and not-found
states use the Life in Japan visual system. The browser test publishes a Nara story
and verifies the map-to-city-to-anchored-story path before cleanup.

### Phase 5: subscriptions and email

- Add opt-in/out controls and one-click unsubscribe handling.
- Create an idempotent publication outbox and retryable delivery worker.
- Create invitation, sign-in, and publication email templates.
- Configure sender-domain authentication and delivery logging.
- Ensure previews, edits, and republishes cannot accidentally notify users.

**Exit:** A first publication sends exactly one notification to each opted-in active visitor, and unsubscribe works without affecting access.

Implemented locally on 2026-09-29. Account settings keep notification consent
separate from invitation access. First publication atomically snapshots each
eligible subscriber into a unique per-recipient outbox row; edits and
republishes cannot enqueue another. A leased worker delivers through Mailpit
locally or Resend in hosted environments, records provider IDs and retries, and
uses stable provider idempotency keys. Publication messages include signed
unsubscribe links plus one-click unsubscribe headers. The administrator can
inspect and retry delivery records without exposing them to visitors.

### Phase 6: destination polls

- Add poll, option, and vote migrations.
- Build admin create/close/archive flows.
- Build visitor voting, vote changes, and results display.
- Enforce uniqueness, visitor activity, and closing time in database operations.

**Exit:** Each active account has at most one current choice per poll and no vote can be changed after closure.

Implemented locally on 2026-09-29. The administrator can create an immediately
open poll with 2–8 ordered options, optional place links, contextual copy, and an
optional closing time, then close and archive it without deleting its history.
Active invited accounts can cast or replace one choice while the poll is open;
aggregate results become visible after voting and are always visible to the
administrator. Database functions enforce active access, option ownership,
one-vote uniqueness, deadlines, and irreversible closure. RLS hides voter
identities from other visitors. Unit, database, desktop browser, and
Android-sized visual checks cover the complete lifecycle.

### Phase 7: hardening and launch

- Complete end-to-end privacy and role tests.
- Add rate limiting to login, invitation, upload, and voting endpoints.
- Add structured error reporting and privacy-safe operational logs.
- Add database backups, restore instructions, and content/media export instructions.
- Audit accessibility, mobile upload behavior, performance, and dependency security.
- Configure the production domain, sender domain, secrets, and monitoring.

**Exit:** Launch checklist passes, backup/restore is rehearsed, and a clean browser without a session cannot retrieve HTML content, database rows, or stored photos.

Local hardening is finalized on 2026-09-30: persistent database-backed
login/invite/upload/vote limits, nonce-based script policy, private health
checks, privacy-safe operational records, robots exclusion, and database/media
backup/export tools. Restore was rehearsed against 53 tables and 4 private
objects using an isolated database and temporary private bucket. Browser tests
cover anonymous access and active/revoked roles, accessibility, desktop and
Android-sized layouts, upload limits, map interaction, and authoring/email/poll
flows. The home page now uses real locally bundled Japan/world geography with
pan/zoom and clickable visited markers, shows only active polls above the map,
and uses more restrained readable text sizes. With no published stories, there
is no latest-story section or placeholder beneath the map.

The subsequent 2026-09-30 visitor UI refinement supersedes the earlier home
composition: Life in Japan text-only wordmark, dark theme, optional centered poll,
detailed interactive CARTO/MapLibre map with destination search and NEW markers,
no home intro/story section, a footer on every visitor page, one notification
settings card, Montreal poll deadlines, and English/fr-CA/Japanese interfaces.
See [ADR 005](architecture/005-dark-map-and-languages.md) for the current decisions.

The hosted-launch portion is deliberately pending because this version remains
local. Production domain, auth SMTP/sender verification, encrypted secrets,
off-device scheduled backups, provider-specific restore rehearsal, and live
monitoring require hosting setup. See [operations](operations.md) for the exact
checklist; local completion does not mean the hosted exit criteria have passed.

## 8. Test strategy

### Unit tests

- Slug and stable-anchor generation.
- EXIF date/time normalization and city proposal logic.
- Post state transitions and first-publication idempotency.
- Poll open/closed rules and vote replacement.
- YouTube identifier parsing.

### Integration tests

- Database constraints and row-level security for anonymous, visitor, revoked, and administrator sessions.
- Private object access and signed URL expiration behavior.
- Invitation acceptance and revoked-user sessions.
- Publication outbox retry behavior without duplicate deliveries.
- Photo processing output verified to contain no GPS metadata.

### End-to-end tests

- Invite to first login.
- Rejected uninvited login.
- Draft a multi-city post from a photo batch, correct a suggested location, preview, and publish.
- Navigate from a map marker to a place and directly into the matching post section.
- Subscribe, publish once, edit, and verify a single notification.
- Vote, change the vote, close the poll, and reject later changes.

## 9. Security and privacy launch checklist

- Open signup is disabled and tested.
- The sole admin identity is configured outside client-editable metadata.
- Every application table has row-level security enabled and reviewed.
- Every media bucket is private; no stable public object URLs are emitted.
- Administrative keys never enter browser bundles, logs, or source control.
- Exact GPS is absent from delivered images and visitor API responses.
- Revoked accounts lose access promptly.
- Authentication and invitation endpoints are rate-limited.
- `robots.txt` requests no indexing, while authentication remains the real boundary.
- Logs avoid post bodies, email magic links, precise coordinates, and image contents.
- Backups and an export path are documented and tested.

## 10. Deployment and configuration

Expected environments: local development, per-branch preview, and production. Each environment uses separate secrets; production data is never copied into previews.

Configuration groups:

- Application URL and admin identity.
- Supabase project URL, browser key, server secret, and storage buckets.
- MapLibre requires no browser token; optional Mapbox city-search credentials
  stay server-side. Worldwide reverse lookup is a separate remaining decision.
- Resend API key, sender address, and unsubscribe signing secret.
- YouTube privacy warning/configuration; no YouTube API credential is required for basic embeds.
- Rate-limit and error-reporting credentials selected during implementation.

Never commit real environment values. Only the documented `.env.example` is
tracked; local environment files, photos, backups, and personal notes stay out
of Git. Preview and production secrets are configured through the provider.

## 11. Future-compatible seams

- Replace YouTube with private managed video by adding another `video_assets.provider` adapter.
- Add countries by populating `places.country_code`; no Japan-only schema assumptions.
- Add landmark tags beneath a city without changing city map routes.
- Add post digests by consuming existing publication events.
- Add a trip/itinerary entity later without changing the core post-section-place relationship.
- Add comments or reactions only after defining moderation and notification rules.

## 12. Definition of version 1 complete

Version 1 is complete when the administrator can privately invite a visitor, upload and review a metadata-assisted photo batch, publish a multi-location story with an optional YouTube video, and have an opted-in visitor receive one email, browse each location independently from the map, and vote once in a destination poll. All of this must work on current mobile and desktop browsers without exposing private pages, database records, stored photos, or precise image coordinates to an unauthenticated request.
