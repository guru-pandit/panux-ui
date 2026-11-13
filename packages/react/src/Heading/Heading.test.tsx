import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { Heading } from './Heading';
import { expectClassPrefix } from '../test-utils';

describe('Heading', () => {
  it('renders an h2 by default', () => {
    render(<Heading>content</Heading>);
    expect(screen.getByText('content').tagName).toBe('H2');
  });

  it('renders the requested semantic level', () => {
    render(<Heading level={1}>content</Heading>);
    expect(screen.getByText('content').tagName).toBe('H1');
  });

  it('decouples visual size from semantic level', () => {
    render(
      <Heading level={4} size="xl" data-testid="h">
        content
      </Heading>,
    );
    const el = screen.getByTestId('h');
    expect(el.tagName).toBe('H4');
    expectClassPrefix(el, 'panux-size-xl');
  });

  it('applies the default size/weight/colorScheme variants', () => {
    render(<Heading data-testid="h">content</Heading>);
    const el = screen.getByTestId('h');
    expectClassPrefix(el, 'panux-size-md');
    expectClassPrefix(el, 'panux-weight-semibold');
    expectClassPrefix(el, 'panux-colorscheme-neutral');
  });

  it.each(['xs', 'sm', 'md', 'lg', 'xl', '2xl'] as const)('applies size="%s"', (size) => {
    render(
      <Heading size={size} data-testid="h">
        content
      </Heading>,
    );
    expectClassPrefix(screen.getByTestId('h'), `panux-size-${size}`);
  });

  it.each(['semibold', 'bold'] as const)('applies weight="%s"', (weight) => {
    render(
      <Heading weight={weight} data-testid="h">
        content
      </Heading>,
    );
    expectClassPrefix(screen.getByTestId('h'), `panux-weight-${weight}`);
  });

  it.each(['neutral', 'muted', 'accent', 'danger', 'success', 'warning'] as const)(
    'applies colorScheme="%s"',
    (colorScheme) => {
      render(
        <Heading colorScheme={colorScheme} data-testid="h">
          content
        </Heading>,
      );
      expectClassPrefix(screen.getByTestId('h'), `panux-colorscheme-${colorScheme}`);
    },
  );

  it.each(['start', 'center', 'end', 'justify'] as const)('applies align="%s"', (align) => {
    render(
      <Heading align={align} data-testid="h">
        content
      </Heading>,
    );
    expectClassPrefix(screen.getByTestId('h'), `panux-align-${align}`);
  });

  it('has no align class when align is unset (inherits)', () => {
    render(<Heading data-testid="h">content</Heading>);
    const el = screen.getByTestId('h');
    expect(Array.from(el.classList).some((c) => c.startsWith('panux-align-'))).toBe(false);
  });

  it('applies truncate and sets data-truncate', () => {
    render(
      <Heading truncate data-testid="h">
        content
      </Heading>,
    );
    const el = screen.getByTestId('h');
    expectClassPrefix(el, 'panux-truncate-true');
    expect(el).toHaveAttribute('data-truncate', '');
    expect(el).not.toHaveAttribute('data-line-clamp');
  });

  it('does not set data-truncate when truncate is false/unset', () => {
    render(<Heading data-testid="h">content</Heading>);
    expect(screen.getByTestId('h')).not.toHaveAttribute('data-truncate');
  });

  it('applies lineClamp via the clamp variant, a CSS variable, and data-line-clamp', () => {
    render(
      <Heading lineClamp={3} data-testid="h">
        content
      </Heading>,
    );
    const el = screen.getByTestId('h');
    expectClassPrefix(el, 'panux-clamp-true');
    expect(el).toHaveAttribute('data-line-clamp', '3');
    expect(el).not.toHaveAttribute('data-truncate');
    expect(el.style.getPropertyValue('--panux-heading-line-clamp')).toBe('3');
  });

  // Precedence: lineClamp wins over truncate when both are set (mirrors
  // Text's identical precedence) — see Heading.tsx.
  it('lineClamp wins over truncate when both are set', () => {
    render(
      <Heading truncate lineClamp={2} data-testid="h">
        content
      </Heading>,
    );
    const el = screen.getByTestId('h');
    expectClassPrefix(el, 'panux-clamp-true');
    expect(Array.from(el.classList).some((c) => c.startsWith('panux-truncate-true'))).toBe(false);
    expect(el).toHaveAttribute('data-line-clamp', '2');
    expect(el).not.toHaveAttribute('data-truncate');
  });

  it('consumer style overrides the dynamic line-clamp CSS variable', () => {
    render(
      <Heading
        lineClamp={3}
        style={{ '--panux-heading-line-clamp': '5' } as React.CSSProperties}
        data-testid="h"
      >
        content
      </Heading>,
    );
    const el = screen.getByTestId('h');
    expect(el.style.getPropertyValue('--panux-heading-line-clamp')).toBe('5');
  });

  it('renders onto the child via asChild', () => {
    render(
      <Heading asChild level={3}>
        <a href="/x">content</a>
      </Heading>,
    );
    expect(screen.getByText('content').tagName).toBe('A');
  });

  it('forwards ref to the underlying heading element', () => {
    const ref = createRef<HTMLHeadingElement>();
    render(<Heading ref={ref}>content</Heading>);
    expect(ref.current?.tagName).toBe('H2');
  });

  // `color` was renamed to `colorScheme`; HeadingProps omits React's own
  // deprecated `color` DOM prop, so a stale call site is a compile error
  // (checked by `tsc`, not at runtime: an unused directive here fails it).
  it('rejects the stale `color` prop at the type level (renamed to colorScheme)', () => {
    // @ts-expect-error `color` is not a Heading prop; use `colorScheme`.
    const element = <Heading color="muted">content</Heading>;
    expect(element).toBeTruthy();
  });

  it('className merge order: recipe class first, consumer className second', () => {
    render(
      <>
        <Heading data-testid="a">content</Heading>
        <Heading className="consumer-class" data-testid="b">
          content
        </Heading>
      </>,
    );
    const bare = screen.getByTestId('a').className;
    expect(bare).not.toBe('');
    expect(screen.getByTestId('b').className).toBe(`${bare} consumer-class`);
  });

  it('asChild: className order is recipe, then consumer, then child', () => {
    render(
      <>
        <Heading data-testid="a">content</Heading>
        <Heading asChild className="consumer-class">
          <h2 className="child-class" data-testid="b">
            content
          </h2>
        </Heading>
      </>,
    );
    const bare = screen.getByTestId('a').className;
    expect(screen.getByTestId('b').className).toBe(`${bare} consumer-class child-class`);
  });
});
