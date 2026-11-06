import { render } from '@testing-library/react';
import { createHash } from 'node:crypto';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from './ThemeProvider';
import { ThemeScript } from './ThemeScript';
import { DEFAULT_STORAGE_KEY } from './themeStore';
import { installMatchMedia, KEY, runInlineScripts } from './themeTestHarness';

/** The script element's text as a browser would see it (React escapes attributes, not this text). */
function scriptOf(element: React.ReactElement): HTMLScriptElement {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(element);
  return host.querySelector('script')!;
}

describe('ThemeScript', () => {
  // jsdom does not execute injected <script> content by default (vitest's
  // jsdom environment doesn't enable `runScripts: 'dangerously'`), so tests
  // below run the text through `runInlineScripts` (themeTestHarness.ts) to
  // see its effect; this first one asserts the static source's shape.
  it('renders a static script that reads its settings from the script element itself', () => {
    const { container } = render(<ThemeScript />);
    const script = container.querySelector('script');
    expect(script).not.toBeNull();
    const source = script!.innerHTML;
    expect(source).toContain('document.currentScript');
    expect(source).toContain('dataset');
    expect(source).toContain('prefers-color-scheme: dark');
    expect(script).toHaveAttribute('data-storage-key', 'panux-ui-theme');
    expect(script).toHaveAttribute('data-default-theme', 'system');
  });

  it('is a plain function component with no hooks', () => {
    expect(ThemeScript.toString()).not.toMatch(/useState|useEffect|useContext/);
  });

  it('renders the script source byte-identically for every prop combination, and never interpolates a prop into it', () => {
    const hostile = '"><img src=x onerror=alert(1)>';
    const sources = [
      <ThemeScript key="a" />,
      <ThemeScript key="b" storageKey="custom" />,
      <ThemeScript key="c" storageKey={hostile} defaultTheme="dark" nonce="n0nce" />,
      <ThemeScript key="d" defaultTheme={hostile as never} />,
      <ThemeScript key="e" storageKey="" />,
    ].map((element) => scriptOf(element).textContent);
    expect(new Set(sources).size).toBe(1);
    for (const needle of [hostile, 'custom', 'n0nce', 'dark"']) {
      expect(sources[0]).not.toContain(needle);
    }
  });

  it('puts a hostile storageKey and defaultTheme only into escaped attributes', () => {
    const hostile = '"><img src=x onerror=alert(1)>';
    const html = renderToStaticMarkup(<ThemeScript storageKey={hostile} defaultTheme={hostile as never} />);
    expect(html).not.toContain('<img');
    expect(html).toContain('data-storage-key="&quot;&gt;&lt;img');
    // A parsed attribute round-trips to exactly what was passed.
    const script = scriptOf(<ThemeScript storageKey={hostile} />);
    expect(script.getAttribute('data-storage-key')).toBe(hostile);
    expect(script.parentElement!.querySelector('img')).toBeNull();
  });

  it("the source's built-in fallback key is the default storageKey", () => {
    const text = scriptOf(<ThemeScript />).textContent!;
    expect(text).toContain(`k='${DEFAULT_STORAGE_KEY}'`);
  });

  it('renders the nonce on the script element when given', () => {
    const script = scriptOf(<ThemeScript nonce="abc123" />);
    expect(script).toHaveAttribute('nonce', 'abc123');
    expect(renderToStaticMarkup(<ThemeScript />)).not.toContain('nonce');
  });

  it('the source hashes to the sha256 documented for CSP (apps/docs Theming page, pinned by ThemeScript.drift.test.tsx "documented CSP hash matches")', () => {
    const text = scriptOf(<ThemeScript />).textContent!;
    const hash = `sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}`;
    expect(hash).toBe('sha256-ONHgQYzsDPUvjzGnLRZZggisz/2XCrG680E83uIv3kU=');
  });
});

/**
 * The main mutation guard: the pre-hydration script and the runtime
 * resolver are two implementations of one rule, so for every stored value x
 * every defaultTheme x both OS preferences, the `data-theme` the script sets
 * must equal the `data-theme` a client render of ThemeProvider produces.
 */
describe('ThemeScript parity with the runtime resolver', () => {
  const stored = [null, 'light', 'dark', 'contrast', 'system', 'banana', '"><script>alert(1)</script>'];
  const defaults = ['light', 'dark', 'contrast', 'system'] as const;
  const cases = stored.flatMap((s) =>
    defaults.flatMap((d) => [true, false].map((os) => [s, d, os] as const)),
  );

  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it.each(cases)('stored %j, defaultTheme %s, OS dark %s: script result equals the runtime result', (value, defaultTheme, osDark) => {
    installMatchMedia(osDark);
    if (value !== null) window.localStorage.setItem(KEY, value);

    const host = document.createElement('div');
    host.innerHTML = renderToStaticMarkup(<ThemeScript storageKey={KEY} defaultTheme={defaultTheme} />);
    runInlineScripts(host);
    const fromScript = host.getAttribute('data-theme');

    const { container, unmount } = render(
      <ThemeProvider storageKey={KEY} defaultTheme={defaultTheme}>
        <p>x</p>
      </ThemeProvider>,
    );
    const fromRuntime = container.querySelector('.panux-ui-theme')!.getAttribute('data-theme');
    unmount();

    expect(fromScript).toMatch(/^(light|dark|contrast)$/);
    expect(fromScript).toBe(fromRuntime);
  });

  it('a hostile storageKey is read as a plain key: the script finds the value stored under exactly that key', () => {
    const hostile = '"><img src=x onerror=alert(1)>';
    installMatchMedia(false);
    window.localStorage.setItem(hostile, 'contrast');
    const host = document.createElement('div');
    host.innerHTML = renderToStaticMarkup(<ThemeScript storageKey={hostile} />);
    runInlineScripts(host);
    expect(host.getAttribute('data-theme')).toBe('contrast');
  });

  it('an empty storageKey on ThemeScript reads nothing (a controlled provider without a key uses it)', () => {
    installMatchMedia(false);
    window.localStorage.setItem('', 'dark');
    window.localStorage.setItem(KEY, 'dark');
    const getItem = vi.spyOn(Storage.prototype, 'getItem');
    const host = document.createElement('div');
    host.innerHTML = renderToStaticMarkup(<ThemeScript storageKey="" defaultTheme="contrast" />);
    runInlineScripts(host);
    expect(host.getAttribute('data-theme')).toBe('contrast');
    expect(getItem).not.toHaveBeenCalled();
  });

  it('a missing matchMedia and a throwing localStorage still yield a valid mode', () => {
    vi.stubGlobal('matchMedia', undefined);
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    try {
      const host = document.createElement('div');
      host.innerHTML = renderToStaticMarkup(<ThemeScript defaultTheme="system" />);
      runInlineScripts(host);
      expect(host.getAttribute('data-theme')).toBe('light');
    } finally {
      vi.restoreAllMocks();
    }
  });
});
