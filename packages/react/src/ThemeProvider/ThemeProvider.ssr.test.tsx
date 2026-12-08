import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useState, type ReactElement } from 'react';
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

// React 19 warns "Encountered a script tag while rendering React component" when
// a script element is CREATED on the client. The react-dom this suite runs on
// has no such warning, so a console spy alone would be a false green: every
// test below also asserts structurally that no script element is created or
// inserted by a client render.
describe('ThemeProvider renders its script only when mounted from server HTML', () => {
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

  /** Records every script element added to `target` (any depth) until `stop()`. */
  function watchScripts(target: Node) {
    const added: Element[] = [];
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of Array.from(record.addedNodes)) {
          if (node instanceof Element) {
            if (node.tagName === 'SCRIPT') added.push(node);
            added.push(...Array.from(node.querySelectorAll('script')));
          }
        }
      }
    });
    observer.observe(target, { childList: true, subtree: true });
    return {
      stop() {
        for (const record of observer.takeRecords()) {
          for (const node of Array.from(record.addedNodes)) {
            if (node instanceof Element) {
              if (node.tagName === 'SCRIPT') added.push(node);
              added.push(...Array.from(node.querySelectorAll('script')));
            }
          }
        }
        observer.disconnect();
        return added;
      },
    };
  }

  const scriptWarning = (spy: { mock: { calls: unknown[][] } }) =>
    spy.mock.calls.filter((call) => /script tag/i.test(String(call[0])));

  function Toggle() {
    const [shown, setShown] = useState(false);
    return (
      <div>
        <button type="button" onClick={() => setShown((v) => !v)}>
          toggle provider
        </button>
        {shown ? (
          <ThemeProvider data-testid="late">
            <Probe />
          </ThemeProvider>
        ) : null}
      </div>
    );
  }

  it.each([
    ['uncontrolled', <ThemeProvider key="u" />],
    ['uncontrolled with a key and a nonce', <ThemeProvider key="k" storageKey="k" nonce="n" />],
    ['controlled "system"', <ThemeProvider key="s" theme="system" />],
    ['controlled with a storageKey', <ThemeProvider key="c" theme="dark" storageKey="hint" />],
  ])('a client-only mount (%s) creates no script element and logs no script warning', (_name, element) => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const host = document.createElement('div');
    document.body.appendChild(host);
    const watch = watchScripts(host);
    const createElement = vi.spyOn(document, 'createElement');
    render(element, { container: host });
    expect(host.querySelector('.panux-ui-theme')).not.toBeNull();
    expect(host.querySelectorAll('script')).toHaveLength(0);
    expect(createElement.mock.calls.filter(([tag]) => String(tag).toLowerCase() === 'script')).toHaveLength(0);
    expect(watch.stop()).toHaveLength(0);
    expect(scriptWarning(consoleError)).toEqual([]);
  });

  it('a client-only mount in StrictMode creates no script element either', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    render(
      <StrictMode>
        <ThemeProvider />
      </StrictMode>,
      { container: host },
    );
    expect(host.querySelectorAll('script')).toHaveLength(0);
  });

  it('a client-only mount still reads the stored value on its first commit (no script is needed)', () => {
    installMatchMedia(false);
    window.localStorage.setItem(KEY, 'dark');
    const { container } = render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(container.querySelector('.panux-ui-theme')).toHaveAttribute('data-theme', 'dark');
    expect(screen.getByTestId('resolved')).toHaveTextContent('dark');
  });

  it('a provider mounted by client navigation after hydration creates no script and logs no warning', async () => {
    installMatchMedia(false);
    const user = userEvent.setup();
    // The site-level provider (with its script) comes from the server HTML; the
    // late one is what a client navigation mounts.
    const result = await serverThenHydrate(
      <ThemeProvider>
        <Toggle />
      </ThemeProvider>,
    );
    expect(result.container.querySelectorAll('script')).toHaveLength(1);
    const watch = watchScripts(result.container);
    await user.click(screen.getByText('toggle provider'));
    expect(screen.getByTestId('late')).toHaveAttribute('data-theme', 'light');
    await user.click(screen.getByText('toggle provider'));
    await user.click(screen.getByText('toggle provider'));
    expect(screen.getByTestId('late')).toBeInTheDocument();
    expect(result.container.querySelectorAll('script')).toHaveLength(1);
    expect(watch.stop()).toHaveLength(0);
    expect(scriptWarning(result.consoleError)).toEqual([]);
  });

  it('a provider that mounted from server HTML keeps its script node through re-renders and setTheme, and never adds a second', async () => {
    installMatchMedia(false);
    const user = userEvent.setup();
    const result = await serverThenHydrate(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    const script = result.container.querySelector('script');
    expect(script).not.toBeNull();
    const watch = watchScripts(result.container);
    await user.click(screen.getByText('set light'));
    expect(result.container.querySelectorAll('script')).toHaveLength(1);
    expect(result.container.querySelector('script')).toBe(script);
    expect(watch.stop()).toHaveLength(0);
    expect(scriptWarning(result.consoleError)).toEqual([]);
  });

  it('a hydrated server markup with a controlled "system" provider keeps its one script too', async () => {
    installMatchMedia(false);
    const result = await serverThenHydrate(<ThemeProvider theme="system" />);
    expect(result.container.querySelectorAll('script')).toHaveLength(1);
    expect(result.recoverable).toEqual([]);
  });

  it('the server render still emits the script for every kind that rendered one before', () => {
    expect(renderToString(<ThemeProvider />)).toContain('<script');
    expect(renderToString(<ThemeProvider theme="system" />)).toContain('<script');
    expect(renderToString(<ThemeProvider theme="dark" storageKey="k" />)).toContain('<script');
    expect(renderToString(<ThemeProvider theme="dark" />)).not.toContain('<script');
  });
});
