import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Text } from './Text';
import { expectClassPrefix } from '../test-utils';

describe('Text', () => {
  it('renders a span by default', () => {
    render(<Text>content</Text>);
    expect(screen.getByText('content').tagName).toBe('SPAN');
  });

  it('applies the default size/weight/colorScheme variants', () => {
    render(<Text data-testid="t">content</Text>);
    const el = screen.getByTestId('t');
    expectClassPrefix(el, 'panux-size-md');
    expectClassPrefix(el, 'panux-weight-regular');
    expectClassPrefix(el, 'panux-colorscheme-neutral');
  });

  it('applies explicit size/weight/colorScheme variants', () => {
    render(
      <Text size="lg" weight="bold" colorScheme="danger" data-testid="t">
        content
      </Text>,
    );
    const el = screen.getByTestId('t');
    expectClassPrefix(el, 'panux-size-lg');
    expectClassPrefix(el, 'panux-weight-bold');
    expectClassPrefix(el, 'panux-colorscheme-danger');
  });

  it.each(['neutral', 'muted', 'accent', 'danger', 'success', 'warning'] as const)(
    'applies colorScheme="%s"',
    (colorScheme) => {
      render(
        <Text colorScheme={colorScheme} data-testid="t">
          content
        </Text>,
      );
      expectClassPrefix(screen.getByTestId('t'), `panux-colorscheme-${colorScheme}`);
    },
  );

  it.each(['start', 'center', 'end', 'justify'] as const)('applies align="%s"', (align) => {
    render(
      <Text align={align} data-testid="t">
        content
      </Text>,
    );
    expectClassPrefix(screen.getByTestId('t'), `panux-align-${align}`);
  });

  it('has no align class when align is unset (inherits)', () => {
    render(<Text data-testid="t">content</Text>);
    const el = screen.getByTestId('t');
    expect(Array.from(el.classList).some((c) => c.startsWith('panux-align-'))).toBe(false);
  });

  it('applies truncate and sets data-truncate', () => {
    render(
      <Text truncate data-testid="t">
        content
      </Text>,
    );
    const el = screen.getByTestId('t');
    expectClassPrefix(el, 'panux-truncate-true');
    expect(el).toHaveAttribute('data-truncate', '');
    expect(el).not.toHaveAttribute('data-line-clamp');
  });

  it('does not set data-truncate when truncate is false/unset', () => {
    render(<Text data-testid="t">content</Text>);
    expect(screen.getByTestId('t')).not.toHaveAttribute('data-truncate');
  });

  it('applies lineClamp via the clamp variant, a CSS variable, and data-line-clamp', () => {
    render(
      <Text lineClamp={3} data-testid="t">
        content
      </Text>,
    );
    const el = screen.getByTestId('t');
    expectClassPrefix(el, 'panux-clamp-true');
    expect(el).toHaveAttribute('data-line-clamp', '3');
    expect(el).not.toHaveAttribute('data-truncate');
    expect(el.style.getPropertyValue('--panux-text-line-clamp')).toBe('3');
  });

  // Precedence: lineClamp wins over truncate when both are set (mirrors
  // SimpleGrid's columns-wins-over-minChildWidth precedent) — see Text.tsx.
  it('lineClamp wins over truncate when both are set', () => {
    render(
      <Text truncate lineClamp={2} data-testid="t">
        content
      </Text>,
    );
    const el = screen.getByTestId('t');
    expectClassPrefix(el, 'panux-clamp-true');
    expect(Array.from(el.classList).some((c) => c.startsWith('panux-truncate-true'))).toBe(false);
    expect(el).toHaveAttribute('data-line-clamp', '2');
    expect(el).not.toHaveAttribute('data-truncate');
  });

  it('consumer style overrides the dynamic line-clamp CSS variable', () => {
    render(
      <Text lineClamp={3} style={{ '--panux-text-line-clamp': '5' } as React.CSSProperties} data-testid="t">
        content
      </Text>,
    );
    const el = screen.getByTestId('t');
    expect(el.style.getPropertyValue('--panux-text-line-clamp')).toBe('5');
  });

  it('renders as a different element via `as`', () => {
    render(<Text as="p">content</Text>);
    expect(screen.getByText('content').tagName).toBe('P');
  });

  it('renders onto the child via asChild', () => {
    render(
      <Text asChild>
        <label htmlFor="x">content</label>
      </Text>,
    );
    expect(screen.getByText('content').tagName).toBe('LABEL');
  });

  it('forwards ref', () => {
    const ref = createRef<HTMLSpanElement>();
    render(<Text ref={ref}>content</Text>);
    expect(ref.current?.tagName).toBe('SPAN');
  });

  // Temporary migration-aid warning (see Text.tsx) — a stale
  // `color="..."` (pre-`colorScheme`-rename call site) still typechecks
  // because `ComponentPropsWithoutRef<'span'>` includes React's own
  // deprecated `color` DOM prop, so this is the only thing that catches it.
  it('warns in dev when a stale `color` prop is passed (colorScheme migration aid)', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    // No `@ts-expect-error` needed here — that's the whole hazard this test
    // guards: `color` is not a Text prop (renamed to `colorScheme`), but it
    // still typechecks cleanly because `ComponentPropsWithoutRef<'span'>`
    // includes React's own deprecated `color?: string` DOM prop.
    render(<Text color="muted">content</Text>);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('colorScheme'));
    warnSpy.mockRestore();
  });

  it('does not warn when colorScheme (not the stale color prop) is used', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<Text colorScheme="muted">content</Text>);
    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('className merge order: recipe class first, consumer className second', () => {
    render(
      <>
        <Text data-testid="a">content</Text>
        <Text className="consumer-class" data-testid="b">
          content
        </Text>
      </>,
    );
    const bare = screen.getByTestId('a').className;
    expect(bare).not.toBe('');
    expect(screen.getByTestId('b').className).toBe(`${bare} consumer-class`);
  });

  it('asChild: className order is recipe, then consumer, then child', () => {
    render(
      <>
        <Text data-testid="a">content</Text>
        <Text asChild className="consumer-class">
          <span className="child-class" data-testid="b">
            content
          </span>
        </Text>
      </>,
    );
    const bare = screen.getByTestId('a').className;
    expect(screen.getByTestId('b').className).toBe(`${bare} consumer-class child-class`);
  });
});
