import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProviderDensityExample, ThemeProviderUncontrolledExample } from './ThemingDemos';

// `Example` renders its Code tab through Shiki; the other demo tests mock the
// same module so the highlight call resolves deterministically.
vi.mock('../../lib/highlight', () => ({
  highlightCode: vi.fn(async (code: string) => `<pre><code>${code}</code></pre>`),
}));

const DEMO_KEY = 'panux-ui-theme-demo';

function demoRoot() {
  return screen.getByRole('group', { name: 'Theme for this box' }).closest('.panux-ui-theme') as HTMLElement;
}

describe('ThemeProviderUncontrolledExample (Theming page demo)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({ matches: false, addEventListener() {}, removeEventListener() {} }),
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('renders a named radio group of four choices with "System" selected by default', () => {
    render(<ThemeProviderUncontrolledExample />);
    const group = screen.getByRole('group', { name: 'Theme for this box' });
    expect(group).toBeInTheDocument();
    const radios = screen.getAllByRole('radio');
    expect(radios.map((r) => r.getAttribute('value'))).toEqual(['light', 'dark', 'contrast', 'system']);
    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();
    expect(screen.getByText(/Preference: system\. Applied: light\./)).toBeInTheDocument();
  });

  it('choosing a mode applies it to the demo box, stores it under the demo key only, and never touches the site key', async () => {
    const user = userEvent.setup();
    render(<ThemeProviderUncontrolledExample />);
    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(demoRoot()).toHaveAttribute('data-theme', 'dark');
    expect(window.localStorage.getItem(DEMO_KEY)).toBe('dark');
    expect(window.localStorage.getItem('panux-ui-theme')).toBeNull();
    expect(screen.getByText(/Preference: dark\. Applied: dark\./)).toBeInTheDocument();
  });

  it('choosing System stores "system" and applies the OS mode', async () => {
    const user = userEvent.setup();
    render(<ThemeProviderUncontrolledExample />);
    await user.click(screen.getByRole('radio', { name: 'Contrast' }));
    await user.click(screen.getByRole('radio', { name: 'System' }));
    expect(window.localStorage.getItem(DEMO_KEY)).toBe('system');
    expect(demoRoot()).toHaveAttribute('data-theme', 'light');
  });

  it('remembers its choice on remount', async () => {
    const user = userEvent.setup();
    const first = render(<ThemeProviderUncontrolledExample />);
    await user.click(screen.getByRole('radio', { name: 'Contrast' }));
    first.unmount();
    render(<ThemeProviderUncontrolledExample />);
    expect(screen.getByRole('radio', { name: 'Contrast' })).toBeChecked();
    expect(demoRoot()).toHaveAttribute('data-theme', 'contrast');
  });

  it('keyboard: arrow keys move through the group and select (native radio behaviour), Tab leaves it', async () => {
    const user = userEvent.setup();
    render(<ThemeProviderUncontrolledExample />);
    await user.click(screen.getByRole('radio', { name: 'Light' }));
    expect(screen.getByRole('radio', { name: 'Light' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
    expect(demoRoot()).toHaveAttribute('data-theme', 'dark');
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('radio', { name: 'Contrast' })).toBeChecked();
    expect(window.localStorage.getItem(DEMO_KEY)).toBe('contrast');
  });

  it('a tampered stored value is neither shown nor rewritten', () => {
    window.localStorage.setItem(DEMO_KEY, 'banana');
    render(<ThemeProviderUncontrolledExample />);
    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();
    expect(window.localStorage.getItem(DEMO_KEY)).toBe('banana');
  });

  it('has zero axe violations in the default state and after a choice', async () => {
    const user = userEvent.setup();
    const { container } = render(<ThemeProviderUncontrolledExample />);
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('ThemeProviderDensityExample (Theming page Density demo)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({ matches: false, addEventListener() {}, removeEventListener() {} }),
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('renders all three densities side by side, each under its own ThemeProvider, plus a nested provider with none', () => {
    const { container } = render(<ThemeProviderDensityExample />);
    const roots = Array.from(container.querySelectorAll<HTMLElement>('.panux-ui-theme'));
    expect(roots.map((r) => r.getAttribute('data-density'))).toEqual([
      'compact',
      'comfortable',
      'spacious',
      'compact',
      null,
    ]);
    for (const name of [
      'compact',
      'comfortable',
      'spacious',
      'nested, no density (inherits compact)',
    ]) {
      expect(screen.getByRole('group', { name })).toBeInTheDocument();
    }
  });

  it('renders an sm, md and lg swatch in every pane (sized by the module stylesheet from the control-height tokens)', () => {
    const { container } = render(<ThemeProviderDensityExample />);
    for (const size of ['sm', 'md', 'lg']) {
      expect(container.querySelectorAll(`[data-size="${size}"]`)).toHaveLength(4);
    }
  });

  it('has zero axe violations', async () => {
    const { container } = render(<ThemeProviderDensityExample />);
    expect(await axe(container)).toHaveNoViolations();
  });
});

// Review gap tests (FD0 M1b Phase 3) for the Density demo.
describe('ThemeProviderDensityExample: persisted mode, cleanup, semantics', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({ matches: false, addEventListener() {}, removeEventListener() {} }),
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('every density pane (nested one included) follows the mode persisted under the shared demo key', () => {
    window.localStorage.setItem(DEMO_KEY, 'dark');
    const { container } = render(<ThemeProviderDensityExample />);
    const modes = Array.from(container.querySelectorAll('.panux-ui-theme')).map((r) =>
      r.getAttribute('data-theme'),
    );
    expect(modes).toEqual(['dark', 'dark', 'dark', 'dark', 'dark']);
  });

  it('the Density demo has no controls of its own: panes are presentational (no buttons, inputs or links)', () => {
    const { container } = render(<ThemeProviderDensityExample />);
    // `Example` supplies its own tab/copy buttons outside the themed roots; only the roots are checked.
    for (const root of container.querySelectorAll('.panux-ui-theme')) {
      expect(root.querySelectorAll('button, input, select, textarea, a[href]')).toHaveLength(0);
    }
    // Four labelled groups: the pane title element (aria-labelledby, not a
    // duplicated aria-label string) is the accessible name.
    const groups = screen.getAllByRole('group');
    expect(groups.map((g) => g.getAttribute('aria-label'))).toEqual([null, null, null, null]);
    expect(groups.map((g) => g.getAttribute('aria-labelledby'))).not.toContain(null);
    expect(new Set(groups.map((g) => g.getAttribute('aria-labelledby'))).size).toBe(4);
    expect(
      groups.map((g) => document.getElementById(g.getAttribute('aria-labelledby')!)?.textContent),
    ).toEqual(['compact', 'comfortable', 'spacious', 'nested, no density (inherits compact)']);
  });

  it('observes each swatch with a ResizeObserver when available and disconnects every one on unmount', () => {
    const observe = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = observe;
        disconnect = disconnect;
        unobserve() {}
      },
    );
    const { unmount } = render(<ThemeProviderDensityExample />);
    expect(observe).toHaveBeenCalledTimes(12);
    unmount();
    expect(disconnect).toHaveBeenCalledTimes(12);
  });

  it('shows the measured height as text beside each swatch (jsdom has no layout, so 0px, but never empty after mount)', () => {
    render(<ThemeProviderDensityExample />);
    for (const size of ['sm', 'md', 'lg']) {
      for (const el of screen.getAllByTestId(`height-${size}`))
        expect(el.textContent).toMatch(/^\d+(\.\d+)?px$/);
    }
  });
});
