import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider, useTheme } from './ThemeProvider';
import { installMatchMedia, KEY, runInlineScripts } from './themeTestHarness';

function Probe() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  return (
    <div>
      <output data-testid="pref">{theme}</output>
      <output data-testid="resolved">{String(resolvedTheme)}</output>
      <button type="button" onClick={() => setTheme('light')}>
        set light
      </button>
    </div>
  );
}

const roots: Root[] = [];

/**
 * The real pre-hydration sequence: the server renders the markup (no storage,
 * no OS), the browser runs the inline script before any React code, then React
 * hydrates. `before` runs between the server render and the script, which is
 * where the browser's localStorage/OS state exists.
 */
async function serverThenHydrate(element: ReactElement, before: () => void = () => {}) {
  const markup = renderToString(element);
  const container = document.createElement('div');
  document.body.appendChild(container);
  container.innerHTML = markup;
  before();
  runInlineScripts(container);
  const recoverable: unknown[] = [];
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  const setItem = vi.spyOn(Storage.prototype, 'setItem');
  const themeRoot = () => container.querySelector('.panux-ui-theme')!;
  const beforeHydration = themeRoot().getAttribute('data-theme');
  await act(async () => {
    roots.push(
      hydrateRoot(container, element, { onRecoverableError: (error) => void recoverable.push(error) }),
    );
  });
  return { container, markup, themeRoot, beforeHydration, recoverable, consoleError, setItem };
}

describe('ThemeProvider SSR, script and hydration', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  afterEach(() => {
    for (const root of roots.splice(0)) act(() => root.unmount());
    document.body.innerHTML = '';
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('stored "dark": the script paints dark, hydration keeps it, the context agrees, nothing is written and nothing mismatches (F1)', async () => {
    installMatchMedia(false);
    const result = await serverThenHydrate(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
      () => window.localStorage.setItem(KEY, 'dark'),
    );
    expect(result.beforeHydration).toBe('dark');
    expect(result.themeRoot()).toHaveAttribute('data-theme', 'dark');
    expect(screen.getByTestId('pref')).toHaveTextContent('dark');
    expect(screen.getByTestId('resolved')).toHaveTextContent('dark');
    expect(result.setItem).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(KEY)).toBe('dark');
    expect(result.recoverable).toEqual([]);
    expect(result.consoleError).not.toHaveBeenCalled();
  });

  it('after the hydrated stored "dark", setTheme("light") works (F2)', async () => {
    installMatchMedia(false);
    const user = userEvent.setup();
    const result = await serverThenHydrate(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
      () => window.localStorage.setItem(KEY, 'dark'),
    );
    await user.click(screen.getByText('set light'));
    expect(result.themeRoot()).toHaveAttribute('data-theme', 'light');
    expect(screen.getByTestId('resolved')).toHaveTextContent('light');
    expect(window.localStorage.getItem(KEY)).toBe('light');
  });

  it('the server render is the defaultTheme ("system" renders as light) and hydrating it raises no recoverable error', async () => {
    installMatchMedia(true);
    const result = await serverThenHydrate(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(result.markup).toContain('data-theme="light"');
    expect(result.beforeHydration).toBe('dark');
    expect(result.themeRoot()).toHaveAttribute('data-theme', 'dark');
    expect(screen.getByTestId('pref')).toHaveTextContent('system');
    expect(result.recoverable).toEqual([]);
    expect(result.consoleError).not.toHaveBeenCalled();
    expect(result.setItem).not.toHaveBeenCalled();
  });

  it('defaultTheme="contrast" with nothing stored and a light OS: the script and the runtime both say contrast, nothing is written (F5)', async () => {
    installMatchMedia(false);
    const result = await serverThenHydrate(
      <ThemeProvider defaultTheme="contrast">
        <Probe />
      </ThemeProvider>,
    );
    expect(result.beforeHydration).toBe('contrast');
    expect(result.themeRoot()).toHaveAttribute('data-theme', 'contrast');
    expect(screen.getByTestId('resolved')).toHaveTextContent('contrast');
    expect(result.setItem).not.toHaveBeenCalled();
    expect(result.recoverable).toEqual([]);
  });

  it('a tampered stored value: the script uses defaultTheme, the key is left as it was (F6)', async () => {
    installMatchMedia(true);
    const result = await serverThenHydrate(
      <ThemeProvider defaultTheme="contrast">
        <Probe />
      </ThemeProvider>,
      () => window.localStorage.setItem(KEY, '"><script>alert(1)</script>'),
    );
    expect(result.beforeHydration).toBe('contrast');
    expect(result.themeRoot()).toHaveAttribute('data-theme', 'contrast');
    expect(result.setItem).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(KEY)).toBe('"><script>alert(1)</script>');
  });

  it('controlled "dark" without a storageKey renders no script, so a stored "light" cannot override it (F10)', async () => {
    installMatchMedia(false);
    const element = (
      <ThemeProvider theme="dark">
        <Probe />
      </ThemeProvider>
    );
    expect(renderToStaticMarkup(element)).not.toContain('<script');
    const result = await serverThenHydrate(element, () => window.localStorage.setItem(KEY, 'light'));
    expect(result.themeRoot()).toHaveAttribute('data-theme', 'dark');
    expect(screen.getByTestId('resolved')).toHaveTextContent('dark');
    expect(result.setItem).not.toHaveBeenCalled();
  });

  it('controlled with a storageKey and a differing stored value: the script may paint the stored hint, hydration ends on the controlled value', async () => {
    installMatchMedia(false);
    const result = await serverThenHydrate(
      <ThemeProvider theme="dark" storageKey="hint-key">
        <Probe />
      </ThemeProvider>,
      () => window.localStorage.setItem('hint-key', 'light'),
    );
    // The script ran (it painted the stored hint), then the reconcile corrected it.
    expect(result.beforeHydration).toBe('light');
    expect(result.themeRoot()).toHaveAttribute('data-theme', 'dark');
    expect(screen.getByTestId('resolved')).toHaveTextContent('dark');
    expect(result.setItem).not.toHaveBeenCalled();
    expect(window.localStorage.getItem('hint-key')).toBe('light');
  });

  it('corrects a data-theme that differs from the resolved value after hydration (script/runtime drift)', async () => {
    installMatchMedia(false);
    const element = (
      <ThemeProvider defaultTheme="light">
        <Probe />
      </ThemeProvider>
    );
    const markup = renderToString(element);
    const container = document.createElement('div');
    document.body.appendChild(container);
    container.innerHTML = markup;
    // Something other than React changed the attribute before hydration.
    container.querySelector('.panux-ui-theme')!.setAttribute('data-theme', 'contrast');
    await act(async () => {
      roots.push(hydrateRoot(container, element));
    });
    expect(container.querySelector('.panux-ui-theme')).toHaveAttribute('data-theme', 'light');
  });

  describe('which providers render the script', () => {
    it('uncontrolled always renders it, configured by escaped attributes', () => {
      const html = renderToStaticMarkup(<ThemeProvider storageKey="k" defaultTheme="dark" nonce="n1" />);
      expect(html).toContain('<script');
      expect(html).toContain('data-storage-key="k"');
      expect(html).toContain('data-default-theme="dark"');
      expect(html).toContain('nonce="n1"');
    });

    it('does not leak nonce or storageKey onto the root element', () => {
      const html = renderToStaticMarkup(<ThemeProvider storageKey="k" nonce="n1" />);
      const root = /<div[^>]*>/.exec(html)![0];
      expect(root).not.toContain('nonce');
      expect(root).not.toContain('storageKey');
      expect(root).not.toContain('storagekey');
    });

    it('controlled with an explicit mode and no key renders none', () => {
      for (const theme of ['light', 'dark', 'contrast'] as const) {
        expect(renderToStaticMarkup(<ThemeProvider theme={theme} />)).not.toContain('<script');
      }
    });

    it('controlled with a storageKey renders it, reading only that key', () => {
      const html = renderToStaticMarkup(<ThemeProvider theme="dark" storageKey="hint-key" />);
      expect(html).toContain('<script');
      expect(html).toContain('data-storage-key="hint-key"');
    });

    it('controlled "system" without a key renders it but with an empty key (it must not read the default key)', () => {
      const html = renderToStaticMarkup(<ThemeProvider theme="system" />);
      expect(html).toContain('<script');
      expect(html).toContain('data-storage-key=""');
    });
  });
});
