---
'@panux-ui/eslint-plugin': minor
---

Add the `panux/icon-button-label` rule, enabled as an error by `panux.configs.recommended`. It reports provable accessibility misuse of the icon-only buttons from `@panux-ui/react`, and stays silent whenever the file alone cannot prove it (the same "only provable misuse" policy as `panux/blockquote-parts`).

- `missingLabel`: an `IconButton` or `CloseButton` with no `label` attribute and no spread attribute. The type already requires `label`, so this also catches a call site the type does not reach.
- `emptyLabel`: an `IconButton` or `CloseButton` whose `label` is provably empty or whitespace-only (`label=""`, `label={''}`, a template literal without expressions). A variable, a conditional or a spread after the `label` is not judged.
- `labelNotText`: an `IconButton` or `CloseButton` whose `label` is certainly not a string: the bare attribute, `label={null}`, `label={undefined}`, a boolean or a number.
- `iconOnlyButtonNoName`: a plain `Button` with no name the rule can see (an `aria-label`, `aria-labelledby` or `title` that is empty or whitespace-only counts as absent) whose children are absent or exactly one `svg` with no `title`, text, `use` element or `aria-label`. It stays silent on a spread attribute, `asChild`, a `children` attribute and `<svg><use>`.
- Names are resolved through named, aliased, namespace and subpath imports from `@panux-ui/react`; a non-Panux `IconButton` is ignored. `meta.docs.components` is `['icon-button', 'close-button', 'button']`, so the docs spec lists the rule on those three components.
- The import helper is generalised: `createPanuxImports(sourceCode, table)` takes a rule-specific table, so one tracker resolves compound parts and plain components. Each table has a drift test against the real component source. No change to `panux/blockquote-parts`.
