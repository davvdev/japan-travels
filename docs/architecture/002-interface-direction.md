# ADR 002: Initial interface direction

- Status: Accepted as a starting direction
- Date: 2026-09-27

## Context

The final visual design is intentionally undecided. The desired direction is pastel, minimalist, and Japanese-inspired without becoming theme-park-like or relying on stereotypical ornament.

## Decision

- Begin with a warm paper background, dark green-charcoal text, sakura pink, muted matcha, soft sky blue, and restrained clay accents.
- Use generous negative space, fine rules, asymmetrical editorial composition, simple geometry, and quiet motion.
- Prefer Japanese-capable system serif and sans-serif font stacks so Japanese labels render naturally without build-time font downloads.
- Treat the map, travel photography, and writing as the eventual visual focus.
- Keep color, spacing, type, borders, and elevation as CSS custom properties so the direction can change without rewriting components.
- Meet accessible contrast and reduced-motion needs even while using soft colors.

## Consequences

- The Phase 0 home page is a design study and engineering shell, not an approved final home page.
- Decorative Japanese motifs should be rare and meaningful. The interface should feel calm and editorial before it feels explicitly themed.
- Real photography will be evaluated before finalizing color balance and typography.
