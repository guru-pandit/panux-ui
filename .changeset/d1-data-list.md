---
'@panux-ui/react': minor
---

`DataList` (Data Display D1-3) - a compound description list: `DataList.Root` (`dl`), `DataList.Item` (`div`), `DataList.Label` (`dt`) and `DataList.Value` (`dd`). Presentational and server-safe: no `'use client'`, no context; it imports only `@panux-ui/core/slot`. Also exported as `DataListRoot`, `DataListItem`, `DataListLabel` and `DataListValue`.

- Root props: `orientation` (`vertical | horizontal`, default `vertical`; horizontal is one two-column grid with a subgrid per item, so labels and values line up across rows), `variant` (`plain | divided`, default `plain`; dividers are real borders and stay visible under forced colours), `size` (`sm | md | lg`, default `md`), `stackBelow` (`sm | md`, opt-in: the Root becomes a size container and each item drops to one column below 30rem or 40rem), plus `asChild`, full DOM props and `ref` forwarding on every part. The Root carries `data-orientation` and, with `stackBelow`, `data-stack-below`. No `colorScheme`. Defaults live in the recipe (`DATA_LIST_DEFAULTS`).
- Seven `--panux-data-list-{gap, column-gap, rule, label-width, label-color, font-size, line-height}` variables; the Root, Label and Value base rules reuse the shared `styles/descriptionList.ts` factories that `Prose` also uses. Inside `Prose` the Value resets the block margins of its direct children so the Prose rhythm does not leak in. Logical properties only; the layout flips in right-to-left.
- New `@panux-ui/react/data-list` subpath export and barrel export.
