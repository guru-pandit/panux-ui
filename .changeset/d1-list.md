---
'@panux-ui/react': minor
---

`List` (Data Display D1-2) - a compound list: `List.Root` (a `ul`, or an `ol` when `ordered`), `List.Item` (`li`) and `List.Indicator` (`span`, `aria-hidden` by default). Presentational and server-safe: no `'use client'`, no context, no data attributes; it imports only `@panux-ui/core/slot`. Also exported as `ListRoot`, `ListItem` and `ListIndicator`.

- Root props: `ordered`, `start` and `reversed` (passed to the `ol` only), `variant` (`plain | divided`, default `plain`; dividers are real borders and stay visible under forced colours), `size` (`sm | md | lg`, default `md`; font size and item gap), `marker` (`default | none`, default `default`; `none` removes markers and indent and adds `role="list"` for Safari with VoiceOver), plus `asChild`, full DOM props and `ref` forwarding on every part. No `colorScheme`. Defaults live in the recipe (`LIST_DEFAULTS`).
- An Item that holds an Indicator as a direct child becomes a two-column row with its native marker hidden (`:has()`; use `marker="none"` with indicators). Inside `Prose` the Item resets direct-child block margins in that mode so the Prose rhythm does not misalign the row. Nested lists are supported.
- Seven `--panux-list-{gap, indent, marker-color, divider-color, indicator-gap, font-size, line-height}` variables; the base rules reuse the shared `styles/list.ts` factories that `Prose` also uses. Logical properties only; the indent flips in right-to-left.
- New `@panux-ui/react/list` subpath export and barrel export.
