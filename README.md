# Life in Japan

An invite-only personal journal about travelling Japan, learning Japanese, and
everyday life, shared with friends and family.

The site combines a location-based map with a chronological journal. Posts may
cover multiple cities, while each city keeps its own page and links directly to
the relevant section of a post. Visitors can read, opt into first-publication
email notifications, and vote in destination polls. A single administrator
manages invitations, published content, and poll lifecycles.

Visitor pages use a restrained charcoal and off-white design with upright sans-serif
type. On the landing page, the title and navigation overlay the full-screen map;
its slate geography stays brighter than the surrounding interface. Polls use a
compact dock at the bottom right. Administration and email settings share the
Journal's heading style, spacing, and charcoal palette.

## Status

The production URL is configured through `NEXT_PUBLIC_APP_URL` in Vercel and
the `JOURNAL_APP_URL` secret in GitHub Actions.
Vercel runs the app; Supabase provides authentication, Postgres, and private
photo storage. Gmail SMTP sends invitations, sign-in links, and opt-in story/poll
notifications. No Geoapify account or paid service is required for this setup.

Invited visitors can pan and zoom a detailed MapLibre map with a CARTO Positron
vector basemap, navigate separately shaded Japanese city areas and city labels,
search visited destinations directly on the map, browse full photo/video stories, manage
publication email consent, and cast or change one choice in an open destination
poll alongside the home-page map. Closed polls remain visible with totals
for invited visitors until archived. The home page contains only the current
unarchived poll, if one exists, map, and header;
the newest unseen story's city labels have a localized NEW indicator. The visited counter
frames that story's locations, or opens the story if it has no mapped locations.
A warm outer glow and an explicit new-stop link clear after using the shortcut,
selecting one of its cities, or reading the story. The city's NEW labels clear
at the same time and stay cleared across reloads. Seen story IDs are saved per
account in this browser. Reduced-motion preferences keep a static glow.
On phones the counter uses a compact single row, with a short new-stop hint and
the same touch target and shortcut, leaving more of the map visible.
There is never a story panel
or placeholder below the map. The administrator can create, close, archive, and inspect polls. Private
content, photos, results, and mutations are checked against the active session
and current database state.

Visitor navigation, map controls, Journal, Places, Settings, and dates support
English, French, and Japanese via a persistent language
selector. Author-written stories, captions, place names, and poll options are
not automatically translated. No game assets or branding are copied.
Display headings and graphic panels are responsive so maps, polls, and travel
photography remain usable on desktop and Android-sized screens.
The shared presentation uses locally hosted Shippori Mincho headings,
navigation and story prose, quiet ink surfaces, warm ivory text,
persimmon actions and celadon details. Fine rules and open journal rows give
the writing a printed-book rhythm. Visitor,
administrator, authentication and public information pages share this theme.
Japanese font subsets load only when their characters are needed; their SIL
Open Font License is included with the font files.
Licensed fonts and public geography bypass authentication and can be cached by
the browser and CDN. Private pages and media remain uncached and access-checked.
Photo delivery checks its published story in one joined, session-scoped database
read before downloading the sanitized image. Story media and display metadata
also load in one read, including captions and videos, without exposing storage paths.
The home page shares one request-scoped published-content index for its places,
latest story and routes. Map code, basemap style and municipal geography load
in parallel, and label positioning batches layout reads while panning.
Phone maps cap their WebGL resolution at 1.5x while controls and city-name buttons
stay at native resolution. Label collisions run at most once per animation frame.
Terrain rasters reuse zoom-10 detail at closer zooms; vector roads and buildings
retain their normal detail. Successful public basemap styles are reused in memory
for five minutes, and an unresponsive provider falls back after five seconds.
Language changes update immediately in the browser, without refetching journal
data or rebuilding the map. The camera, open popup, selected trip and unsaved
inputs stay in place. Date/country formatters are reused, and versioned map-worker
files can be cached across visits and safely replaced on package upgrades.
Journal filters are All, Travels and Thoughts; the existing filter URLs remain
compatible with bookmarks. Filters update the loaded stories and browser history
without another server request. The three main navigation links fully prefetch
their authorized pages in the browser; private HTTP responses remain uncached.
Phone navigation keeps language at the upper right and account actions in a
compact menu. Trip selection expands on demand, map tools leave the center open,
and the language selector opens an anchored, keyboard-accessible menu on every
device. Phone headers use a dark surface for consistent readability. City
selection and search animate the camera before opening the popup,
and portrait/landscape maps fit the viewport. Wide phone views show a small,
geographically spread selection of city names, prioritizing the selected city,
trip and latest story. More names appear as the visitor zooms in; every filled
area stays individually selectable. Visible labels use nearby free space.

Administration uses the same header style as the visitor site, with Stories,
Polls, Invitations, and Email. Page titles and spacing follow Journal.
Admin section links fully prefetch their authorized pages. Story editor and
preview links warm on pointer, keyboard focus or touch intent, avoiding loads
for every story at once. Show/hide archives filters the loaded stories and polls
immediately, with bookmarkable URLs and browser history; unsaved poll inputs stay
in place. Mutations still validate on the server and refresh the affected pages.
The editor loads its story, sections, locations and media in one joined read,
alongside its photo library and publication record. Preview skips those two
unused reads, and poll options, linked locations and votes load together.
Dates in story, invitation, delivery and poll lists reuse their formatters.
Photo uploads, metadata review, correction,
and processing retries are available directly in the story editor; there is no
separate Photo Intake page. `/admin` opens Stories rather than a
separate dashboard. BACK always returns to the home page.
On phones, navigation and forms use larger touch targets, less panel spacing,
and stacked invitation/delivery records. The map starts at Tokyo on phones;
desktop opening views place Gotō near the left edge and Yakushima near the
bottom, with modest coastal margins and Okinawa outside the initial view.
Mobile map controls use one search row, a vertical zoom/reset group at the right,
and the visited counter at the bottom left, preserving visible attribution.

The map uses blue-teal water, green land, jade woodland and coordinated city
fills. Mapzen terrain tiles provide subtle hillshading, with attribution.
Multi-stop stories appear as approximate routes following section order,
including return visits. Selecting a trip emphasizes its line and every stop;
selecting a city emphasizes the city and its associated trip. Routes do not
appear for single-city stories. Reset View restores the opening camera.
Polls sit at the bottom right of the map in a collapsible dock. Phones start
with the dock collapsed, leaving the map visible until the visitor expands it.
Selecting a city on phones minimizes the poll to keep its story popup readable.
Settings uses separate journal and destination-poll email toggles.

Poll choices use free-text inputs with the browser's standard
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

Production content stays in private Supabase storage/database tables behind
invitation-based access. Detailed basemap tiles, labels, and fonts require
internet access and are fetched directly from CARTO using an origin-restricted,
browser-visible key; no journal content or photo GPS is sent. If the key is
absent or the style request fails, a locally bundled
Natural Earth country outline is used. OpenStreetMap/CARTO attribution remains
visible. `predev` and `prebuild` prepare the same-origin MapLibre worker files.

City search includes the bundled Japan catalog and saved custom places. For
other locations, add a custom city/name, region, country code, and map pin
directly in the story editor. No worldwide geocoding service is configured.

Daily GitHub Actions retry due publication emails and check database/storage
usage and delivery/cleanup problems. The manual Publication Email control stays
available. Healthy runs send no owner alert; workflow failures notify the owner.
Independent weekly backups encrypt the database and private media before
uploading to the owner's private Google Drive backup folder. Free tiers remain
subject to quotas and availability; daily activity does not guarantee Supabase
will never pause the project.

Five clearly labeled, fictional DEMO stories are temporarily published for
map/journal testing in Tokyo, Kyoto, Osaka, Nara, and Hiroshima. Their synthetic
images contain no GPS and no publication emails were sent. Archive/delete them
through Administration when testing is finished. Exact fixture and image
ownership is recorded locally in `.local-tools/demo-stories/manifest.json` so
later cleanup can avoid real stories, photos, and reused destinations.

See [the original implementation plan](docs/implementation-plan.md) for historical scope, phases, and acceptance criteria.
Formats, limits, privacy behavior, and retry semantics are recorded
in [the photo intake notes](docs/media-ingest.md).
The authoring workflow and publication invariants are recorded in
[the publishing notes](docs/publishing.md).
Publication-email behavior is recorded in
[the email notification notes](docs/email-notifications.md), and the
poll lifecycle is recorded in [the destination poll notes](docs/polls.md).
Rate limits, privacy-safe diagnostics, local backup/export and restore tools,
and hosted operations are in [the operations guide](docs/operations.md).
Current deployment status and remaining hands-on acceptance checks are recorded
in [hosted readiness](docs/launch-readiness.md). Scheduled jobs and recovery are
documented in [daily operations](docs/daily-operations.md) and
[hosted backups](docs/hosted-backups.md).

## Repository privacy

Keep this repository private. Commit only source code, migrations, documentation,
and synthetic test fixtures. Environment files (except `.env.example`), local
backups, tooling, generated map workers, and personal design notes are ignored.
Original design notes are archived locally in `.local-tools/design-notes/`;
they are not committed or deployed.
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
