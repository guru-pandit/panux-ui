---
'@panux-ui/react': minor
---

`Kbd` (Data Display D1-1) - a keyboard key, rendering `<kbd>`. A presentational, server-safe component: no `'use client'`, no context, no data attributes; it imports only `@panux-ui/core/slot` and `@panux-ui/core/visually-hidden`.

- Props: `variant` (`raised | outline | subtle`, default `raised`, today's Prose key look with a thicker block-end edge), `size` (`sm | md | lg`, default `md`, em-relative so a key fits any surrounding Text), `label` and `asChild`, plus full DOM props and `ref` forwarding. No `radius` or `colorScheme`. Defaults live in the recipe (`KBD_DEFAULTS`).
- `label` is for symbol keys: the children go in an `aria-hidden` span followed by a visually hidden label, so the accessible text is exactly the label. It never sets `aria-label`. Under `asChild` the expansion wraps the child's own children. Combinations are composed by the consumer (`<kbd><Kbd>Ctrl</Kbd>+<Kbd>C</Kbd></kbd>`); a platform-aware `combo` prop is post-v1.
- Eight `--panux-kbd-{color, background, border-color, border-width, edge-width, radius, padding-inline, font-size}` variables, seeded in the base rule. The base rule reuses the shared `styles/kbd.ts` factory (the `border` shorthand), so `Prose` and `Kbd` keys look alike. Logical properties only; under forced colours the key takes `Canvas` and `CanvasText` and keeps its edge.
- New `@panux-ui/react/kbd` subpath export and barrel export.
