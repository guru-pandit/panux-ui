import type { RootProviderProps } from 'fumadocs-ui/provider/base';

/**
 * Single description of the docs site's theme wiring, shared by the root
 * layout and its tests. Server-safe on purpose (no `'use client'`, no hooks)
 * so the root layout can import it.
 *
 * `next-themes` (active through Fumadocs' `RootProvider`) is the single source
 * of truth for the mode; `DocsThemeBridge` drives `@panux-ui/react`'s
 * `ThemeProvider` controlled from it. Both share this storage key, which is
 * also the key `ThemeScript` (`@panux-ui/react`) reads before paint, so the
 * two pre-paint scripts and both runtimes agree for every valid mode, for
 * nothing stored, and for `system`. A tampered value is not agreed on:
 * `next-themes` applies it to `<html>` as a class (chrome then falls back to
 * Fumadocs' light palette) while Panux's script uses the OS preference. `app/ThemeScript.drift.test.tsx` fails if the
 * library's key ever changes without this one (test: "the public ThemeScript reads
 * the same storage key the docs share with next-themes ('panux-ui-theme')").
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
