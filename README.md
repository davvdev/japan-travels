# Davidoko

An invite-only travel journal for sharing trips with friends and family.

The site combines a location-based map with a chronological journal. Posts may
cover multiple cities, while each city keeps its own page and links directly to
the relevant section of a post. Visitors can read, opt into first-publication
email notifications, and vote in destination polls. A single administrator
manages invitations, published content, and poll lifecycles.

## Status

Phase 7's local hardening is complete; hosted launch remains a later step.
Invited visitors can pan and zoom a geographic map with real Japan/world
outlines, navigate published city markers,
search the Places menu and directory, browse full photo/video stories, manage
publication email consent, and cast or change one choice in an open destination
poll directly above the home-page map. Closed/expired polls disappear from that
area. If no stories are published, the home page ends at the map without a
latest-story placeholder. The administrator can create, close, archive, and inspect polls. Private
content, photos, results, and mutations are checked against the active session
and current database state.

The current interface uses Davidoko's paper, ink, vermilion, antique-gold, and
moss visual system. Weathered material atmosphere is paired with bold,
asymmetric editorial composition without copying game assets or branding.
Display headings and graphic panels are responsive so maps, polls, and travel
photography remain usable on desktop and Android-sized screens.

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
