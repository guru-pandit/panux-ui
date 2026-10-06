'use client';

import { ThemeProvider } from '@panux-ui/react';
import type { ThemeMode } from '@panux-ui/tokens';
// `next-themes` is never imported by name (dependencies.md): this re-export is
// the same module instance Fumadocs' `RootProvider` renders, so the context
// is shared. A second copy would see no provider.
import { useTheme } from 'fumadocs-ui/provider/base';
import type { ReactNode } from 'react';
import { THEME_MODES } from './docsTheme';

function isThemeMode(value: unknown): value is ThemeMode {
  return typeof value === 'string' && (THEME_MODES as readonly string[]).includes(value);
}

/**
 * Renders Panux's `ThemeProvider` always CONTROLLED from `next-themes`, so
 * one stored mode drives both Fumadocs' chrome (class on `<html>`) and every
 * `--panux-*` token (`data-theme` on the `ThemeProvider` root).
 *
 * Resolution: `resolvedTheme` when it is a valid Panux mode, otherwise the
 * OS preference (`systemTheme`), otherwise `'light'` (the server render,
 * where `next-themes` knows nothing yet; also a client render whose stored
 * value is not a Panux mode). A tampered stored value is therefore not
 * "corrected" by `next-themes`: it stays on `<html>` as a class, so the chrome
 * falls back to Fumadocs' light palette for that one load while the previews
 * follow the OS; `ThemeProvider`'s persistence effect then overwrites the key
 * with the resolved mode, so a reload agrees again (observed in the R1
 * `/e2e-qa`, recorded in PROGRESS.md). There is deliberately no
 * "mounted" gate: `ThemeProvider` persists its resolved theme to
 * `localStorage` from an effect, and a first render pinned to a placeholder
 * would let that effect write `'light'` over the user's stored choice before
 * the real value arrived. The `data-theme` attribute the server renders is
 * corrected before paint by the inline `ThemeScript`; `ThemeProvider`'s root
 * carries `suppressHydrationWarning` for exactly that difference.
 */
export function DocsThemeBridge({ children }: { children: ReactNode }) {
  const { resolvedTheme, systemTheme, setTheme } = useTheme();
  const theme: ThemeMode = isThemeMode(resolvedTheme)
    ? resolvedTheme
    : isThemeMode(systemTheme)
      ? systemTheme
      : 'light';

  return (
    <ThemeProvider theme={theme} onThemeChange={setTheme}>
      {children}
    </ThemeProvider>
  );
}
