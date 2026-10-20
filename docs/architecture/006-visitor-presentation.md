# 006: Restrained visitor presentation

Status: accepted, October 20, 2026.

This supersedes the visitor visual treatment in 005. The corporate reference
is https://www.fromsoftware.jp/ww/: spacious monochrome navigation over the
landing content, a near-black background and clear sans-serif type. No game
assets, logos, custom fonts or distinctive game interface elements are used.

The visitor theme uses system Arial/Helvetica and Japanese system fallbacks,
upright headings, fine dividers and off-white controls. It removes the angled
panels, condensed italic display face, red decorative accents, textured overlay
and offset shadows from visitor screens. The chosen black-and-white Shiori
favicon is unchanged.

On home, the title and navigation overlay the full-viewport map. A noninteractive
gradient behind the header maintains contrast without dimming the whole map.
Search, zoom and the visit counter sit below navigation. The existing slate
basemap palette, detail layers, city labels, cameras and origin-only referrers
are unchanged. Polls occupy a bounded, scrollable lower corner on desktop;
on phones they follow the map so long choices cannot obscure navigation or
geography. Touch targets remain at least 44 pixels.

The header no longer displays the redundant Private label. Authentication,
invitation checks and publication behavior are unchanged.

Per the owner's requested scope, admin pages, email settings content and the
unsubscribe page retain their previous styling. The shared visitor header is
updated above settings. `journal.css` is imported after the shared styles and
scopes its rules to the visitor shell, access screens and public information.
Theme variables do not reach admin or email content, even after client navigation.

Validation includes the existing unit checks, local desktop/phone navigation,
map interactions, keyboard focus and accessibility checks. Local browser checks
never point at hosted data. The detailed hosted basemap is checked separately
because local tests deliberately support bundled fallback geography.
