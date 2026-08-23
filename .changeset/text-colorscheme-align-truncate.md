---
"@panux-ui/tokens": minor
"@panux-ui/react": minor
---

`Text` (Phase 2 Typography) — component-tier CSS variables, new props, and a breaking prop rename.

**`@panux-ui/tokens`** (additive only, no existing value changes):
- New top-level `borderWidth` static scale (`hairline`/`thin`/`thick`) — closes two self-flagged `space['1']` placeholders in `packages/react/src/styles/typography.css.ts` (`blockquote.borderLeftWidth`, `link.textUnderlineOffset`).

**`@panux-ui/react`**:
- **Breaking:** `Text`'s `color` prop is renamed to `colorScheme`, and its value set is extended from `default | muted | accent | danger` to `neutral | muted | accent | danger | success | warning` (`default` → `neutral`; `success`/`warning` are new). Migration: `<Text color="default">` → `<Text colorScheme="neutral">`, otherwise a straight rename. No codemod — the package is unpublished at `0.0.0`. `Heading` ships the same `color` → `colorScheme` rename in its own pass — see `.changeset/heading-colorscheme-align-truncate.md`.
- New `align` prop (`start | center | end | justify`, logical values only, no default — inherits) and `truncate` prop (boolean, single-line ellipsis). `align` requires a block-level rendered element (`as="p"`/`as="div"`/a block-level `asChild` target) to have any visible effect — `text-align` only applies within a block container, and `Text`'s default `<span>` is a plain inline box; see the `align` prop's JSDoc. `truncate` works standalone on the default `<span>` with no block-level `as` needed — its recipe variant sets `display: inline-block; max-width: 100%` alongside `white-space: nowrap; overflow: hidden; text-overflow: ellipsis`, which is what actually makes it clamp; a naive `overflow`/`text-overflow` pair alone is a no-op on an inline box.
- New `lineClamp` prop (`-webkit-line-clamp`, a dynamic numeric value applied via inline style, same pattern as `AspectRatio.ratio`/`SimpleGrid.columns`) — takes priority over `truncate` when both are set. Styling hooks `data-truncate`/`data-line-clamp` reflect whichever is active, never both.
- `Text` now emits real, documented component-tier CSS variables (`--panux-text-color`, `--panux-text-font-size`, `--panux-text-font-weight`, `--panux-text-line-height`, `--panux-text-letter-spacing`, `--panux-text-line-clamp`) via vanilla-extract's `createGlobalThemeContract` — the first component in the library to do so, and the template the rest of the Typography category (Heading, Em, Mark, Code, Highlight, Link, Blockquote, Prose) copies this shape from. See `.claude/context/coding-standards.md`'s naming-convention row and `.claude/context/architecture.md` §Design Token System.
- `packages/react/src/styles/typography.css.ts` gained `bodyMetrics`/`heading1Metrics`–`heading6Metrics` sibling exports (fontSize/lineHeight/letterSpacing only, no `fontWeight`/`color`) so `Text`'s recipe can compose a role's metrics without colliding with its own independent `weight`/`colorScheme` axes.
- `apps/docs/scripts/generate-props-tables.mjs` now expands enum prop types to their real union in the Props table type cell instead of the literal word `"enum"` — fixes every existing documented component, not just `Text`.
