# ADR 005: Dark map-first visitor interface and languages

- Status: Accepted
- Date: 2026-09-30
- Updated: 2026-10-02 (approved administrator navigation and typography)
- Supersedes the home layout, title, palette, and navigation portions of ADRs 002–004.
- Visitor styling is superseded by [ADR 006](006-visitor-presentation.md).
  Footer details below describe the original decision; the footer was removed
  during the October 20 privacy cleanup.

## Decision

- Use Life in Japan, a text-only condensed/italic wordmark on a straight baseline,
  without skewed/rotated words or decorative kanji watermarks.
- Use dark charcoal surfaces, warm white text, and restrained red accents.
- Home has no intro, story panel, or placeholder: only the shared header, an
  optional horizontally centered active poll, the dominant map, and shared footer.
- The footer contains only the signed-in email and private-by-invitation label.
- Use MapLibre with detailed CARTO Positron vector geography, muted water, real
  zoom/pan, localized labels where the source supports them, red destination
  pins, and grouped nearby markers. The reference is Abroad in Japan's map;
  its keys, assets, and branding are not copied.
- The newest published story's locations have NEW indicators; popup links lead
  to that story or all stories at the destination.
- Replace the Places header menu with a keyboard-accessible map search across
  published destinations. Choosing a result zooms there and opens its popup.
  Stable Places routes and the directory remain available from story links.
- English, Canadian French (Montreal), and Japanese are selectable in the
  visitor header. Language changes update client context immediately and persist
  a validated, non-sensitive SameSite preference cookie (`visitor-locale-v2`).
  The server accepts the previous HTTP-only cookie until a new choice is saved.
  Changing language does not refresh private data or recreate the map; existing
  map labels, controls and popups update in place.
  Interface text, dates, country names, and map controls are localized; authored
  stories/captions/poll text are preserved, not machine-translated.
- Poll deadlines use Montreal time with daylight-saving transitions, even when
  the administrator travels. Language changes do not change the deadline's zone.
- Keep notification settings in one card including its consent button.
- Administration has a persistent sidebar, ordered Stories, Destination polls,
  Invitations, Publication email. Photo uploading and review are integrated
  into story editors rather than a separate Photo Intake page. `/admin` redirects to
  Stories. Back to site remembers the visitor page using a validated internal
  route and falls back to the map; there is no separate dashboard or admin-home
  button. Remove redundant visible page titles and explanatory header panels,
  retaining accessible headings and meaningful form labels.
- Keep admin section headings consistently condensed, bold, italic and uppercase,
  with restrained sizes. Journal and Settings page headings share the same size.
  Hover states remain readable on dark surfaces and use red rather than yellow.
- Loading uses a simple red spinner, without a title/loading splash.
- Phone layouts use readable navigation, 44-pixel touch targets, compact admin
  navigation, stacked form fields, and reduced panel spacing. Journal's title
  panel is content-height, not a fixed-height hero. Short landscape screens
  scroll naturally rather than compressing the map into an unusable strip.

## Consequences

- Map presentation uses medium slate-gray land, muted blue-gray water, neutral parks, subdued
  roads/boundaries, and upright localized labels. Dark map controls and location
  cards use the site's red accents. Pins stay upright while the map tilts.
- The initial Japan camera matches the reference's close perspective: zoom 7,
  bearing 20°, pitch 60°, centered over western Japan. This is a pitched vector
  map, not terrain elevation. Right-button dragging rotates/tilts; Android
  two-finger rotation and tilt remain enabled. No added provider/account is needed.
  On phones only, start at Tokyo (139.7671, 35.6812) with the same zoom/angle;
  viewport changes resize the map without resetting the visitor's camera.

- Map detail requires external CARTO resources; private content remains local.
  If the style cannot be fetched, use local Natural Earth outline geography.
  Keep required attribution visible. Before hosting, recheck basemap provider
  terms/quotas and decide whether to provision a dedicated provider key.
- Prepare both MapLibre module-worker files for local hosting at dev/build time;
  keep CSP narrow and authentication on private routes and data.
- CI intercepts the external map style with local geography, but still exercises
  real WebGL canvas interactions. Actual detailed tiles are separately checked
  in a browser rather than making test reliability depend on a remote service.
- Very small viewports or large/multiple polls may need internal poll scrolling;
  ordinary home layouts should keep the map and footer within the viewport.
