import { useTheme as usePanuxTheme } from '@panux-ui/react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RootProvider } from 'fumadocs-ui/provider/next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DocsThemeBridge } from './DocsThemeBridge';
import { THEME_STORAGE_KEY, rootProviderTheme } from './docsTheme';
import { ThemeSwitcher } from './ThemeSwitcher';

/**
 * Real wiring, no seams mocked: Fumadocs' `RootProvider` (next-themes) with the
 * shared `theme` option -> `DocsThemeBridge` -> Panux `ThemeProvider` ->
 * `ThemeSwitcher`. This is the only test that fails if the bridge's
 * `useTheme` and the one `RootProvider` renders stop being the same module
 * instance, or if the shared storage key regresses. It MIRRORS app/layout.tsx
 * but does not read it: that the real layout nests the bridge inside
 * RootProvider is pinned by app/shellWiring.test.tsx ("nests DocsThemeBridge
 * inside RootProvider with the shared theme option").
 */
function Tree() {
  return (
    <RootProvider theme={rootProviderTheme} search={{ enabled: false }}>
      <DocsThemeBridge>
        <ThemeSwitcher />
        <Mode />
      </DocsThemeBridge>
    </RootProvider>
  );
}
function Mode() {
  const { theme } = usePanuxTheme();
  return <output data-testid="mode">{theme}</output>;
}

function stubMatchMedia(dark: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('dark') ? dark : false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
      onchange: null,
    })),
  );
}

describe('docs theme wiring (real RootProvider + DocsThemeBridge + ThemeSwitcher)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.className = '';
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('style');
    stubMatchMedia(false);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
    document.documentElement.className = '';
  });

  it('one click re-themes the Panux root, the <html> class and storage together', async () => {
    const user = userEvent.setup();
    render(<Tree />);
    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(document.querySelector('.panux-ui-theme')).toHaveAttribute('data-theme', 'dark');
    expect(document.documentElement).toHaveClass('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();

    await user.click(screen.getByRole('radio', { name: 'Contrast' }));
    expect(document.querySelector('.panux-ui-theme')).toHaveAttribute('data-theme', 'contrast');
    expect(document.documentElement).toHaveClass('contrast');
    expect(document.documentElement).not.toHaveClass('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('contrast');
  });

  it('boots from the stored choice and never overwrites it with a placeholder', async () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    render(<Tree />);
    expect(screen.getByTestId('mode')).toHaveTextContent('dark');
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
    expect(document.querySelector('.panux-ui-theme')).toHaveAttribute('data-theme', 'dark');
    const themeWrites = setItem.mock.calls.filter(([key]) => key === THEME_STORAGE_KEY).map(([, v]) => v);
    expect(themeWrites.every((value) => value === 'dark')).toBe(true);
    setItem.mockRestore();
  });

  it('with nothing stored it follows the OS preference (dark)', async () => {
    stubMatchMedia(true);
    render(<Tree />);
    expect(screen.getByTestId('mode')).toHaveTextContent('dark');
    expect(document.querySelector('.panux-ui-theme')).toHaveAttribute('data-theme', 'dark');
  });

  it('with nothing stored and a light OS it resolves to light', () => {
    render(<Tree />);
    expect(screen.getByTestId('mode')).toHaveTextContent('light');
  });

  it('a stored value from another tab updates the whole tree', async () => {
    render(<Tree />);
    act(() => {
      window.localStorage.setItem(THEME_STORAGE_KEY, 'contrast');
      window.dispatchEvent(new StorageEvent('storage', { key: THEME_STORAGE_KEY, newValue: 'contrast' }));
    });
    expect(screen.getByTestId('mode')).toHaveTextContent('contrast');
    expect(screen.getByRole('radio', { name: 'Contrast' })).toBeChecked();
  });
});
