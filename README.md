# David Abroad

An invite-only travel journal for sharing trips with friends and family.

The site combines a location-based map with a chronological journal. Posts may
cover multiple cities, while each city keeps its own page and links directly to
the relevant section of a post. Visitors can read, opt into first-publication
email notifications, and vote in destination polls. A single administrator
manages invitations, published content, and poll lifecycles.

## Status

Phase 7's local hardening is complete; hosted launch remains a later step.
Invited visitors can pan and zoom a detailed MapLibre map with a CARTO Positron
vector basemap, navigate published city markers,
search visited destinations directly on the map, browse full photo/video stories, manage
publication email consent, and cast or change one choice in an open destination
poll directly above the home-page map. Closed/expired polls disappear from that
area. The home page contains only the active poll(s), map, header, and footer;
the newest story's destination pins are marked NEW. There is never a story panel
or placeholder below the map. The administrator can create, close, archive, and inspect polls. Private
content, photos, results, and mutations are checked against the active session
and current database state.

The current interface uses dark charcoal, warm white, and vermilion accents,
with a text-only Persona-inspired David Abroad wordmark and restrained typography.
Visitor navigation, map controls, Journal, Places, Settings, and dates support
English, Canadian French (Montreal), and Japanese via a persistent language
selector. Author-written stories, captions, place names, and poll options are
not automatically translated. No game assets or branding are copied.
Display headings and graphic panels are responsive so maps, polls, and travel
photography remain usable on desktop and Android-sized screens.

Administration uses one persistent sidebar: Stories, Destination polls,
Invitations, and Publication email. Photo uploads, metadata review, correction,
and processing retries are available directly in the story editor; there is no
separate Photo Intake page. `/admin` opens Stories rather than a
separate dashboard. Back to site returns to the last visitor page; redundant
page introductions are omitted while accessible headings are retained.
On phones, navigation and forms use larger touch targets, less panel spacing,
and stacked invitation/delivery records. The map starts at Tokyo on phones only;
the approved western-Japan desktop camera is unchanged. Mobile map controls use
one search row and a compact zoom/counter row, preserving visible attribution.

The map uses a muted slate palette rather than bright white or near-black
geography. Poll choices use free-text inputs with the browser's standard
existing-city autocomplete dropdowns, rather than custom popups. Exact,
unambiguous city names also associate automatically without selection.
Existing destinations with published stories have a simple location link;
custom choices have no link. Poll closing dates always use 11:59 PM Montreal time.
Creating or unarchiving a poll automatically archives the prior current one.
Closed polls remain on home with voting disabled until archived.
Only the newest poll can be unarchived; older archived polls can only be deleted.
Archives are hidden by default on both admin lists. Draft or archived stories
can be deleted; published stories must first be archived. Deletion requires
confirmation and keeps uploaded story photos available for reuse. Journal
cards use compact titles and content-sized spacing on desktop and phones.

After accepting an invitation, visitors can optionally set a password in
Settings. Login supports both passwords and one-time email links. There is no
public signup, and revoked accounts remain blocked with either sign-in method.
Forgotten passwords can be replaced after signing in with a fresh email link.

The app and private data remain local. Detailed basemap tiles, labels, and
fonts require internet access and are fetched directly from CARTO; no journal
content or photo GPS is sent. If the style request fails, a locally bundled
Natural Earth country outline is used. OpenStreetMap/CARTO attribution remains
visible. `predev` and `prebuild` prepare the same-origin MapLibre worker files.

See [the implementation plan](docs/implementation-plan.md) for the agreed scope, architecture, phases, and acceptance criteria.
The Phase 2 formats, limits, privacy behavior, and retry semantics are recorded
in [the photo intake notes](docs/media-ingest.md).
The Phase 3 authoring workflow and publication invariants are recorded in
[the publishing notes](docs/publishing.md).
Publication-email behavior is recorded in
[the email notification notes](docs/email-notifications.md), and the Phase 6
poll lifecycle is recorded in [the destination poll notes](docs/polls.md).
Rate limits, privacy-safe diagnostics, local backup/export and restore tools,
and the future hosted-launch checklist are in [the operations guide](docs/operations.md).
The remaining provider decisions and launch requirements are recorded in
[the launch readiness checklist](docs/launch-readiness.md).

## Repository privacy

Keep this repository private. Commit only source code, migrations, documentation,
and synthetic test fixtures. Environment files (except `.env.example`), local
backups, tooling, generated map workers, and personal design notes are ignored.
Private photos belong in private storage, never Git or the public asset folder.
Configure hosted secrets through the hosting provider, not repository files.

## Local development

Requirements: Node.js 24 LTS, npm, and rootless Podman. The repository launcher
forces every published Supabase port onto `127.0.0.1` and verifies the result
before reporting success. CI uses the equivalent loopback-only Docker network.

```bash
npm ci
cp .env.example .env.local
npm run local:start
# Copy the publishable and secret keys from `npm run local:status` into .env.local.
npm run local:bootstrap-admin
npm run dev
```

Open Mailpit, select the message for `admin@example.test`, and follow its link
to sign in. Local email is captured on this computer and is never delivered to
the internet.

Local service interfaces:

- Application: http://localhost:3000
- Supabase Studio: http://127.0.0.1:54323
- Captured email (Mailpit): http://127.0.0.1:54324

Useful local-stack commands:

```bash
npm run local:status
npm run test:db
npm run local:reset
npm run local:stop
npm run local:backup
# Use the exact backup ID printed by the previous command:
npm run local:restore-check -- BACKUP_ID
npm run launch:check -- --local
```

Run the complete quality suite with:

```bash
npm run check
npm run test:e2e
```

Configuration names and environment separation rules are documented in [docs/environment.md](docs/environment.md).
