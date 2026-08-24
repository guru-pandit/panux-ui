---
"@panux-ui/react": minor
---

`Em` (Phase 2 Typography, component 3 of 9) — new semantic stress-emphasis component, rendering `<em>`.

- `Em` is deliberately NOT a variant-bearing component, unlike every other Typography component so far (`Text`, `Heading`): per the approved Q5 resolution (`.claude/PROGRESS.md`, 2026-08-19), it has no `size`/`weight`/`colorScheme`/`align`/`truncate`/`lineClamp` props at all. Its recipe (`packages/react/src/Em/Em.css.ts`) is `{ fontStyle: 'italic' }` and nothing else — every other typographic property inherits from whatever ancestor renders it, since `<em>` is a fragment inside someone else's type context (`<Text size="lg"><Em size="sm">` has no correct answer). No component-tier CSS variable contract either — there is nothing for a consumer to override per-instance beyond the italic.
- Supports `asChild` (via the shared `Slot` primitive, takes priority over `as`) and `as` (defaults to `'em'`), full `ComponentPropsWithoutRef<'em'>` forwarding, and `ref` forwarding (`<em>` maps to the DOM lib's `HTMLElement`, not a dedicated `HTMLEmElement`).
- New `em` role export added to the shared `packages/react/src/styles/typography.css.ts` fragment module — deliberately does NOT spread `textBase` (would leak `color`/`lineHeight`/`margin` onto every `<Em>`, breaking inheritance, e.g. `<Text colorScheme="muted"><Em>` would otherwise render at full-strength foreground instead of muted). Two new real-build guards in `packages/react/scripts/verify-css-scoping.test.ts` pin this against Em's actual compiled CSS output (inheritance guard + no-component-token guard), both mutation-tested during implementation.
- The Typography category's shared `CANONICAL RULE` comment (`typography.css.ts`, added in the `Text` pass) is amended: `Em` is inline-default but ships no `truncate` variant at all, so the rule is conditionally-vacuous for it unless a future approved plan adds one. Use `<Text truncate>` wrapping an `<Em>` for truncation instead.
- New `@panux-ui/react/em` subpath export, barrel export from `packages/react/src/index.ts`.
