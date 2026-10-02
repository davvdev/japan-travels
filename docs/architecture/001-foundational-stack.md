# ADR 001: Foundational application stack

- Status: Accepted
- Date: 2026-09-27
- Mapping decision superseded by [ADR 005](005-dark-map-and-languages.md):
  MapLibre/CARTO renders the map; local city suggestions use an offline catalog.
  Mapbox is optional for worldwide manual search, not implemented worldwide
  reverse geocoding. Hosted provider choices remain subject to launch review.

## Context

Japan Travels needs server-enforced privacy, a low-friction solo-admin workflow, metadata-assisted photo ingestion, location browsing, publication email, and room to grow beyond Japan. Phase 0 also needs a dependable local and CI foundation before service accounts are provisioned.

## Decision

- Build the full-stack web application with Next.js App Router and strict TypeScript.
- Use Node.js 24 LTS for development and CI.
- Use plain CSS with documented design tokens for the initial visual system; avoid binding components to a utility framework before the design stabilizes.
- Use Supabase Postgres, Auth, and private Storage beginning in Phase 1.
- Use Mapbox for map presentation, manual place search, and city-level reverse geocoding beginning in Phase 2.
- Use Resend for publication email beginning in Phase 5.
- Use Vitest for unit/component tests and Playwright for browser flows.
- Deploy previews and production to Vercel, while keeping the application compatible with a conventional Node.js server.
- Keep Next's experimental TypeScript CLI checker disabled while its detached subprocess returns empty captured output under the pinned Node 24 environment; strict `tsc` and Next's compiler-API check remain enabled.

## Consequences

- Server Components are the default; Client Components are introduced only for browser state or interaction.
- Authorization, secret-bearing operations, and provider adapters stay server-side.
- External providers are wrapped behind application modules so storage, maps, email, and video can migrate independently.
- The application remains easy to deploy, but Supabase, Mapbox, Resend, and Vercel are operational dependencies that require separate local, preview, and production configuration.
- End-to-end tests start and exercise a production build rather than the development server.
