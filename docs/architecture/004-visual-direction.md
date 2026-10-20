# ADR 004: Life in Japan editorial visual direction

- Status: Superseded in part by ADR 005 (title and dark palette)
- Date: 2026-09-29

## Context

Life in Japan needs a distinctive identity that can frame travel photography without
competing with it. The earlier stone-and-charcoal direction established a useful
minimal base, but it was too quiet for the personal, adventurous character of
the journal.

The new reference point combines two complementary ideas: the weathered,
material atmosphere associated with Sekiro and the bold typographic contrast and
asymmetric editorial energy associated with Persona 5. These are influences,
not templates; Life in Japan must remain its own travel-journal identity.

## Decision

- Use a core palette of paper cream `#F3EBDD`, ink black `#171717`, vermilion
  `#C52B20`, antique gold `#A48447`, and moss `#6B7060`.
- Let material, restraint, and atmosphere inform surfaces: subtle paper grain,
  firm ink rules, sparse gold details, and occasional seal-like red accents.
- Let contrast and composition inform hierarchy: condensed display type,
  deliberate italics, oversized contextual Japanese characters, sharp blocks,
  and asymmetric image placement.
- Alternate quiet cream sections with a small number of loud ink-and-vermilion
  moments. Not every surface should compete for attention.
- Keep travel photography in natural full color. The interface frames the
  images; it does not recolor them to fit the palette.
- Use Japanese typography only when it adds context, such as `旅` for a journey,
  `場所` for places, and `記録` for the journal. It is supporting information,
  never decorative pseudo-Japanese filler.
- Prefer square corners, visible rules, flat color, and graphic shadows. Avoid
  glass effects, rounded SaaS cards, generic gradients, and ornamental motifs
  that reduce Japanese culture to a stereotype.
- Preserve legibility, keyboard focus, reduced-motion behavior, and equivalent
  mobile navigation as the identity evolves.
- Never copy game artwork, logos, icons, characters, fictional terminology, or
  exact screen compositions.

## Consequences

- The visual system lives in CSS tokens and a dedicated editorial layer, so
  future features—including Phase 6 polls—inherit it without changing their
  behavior or data model.
- Visitor pages may be more expressive than admin workflows. Admin screens use
  the same materials and typography but keep forms and status information calm.
- New pages should begin with the existing cream/ink structure, then add one
  purposeful vermilion focal point instead of inventing a new card treatment.
- Visual review must include both desktop and Android-sized layouts because the
  asymmetric composition should collapse cleanly on narrow screens.
