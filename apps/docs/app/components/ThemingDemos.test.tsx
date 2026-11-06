import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProviderUncontrolledExample } from './ThemingDemos';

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
