import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Code } from './Code';
import { codeRecipe } from './Code.css';

describe('Code', () => {
  it('renders a code element by default', () => {
    render(<Code>content</Code>);
    expect(screen.getByText('content').tagName).toBe('CODE');
  });

  // Default render must resolve by ARIA role, not just tag name — `<code>`
  // maps to the implicit ARIA role "code" (HTML-AAM).
  it('is queryable by its implicit ARIA role "code"', () => {
    render(<Code>content</Code>);
    expect(screen.getByRole('code').textContent).toBe('content');
  });

  // Regression guard for a real defect class: `variant` must be
  // destructured out before `{...props}` is spread onto the DOM node (see
  // Code.tsx), same as Text.tsx/Mark.tsx's own variant props. If a future
  // edit reordered the destructure/spread, `variant` would leak onto the
  // rendered `<code>` as an invalid DOM attribute.
  it('never forwards `variant` as a raw DOM attribute', () => {
    render(
      <Code variant="outline" data-testid="c">
        content
      </Code>,
    );
    expect(screen.getByTestId('c')).not.toHaveAttribute('variant');
  });

  it('applies the base recipe class + default variant class', () => {
    render(<Code data-testid="c">content</Code>);
    const el = screen.getByTestId('c');
    const defaultClass = codeRecipe({ variant: 'subtle' });
    expect(el.className).toBe(defaultClass);
  });

  it.each(['subtle', 'outline', 'plain'] as const)(
    'applies a distinct variant class for variant="%s"',
    (variant) => {
      render(
        <Code variant={variant} data-testid="c">
          content
        </Code>,
      );
      const el = screen.getByTestId('c');
      expect(el.className).toBe(codeRecipe({ variant }));
    },
  );

  it('every variant step produces a distinct class name', () => {
    const classNames = (['subtle', 'outline', 'plain'] as const).map((variant) =>
      codeRecipe({ variant }),
    );
    expect(new Set(classNames).size).toBe(classNames.length);
  });

  it('default instance matches an explicit variant="subtle" instance (pins defaultVariants externally)', () => {
    const { unmount } = render(<Code data-testid="default">content</Code>);
    const defaultClassName = screen.getByTestId('default').className;
    unmount();
    render(
      <Code variant="subtle" data-testid="explicit">
        content
      </Code>,
    );
    expect(screen.getByTestId('explicit').className).toBe(defaultClassName);
  });

  it('renders as a different element via `as`', () => {
    render(<Code as="samp">content</Code>);
    expect(screen.getByText('content').tagName).toBe('SAMP');
  });

  it('renders onto the child via asChild', () => {
    render(
      <Code asChild>
        <span>content</span>
      </Code>,
    );
    expect(screen.getByText('content').tagName).toBe('SPAN');
  });

  it('asChild wins over `as` when both are given', () => {
    render(
      <Code asChild as="div">
        <span>content</span>
      </Code>,
    );
    expect(screen.getByText('content').tagName).toBe('SPAN');
  });

  it("asChild merges the recipe class onto the child, preserving the child's own className", () => {
    render(
      <Code asChild>
        <span className="child-class">content</span>
      </Code>,
    );
    const defaultClass = codeRecipe({ variant: 'subtle' });
    expect(screen.getByText('content').className).toBe(`${defaultClass} child-class`);
  });

  it('forwards ref on the default element', () => {
    const ref = createRef<HTMLElement>();
    render(<Code ref={ref}>content</Code>);
    expect(ref.current?.tagName).toBe('CODE');
  });

  it('forwards ref onto the asChild target', () => {
    const ref = createRef<HTMLElement>();
    render(
      <Code asChild ref={ref}>
        <span>content</span>
      </Code>,
    );
    expect(ref.current?.tagName).toBe('SPAN');
  });

  it('spreads full DOM props (id/title/lang/data-*/event handlers)', () => {
    const handleClick = vi.fn();
    render(
      <Code
        id="my-code"
        title="a title"
        lang="fr"
        data-custom="value"
        onClick={handleClick}
        data-testid="c"
      >
        content
      </Code>,
    );
    const el = screen.getByTestId('c');
    expect(el).toHaveAttribute('id', 'my-code');
    expect(el).toHaveAttribute('title', 'a title');
    expect(el).toHaveAttribute('lang', 'fr');
    expect(el).toHaveAttribute('data-custom', 'value');
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('forwards a consumer `style` prop untouched', () => {
    render(
      <Code style={{ color: 'rebeccapurple' }} data-testid="c">
        content
      </Code>,
    );
    const el = screen.getByTestId('c');
    expect(el.style.color).toBe('rebeccapurple');
  });

  it('className merge order: recipe class first, consumer className second', () => {
    render(
      <Code className="consumer-class" data-testid="c">
        content
      </Code>,
    );
    const el = screen.getByTestId('c');
    const defaultClass = codeRecipe({ variant: 'subtle' });
    expect(el.className).toBe(`${defaultClass} consumer-class`);
  });

  // Negative — Code emits no data-* attribute of its own (no state, no
  // truncation axis to expose via a styling hook, per D10).
  it('emits no data-* attribute of its own', () => {
    render(<Code data-testid="c">content</Code>);
    const el = screen.getByTestId('c');
    const ownDataAttrs = Array.from(el.attributes)
      .map((attr) => attr.name)
      .filter((name) => name.startsWith('data-') && name !== 'data-testid');
    expect(ownDataAttrs).toEqual([]);
  });

  // SSR smoke tests (testing-strategy.md's Must-Have list) — Code touches no
  // `window`/`document` at module scope, so rendering to a static string
  // must not throw.
  it('renders to a static string on the server without throwing', () => {
    expect(() => renderToStaticMarkup(<Code>content</Code>)).not.toThrow();
  });

  it('renders to a static string on the server without throwing — asChild', () => {
    expect(() =>
      renderToStaticMarkup(
        <Code asChild>
          <span>content</span>
        </Code>,
      ),
    ).not.toThrow();
  });

  // Negative — Code has no colorScheme/size/weight/align/truncate/
  // lineClamp/announce/radius props (D1/D3/D10). Type-level tests only; they
  // render nothing meaningful at runtime, but the @ts-expect-error lines
  // fail to compile (and so fail `tsc --noEmit`) if any of these is ever
  // accidentally accepted. Code declines both Text/Heading-style AND
  // Mark-style props, so this is 8 rejections — more than Mark's 6.
  it('rejects `colorScheme` (compile-time only)', () => {
    function typeOnlyCheck() {
      // @ts-expect-error — Code has no `colorScheme` prop
      return <Code colorScheme="accent">content</Code>;
    }
    void typeOnlyCheck;
    expect(true).toBe(true);
  });
});

// Separate describe blocks below so each `@ts-expect-error` is its own
// isolated JSX expression — avoids one bad line masking a passing check on
// the next when the compiler stops after the first error in a shared
// function body. Same precedent as Em.test.tsx/Mark.test.tsx.
describe('Code — additional type-level negative checks (compile-time only)', () => {
  it('rejects `size`', () => {
    function check() {
      // @ts-expect-error — Code has no `size` prop
      return <Code size="md">content</Code>;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `weight`', () => {
    function check() {
      // @ts-expect-error — Code has no `weight` prop
      return <Code weight="bold">content</Code>;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `align`', () => {
    function check() {
      // @ts-expect-error — Code has no `align` prop
      return <Code align="center">content</Code>;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `truncate`', () => {
    function check() {
      // @ts-expect-error — Code has no `truncate` prop
      return <Code truncate>content</Code>;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `lineClamp`', () => {
    function check() {
      // @ts-expect-error — Code has no `lineClamp` prop
      return <Code lineClamp={2}>content</Code>;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `announce`', () => {
    function check() {
      // @ts-expect-error — Code has no `announce` prop
      return <Code announce={{ start: 'a', end: 'b' }}>content</Code>;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `radius`', () => {
    function check() {
      // @ts-expect-error — Code has no `radius` prop
      return <Code radius="lg">content</Code>;
    }
    void check;
    expect(true).toBe(true);
  });
});
