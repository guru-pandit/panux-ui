import { ThemeScript } from '@panux-ui/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_MODES, THEME_STORAGE_KEY, rootProviderTheme } from './docsTheme';

describe('docs theme storage key drift guard', () => {
  it("the public ThemeScript reads the same storage key the docs share with next-themes ('panux-ui-theme')", () => {
    const html = renderToStaticMarkup(<ThemeScript />);
    expect(THEME_STORAGE_KEY).toBe('panux-ui-theme');
    expect(html).toContain(`localStorage.getItem('${THEME_STORAGE_KEY}')`);
  });

  it('configures next-themes with that key, the three Panux modes, and OS fallback', () => {
    expect(rootProviderTheme).toEqual({
      themes: ['light', 'dark', 'contrast'],
      storageKey: 'panux-ui-theme',
      defaultTheme: 'system',
      enableSystem: true,
    });
  });
});

describe('ThemeScript behaviour matches the modes next-themes is configured with', () => {
  const source = () =>
    /<script[^>]*>([\s\S]*)<\/script>/.exec(renderToStaticMarkup(<ThemeScript />))![1]!
      .replace(/&#x27;/g, "'");

  function run(stored: string | null, osDark: boolean) {
    const host = document.createElement('div');
    if (stored !== null) window.localStorage.setItem(THEME_STORAGE_KEY, stored);
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({ matches: osDark, addEventListener() {}, removeEventListener() {} }),
    );
    Object.defineProperty(document, 'currentScript', {
      configurable: true,
      get: () => ({ parentElement: host }),
    });
    new Function(source())();
    return host.getAttribute('data-theme');
  }

  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    window.localStorage.clear();
    vi.unstubAllGlobals();
    // restore the jsdom prototype getter
    delete (document as unknown as Record<string, unknown>).currentScript;
  });

  it.each(THEME_MODES)('applies a stored "%s" exactly (so every mode next-themes persists is honoured before paint)', (mode) => {
    expect(run(mode, false)).toBe(mode);
    expect(run(mode, true)).toBe(mode);
  });

  it('falls back to the OS preference for nothing stored, "system", or a tampered value (this Panux script only; next-themes applies a tampered value to <html> as a class instead)', () => {
    for (const stored of [null, 'system', 'bogus', '"><script>']) {
      window.localStorage.clear();
      expect(run(stored, true), String(stored)).toBe('dark');
      window.localStorage.clear();
      expect(run(stored, false), String(stored)).toBe('light');
    }
  });
});
