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

## Runtime

- Node.js: 24 LTS, pinned in `.nvmrc`.
- Package manager: npm with a committed lockfile.
- Install: `npm ci` when a lockfile exists.
- Local server: `npm run dev`.
- Full verification: `npm run check` and `npm run test:e2e`.

## Provider separation

Create independent provider projects or keys for preview and production. Restrict browser tokens by allowed origin and API scope. Rotate any value that is accidentally printed, committed, or exposed to an unintended environment.
