# Japan Travels

An invite-only travel journal for sharing trips with friends and family.

The site will combine a location-based map with a chronological journal. Posts may cover multiple cities, while each city keeps its own page and links directly to the relevant section of a post. Visitors can read, opt into email notifications, and vote in destination polls; a single administrator manages invitations and all published content.

## Status

Phase 0: engineering foundation and initial visual direction.

The current interface is a design study using a pastel, minimalist Japanese-inspired system. It is intentionally easy to revise once real travel photography and content are available.

See [the implementation plan](docs/implementation-plan.md) for the agreed scope, architecture, phases, and acceptance criteria.

## Local development

Requirements: Node.js 24 LTS and npm.

```bash
npm ci
npm run dev
```

Run the complete quality suite with:

```bash
npm run check
npm run test:e2e
```

Configuration names and environment separation rules are documented in [docs/environment.md](docs/environment.md).
