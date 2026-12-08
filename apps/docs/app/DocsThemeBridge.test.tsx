import { useTheme as usePanuxTheme } from '@panux-ui/react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DocsThemeBridge } from './DocsThemeBridge';
import { THEME_STORAGE_KEY } from './docsTheme';

// The bridge reads next-themes only through Fumadocs' re-export; the test
// replaces that single seam with a controllable stand-in.
const nextThemes = vi.hoisted(() => ({
  state: {
    theme: undefined as string | undefined,
    resolvedTheme: undefined as string | undefined,
    systemTheme: undefined as string | undefined,
    setTheme: vi.fn(),
  },
}));
vi.mock('fumadocs-ui/provider/base', () => ({ useTheme: () => nextThemes.state }));

function Probe() {
  const { theme, setTheme } = usePanuxTheme();
  return (
    <button type="button" onClick={() => setTheme('dark')}>
      {theme}
    </button>
  );
}

function setNextThemes(next: { theme?: string; resolvedTheme?: string; systemTheme?: string }) {
  nextThemes.state.theme = next.theme;
  nextThemes.state.resolvedTheme = next.resolvedTheme;
  nextThemes.state.systemTheme = next.systemTheme;
}

describe('DocsThemeBridge', () => {
  beforeEach(() => {
    nextThemes.state.setTheme = vi.fn();
    setNextThemes({});
    window.localStorage.clear();
  });

  it('drives the Panux ThemeProvider with next-themes\' resolved theme', () => {
    setNextThemes({ resolvedTheme: 'dark' });
    render(
      <DocsThemeBridge>
        <Probe />
      </DocsThemeBridge>,
    );
    expect(screen.getByRole('button')).toHaveTextContent('dark');
    expect(document.querySelector('.panux-ui-theme')).toHaveAttribute('data-theme', 'dark');
  });

  it('accepts the contrast mode', () => {
    setNextThemes({ resolvedTheme: 'contrast' });
    render(
      <DocsThemeBridge>
        <Probe />
      </DocsThemeBridge>,
    );
    expect(screen.getByRole('button')).toHaveTextContent('contrast');
  });

  it('falls back to the OS preference when the resolved theme is not a Panux mode', () => {
    setNextThemes({ resolvedTheme: 'system', systemTheme: 'dark' });
    render(
      <DocsThemeBridge>
        <Probe />
      </DocsThemeBridge>,
    );
    expect(screen.getByRole('button')).toHaveTextContent('dark');
  });

  it('falls back to light when next-themes knows nothing yet (server render)', () => {
    setNextThemes({});
    render(
      <DocsThemeBridge>
        <Probe />
      </DocsThemeBridge>,
    );
    expect(screen.getByRole('button')).toHaveTextContent('light');
  });

  it('ignores a tampered value that is not a ThemeMode', () => {
    setNextThemes({ resolvedTheme: '"><script>', systemTheme: 'dark' });
    render(
      <DocsThemeBridge>
        <Probe />
      </DocsThemeBridge>,
    );
    expect(document.querySelector('.panux-ui-theme')).toHaveAttribute('data-theme', 'dark');
  });

  it('is controlled: a Panux setTheme goes to next-themes and the shown theme does not change on its own', async () => {
    const user = userEvent.setup();
    setNextThemes({ resolvedTheme: 'light' });
    render(
      <DocsThemeBridge>
        <Probe />
      </DocsThemeBridge>,
    );
    await user.click(screen.getByRole('button'));
    expect(nextThemes.state.setTheme).toHaveBeenCalledWith('dark');
    expect(screen.getByRole('button')).toHaveTextContent('light');
  });

  it('follows next-themes when its value changes', () => {
    setNextThemes({ resolvedTheme: 'light' });
    const { rerender } = render(
      <DocsThemeBridge>
        <Probe />
      </DocsThemeBridge>,
    );
    setNextThemes({ resolvedTheme: 'dark' });
    act(() => {
      rerender(
        <DocsThemeBridge>
          <Probe />
        </DocsThemeBridge>,
      );
    });
    expect(screen.getByRole('button')).toHaveTextContent('dark');
  });

  it('never writes a placeholder over a stored choice: the first persisted value is the resolved one', () => {
    window.localStorage.setItem('panux-ui-theme', 'dark');
    setNextThemes({ resolvedTheme: 'dark' });
    render(
      <DocsThemeBridge>
        <Probe />
      </DocsThemeBridge>,
    );
    expect(window.localStorage.getItem('panux-ui-theme')).toBe('dark');
  });

  // INTENTIONAL INVERSION of the earlier test 'never writes any other mode to
  // storage while resolving a valid stored mode: every write of the shared key
  // is the resolved value (a mounted gate would write "light" first)', which
  // asserted `writes.length > 0` because ThemeProvider used to persist its
  // resolved theme from a mount effect. That effect is gone and the bridge is
  // controlled, so Panux must now write NOTHING; next-themes (mocked here) is
  // the single writer of the shared key.
  it('writes nothing to the shared key while resolving a stored mode (Panux is controlled here; next-themes is the only writer)', () => {
    window.localStorage.setItem('panux-ui-theme', 'dark');
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    setNextThemes({ theme: 'dark', resolvedTheme: 'dark' });
    render(
      <DocsThemeBridge>
        <Probe />
      </DocsThemeBridge>,
    );
    const writes = setItem.mock.calls.filter(([key]) => key === 'panux-ui-theme').map(([, value]) => value);
    expect(writes).toEqual([]);
    expect(window.localStorage.getItem('panux-ui-theme')).toBe('dark');
    setItem.mockRestore();
  });

  it('passes the shared storage key to ThemeProvider so the pre-paint script reads the same key next-themes writes', () => {
    setNextThemes({ theme: 'dark', resolvedTheme: 'dark' });
    // The script is only rendered in server HTML (a client-only mount renders none).
    const host = document.createElement('div');
    host.innerHTML = renderToString(
      <DocsThemeBridge>
        <Probe />
      </DocsThemeBridge>,
    );
    const script = host.querySelector('.panux-ui-theme > script');
    expect(script).not.toBeNull();
    expect(script).toHaveAttribute('data-storage-key', THEME_STORAGE_KEY);
  });

  it.each(['banana', '"><script>alert(1)</script>'])(
    'repairs a tampered next-themes value (%j) by choosing "system", so the fix does not make it permanent',
    (tampered) => {
      setNextThemes({ theme: tampered, resolvedTheme: tampered, systemTheme: 'dark' });
      render(
        <DocsThemeBridge>
          <Probe />
        </DocsThemeBridge>,
      );
      expect(nextThemes.state.setTheme).toHaveBeenCalledWith('system');
    },
  );

  it.each(['light', 'dark', 'contrast', 'system', undefined])(
    'does not touch next-themes for the valid or not-yet-known value %s',
    (valid) => {
      setNextThemes({ theme: valid, resolvedTheme: valid === 'system' ? 'dark' : valid, systemTheme: 'dark' });
      render(
        <DocsThemeBridge>
          <Probe />
        </DocsThemeBridge>,
      );
      expect(nextThemes.state.setTheme).not.toHaveBeenCalled();
    },
  );
});
