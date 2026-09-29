# Japan Travels

An invite-only travel journal for sharing trips with friends and family.

The site will combine a location-based map with a chronological journal. Posts may cover multiple cities, while each city keeps its own page and links directly to the relevant section of a post. Visitors can read, opt into email notifications, and vote in destination polls; a single administrator manages invitations and all published content.

## Status

Phase 2 complete: private photo intake, metadata extraction, safe image
derivatives, city suggestions, and real Android GPS/no-GPS validation. Phase
1's local identity, invitation, and privacy boundary remains enforced. Phase 3
is ready to begin.

The current interface is a design study using a pastel, minimalist Japanese-inspired system. It is intentionally easy to revise once real travel photography and content are available.

See [the implementation plan](docs/implementation-plan.md) for the agreed scope, architecture, phases, and acceptance criteria.
The Phase 2 formats, limits, privacy behavior, and retry semantics are recorded
in [the photo intake notes](docs/media-ingest.md).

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
```

Run the complete quality suite with:

```bash
npm run check
npm run test:e2e
```

Configuration names and environment separation rules are documented in [docs/environment.md](docs/environment.md).
