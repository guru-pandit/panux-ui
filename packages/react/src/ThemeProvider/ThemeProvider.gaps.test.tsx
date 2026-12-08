import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, type ReactElement } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider, useTheme } from './ThemeProvider';
import { themeOverrideToStyle } from './themeOverrideToStyle';
import { installMatchMedia, KEY, runInlineScripts } from './themeTestHarness';
import type { ThemePreference } from './themeStore';

function Probe({ id = '' }: { id?: string }) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const prefs: ThemePreference[] = ['light', 'dark', 'contrast', 'system'];
  return (
    <div>
      <output data-testid={`pref${id}`}>{theme}</output>
      <output data-testid={`resolved${id}`}>{String(resolvedTheme)}</output>
      {prefs.map((p) => (
        <button key={p} type="button" onClick={() => setTheme(p)}>
          {`${id}set ${p}`}
        </button>
      ))}
      <button type="button" onClick={() => setTheme('banana' as never)}>
        {`${id}set banana`}
      </button>
    </div>
  );
}

const roots = () => Array.from(document.querySelectorAll<HTMLElement>('.panux-ui-theme'));
const themes = () => roots().map((r) => r.getAttribute('data-theme'));
const storageCount = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls.filter(([type]) => type === 'storage').length;

function storageEvent(key: string | null) {
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key }));
  });
}

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('ThemeProvider subscriptions and lifecycle', () => {
  it('many providers sharing a key: one setTheme moves them all, and every listener is removed on unmount', async () => {
    installMatchMedia(false);
    const user = userEvent.setup();
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const { unmount } = render(
      <>
        {[0, 1, 2, 3, 4].map((i) => (
          <ThemeProvider key={i}>{i === 0 ? <Probe /> : null}</ThemeProvider>
        ))}
      </>,
    );
    expect(storageCount(add)).toBe(5);
    expect(themes()).toEqual(['light', 'light', 'light', 'light', 'light']);
    await user.click(screen.getByText('set dark'));
    expect(themes()).toEqual(['dark', 'dark', 'dark', 'dark', 'dark']);
    expect(window.localStorage.getItem(KEY)).toBe('dark');
    unmount();
    expect(storageCount(remove)).toBe(5);
  });

  it('a controlled provider subscribes to no storage events at all', () => {
    installMatchMedia(false);
    const add = vi.spyOn(window, 'addEventListener');
    render(
      <ThemeProvider theme="dark" storageKey="hint">
        <Probe />
      </ThemeProvider>,
    );
    expect(storageCount(add)).toBe(0);
  });

  it('re-rendering does not re-subscribe (no listener churn per render)', () => {
    installMatchMedia(false);
    const add = vi.spyOn(window, 'addEventListener');
    const { rerender } = render(
      <ThemeProvider>
        <p>1</p>
      </ThemeProvider>,
    );
    const afterMount = storageCount(add);
    for (const n of [2, 3, 4]) {
      rerender(
        <ThemeProvider>
          <p>{n}</p>
        </ThemeProvider>,
      );
    }
    expect(storageCount(add)).toBe(afterMount);
  });

  it('a storageKey change at runtime re-subscribes: it reads the new key and ignores events for the old one', () => {
    installMatchMedia(false);
    window.localStorage.setItem('key-a', 'dark');
    window.localStorage.setItem('key-b', 'contrast');
    const view = (key: string) => (
      <ThemeProvider storageKey={key}>
        <Probe />
      </ThemeProvider>
    );
    const { rerender } = render(view('key-a'));
    expect(themes()).toEqual(['dark']);
    rerender(view('key-b'));
    expect(themes()).toEqual(['contrast']);

    window.localStorage.setItem('key-a', 'light');
    storageEvent('key-a');
    expect(themes()).toEqual(['contrast']);

    window.localStorage.setItem('key-b', 'light');
    storageEvent('key-b');
    expect(themes()).toEqual(['light']);
  });

  it('StrictMode (double mount): reads, no writes, a working setTheme, and listeners balance on unmount', async () => {
    const mm = installMatchMedia(true);
    const user = userEvent.setup();
    window.localStorage.setItem(KEY, 'contrast');
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const { unmount } = render(
      <StrictMode>
        <ThemeProvider>
          <Probe />
        </ThemeProvider>
      </StrictMode>,
    );
    expect(themes()).toEqual(['contrast']);
    expect(setItem).not.toHaveBeenCalled();
    await user.click(screen.getByText('set light'));
    expect(themes()).toEqual(['light']);
    expect(window.localStorage.getItem(KEY)).toBe('light');
    unmount();
    expect(storageCount(remove)).toBe(storageCount(add));
    expect(mm.listenerCount()).toBe(0);
  });

  it('a provider that unmounts and remounts reads back the stored choice', async () => {
    installMatchMedia(false);
    const user = userEvent.setup();
    const first = render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    await user.click(screen.getByText('set dark'));
    first.unmount();
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(themes()).toEqual(['dark']);
    expect(screen.getByTestId('pref')).toHaveTextContent('dark');
  });

  it('a legacy MediaQueryList (addListener only) still drives a "system" provider live and is released', () => {
    let listener: (() => void) | undefined;
    let dark = false;
    const removeListener = vi.fn();
    vi.stubGlobal('matchMedia', () => ({
      get matches() {
        return dark;
      },
      addListener: (fn: () => void) => {
        listener = fn;
      },
      removeListener,
    }));
    const { unmount } = render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(themes()).toEqual(['light']);
    dark = true;
    act(() => listener?.());
    expect(themes()).toEqual(['dark']);
    unmount();
    expect(removeListener).toHaveBeenCalled();
  });

  it('two providers with different keys and one OS change: only the "system" one follows', () => {
    const mm = installMatchMedia(false);
    window.localStorage.setItem('pinned', 'contrast');
    render(
      <>
        <ThemeProvider storageKey="follows">
          <p>a</p>
        </ThemeProvider>
        <ThemeProvider storageKey="pinned">
          <p>b</p>
        </ThemeProvider>
      </>,
    );
    expect(themes()).toEqual(['light', 'contrast']);
    act(() => mm.set(true));
    expect(themes()).toEqual(['dark', 'contrast']);
    act(() => mm.set(false));
    expect(themes()).toEqual(['light', 'contrast']);
  });
});

describe('ThemeProvider runtime validation (JS callers)', () => {
  it('setTheme with a value outside the allowlist is a no-op: no callback, no write, state unchanged', async () => {
    installMatchMedia(false);
    const user = userEvent.setup();
    const onThemeChange = vi.fn();
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    render(
      <ThemeProvider defaultTheme="contrast" onThemeChange={onThemeChange}>
        <Probe />
      </ThemeProvider>,
    );
    await user.click(screen.getByText('set banana'));
    expect(onThemeChange).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    expect(themes()).toEqual(['contrast']);
  });

  it('a controlled provider also ignores an invalid setTheme (no onThemeChange)', async () => {
    const user = userEvent.setup();
    const onThemeChange = vi.fn();
    render(
      <ThemeProvider theme="dark" onThemeChange={onThemeChange}>
        <Probe />
      </ThemeProvider>,
    );
    await user.click(screen.getByText('set banana'));
    expect(onThemeChange).not.toHaveBeenCalled();
  });

  it.each([true, false])(
    'an invalid defaultTheme at runtime behaves as "system" (OS dark %s)',
    (osDark) => {
      installMatchMedia(osDark);
      render(
        <ThemeProvider defaultTheme={'banana' as never}>
          <Probe />
        </ThemeProvider>,
      );
      expect(themes()).toEqual([osDark ? 'dark' : 'light']);
      expect(screen.getByTestId('pref')).toHaveTextContent('system');
    },
  );

  it('an invalid controlled theme never reaches data-theme or useTheme: it falls back to defaultTheme ("system" follows the OS)', () => {
    installMatchMedia(true);
    render(
      <ThemeProvider theme={'banana' as never}>
        <Probe />
      </ThemeProvider>,
    );
    expect(themes()).toEqual(['dark']);
    expect(screen.getByTestId('pref')).toHaveTextContent('system');
    expect(screen.getByTestId('resolved')).toHaveTextContent('dark');
  });
});

describe('ThemeProvider controlled and uncontrolled switching', () => {
  it('theme going from a value to undefined hands the provider back to the stored choice', () => {
    installMatchMedia(false);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    window.localStorage.setItem(KEY, 'contrast');
    const { rerender } = render(
      <ThemeProvider theme="dark">
        <Probe />
      </ThemeProvider>,
    );
    expect(themes()).toEqual(['dark']);
    rerender(
      <ThemeProvider theme={undefined}>
        <Probe />
      </ThemeProvider>,
    );
    expect(themes()).toEqual(['contrast']);
    expect(screen.getByTestId('pref')).toHaveTextContent('contrast');
  });

  it('uncontrolled becoming controlled stops writing storage', async () => {
    installMatchMedia(false);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const user = userEvent.setup();
    const { rerender } = render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    rerender(
      <ThemeProvider theme="light">
        <Probe />
      </ThemeProvider>,
    );
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    await user.click(screen.getByText('set dark'));
    expect(setItem).not.toHaveBeenCalled();
    expect(themes()).toEqual(['light']);
  });
});

describe('ThemeProvider storage fallback through the component', () => {
  it('after a failed write the session value is shown, and a later storage event from another tab wins', async () => {
    installMatchMedia(false);
    const user = userEvent.setup();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    await user.click(screen.getByText('set dark'));
    expect(themes()).toEqual(['dark']);
    expect(window.localStorage.getItem(KEY)).toBeNull();

    window.localStorage.setItem(KEY, 'contrast'); // written by another tab
    storageEvent(KEY);
    expect(themes()).toEqual(['contrast']);
  });

  it('a later successful write after a quota failure persists again', async () => {
    installMatchMedia(false);
    const user = userEvent.setup();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    await user.click(screen.getByText('set dark'));
    await user.click(screen.getByText('set contrast'));
    expect(window.localStorage.getItem(KEY)).toBe('contrast');
    expect(themes()).toEqual(['contrast']);
  });

  it('another tab calling clear() resets a provider that had a stored choice to the default', () => {
    installMatchMedia(true);
    window.localStorage.setItem(KEY, 'contrast');
    render(
      <ThemeProvider defaultTheme="light">
        <Probe />
      </ThemeProvider>,
    );
    expect(themes()).toEqual(['contrast']);
    window.localStorage.clear();
    storageEvent(null);
    expect(themes()).toEqual(['light']);
  });
});

describe('ThemeProvider root element props', () => {
  it('keeps the theme class first and appends the consumer className', () => {
    render(<ThemeProvider className="mine other" />);
    expect(roots()[0]!.className).toBe('panux-ui-theme mine other');
  });

  it('lets a consumer `style` win over themeOverride for the same custom property', () => {
    const override = themeOverrideToStyle({ accent: { solid: '#111111' } });
    const name = Object.keys(override)[0]!;
    render(
      <ThemeProvider themeOverride={{ accent: { solid: '#111111' } }} style={{ [name]: 'red' }} />,
    );
    expect(roots()[0]!.style.getPropertyValue(name)).toBe('red');
  });

  it('resolvedTheme stays equal to data-theme even if a consumer passes data-theme through rest props', () => {
    installMatchMedia(false);
    const view = (n: number) => (
      <ThemeProvider data-theme="banana" defaultTheme="dark">
        <Probe />
        <span>{n}</span>
      </ThemeProvider>
    );
    const { rerender } = render(view(1));
    expect(themes()).toEqual(['dark']);
    rerender(view(2));
    expect(themes()).toEqual(['dark']);
    expect(screen.getByTestId('resolved')).toHaveTextContent('dark');
  });
});

describe('ThemeProvider hydration matrix', () => {
  const hydrated: Root[] = [];
  afterEach(() => {
    for (const root of hydrated.splice(0)) act(() => root.unmount());
    document.body.innerHTML = '';
  });

  async function hydrate(
    element: ReactElement,
    setup: () => void = () => {},
    mutateMarkup: (container: HTMLElement) => void = () => {},
  ) {
    const container = document.createElement('div');
    document.body.appendChild(container);
    container.innerHTML = renderToString(element);
    setup();
    mutateMarkup(container);
    runInlineScripts(container);
    const recoverable: unknown[] = [];
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const root = container.querySelector<HTMLElement>('.panux-ui-theme')!;
    const records: Array<string | null> = [];
    const observer = new MutationObserver((list) => {
      for (const r of list) records.push(r.oldValue);
    });
    observer.observe(root, {
      attributes: true,
      attributeFilter: ['data-theme'],
      attributeOldValue: true,
    });
    await act(async () => {
      hydrated.push(
        hydrateRoot(container, element, { onRecoverableError: (e) => void recoverable.push(e) }),
      );
    });
    records.push(...observer.takeRecords().map((r) => r.oldValue));
    observer.disconnect();
    return { container, root, recoverable, consoleError, setItem, records };
  }

  const stored = [null, 'light', 'dark', 'contrast', 'system'] as const;
  const cases = stored.flatMap((s) => [true, false].map((os) => [s, os] as const));

  it.each(cases)(
    'stored %j x OS dark %s: hydrates to the resolved mode with no mismatch and no write',
    async (value, osDark) => {
      installMatchMedia(osDark);
      const expected = value === null || value === 'system' ? (osDark ? 'dark' : 'light') : value;
      const result = await hydrate(
        <ThemeProvider>
          <Probe />
        </ThemeProvider>,
        () => {
          if (value !== null) window.localStorage.setItem(KEY, value);
        },
      );
      expect(result.root).toHaveAttribute('data-theme', expected);
      expect(screen.getByTestId('resolved')).toHaveTextContent(expected);
      expect(screen.getByTestId('pref')).toHaveTextContent(value ?? 'system');
      expect(result.recoverable).toEqual([]);
      expect(result.consoleError).not.toHaveBeenCalled();
      expect(result.setItem).not.toHaveBeenCalled();
    },
  );

  it('hydration never flips data-theme back to the server snapshot (the reconcile is gated on hydration)', async () => {
    installMatchMedia(false);
    const result = await hydrate(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
      () => window.localStorage.setItem(KEY, 'dark'),
    );
    expect(result.root).toHaveAttribute('data-theme', 'dark');
    // Every observed change started from the script's value, never from "light".
    expect(result.records.every((old) => old === 'dark')).toBe(true);
  });

  it('a nonce the browser has hidden (empty content attribute after parsing) does not break hydration', async () => {
    installMatchMedia(false);
    const result = await hydrate(
      <ThemeProvider nonce="abc123">
        <Probe />
      </ThemeProvider>,
      () => window.localStorage.setItem(KEY, 'dark'),
      (container) => container.querySelector('script')!.setAttribute('nonce', ''),
    );
    expect(result.root).toHaveAttribute('data-theme', 'dark');
    expect(result.recoverable).toEqual([]);
    expect(result.consoleError).not.toHaveBeenCalled();
  });
});

describe('ThemeProvider server HTML escaping', () => {
  it('the script element carries only its documented attributes (no prop leaks onto it)', () => {
    const host = document.createElement('div');
    host.innerHTML = renderToString(
      <ThemeProvider
        storageKey="k"
        defaultTheme="dark"
        nonce="n"
        themeOverride={{ accent: { solid: '#111111' } }}
      />,
    );
    const names = Array.from(host.querySelector('script')!.attributes)
      .map((attribute) => attribute.name)
      .sort();
    expect(names).toEqual(['data-default-theme', 'data-storage-key', 'nonce']);
  });

  it('a hostile storageKey and a hostile nonce only ever land inside escaped attribute values', () => {
    const hostile = '"><img src=x onerror=alert(1)><script>alert(2)</script>';
    const html = renderToString(
      <ThemeProvider storageKey={hostile} nonce={hostile}>
        <p>child</p>
      </ThemeProvider>,
    );
    const host = document.createElement('div');
    host.innerHTML = html;
    expect(host.querySelectorAll('script')).toHaveLength(1);
    expect(host.querySelector('img')).toBeNull();
    const script = host.querySelector('script')!;
    expect(script.getAttribute('data-storage-key')).toBe(hostile);
    expect(script.getAttribute('nonce')).toBe(hostile);
    expect(script.textContent).not.toContain('alert(');
    expect(host.querySelector('p')!.textContent).toBe('child');
  });
});
