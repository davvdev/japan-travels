# ADR 002: Initial interface direction

- Status: Superseded by the Davidoko direction
- Date: 2026-09-27

## Context

The initial interface used a warm pastel Japanese-inspired study. After the
publishing workflow was proven, the chosen direction became more restrained:
the monochrome stone-and-charcoal atmosphere of NieR:Automata combined with the
large-scale, low-clutter hierarchy of FromSoftware's company site.

## Decision

- Use the visitor-facing title **Davidoko**, a wordplay on David and the Japanese
  `doko` (where). The wordmark stays at the upper-left and links home.
- Use warm stone and parchment surfaces, charcoal text, muted taupe controls,
  and a small desaturated olive status accent. Natural photography supplies the
  strongest color.
- Use generous negative space, fine rules, large condensed headings,
  asymmetrical editorial composition, simple geometry, and quiet motion.
- Prefer Japanese-capable system serif and sans-serif font stacks so Japanese labels render naturally without build-time font downloads.
- Treat the map, travel photography, and writing as the eventual visual focus.
- Keep color, spacing, type, borders, and elevation as CSS custom properties so the direction can change without rewriting components.
- Borrow atmosphere and hierarchy from the references, never their logos,
  proprietary artwork, fictional terminology, or exact layouts.
- Meet accessible contrast and reduced-motion needs.

## Consequences

- The Phase 0 pastel home page has been replaced by the first Davidoko Phase 4
  visual pass.
- Decorative Japanese motifs should be rare and meaningful. The interface should feel calm and editorial before it feels explicitly themed.
- Real photography will be evaluated before finalizing color balance and typography.
