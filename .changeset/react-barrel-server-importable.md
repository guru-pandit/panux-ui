---
'@panux-ui/react': patch
---

The `@panux-ui/react` barrel is now server-importable (no API change: no export added or removed). `dist/index.js` and `dist/index.cjs` no longer open with `"use client"`: the build no longer inlines client entries into the barrel, it re-exports the sibling `theme-provider` output instead. A Server Component can import `Container`, `Text`, `Heading` and the other non-interactive components from `@panux-ui/react`; only `ThemeProvider`, `useTheme` and `ThemeScript` are client references. Those three exports are now the same module instance as `@panux-ui/react/theme-provider` (previously the barrel and the subpath each carried a private `ThemeContext`, so `ThemeProvider` from one and `useTheme` from the other threw). `@panux-ui/react/styles.css` is unchanged. Subpath imports remain the minimal-graph form.
