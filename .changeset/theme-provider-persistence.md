---
'@panux-ui/react': minor
---

Fix `ThemeProvider` hydration and persistence (Pre-publish item 10). An uncontrolled provider used to start from `defaultTheme`, never read storage, and overwrite the user's stored choice with the resolved theme on mount; it now reads a validated stored preference, follows the OS, syncs across tabs and providers, and writes only when the user calls `setTheme`.

Behaviour changes (the packages are unpublished 0.0.0, so these are called out here instead of being a major bump):

- `defaultTheme` now defaults to `'system'` (was `'light'`). `defaultTheme` is the fallback used when nothing valid is stored, and what the server renders (`'system'` renders as `light`).
- `useTheme().theme` is now the preference (may be `system`); read `resolvedTheme` for the applied mode.
- The preference is `light | dark | contrast | system`. `ThemePreference` is a new export; `theme`, `defaultTheme` and `onThemeChange` widen to it, so an `onThemeChange` handler may now receive `'system'`. `data-theme` still only ever receives `light | dark | contrast`; `system` follows `prefers-color-scheme` live.
- Writes: an uncontrolled provider writes storage only inside `setTheme` (never on mount, on a storage event, or on an OS change) and writes the preference, `system` included. A controlled provider never writes storage (it used to write its resolved theme on mount).
- Stored values are validated against the four allowed values; anything else counts as nothing stored and is never rewritten or exposed. Every storage access is guarded (no throw, no console output) with an in-memory per-key fallback.
- `useTheme()` returns `{ theme, resolvedTheme, systemTheme, setTheme }` (`UseThemeReturn`, new export); `resolvedTheme` always equals the root's `data-theme`.
- New props: `storageKey` (default `'panux-ui-theme'`; an empty string means the default key when uncontrolled and no key when controlled; a controlled provider reads it only when passed, as a pre-paint hint), `nonce` (CSP), and `ref` on the root element. `ThemeScript` gains `storageKey`, `defaultTheme` and `nonce` (`ThemeScriptProps`, new export).
- `ThemeScript` is configured per provider through escaped attributes (`data-storage-key`, `data-default-theme`); its source is byte-static, so one CSP `sha256` hash (documented on the Theming page) covers every provider. A controlled provider renders it only when given a `storageKey` or `theme="system"`.
- Providers sharing a `storageKey` sync within a tab and across tabs; a post-hydration reconcile aligns `data-theme` with the resolved value.
