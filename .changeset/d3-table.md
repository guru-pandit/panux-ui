---
"@panux-ui/react": minor
---

Add `Table`: a data table. Compound parts `Table.Root`, `Table.Caption`, `Table.Header`, `Table.Body`, `Table.Footer`, `Table.Row`, `Table.HeaderCell`, `Table.Cell`, `Table.ScrollArea`, `Table.SortButton`, `Table.Loading`, `Table.Empty` and `Table.Error`; variants plain, outline and subtle, sizes sm to lg, four radii, striped rows and a sticky header. The `status` prop (ready, loading, empty, error) is your data: the Root always carries `data-status`, and a status part is shown only while it matches. `Table.HeaderCell` takes `sort` (sets `aria-sort` and `data-sort`) and `Table.SortButton` draws the arrow from it. Server-safe: no client directive, and no handler of its own.
