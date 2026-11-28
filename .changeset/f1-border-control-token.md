---
'@panux-ui/tokens': minor
---

Additive-only token contract change (nothing renamed or revalued). `@panux-ui/tokens` adds the semantic token `colorVars.border.control` (`--panux-border-control`), the edge of a form control: gray step 10 in light (`#7A7A7A`, 4.18:1 on `bg.canvas` and 4.01:1 on `bg.subtle`) and dark (`#7B7B7B`, 4.46:1 and 4.15:1) and gray step 12 in the contrast theme (`#1A1A1A`, 16.96:1 and 16.25:1), so it meets WCAG 1.4.11 (at least 3:1) against both surfaces in every mode. `border.default` and `border.subtle` are unchanged and stay decorative. `ThemeOverride` gains an optional `border.control` key automatically (it is a deep partial of the contract), so `ThemeProvider` accepts `{ border: { control: '#...' } }` with no change in `@panux-ui/react`.
