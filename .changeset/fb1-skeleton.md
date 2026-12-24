---
"@panux-ui/react": minor
---

Add `Skeleton`: a loading placeholder (one `span`). Variants `text`, `rect` (the default) and `circle`; radii `none` to `full` (the circle always uses `full`). While `loading` (the default) it paints a pulsing neutral fill, is `aria-hidden` and `inert`, carries `data-loading`, and its children keep their layout but are hidden; `loading={false}` keeps the same element with none of that. Set `aria-busy` on the loading region yourself. The pulse is an opacity animation that stops under reduced motion, and forced colours draw a 1px edge. `asChild` is supported. Server-safe, no client directive.
