---
"@panux-ui/react": minor
---

Add `Tag`: a compact label for a category, a status or a removable filter. Compound parts `Tag.Root`, `Tag.Label`, `Tag.RemoveButton` and `Tag.Group`; variants solid, subtle and outline, sizes sm to lg, five colour schemes and five radii. The remove button requires a `label`, calls `onRemove`, and inside a `Tag.Group` moves focus to the next tag, else the previous, else the group. Server-safe: no client directive, and the click handler exists only when a callback is passed.
