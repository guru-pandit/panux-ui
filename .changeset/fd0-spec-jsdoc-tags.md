---
'@panux-ui/react': patch
---

Documentation only: `Text`, `Heading`, `Link`, `ThemeProvider` and `ThemeScript` now declare the `data-*` attributes they render as `@dataAttribute` JSDoc tags, which feed the machine-readable spec the docs site serves at `/panux.spec.json`. The tags appear in the published type declarations as comments; no runtime code, prop, type or rendered output changes.
