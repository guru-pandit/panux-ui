---
'@panux-ui/core': patch
---

Fix `asChild` on a client component whose child is a Server Component element that is still streaming in. On a client-side navigation React hands the child to `Slot` as a lazy node rather than an element, so `Slot` rendered nothing and warned that the child was not a valid element: a `Checkbox.Root` or `Switch.Root` with `asChild` then threw in development because its input never registered, and a `Radio.Group` with `asChild` silently lost its items. `Slot` now waits for the element to arrive (it suspends, so it needs a `Suspense` boundary above it, which a Next.js App Router page already has) and then merges its props and ref onto it. A hard page load was never affected.
