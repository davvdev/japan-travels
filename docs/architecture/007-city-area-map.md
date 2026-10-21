# 007: Separate city areas instead of clustered markers

Status: accepted, October 20, 2026. Supersedes the marker/cluster presentation
in 005 and 006; the approved camera, map brightness and visitor chrome remain.

Each published destination stays independently selectable at every zoom. There
are no numbered clusters or cluster popups. The map fills its Japanese municipal
area with a muted translucent colour and an outline, below roads and labels.
Clicking an area opens that city's existing story links.

City-name buttons replace circle icons. Each visible label retains a full
44-pixel target, keyboard activation and localized NEW indicator. Screen-space
collision placement keeps close labels apart and away from navigation, search,
controls and polls. Thin leader lines connect displaced labels to their actual
coordinates; the geographic areas and saved coordinates never move. Labels are
updated during pan, zoom, rotation and resize, without recreating focused buttons.
Labels are offset away from area centres so the fill stays visible. On phones,
selection centres the location and opens its popup underneath, clear of the
header and search controls.

Wide phone views limit text names to a small, geographically spread selection.
Selected places, trip stops and the newest story take priority. Zooming in
reveals more names, with all on-screen names available from zoom 6.5; desktop
names remain unrestricted. Hidden names are removed from keyboard navigation,
while all municipal fills, trip stops and search results stay available.

The visited counter doubles as the latest-story shortcut. It frames all mapped
stops, opens the popup for a single stop, or links directly to a story without
mapped places. The counter includes a localized new-stop caption and a continuous
outer glow animated through opacity; reduced-motion preferences keep a static
glow. Using the shortcut or opening the actual story clears the hint. Selecting a
latest-story city also acknowledges it and removes the city's NEW indicators.
Seen IDs are bounded to 100 and stored
per account in localStorage, with same-tab/cross-tab updates and an in-memory
fallback when storage is blocked. This is a browser preference, not a server-side
reading history or a cross-device synchronization feature.

Public, generalized geoBoundaries Japan municipal data is bundled in 64-feature
chunks. Matching happens locally using names and point-in-polygon tests,
including holes. Tokyo means the 23 special wards. The dataset represents 2017,
so it is cartographic context rather than current survey information. The
source, reproduction command and license/attribution notices are recorded in
`public/maps/README.md` and `public/maps/japan-areas/source.json`.

Only static public geography is exempted from authentication under `/maps/`.
Journal data, private media and API permissions are unchanged. No visited city
or private coordinate is sent to an external boundary service. If a boundary
is unavailable, including for destinations outside Japan, that destination
retains its own usable label and popup without inventing a geographic area.

Validation uses all bundled catalog cities, real Kyoto/Nara/Osaka boundaries,
polygon holes, missing-data fallback and label-collision regression checks.
Local browser checks cover separate cities at close and distant zooms, keyboard
and filled-area activation, and desktop/phone readability.
