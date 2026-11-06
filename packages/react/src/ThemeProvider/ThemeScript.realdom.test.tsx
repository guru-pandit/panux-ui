import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ThemeProvider } from './ThemeProvider';
import { ThemeScript } from './ThemeScript';

/**
 * The other script tests run the source through `new Function` with a faked
 * `document.currentScript`. This file lets a real DOM (jsdom with
 * `runScripts: 'dangerously'`) parse the server markup and execute the
 * `<script>` element itself, so `currentScript`, `parentElement`, `dataset`
 * and attribute unescaping are the engine's, not the harness's.
 */

// jsdom ships no type declarations in this workspace.
const { JSDOM } = createRequire(import.meta.url)('jsdom') as {
  JSDOM: new (
    html: string,
    options?: {
      url: string;
      runScripts: 'dangerously';
      beforeParse(window: { matchMedia?: unknown; localStorage: Storage }): void;
    },
  ) => { window: Window & { document: Document } };
};

function bootInRealDom(html: string, opts: { stored?: Record<string, string>; osDark?: boolean } = {}) {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`, {
    url: 'https://panux.test/',
    runScripts: 'dangerously',
    beforeParse(window) {
      for (const [k, v] of Object.entries(opts.stored ?? {})) window.localStorage.setItem(k, v);
      window.matchMedia = (query: string) => ({
        matches: query === '(prefers-color-scheme: dark)' && opts.osDark === true,
        media: query,
        addEventListener() {},
        removeEventListener() {},
      });
    },
  });
  return dom.window.document.querySelector('.panux-ui-theme') as HTMLElement;
}

describe('ThemeScript executed by a real DOM from server markup', () => {
  it('a stored "contrast" is applied to the provider root by the real <script>', () => {
    const root = bootInRealDom(renderToString(<ThemeProvider />), { stored: { 'panux-ui-theme': 'contrast' } });
    expect(root.getAttribute('data-theme')).toBe('contrast');
  });

  it('nothing stored: "system" follows the OS (dark and light)', () => {
    expect(bootInRealDom(renderToString(<ThemeProvider />), { osDark: true }).getAttribute('data-theme')).toBe('dark');
    expect(bootInRealDom(renderToString(<ThemeProvider />), { osDark: false }).getAttribute('data-theme')).toBe('light');
  });

  it('a tampered stored value falls back to defaultTheme, and the value is left in storage', () => {
    const html = renderToString(<ThemeProvider defaultTheme="contrast" />);
    const root = bootInRealDom(html, { stored: { 'panux-ui-theme': 'banana' } });
    expect(root.getAttribute('data-theme')).toBe('contrast');
    expect(root.ownerDocument.defaultView!.localStorage.getItem('panux-ui-theme')).toBe('banana');
  });

  it('a hostile storageKey round-trips through the escaped attribute and finds exactly that key', () => {
    const hostile = '"><img src=x onerror=alert(1)>';
    const html = renderToString(<ThemeProvider storageKey={hostile} nonce="abc" />);
    const root = bootInRealDom(html, { stored: { [hostile]: 'dark' } });
    expect(root.getAttribute('data-theme')).toBe('dark');
    expect(root.ownerDocument.querySelector('img')).toBeNull();
    expect(root.querySelector('script')!.getAttribute('nonce')).toBe('abc');
  });

  it('two providers on one page are each corrected by their own script and key', () => {
    const html = renderToString(
      <>
        <ThemeProvider storageKey="a" />
        <ThemeProvider storageKey="b" />
      </>,
    );
    const first = bootInRealDom(html, { stored: { a: 'dark', b: 'contrast' } });
    const roots = first.ownerDocument.querySelectorAll('.panux-ui-theme');
    expect(Array.from(roots).map((r) => r.getAttribute('data-theme'))).toEqual(['dark', 'contrast']);
  });

  it('a controlled provider with no key reads nothing (empty-key convention) and paints the OS', () => {
    const root = bootInRealDom(renderToString(<ThemeProvider theme="system" />), {
      stored: { '': 'contrast', 'panux-ui-theme': 'contrast' },
      osDark: true,
    });
    expect(root.getAttribute('data-theme')).toBe('dark');
  });
});

describe('the documented CSP hash, recomputed from the real script text', () => {
  const sourceHash = (() => {
    const host = new JSDOM(renderToStaticMarkup(<ThemeScript />)).window.document;
    const text = host.querySelector('script')!.textContent!;
    return `sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}`;
  })();

  it('is the hash the Theming docs page shows, inside a quoted script-src source', () => {
    const mdx = readFileSync(resolve(__dirname, '../../../../apps/docs/content/docs/theming/index.mdx'), 'utf8');
    expect(mdx).toContain(`script-src '${sourceHash}'`);
  });

  it('is the same for every provider configuration (one hash covers all)', () => {
    const texts = [
      renderToStaticMarkup(<ThemeProvider />),
      renderToStaticMarkup(<ThemeProvider storageKey="x" defaultTheme="dark" nonce="n" />),
      renderToStaticMarkup(<ThemeProvider theme="system" />),
    ].map((html) => new JSDOM(html).window.document.querySelector('script')!.textContent);
    expect(new Set(texts).size).toBe(1);
  });
});
