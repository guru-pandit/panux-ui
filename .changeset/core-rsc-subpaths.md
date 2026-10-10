---
"@panux-ui/core": minor
"@panux-ui/react": patch
---

Make the component subpaths importable and renderable from a Server Component (library-wide RSC defect BQ-8).

`@panux-ui/core`:

- New public subpaths, one per primitive: `@panux-ui/core/slot`, `/portal`, `/visually-hidden`, `/use-controllable-state`, `/use-dismissable`, `/use-focus-trap`, `/use-merged-refs` and `/warn` (`invariant`, `warnOnce`). The barrel `@panux-ui/core` still exports everything and is now thin re-exports of those entries, with no `"use client"` of its own and no duplicated code (the `warnOnce` state exists once).
- `"use client"` is now present on the client-hook entries (`portal`, `use-controllable-state`, `use-dismissable`, `use-focus-trap`); `Portal`'s source directive used to be dropped by core's single-entry build, and the three hook modules had none; each now declares it and keeps it per entry. `slot`, `visually-hidden`, `use-merged-refs` and `warn` carry no directive and load in a Server Component.
- `Slot` is rewritten hook-free. It attaches no ref at all when neither the forwarded ref nor the child's own ref exists (Next's Flight renderer throws "Refs cannot be used in Server Components" for any non-null `ref`), passes a single ref through unchanged (stable identity), and composes two refs only when both exist. This also removes a Rules-of-Hooks violation: the old Slot called a hook after its early return for a non-element child (React 19.2 never threw for it, so this is a correctness cleanup, not a behaviour fix). Behaviour change to note: when both a forwarded ref and a child ref exist the composed ref gets a new identity every render, so a callback ref sees null then the node on each commit (the same trade Radix makes).
- `useMergedRefs` now shares `Slot`'s cleanup-aware composition: a member callback ref that returns a cleanup function (React 19) has it run on detach. Non-breaking.

`@panux-ui/react` (no API change): every component entry now imports `@panux-ui/core` per-primitive subpaths instead of the barrel. A component with no client-only behaviour can be imported from `@panux-ui/react/<component>` into a Server Component and rendered there, including with `asChild`. Refs are not available in a Server Component (a React rule). The `@panux-ui/react` barrel is still a client boundary because it includes `ThemeProvider`.
