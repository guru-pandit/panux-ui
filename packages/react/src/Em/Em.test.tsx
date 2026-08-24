import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Em } from './Em';
import { emRecipe } from './Em.css';

describe('Em', () => {
  it('renders an em by default', () => {
    render(<Em>content</Em>);
    expect(screen.getByText('content').tagName).toBe('EM');
  });

  it('applies the base recipe class', () => {
    render(<Em data-testid="e">content</Em>);
    const el = screen.getByTestId('e');
    const baseClass = emRecipe();
    // Zero-variant recipe: `emRecipe()` always returns the same single class
    // name, so the rendered element's class list must contain it exactly.
    expect(el.classList.contains(baseClass)).toBe(true);
  });

  it('renders as a different element via `as`', () => {
    render(<Em as="cite">content</Em>);
    expect(screen.getByText('content').tagName).toBe('CITE');
  });

  it('renders onto the child via asChild', () => {
    render(
      <Em asChild>
        <cite>content</cite>
      </Em>,
    );
    expect(screen.getByText('content').tagName).toBe('CITE');
  });

  it('asChild wins over `as` when both are given', () => {
    render(
      <Em asChild as="span">
        <cite>content</cite>
      </Em>,
    );
    // If `as` had won, this would render a <span> wrapping a <cite> instead
    // of merging onto the <cite> directly.
    expect(screen.getByText('content').tagName).toBe('CITE');
  });

  // asChild's tag-swap tests above only assert `tagName` — they don't prove
  // Em's actual style contract (its recipe class) survives Slot's prop merge
  // onto the child, which for a component whose entire public behavior is
  // "one class plus a tag" is the higher-value assertion.
  it('asChild merges the recipe class onto the child, preserving the child\'s own className', () => {
    render(
      <Em asChild>
        <cite className="child-class">content</cite>
      </Em>,
    );
    const baseClass = emRecipe();
    expect(screen.getByText('content').className).toBe(`${baseClass} child-class`);
  });

  it('forwards ref on the default element', () => {
    const ref = createRef<HTMLElement>();
    render(<Em ref={ref}>content</Em>);
    expect(ref.current?.tagName).toBe('EM');
  });

  it('forwards ref onto the asChild target', () => {
    const ref = createRef<HTMLElement>();
    render(
      <Em asChild ref={ref}>
        <cite>content</cite>
      </Em>,
    );
    expect(ref.current?.tagName).toBe('CITE');
  });

  it('spreads full DOM props (id/title/lang/data-*/event handlers)', () => {
    const handleClick = vi.fn();
    render(
      <Em
        id="my-em"
        title="a title"
        lang="fr"
        data-custom="value"
        onClick={handleClick}
        data-testid="e"
      >
        content
      </Em>,
    );
    const el = screen.getByTestId('e');
    expect(el).toHaveAttribute('id', 'my-em');
    expect(el).toHaveAttribute('title', 'a title');
    expect(el).toHaveAttribute('lang', 'fr');
    expect(el).toHaveAttribute('data-custom', 'value');
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('className merge order: recipe class first, consumer className second', () => {
    render(
      <Em className="consumer-class" data-testid="e">
        content
      </Em>,
    );
    const el = screen.getByTestId('e');
    const baseClass = emRecipe();
    expect(el.className).toBe(`${baseClass} consumer-class`);
  });

  // "spreads full DOM props" above covers id/title/lang/data-*/onClick, but
  // not `style` specifically — Em.tsx spreads `{...props}` after resolving
  // its own `className`, so a consumer-supplied `style` object should pass
  // through completely untouched (Em has no dynamic CSS variable of its own
  // to merge onto `style`, unlike Text's `--panux-text-line-clamp`).
  it('forwards a consumer `style` prop untouched', () => {
    render(
      <Em style={{ color: 'rebeccapurple' }} data-testid="e">
        content
      </Em>,
    );
    const el = screen.getByTestId('e');
    expect(el.style.color).toBe('rebeccapurple');
  });

  // SSR smoke test (testing-strategy.md's Must-Have list) — Em touches no
  // `window`/`document` at module scope (no hooks beyond `forwardRef`, no
  // `useId`/`useEffect`), so rendering to a static string must not throw.
  // No existing Typography sibling (Text, Heading) has this test yet either;
  // adding it here rather than deferring it further.
  it('renders to a static string on the server without throwing', () => {
    expect(() => renderToStaticMarkup(<Em>content</Em>)).not.toThrow();
  });

  it('renders to a static string on the server without throwing — asChild', () => {
    expect(() =>
      renderToStaticMarkup(
        <Em asChild>
          <cite>content</cite>
        </Em>,
      ),
    ).not.toThrow();
  });

  // Negative — Em emits no data-* attribute of its own (no state, no variant
  // axes to expose via a styling hook, unlike Text's data-truncate/
  // data-line-clamp).
  it('emits no data-* attribute of its own', () => {
    render(<Em data-testid="e">content</Em>);
    const el = screen.getByTestId('e');
    const ownDataAttrs = Array.from(el.attributes)
      .map((attr) => attr.name)
      .filter((name) => name.startsWith('data-') && name !== 'data-testid');
    expect(ownDataAttrs).toEqual([]);
  });

  // Negative — Em has no size/weight/colorScheme/align/truncate/lineClamp
  // props, unlike Text/Heading. This is a type-level test only; it renders
  // nothing meaningful at runtime, but the @ts-expect-error lines fail to
  // compile (and so fail `tsc --noEmit`) if any of these props is ever
  // accidentally accepted.
  it('rejects Text/Heading-only props at the type level (compile-time only)', () => {
    function typeOnlyCheck() {
      // @ts-expect-error — Em has no `size` prop
      return <Em size="md">content</Em>;
    }
    void typeOnlyCheck;
    expect(true).toBe(true);
  });
});

// Separate describe blocks below so each `@ts-expect-error` is its own
// isolated JSX expression — avoids one bad line masking a passing check on
// the next when the compiler stops after the first error in a shared
// function body.
describe('Em — additional type-level negative checks (compile-time only)', () => {
  it('rejects `weight`', () => {
    function check() {
      // @ts-expect-error — Em has no `weight` prop
      return <Em weight="bold">content</Em>;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `colorScheme`', () => {
    function check() {
      // @ts-expect-error — Em has no `colorScheme` prop
      return <Em colorScheme="accent">content</Em>;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `align`', () => {
    function check() {
      // @ts-expect-error — Em has no `align` prop
      return <Em align="center">content</Em>;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `truncate`', () => {
    function check() {
      // @ts-expect-error — Em has no `truncate` prop
      return <Em truncate>content</Em>;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `lineClamp`', () => {
    function check() {
      // @ts-expect-error — Em has no `lineClamp` prop
      return <Em lineClamp={2}>content</Em>;
    }
    void check;
    expect(true).toBe(true);
  });
});
