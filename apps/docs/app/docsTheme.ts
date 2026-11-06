import type { RootProviderProps } from 'fumadocs-ui/provider/base';

/**
 * Single description of the docs site's theme wiring, shared by the root
 * layout and its tests. Server-safe on purpose (no `'use client'`, no hooks)
 * so the root layout can import it.
 *
 * `next-themes` (active through Fumadocs' `RootProvider`) is the single source
 * of truth for the mode and the only writer of the shared key;
 * `DocsThemeBridge` drives `@panux-ui/react`'s `ThemeProvider` controlled from
 * it (a controlled provider never writes) and passes this key as `storageKey`
 * so the library's pre-paint `ThemeScript` reads the same key `next-themes`'
 * own script reads. The two scripts and both runtimes agree for every valid
 * mode, for nothing stored, and for `system`. A tampered value is repaired to
 * `system` by the bridge after the first render, but for that one load
 * `next-themes` applies it to `<html>` as a class (chrome falls back to
 * Fumadocs' light palette) while Panux's script uses the default (the OS).
 * `app/ThemeScript.drift.test.tsx` fails if the library's default key ever
 * changes without this one (test: "the public ThemeScript's default storage
 * key is the key the docs share with next-themes ('panux-ui-theme')").
 */
export const THEME_STORAGE_KEY = 'panux-ui-theme';

/** The three Panux modes; `next-themes` adds `system` itself (`enableSystem`). */
export const THEME_MODES = ['light', 'dark', 'contrast'] as const;

/** The `theme` option spread onto Fumadocs' `RootProvider`. */
export const rootProviderTheme: NonNullable<RootProviderProps['theme']> = {
  themes: [...THEME_MODES],
  storageKey: THEME_STORAGE_KEY,
  defaultTheme: 'system',
  enableSystem: true,
};
