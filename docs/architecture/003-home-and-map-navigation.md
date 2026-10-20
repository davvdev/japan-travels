# ADR 003: Home and map navigation direction

- Status: Superseded in part by ADR 005 (home layout, title, and navigation)
- Date: 2026-09-29

## Context

The home page should feel like an entrance to a personal journey, not a feed or
general-purpose dashboard. Two useful references are FromSoftware's visually
dominant, low-clutter landing page and Abroad in Japan's location-led guide map.
The journal begins in Japan but its geography and navigation must allow future
travel in other countries.

## Decision

- Use **Life in Japan** as the visitor-facing title. The
  wordmark stays at the top-left and always links home.
- Make the map the dominant home-page element once the real visitor map is built
  in Phase 4. It initially frames Japan and later expands to other countries
  without changing place or post URLs.
- Show markers only for places with published material. A marker opens the
  stable place page, which then exposes every related story section.
- Put exactly one latest published story beneath the map. The home page will not
  become an infinite feed, archive grid, podcast directory, or playlist page.
- Add a compact **Places** selector/search at the top-right as a complement to
  the map. It lists only published places, is grouped by country/region when
  useful, and becomes the primary compact navigation on small screens.
- Keep journal archives and polls on dedicated routes. An active poll may be
  linked from navigation but does not add another home-page content block.
- Use city/municipality-level representative coordinates for public markers;
  never use photo GPS. Nearby content should share a place marker rather than
  producing a dense field of street-level pins.
- Use the accepted Life in Japan editorial visual system from ADR 004. Borrow the
  references' hierarchy and geographic discovery model, not their branding,
  assets, fictional language, or exact interaction design.
- Do not show country-switching controls until published content exists outside
  Japan. The place selector and country-aware data model provide that growth
  path without an empty control in version 1.

## Consequences

- Phase 3 must preserve country code, region, representative city coordinates,
  stable place slugs, section-to-place relationships, first-publication time,
  and a lead image suitable for the single latest-story feature.
- The map cannot be the only navigation mechanism. Keyboard users, visitors on
  small touch screens, and people who already know the place name need the same
  destinations through the Places control.
- Phase 4 renders a responsive schematic Japan map from published city-level
  records and shows the latest published story beneath it. Markers open stable
  city routes; the searchable Places control, journal archive, story routes, and
  anchored city-section links provide equivalent non-map navigation.
- Future podcast or YouTube collection pages can be added as separate routes
  without expanding the home page.
