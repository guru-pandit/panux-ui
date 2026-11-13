import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider, useTheme } from './ThemeProvider';
import type { ThemeDensity } from './themeStore';

const roots = () => Array.from(document.querySelectorAll<HTMLElement>('.panux-ui-theme'));

describe('ThemeProvider density', () => {
  afterEach(() => window.localStorage.clear());

  it.each(['compact', 'comfortable', 'spacious'] as const)(
    'renders data-density="%s" when set',
    (density) => {
      render(<ThemeProvider density={density}>content</ThemeProvider>);
      expect(roots()[0]).toHaveAttribute('data-density', density);
    },
  );

  it('renders no data-density attribute when density is unset', () => {
    render(<ThemeProvider>content</ThemeProvider>);
    expect(roots()[0]).not.toHaveAttribute('data-density');
  });

  it('a consumer data-density in the rest props cannot override the density prop', () => {
    const props = { 'data-density': 'compact' } as Record<string, string>;
    render(
      <ThemeProvider density="spacious" {...props}>
        content
      </ThemeProvider>,
    );
    expect(roots()[0]).toHaveAttribute('data-density', 'spacious');
  });

  it('a consumer data-density cannot appear when density is unset either', () => {
    const props = { 'data-density': 'compact' } as Record<string, string>;
    render(<ThemeProvider {...props}>content</ThemeProvider>);
    expect(roots()[0]).not.toHaveAttribute('data-density');
  });

  it('a nested provider without density renders no data-density, so it inherits the outer one; a nested one with density sets its own', () => {
    render(
      <ThemeProvider density="compact">
        <ThemeProvider>inherits</ThemeProvider>
        <ThemeProvider density="spacious">own</ThemeProvider>
      </ThemeProvider>,
    );
    const [outer, inheriting, own] = roots();
    expect(outer).toHaveAttribute('data-density', 'compact');
    expect(inheriting).not.toHaveAttribute('data-density');
    expect(own).toHaveAttribute('data-density', 'spacious');
  });

  it('renders data-density in server markup, and none when unset', () => {
    expect(renderToStaticMarkup(<ThemeProvider density="compact">x</ThemeProvider>)).toContain(
      'data-density="compact"',
    );
    expect(renderToStaticMarkup(<ThemeProvider>x</ThemeProvider>)).not.toContain('data-density');
  });

  it('does not touch the theme props: controlled theme and uncontrolled defaultTheme behave as before', () => {
    function Probe() {
      const { theme, resolvedTheme } = useTheme();
      return <output data-testid="p">{`${theme}/${resolvedTheme}`}</output>;
    }
    const { rerender } = render(
      <ThemeProvider theme="dark" density="compact">
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('p')).toHaveTextContent('dark/dark');
    expect(roots()[0]).toHaveAttribute('data-theme', 'dark');
    rerender(
      <ThemeProvider theme="contrast" density="spacious">
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('p')).toHaveTextContent('contrast/contrast');
    expect(roots()[0]).toHaveAttribute('data-density', 'spacious');
  });

  it('density is not part of useTheme()', () => {
    let value: Record<string, unknown> = {};
    function Probe() {
      value = useTheme() as unknown as Record<string, unknown>;
      return null;
    }
    render(
      <ThemeProvider density="compact">
        <Probe />
      </ThemeProvider>,
    );
    expect(Object.keys(value).sort()).toEqual([
      'resolvedTheme',
      'setTheme',
      'systemTheme',
      'theme',
    ]);
  });

  it('density is not persisted', () => {
    window.localStorage.clear();
    render(<ThemeProvider density="compact">x</ThemeProvider>);
    expect(window.localStorage.length).toBe(0);
  });

  // Review gap tests (FD0 M1b Phase 3).
  it('the density prop is consumed, never leaked to the DOM as a raw `density` attribute (client and server markup)', () => {
    render(<ThemeProvider density="compact">content</ThemeProvider>);
    expect(roots()[0]).not.toHaveAttribute('density');
    expect(roots()[0]!.getAttributeNames().sort()).toEqual(
      ['class', 'data-density', 'data-theme'].sort(),
    );
    const html = renderToStaticMarkup(<ThemeProvider density="spacious">x</ThemeProvider>);
    expect(html).not.toMatch(/\sdensity=/);
  });

  it('density coexists with className, style, ref and a consumer data attribute without displacing them', () => {
    const ref = { current: null as HTMLDivElement | null };
    render(
      <ThemeProvider
        density="compact"
        className="mine"
        style={{ color: 'red' }}
        ref={ref}
        data-x="1"
      >
        content
      </ThemeProvider>,
    );
    const root = roots()[0]!;
    expect(ref.current).toBe(root);
    expect(root).toHaveClass('panux-ui-theme', 'mine');
    expect(root.style.color).toBe('red');
    expect(root).toHaveAttribute('data-x', '1');
    expect(root).toHaveAttribute('data-density', 'compact');
  });

  it('density follows a re-render: changing the prop updates the attribute, and dropping it removes the attribute', () => {
    const { rerender } = render(<ThemeProvider density="compact">x</ThemeProvider>);
    expect(roots()[0]).toHaveAttribute('data-density', 'compact');
    rerender(<ThemeProvider density="spacious">x</ThemeProvider>);
    expect(roots()[0]).toHaveAttribute('data-density', 'spacious');
    rerender(<ThemeProvider>x</ThemeProvider>);
    expect(roots()[0]).not.toHaveAttribute('data-density');
  });

  it('a nested provider keeps its own data-theme while inheriting density (the two axes are independent)', () => {
    render(
      <ThemeProvider theme="dark" density="compact">
        <ThemeProvider theme="light">x</ThemeProvider>
      </ThemeProvider>,
    );
    const [outer, inner] = roots();
    expect(outer).toHaveAttribute('data-theme', 'dark');
    expect(inner).toHaveAttribute('data-theme', 'light');
    expect(outer).toHaveAttribute('data-density', 'compact');
    expect(inner).not.toHaveAttribute('data-density');
  });
});

// Allowlist (FD0 M1b review fix). `density` reaches the DOM only when it is one
// of the three known names; anything else renders no attribute (so the rules
// keyed on `[data-density="..."]` can never be matched by a stray value) and
// warns once in dev. Mutation-tested: rendering `data-density={density}` again
// turns the first test red. The warning is deduped across the whole module, so
// the single test that asserts it renders every invalid value.
describe('ThemeProvider density allowlist', () => {
  afterEach(() => vi.restoreAllMocks());

  it('renders no data-density for an invalid, empty or number-cast value (client and server markup) and warns once in dev, naming the valid values', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const bad = ['bogus', '', 1, 'Compact', null] as unknown as ThemeDensity[];
    for (const density of bad) {
      render(<ThemeProvider density={density}>x</ThemeProvider>);
      const root = roots().at(-1)!;
      expect(root, String(density)).not.toHaveAttribute('data-density');
      expect(
        renderToStaticMarkup(<ThemeProvider density={density}>x</ThemeProvider>),
      ).not.toContain('data-density');
    }
    expect(warn).toHaveBeenCalledTimes(1);
    const message = String(warn.mock.calls[0]![0]);
    for (const name of ['compact', 'comfortable', 'spacious']) expect(message).toContain(name);
  });

  it('valid values render unchanged and never warn', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const density of ['compact', 'comfortable', 'spacious'] as const) {
      render(<ThemeProvider density={density}>x</ThemeProvider>);
      expect(roots().at(-1)).toHaveAttribute('data-density', density);
    }
    render(<ThemeProvider>x</ThemeProvider>);
    expect(warn).not.toHaveBeenCalled();
  });
});
