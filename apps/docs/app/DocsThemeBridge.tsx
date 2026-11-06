'use client';

import { ThemeProvider } from '@panux-ui/react';
import type { ThemeMode } from '@panux-ui/tokens';
// `next-themes` is never imported by name (dependencies.md): this re-export is
// the same module instance Fumadocs' `RootProvider` renders, so the context
// is shared. A second copy would see no provider.
import { useTheme } from 'fumadocs-ui/provider/base';
import { useEffect, type ReactNode } from 'react';
import { THEME_MODES, THEME_STORAGE_KEY } from './docsTheme';

function isThemeMode(value: unknown): value is ThemeMode {
  return typeof value === 'string' && (THEME_MODES as readonly string[]).includes(value);
}

/** The four values `next-themes` may legitimately hold for this site's config. */
function isKnownChoice(value: string): boolean {
  return value === 'system' || isThemeMode(value);
}

/**
 * Renders Panux's `ThemeProvider` always CONTROLLED from `next-themes`, so
 * one stored mode drives both Fumadocs' chrome (class on `<html>`) and every
 * `--panux-*` token (`data-theme` on the `ThemeProvider` root). `next-themes`
 * is the single writer of the shared storage key: a controlled
 * `ThemeProvider` never writes storage.
 *
 * Resolution: `resolvedTheme` when it is a valid Panux mode, otherwise the
 * OS preference (`systemTheme`), otherwise `'light'` (the server render,
 * where `next-themes` knows nothing yet). `storageKey` is passed so the
 * provider's pre-paint script reads the same shared key as `next-themes`' own
 * script and paints the stored choice before hydration; the post-hydration
 * reconcile then aligns `data-theme` with the controlled value.
 *
 * A tampered stored value (not one of the three modes or `system`) is
 * repaired: the effect below asks `next-themes` for `'system'`, which writes
 * it back, so the fix never makes the bad value permanent. Until that effect
 * runs, `next-themes` has already applied the tampered value to `<html>` as a
 * class, so the chrome shows Fumadocs' light palette for that one load while
 * the previews follow the OS; that single-load flash comes from `next-themes`'
 * own pre-paint script and is a known upstream residual (PROGRESS.md).
 */
export function DocsThemeBridge({ children }: { children: ReactNode }) {
  const { theme: chosen, resolvedTheme, systemTheme, setTheme } = useTheme();
  const theme: ThemeMode = isThemeMode(resolvedTheme)
    ? resolvedTheme
    : isThemeMode(systemTheme)
      ? systemTheme
      : 'light';

  useEffect(() => {
    if (typeof chosen === 'string' && !isKnownChoice(chosen)) setTheme('system');
  }, [chosen, setTheme]);

  return (
    <ThemeProvider theme={theme} storageKey={THEME_STORAGE_KEY} onThemeChange={setTheme}>
      {children}
    </ThemeProvider>
  );
}
