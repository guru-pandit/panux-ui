---
"@panux-ui/react": patch
"@panux-ui/core": patch
"@panux-ui/tokens": patch
"@panux-ui/eslint-plugin": patch
---

Fix the `exports` maps so a CommonJS consumer under `node16` or `nodenext` resolves the `.d.cts` declarations and an ES module consumer resolves `.d.ts`. Each entry now nests `types` under its `import` and `require` conditions (`@arethetypeswrong/cli` reported "Masquerading as ESM" before). Every `.d.ts` path is unchanged and the package-level `types` field stays, so existing consumers keep resolving. The packed tarballs of all four public packages now pass `@arethetypeswrong/cli` (node16 and bundler modes) and `publint --strict`.
