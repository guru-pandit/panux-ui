import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider, useTheme } from './ThemeProvider';
import { installMatchMedia, KEY } from './themeTestHarness';
import type { ThemePreference } from './themeStore';

function Consumer() {
  const { theme, setTheme } = useTheme();
  return (
    <div>
      <span data-testid="theme">{theme}</span>
      <button onClick={() => setTheme('dark')}>go dark</button>
    </div>
  );
}

/** Reads and drives every field of `useTheme()`; one button per preference. */
function Probe({ id = '' }: { id?: string }) {
  const { theme, resolvedTheme, systemTheme, setTheme } = useTheme();
  const prefs: ThemePreference[] = ['light', 'dark', 'contrast', 'system'];
  return (
    <div>
      <output data-testid={`pref${id}`}>{theme}</output>
      <output data-testid={`resolved${id}`}>{String(resolvedTheme)}</output>
      <output data-testid={`os${id}`}>{String(systemTheme)}</output>
      {prefs.map((p) => (
        <button key={p} type="button" onClick={() => setTheme(p)}>
          {`${id}set ${p}`}
        </button>
      ))}
    </div>
  );
}

const roots = () => Array.from(document.querySelectorAll<HTMLElement>('.panux-ui-theme'));
const root = () => roots()[0]!;

function storageEvent(key: string | null) {
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key, storageArea: null }));
  });
}

const writesOf = (spy: { mock: { calls: unknown[][] } }, key = KEY) =>
  spy.mock.calls.filter(([k]) => k === key).map(([, v]) => v);

describe('ThemeProvider', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('renders the panux-ui-theme root with the default theme', () => {
    render(
      <ThemeProvider>
        <p>content</p>
      </ThemeProvider>,
    );
    const rootEl = screen.getByText('content').parentElement!;
    expect(rootEl).toHaveClass('panux-ui-theme');
    expect(rootEl).toHaveAttribute('data-theme', 'light');
  });

  it('respects defaultTheme (uncontrolled)', () => {
    render(
      <ThemeProvider defaultTheme="dark">
        <p>content</p>
      </ThemeProvider>,
    );
    expect(screen.getByText('content').parentElement).toHaveAttribute('data-theme', 'dark');
  });

  it('is driven by `theme` when controlled', () => {
    const { rerender } = render(
      <ThemeProvider theme="contrast">
        <p>content</p>
      </ThemeProvider>,
    );
    expect(screen.getByText('content').parentElement).toHaveAttribute('data-theme', 'contrast');

    rerender(
      <ThemeProvider theme="dark">
        <p>content</p>
      </ThemeProvider>,
    );
    expect(screen.getByText('content').parentElement).toHaveAttribute('data-theme', 'dark');
  });

  it('useTheme().setTheme updates the root when uncontrolled', async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <Consumer />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('theme')).toHaveTextContent('system');
    await user.click(screen.getByText('go dark'));
    expect(screen.getByTestId('theme')).toHaveTextContent('dark');
  });

  it('persists the chosen preference to localStorage when the user calls setTheme', async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <Consumer />
      </ThemeProvider>,
    );
    await user.click(screen.getByText('go dark'));
    expect(window.localStorage.getItem('panux-ui-theme')).toBe('dark');
  });

  it('applies themeOverride as inline CSS custom properties using the real generated var name', () => {
    render(
      <ThemeProvider themeOverride={{ accent: { solid: '#ff0000' } }}>
        <p>content</p>
      </ThemeProvider>,
    );
    const rootEl = screen.getByText('content').parentElement!;
    const value = Array.from(rootEl.style)
      .filter((prop) => prop.startsWith('--panux-'))
      .map((prop) => rootEl.style.getPropertyValue(prop))
      .find((v) => v === '#ff0000');
    expect(value).toBe('#ff0000');
  });

  it('useTheme throws when used outside ThemeProvider', () => {
    expect(() => renderHook(() => useTheme())).toThrow(/useTheme must be used within ThemeProvider/);
  });

  it('warns once if a consumer switches between controlled and uncontrolled', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const user = userEvent.setup();

    function Wrapper() {
      const [controlled, setControlled] = useState(false);
      return (
        <ThemeProvider theme={controlled ? 'dark' : undefined}>
          <button onClick={() => setControlled(true)}>switch</button>
        </ThemeProvider>
      );
    }

    render(<Wrapper />);
    await user.click(screen.getByText('switch'));

    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('ThemeProvider'));
    warnSpy.mockRestore();
  });
});

describe('ThemeProvider persistence and system preference', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('client-only render with a stored "dark" shows dark and never writes (F3)', () => {
    window.localStorage.setItem(KEY, 'dark');
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(root()).toHaveAttribute('data-theme', 'dark');
    expect(screen.getByTestId('resolved')).toHaveTextContent('dark');
    expect(screen.getByTestId('pref')).toHaveTextContent('dark');
    expect(setItem).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(KEY)).toBe('dark');
  });

  it('a stored "system" is honoured and survives mount (F7 for an uncontrolled provider)', () => {
    installMatchMedia(true);
    window.localStorage.setItem(KEY, 'system');
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    render(
      <ThemeProvider defaultTheme="contrast">
        <Probe />
      </ThemeProvider>,
    );
    expect(root()).toHaveAttribute('data-theme', 'dark');
    expect(screen.getByTestId('pref')).toHaveTextContent('system');
    expect(setItem).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(KEY)).toBe('system');
  });

  it('with nothing stored it follows the OS, never persists it, and follows OS changes live (F4, F11)', () => {
    const mm = installMatchMedia(true);
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(root()).toHaveAttribute('data-theme', 'dark');
    expect(screen.getByTestId('pref')).toHaveTextContent('system');
    expect(screen.getByTestId('os')).toHaveTextContent('dark');
    expect(setItem).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(KEY)).toBeNull();

    act(() => mm.set(false));
    expect(root()).toHaveAttribute('data-theme', 'light');
    expect(screen.getByTestId('resolved')).toHaveTextContent('light');
    expect(screen.getByTestId('os')).toHaveTextContent('light');
    act(() => mm.set(true));
    expect(root()).toHaveAttribute('data-theme', 'dark');
    expect(setItem).not.toHaveBeenCalled();
  });

  it('an explicit setTheme stops following the OS and stores the preference; setTheme("system") resumes and stores "system" (F4, F11)', async () => {
    const user = userEvent.setup();
    const mm = installMatchMedia(true);
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    await user.click(screen.getByText('set light'));
    expect(root()).toHaveAttribute('data-theme', 'light');
    expect(window.localStorage.getItem(KEY)).toBe('light');

    act(() => mm.set(false));
    act(() => mm.set(true));
    expect(root()).toHaveAttribute('data-theme', 'light');

    await user.click(screen.getByText('set system'));
    expect(root()).toHaveAttribute('data-theme', 'dark');
    expect(window.localStorage.getItem(KEY)).toBe('system');
    expect(screen.getByTestId('pref')).toHaveTextContent('system');

    act(() => mm.set(false));
    expect(root()).toHaveAttribute('data-theme', 'light');
    expect(window.localStorage.getItem(KEY)).toBe('system');
  });

  it('setTheme persists the preference, never the resolved mode', async () => {
    const user = userEvent.setup();
    installMatchMedia(true);
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    await user.click(screen.getByText('set system'));
    expect(root()).toHaveAttribute('data-theme', 'dark');
    expect(window.localStorage.getItem(KEY)).toBe('system');
    await user.click(screen.getByText('set contrast'));
    expect(window.localStorage.getItem(KEY)).toBe('contrast');
  });

  it('defaultTheme="contrast" with nothing stored renders contrast and never writes (F5, runtime half)', () => {
    installMatchMedia(false);
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    render(
      <ThemeProvider defaultTheme="contrast">
        <Probe />
      </ThemeProvider>,
    );
    expect(root()).toHaveAttribute('data-theme', 'contrast');
    expect(screen.getByTestId('resolved')).toHaveTextContent('contrast');
    expect(setItem).not.toHaveBeenCalled();
  });

  it.each(['banana', '"><script>alert(1)</script>'])(
    'a tampered stored value (%s) is treated as nothing stored: defaultTheme wins, the key is untouched, it is never exposed (F6)',
    (tampered) => {
      window.localStorage.setItem(KEY, tampered);
      const setItem = vi.spyOn(Storage.prototype, 'setItem');
      const removeItem = vi.spyOn(Storage.prototype, 'removeItem');
      render(
        <ThemeProvider defaultTheme="dark">
          <Probe />
        </ThemeProvider>,
      );
      expect(root()).toHaveAttribute('data-theme', 'dark');
      expect(screen.getByTestId('pref')).toHaveTextContent('dark');
      expect(root().outerHTML).not.toContain('banana');
      expect(setItem).not.toHaveBeenCalled();
      expect(removeItem).not.toHaveBeenCalled();
      expect(window.localStorage.getItem(KEY)).toBe(tampered);
    },
  );

  it('uses a custom storageKey for reads and writes and leaves the default key alone', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem('my-key', 'contrast');
    window.localStorage.setItem(KEY, 'dark');
    render(
      <ThemeProvider storageKey="my-key">
        <Probe />
      </ThemeProvider>,
    );
    expect(root()).toHaveAttribute('data-theme', 'contrast');
    await user.click(screen.getByText('set light'));
    expect(window.localStorage.getItem('my-key')).toBe('light');
    expect(window.localStorage.getItem(KEY)).toBe('dark');
  });

  it('removes its storage and matchMedia listeners on unmount', () => {
    const mm = installMatchMedia(false);
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const { unmount } = render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(mm.listenerCount()).toBeGreaterThan(0);
    const added = add.mock.calls.filter(([type]) => type === 'storage').length;
    expect(added).toBeGreaterThan(0);
    unmount();
    expect(mm.listenerCount()).toBe(0);
    expect(remove.mock.calls.filter(([type]) => type === 'storage').length).toBe(added);
  });
});

describe('ThemeProvider storage failures', () => {
  let counter = 0;
  const freshKey = () => `panux-failure-key-${(counter += 1)}`;

  function silence() {
    return (['error', 'warn', 'log', 'info', 'debug'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => {}),
    );
  }

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it.each([
    [
      'getItem throws',
      () => vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new DOMException('denied', 'SecurityError');
      }),
    ],
    [
      'setItem throws (quota or private mode)',
      () => vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('full', 'QuotaExceededError');
      }),
    ],
    [
      'the localStorage property getter throws (SecurityError)',
      () => vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
        throw new DOMException('denied', 'SecurityError');
      }),
    ],
  ])('%s: no throw, setTheme still works for the session, no console output', async (_name, breakStorage) => {
    const user = userEvent.setup();
    const key = freshKey();
    breakStorage();
    const consoleSpies = silence();
    render(
      <ThemeProvider storageKey={key} defaultTheme="light">
        <Probe />
      </ThemeProvider>,
    );
    expect(root()).toHaveAttribute('data-theme', 'light');
    await user.click(screen.getByText('set dark'));
    expect(root()).toHaveAttribute('data-theme', 'dark');
    expect(screen.getByTestId('pref')).toHaveTextContent('dark');
    await user.click(screen.getByText('set contrast'));
    expect(root()).toHaveAttribute('data-theme', 'contrast');
    for (const spy of consoleSpies) expect(spy).not.toHaveBeenCalled();
  });

  it('a missing matchMedia falls back to light without throwing', () => {
    vi.stubGlobal('matchMedia', undefined);
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(root()).toHaveAttribute('data-theme', 'light');
    expect(screen.getByTestId('os')).toHaveTextContent('light');
  });
});

describe('ThemeProvider cross-tab sync (F8)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('follows a valid value written by another tab and never writes back', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(root()).toHaveAttribute('data-theme', 'light');
    window.localStorage.setItem(KEY, 'dark');
    setItem.mockClear();
    storageEvent(KEY);
    expect(root()).toHaveAttribute('data-theme', 'dark');
    expect(screen.getByTestId('pref')).toHaveTextContent('dark');
    expect(setItem).not.toHaveBeenCalled();
  });

  it('an invalid value from another tab counts as nothing stored: the default applies, the junk is never exposed or rewritten', () => {
    window.localStorage.setItem(KEY, 'dark');
    render(
      <ThemeProvider defaultTheme="contrast">
        <Probe />
      </ThemeProvider>,
    );
    expect(root()).toHaveAttribute('data-theme', 'dark');
    window.localStorage.setItem(KEY, 'banana');
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    storageEvent(KEY);
    expect(root()).toHaveAttribute('data-theme', 'contrast');
    expect(root().outerHTML).not.toContain('banana');
    expect(setItem).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(KEY)).toBe('banana');
  });

  it('a cleared storage (event key null) falls back to the default', () => {
    window.localStorage.setItem(KEY, 'dark');
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(root()).toHaveAttribute('data-theme', 'dark');
    window.localStorage.clear();
    storageEvent(null);
    expect(root()).toHaveAttribute('data-theme', 'light');
  });

  it('ignores a storage event for a different key (the filter, not just the value)', () => {
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    // Our own key changes without an event; only an event for ANOTHER key fires.
    window.localStorage.setItem(KEY, 'dark');
    storageEvent('some-other-key');
    expect(root()).toHaveAttribute('data-theme', 'light');
    storageEvent(KEY);
    expect(root()).toHaveAttribute('data-theme', 'dark');
  });

  it('a provider with another storageKey ignores events for the default key', () => {
    render(
      <ThemeProvider storageKey="mine">
        <Probe />
      </ThemeProvider>,
    );
    window.localStorage.setItem(KEY, 'dark');
    window.localStorage.setItem('mine', 'contrast');
    storageEvent(KEY);
    expect(root()).toHaveAttribute('data-theme', 'light');
    storageEvent('mine');
    expect(root()).toHaveAttribute('data-theme', 'contrast');
  });
});

describe('ThemeProvider multiple providers (F9)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('two providers sharing a key stay in sync in the same tab', async () => {
    const user = userEvent.setup();
    render(
      <>
        <ThemeProvider>
          <Probe id="A" />
        </ThemeProvider>
        <ThemeProvider>
          <Probe id="B" />
        </ThemeProvider>
      </>,
    );
    await user.click(screen.getByText('Aset dark'));
    const [a, b] = roots();
    expect(a).toHaveAttribute('data-theme', 'dark');
    expect(b).toHaveAttribute('data-theme', 'dark');
    expect(screen.getByTestId('prefB')).toHaveTextContent('dark');
    await user.click(screen.getByText('Bset contrast'));
    expect(a).toHaveAttribute('data-theme', 'contrast');
    expect(b).toHaveAttribute('data-theme', 'contrast');
    expect(window.localStorage.getItem(KEY)).toBe('contrast');
  });

  it('providers with different keys are independent', async () => {
    const user = userEvent.setup();
    render(
      <>
        <ThemeProvider storageKey="a">
          <Probe id="A" />
        </ThemeProvider>
        <ThemeProvider storageKey="b">
          <Probe id="B" />
        </ThemeProvider>
      </>,
    );
    await user.click(screen.getByText('Aset dark'));
    const [a, b] = roots();
    expect(a).toHaveAttribute('data-theme', 'dark');
    expect(b).toHaveAttribute('data-theme', 'light');
    expect(window.localStorage.getItem('a')).toBe('dark');
    expect(window.localStorage.getItem('b')).toBeNull();
  });

  it('a nested controlled provider is unaffected by its parent and never touches storage', async () => {
    const user = userEvent.setup();
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    render(
      <ThemeProvider>
        <Probe id="outer" />
        <ThemeProvider theme="contrast">
          <Probe id="inner" />
        </ThemeProvider>
      </ThemeProvider>,
    );
    await user.click(screen.getByText('outerset dark'));
    const [outer, inner] = roots();
    expect(outer).toHaveAttribute('data-theme', 'dark');
    expect(inner).toHaveAttribute('data-theme', 'contrast');
    expect(writesOf(setItem)).toEqual(['dark']);
  });

  it('a nested uncontrolled provider with its own defaultTheme never writes on mount (it cannot poison the shared key)', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    render(
      <ThemeProvider defaultTheme="light">
        <Probe id="outer" />
        <ThemeProvider defaultTheme="dark">
          <Probe id="inner" />
        </ThemeProvider>
      </ThemeProvider>,
    );
    const [outer, inner] = roots();
    expect(outer).toHaveAttribute('data-theme', 'light');
    expect(inner).toHaveAttribute('data-theme', 'dark');
    expect(setItem).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });
});

describe('ThemeProvider controlled', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('never writes storage, not on mount and not when setTheme is called; onThemeChange gets the preference', async () => {
    const user = userEvent.setup();
    const onThemeChange = vi.fn();
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    render(
      <ThemeProvider theme="dark" onThemeChange={onThemeChange}>
        <Probe />
      </ThemeProvider>,
    );
    await user.click(screen.getByText('set system'));
    expect(onThemeChange).toHaveBeenCalledWith('system');
    expect(root()).toHaveAttribute('data-theme', 'dark');
    expect(setItem).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });

  it('theme="system" resolves through the OS and follows it live; useTheme reports the preference, the resolved mode and the OS', () => {
    const mm = installMatchMedia(true);
    render(
      <ThemeProvider theme="system">
        <Probe />
      </ThemeProvider>,
    );
    expect(root()).toHaveAttribute('data-theme', 'dark');
    expect(screen.getByTestId('pref')).toHaveTextContent('system');
    expect(screen.getByTestId('resolved')).toHaveTextContent('dark');
    expect(screen.getByTestId('os')).toHaveTextContent('dark');
    act(() => mm.set(false));
    expect(root()).toHaveAttribute('data-theme', 'light');
  });

  it('ignores storage events when no storageKey is passed', () => {
    render(
      <ThemeProvider theme="contrast">
        <Probe />
      </ThemeProvider>,
    );
    window.localStorage.setItem(KEY, 'dark');
    storageEvent(KEY);
    expect(root()).toHaveAttribute('data-theme', 'contrast');
  });
});

describe('ThemeProvider ref', () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it('forwards an object ref to the root element', () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <ThemeProvider ref={ref}>
        <p>content</p>
      </ThemeProvider>,
    );
    expect(ref.current).toBe(root());
    expect(ref.current).toHaveClass('panux-ui-theme');
  });

  it('forwards a callback ref and still themes the root (the internal ref composes with it)', async () => {
    const user = userEvent.setup();
    const seen: Array<HTMLDivElement | null> = [];
    render(
      <ThemeProvider ref={(node) => void seen.push(node)}>
        <Probe />
      </ThemeProvider>,
    );
    expect(seen).toContain(root());
    await user.click(screen.getByText('set dark'));
    expect(root()).toHaveAttribute('data-theme', 'dark');
  });
});

describe('ThemeProvider empty storageKey and consumer props', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('uncontrolled: an empty storageKey is the default key for reads, writes and the script', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(KEY, 'dark');
    const { unmount } = render(
      <ThemeProvider storageKey="">
        <Probe />
      </ThemeProvider>,
    );
    expect(root()).toHaveAttribute('data-theme', 'dark');
    await user.click(screen.getByText('set contrast'));
    expect(window.localStorage.getItem(KEY)).toBe('contrast');
    expect(window.localStorage.getItem('')).toBeNull();
    unmount();
    expect(renderToStaticMarkup(<ThemeProvider storageKey="" />)).toContain(
      `data-storage-key="${KEY}"`,
    );
  });

  it('controlled: an empty storageKey is no key, so an explicit mode renders no script and "system" renders one that reads nothing', () => {
    expect(renderToStaticMarkup(<ThemeProvider theme="dark" storageKey="" />)).not.toContain('<script');
    const html = renderToStaticMarkup(<ThemeProvider theme="system" storageKey="" />);
    expect(html).toContain('<script');
    expect(html).toContain('data-storage-key=""');
  });

  it('a consumer data-theme passed through rest props never wins over the resolved theme', () => {
    const html = renderToStaticMarkup(<ThemeProvider data-theme="banana" defaultTheme="dark" />);
    expect(html).toContain('data-theme="dark"');
    expect(html).not.toContain('banana');
  });

  it('a controlled theme outside the allowlist falls back to defaultTheme instead of being exposed', () => {
    render(
      <ThemeProvider theme={'banana' as never} defaultTheme="contrast">
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('pref')).toHaveTextContent('contrast');
    expect(root()).toHaveAttribute('data-theme', 'contrast');
  });
});
