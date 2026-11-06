import { ThemeScript } from '@panux-ui/react';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_MODES, THEME_STORAGE_KEY, rootProviderTheme } from './docsTheme';

type Preference = 'light' | 'dark' | 'contrast' | 'system';

function scriptFor(props: { storageKey?: string; defaultTheme?: Preference }) {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(<ThemeScript {...props} />);
  return { host, script: host.querySelector('script')! };
}

describe('docs theme storage key drift guard', () => {
  it("the public ThemeScript's default storage key is the key the docs share with next-themes ('panux-ui-theme')", () => {
    expect(THEME_STORAGE_KEY).toBe('panux-ui-theme');
    expect(renderToStaticMarkup(<ThemeScript />)).toContain(`data-storage-key="${THEME_STORAGE_KEY}"`);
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
  function run(stored: string | null, osDark: boolean, defaultTheme: Preference = 'system') {
    const { host, script } = scriptFor({ storageKey: THEME_STORAGE_KEY, defaultTheme });
    if (stored !== null) window.localStorage.setItem(THEME_STORAGE_KEY, stored);
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({ matches: osDark, addEventListener() {}, removeEventListener() {} }),
    );
    Object.defineProperty(document, 'currentScript', { configurable: true, get: () => script });
    try {
      new Function(script.textContent ?? '')();
    } finally {
      delete (document as unknown as Record<string, unknown>).currentScript;
    }
    return host.getAttribute('data-theme');
  }

  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it.each(THEME_MODES)('applies a stored "%s" exactly (so every mode next-themes persists is honoured before paint)', (mode) => {
    expect(run(mode, false)).toBe(mode);
    expect(run(mode, true)).toBe(mode);
  });

  it('a stored "system" (what next-themes persists for the OS choice) follows the OS', () => {
    expect(run('system', true, 'contrast')).toBe('dark');
    expect(run('system', false, 'contrast')).toBe('light');
  });

  it('nothing stored, or a tampered value, falls back to defaultTheme (the OS for the docs default "system"); next-themes applies a tampered value to <html> as a class instead', () => {
    for (const stored of [null, 'bogus', '"><script>']) {
      window.localStorage.clear();
      expect(run(stored, true), String(stored)).toBe('dark');
      window.localStorage.clear();
      expect(run(stored, false), String(stored)).toBe('light');
      window.localStorage.clear();
      expect(run(stored, true, 'contrast'), String(stored)).toBe('contrast');
    }
  });
});

describe('the documented CSP hash', () => {
  it('documented CSP hash matches', () => {
    const mdx = readFileSync(resolve(__dirname, '../content/docs/theming/index.mdx'), 'utf8');
    const documented = [...mdx.matchAll(/sha256-[A-Za-z0-9+/]+=*/g)].map((match) => match[0]);
    expect(documented.length).toBeGreaterThan(0);
    const { script } = scriptFor({});
    const actual = `sha256-${createHash('sha256').update(script.textContent ?? '', 'utf8').digest('base64')}`;
    expect(new Set(documented)).toEqual(new Set([actual]));
  });

  it('shows the recomputed hash as a quoted CSP source, and one hash covers every provider configuration', () => {
    const mdx = readFileSync(resolve(__dirname, '../content/docs/theming/index.mdx'), 'utf8');
    const texts = [{}, { storageKey: 'other', defaultTheme: 'dark' as const }, { storageKey: '' }].map(
      (props) => scriptFor(props).script.textContent,
    );
    expect(new Set(texts).size).toBe(1);
    const actual = `sha256-${createHash('sha256').update(texts[0] ?? '', 'utf8').digest('base64')}`;
    expect(mdx).toContain(`script-src '${actual}'`);
  });
});
