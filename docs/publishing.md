# Phase 3 places and publishing

Phase 3 turns private, processed intake photos into structured travel stories.
Phase 4 now exposes only active places and published story records through the
authenticated visitor map, journal, and place routes.

## Authoring model

- A `post` is the chronological story and has a unique stable URL slug.
- Each post has ordered `post_sections` with stable anchors. A section can link
  to one internal city- or municipality-level `place`.
- A section has ordered `media` entries. Photos use private sanitized Phase 2
  derivatives; videos store a provider plus external ID and currently support
  unlisted YouTube.
- Captions are optional. Alt text may be drafted later but is required for every
  photo and video before publication.
- Location identity is unique by country, case-insensitive name, and
  case-insensitive region. Location and post slugs are also unique.

The editor groups unattached intake photos by the administrator-reviewed city
suggestion and capture order. A suggestion can create a city-linked section in
one click. If metadata is absent or wrong, each section has an inline city
search. Choosing either option creates or reuses the internal location record;
there is no separate Places administration workflow. The administrator still
chooses the target section and explicitly attaches each photo.

The bundled catalog makes common Japanese cities searchable offline. Setting
`MAPBOX_SECRET_TOKEN` enables worldwide city search on the server. Search is
submitted explicitly instead of querying on every keystroke, and provider
requests use permanent geocoding because the selected city and representative
coordinates are retained for future map pages.

## Photo privacy transition

Attaching a photo is a single database operation. It locks a ready intake row,
creates the durable media and photo-asset records, links the intake item, and
clears exact latitude, longitude, and suggestion distance. The durable tables
contain no precise coordinates.

The sanitized display and thumbnail files are reused rather than copied. If the
photo is removed from an unpublished story, the intake item becomes available
again, but precise GPS remains discarded. An attached intake item cannot be
deleted directly.

## Publication transition

Posts move from `draft` to `published`, then between `published` and
`unpublished`. The database publication function verifies that the story has a
section, at least one complete media entry, and alt text for every item.

The first successful publication writes `first_published_at` and one unique
`publication_events` row in the same transaction. Edits, unpublishing, and
republishing preserve that event and never insert another. Phase 5 will consume
this durable event for notification delivery.

Published stories protect their required structure in the application: the
administrator must unpublish before removing sections or media, and cannot
erase required alt text while a story is live. Text, ordering, captions, and
additions can still be edited without producing another publication event.

## Privacy and access

- Anonymous users have no table privileges.
- Active visitors can read only active places and published posts with their
  related sections and media records.
- Drafts, unpublished posts, intake metadata, and publication events remain
  administrator-only.
- Revoked accounts cannot read published content.
- Mutation functions are executable only through the server-side service role
  and independently verify the active administrator ID.
- Photo storage remains private and is not exposed by a stable public URL.

## Local verification

`npm run test:db` covers row-level visibility, mutation permissions, GPS
removal, intake release, and publication-event idempotency. The Chromium flow
uploads a GPS-bearing image, creates a section from its detected city, exercises
the inline fallback search, attaches and previews the image, publishes,
unpublishes, republishes, and checks that exactly one event exists.
