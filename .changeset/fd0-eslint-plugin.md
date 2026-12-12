---
'@panux-ui/eslint-plugin': minor
---

The first real rule, `panux/blockquote-parts`, and the plugin scaffolding around it. The rule reports only provable misuse of `Blockquote.Root`, `Blockquote.Content` and `Blockquote.Caption`: a Caption that is not a child of a Root (`captionOutsideRoot`), and an `asChild` child whose lowercase tag does not match the part's element (`asChildTagMismatch`). It stays silent on a part returned from a helper component, a tree held in a variable or passed to a call, a part under a component it does not know, an `asChild` that a later spread may override, or a part imported from anywhere but `@panux-ui/react` (named, aliased, namespace and subpath imports are tracked).

- Flat config only: `import panux from '@panux-ui/eslint-plugin'; export default [panux.configs.recommended];` registers the plugin as `panux` and enables the rule as an error. `rules`, `meta` and the existing `version` export are also exported.
- New runtime dependency: `@typescript-eslint/utils` (exact `8.65.0`, MIT). New peer dependencies: `eslint` `^9.0.0` (ESLint 10 is untested and not claimed) and `typescript` `>=4.8.4 <6.1.0`, the required peer range of `@typescript-eslint/utils`. No other runtime dependency; the rule reads only the syntax tree (no network, no file access, no eval).
- Per-rule documentation lives in the repository (`packages/eslint-plugin/docs/rules/`) and the README; the published tarball carries `dist` only. The rule's `meta.docs.url` points at `https://panux-ui.vercel.app/docs/rules/<name>`, which does not resolve until the docs site gets a rules section.
