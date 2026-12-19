---
'@panux-ui/react': minor
---

`Card` (Data Display D1-4) - a compound container: `Card.Root`, `Card.Header`, `Card.Title` (`h3`), `Card.Description`, `Card.Body` and `Card.Footer`. Presentational and server-safe: no `'use client'`, no context; it imports only `@panux-ui/core/slot`. Also exported as `CardRoot`, `CardHeader`, `CardTitle`, `CardDescription`, `CardBody` and `CardFooter`.

- Root props: `variant` (`outline | subtle | elevated`, default `outline`; every variant keeps a border box, so switching never moves the layout, and `elevated` gains a hairline in the dark and contrast themes), `size` (`sm | md | lg`, default `md`), `radius` (`none | sm | md | lg | full`, default `lg`), `interactive` and `asChild`, plus full DOM props and `ref` forwarding on every part. No `colorScheme`. Defaults live in the recipe (`CARD_DEFAULTS`).
- `interactive` makes the whole Card one hit area: put a link or button inside `Card.Title` (the heading keeps its role) and it is stretched over the Card; other controls inside the Card stay independently clickable above it; the focus ring is drawn on the Card only while the Title link or button is focus-visible (`:has(<Title> a:focus-visible)` and `:has(<Title> button:focus-visible)`, with a fallback for both in browsers without `:has()`), so a focused Body link or Footer button shows only its own ring. The Card carries `data-interactive` and reaches the minimum target size.
- Eight `--panux-card-{bg, border-color, shadow, radius, padding, gap, title-size, footer-bg}` variables; the surface comes from the shared `styles/surface.ts` factories. Forced colours drop the shadow and keep a `CanvasText` edge and a `Highlight` ring. Logical properties only.
- New `@panux-ui/react/card` subpath export and barrel export.
