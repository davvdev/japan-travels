# 006: Restrained visitor presentation

Status: accepted, October 20, 2026.

The map marker presentation is superseded by [ADR 007](007-city-area-map.md).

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

The refined visitor navigation follows the reference's desktop measurements:
20-pixel regular text, normal tracking and 36-pixel gaps. Its platform font stack
uses a locally served, SIL-licensed Noto Sans JP Latin subset where appropriate;
Japanese glyphs retain platform fallbacks. Smaller viewports use a responsive
grid with 44-pixel targets. The header gradient ends at the header bounds and
search sits below it with an opaque background, keeping the input undimmed.
A resize observer measures the header so wrapped translations, font loading and
text resizing cannot push it over the map controls; CSS provides initial fallbacks.
Centered, concentric locator rings replace the teardrop pins. Groups show their
count inside the ring; the newest story has a second bright ring and a small
outlined NEW label. Hover/focus invert the inner disc without motion or flashing.

Journal, story and place reading pages use lighter blue-charcoal backgrounds,
separate bordered article surfaces, brighter metadata and a 1040-pixel page
width. Story paragraphs use 17-pixel text with a 70-character measure and 1.85
line height. The blog reference informed reading rhythm and contrast; no game
imagery, pixel fonts or other branded elements are reused. Map, admin and email
surfaces keep their existing palettes.

Validation includes the existing unit checks, local desktop/phone navigation,
map interactions, keyboard focus and accessibility checks. Local browser checks
never point at hosted data. The detailed hosted basemap is checked separately
because local tests deliberately support bundled fallback geography.
