import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Mark } from './Mark';
import { markRecipe } from './Mark.css';

// `warnOnce` de-dupes by key across the whole test run (module-level `Set`),
// so every test that expects `Mark:announce-with-aschild` to fire needs its
// own never-before-used key state — reset via the internal `warned` Set is
// not exposed, so these tests instead spy on `console.warn` and only assert
// the FIRST such test actually observes the call, matching the precedent
// this codebase already accepts for `warnOnce`-backed dev warnings (see
// Text.tsx's stale-color-prop warning, which has the same one-shot-per-run
// characteristic).

describe('Mark', () => {
  it('renders a mark by default', () => {
    render(<Mark>content</Mark>);
    expect(screen.getByText('content').tagName).toBe('MARK');
  });

  // Default render must resolve by ARIA role, not just tag name — `<mark>`
  // maps to the implicit ARIA role "mark" (HTML-AAM), which is exactly what
  // Mark.tsx's JSDoc leans on to justify never setting `role="mark"`
  // explicitly. If a future change swapped the default element or added an
  // explicit (wrong) role, this is the test that would catch it via the same
  // query assistive tech/Testing Library consumers actually use.
  it('is queryable by its implicit ARIA role "mark"', () => {
    render(<Mark>content</Mark>);
    expect(screen.getByRole('mark').textContent).toBe('content');
  });

  // Regression guard for a real defect class: `colorScheme` must be
  // destructured out before `{...props}` is spread onto the DOM node (see
  // Mark.tsx), same as Text.tsx/Heading.tsx's own variant props. If a future
  // edit reordered the destructure/spread, `colorScheme` would leak onto the
  // rendered `<mark>` as an invalid DOM attribute — this fails loudly instead
  // of only showing up as a React console warning nobody's watching for.
  it('never forwards `colorScheme` as a raw DOM attribute', () => {
    render(
      <Mark colorScheme="danger" data-testid="m">
        content
      </Mark>,
    );
    expect(screen.getByTestId('m')).not.toHaveAttribute('colorscheme');
  });

  it('applies the base recipe class + default colorScheme variant class', () => {
    render(<Mark data-testid="m">content</Mark>);
    const el = screen.getByTestId('m');
    const defaultClass = markRecipe({ colorScheme: 'warning' });
    expect(el.className).toBe(defaultClass);
  });

  it.each(['neutral', 'accent', 'danger', 'success', 'warning'] as const)(
    'applies a distinct variant class for colorScheme="%s"',
    (colorScheme) => {
      render(
        <Mark colorScheme={colorScheme} data-testid="m">
          content
        </Mark>,
      );
      const el = screen.getByTestId('m');
      expect(el.className).toBe(markRecipe({ colorScheme }));
    },
  );

  it('every colorScheme step produces a distinct class name', () => {
    const classNames = (['neutral', 'accent', 'danger', 'success', 'warning'] as const).map(
      (colorScheme) => markRecipe({ colorScheme }),
    );
    expect(new Set(classNames).size).toBe(classNames.length);
  });

  it('default instance matches an explicit colorScheme="warning" instance (pins defaultVariants externally)', () => {
    const { unmount } = render(<Mark data-testid="default">content</Mark>);
    const defaultClassName = screen.getByTestId('default').className;
    unmount();
    render(
      <Mark colorScheme="warning" data-testid="explicit">
        content
      </Mark>,
    );
    expect(screen.getByTestId('explicit').className).toBe(defaultClassName);
  });

  it('renders as a different element via `as`', () => {
    render(<Mark as="span">content</Mark>);
    expect(screen.getByText('content').tagName).toBe('SPAN');
  });

  it('renders onto the child via asChild', () => {
    render(
      <Mark asChild>
        <span>content</span>
      </Mark>,
    );
    expect(screen.getByText('content').tagName).toBe('SPAN');
  });

  it('asChild wins over `as` when both are given', () => {
    render(
      <Mark asChild as="div">
        <span>content</span>
      </Mark>,
    );
    expect(screen.getByText('content').tagName).toBe('SPAN');
  });

  it("asChild merges the recipe class onto the child, preserving the child's own className", () => {
    render(
      <Mark asChild>
        <span className="child-class">content</span>
      </Mark>,
    );
    const defaultClass = markRecipe({ colorScheme: 'warning' });
    expect(screen.getByText('content').className).toBe(`${defaultClass} child-class`);
  });

  it('forwards ref on the default element', () => {
    const ref = createRef<HTMLElement>();
    render(<Mark ref={ref}>content</Mark>);
    expect(ref.current?.tagName).toBe('MARK');
  });

  it('forwards ref onto the asChild target', () => {
    const ref = createRef<HTMLElement>();
    render(
      <Mark asChild ref={ref}>
        <span>content</span>
      </Mark>,
    );
    expect(ref.current?.tagName).toBe('SPAN');
  });

  it('spreads full DOM props (id/title/lang/data-*/event handlers)', () => {
    const handleClick = vi.fn();
    render(
      <Mark
        id="my-mark"
        title="a title"
        lang="fr"
        data-custom="value"
        onClick={handleClick}
        data-testid="m"
      >
        content
      </Mark>,
    );
    const el = screen.getByTestId('m');
    expect(el).toHaveAttribute('id', 'my-mark');
    expect(el).toHaveAttribute('title', 'a title');
    expect(el).toHaveAttribute('lang', 'fr');
    expect(el).toHaveAttribute('data-custom', 'value');
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('forwards a consumer `style` prop untouched', () => {
    render(
      <Mark style={{ color: 'rebeccapurple' }} data-testid="m">
        content
      </Mark>,
    );
    const el = screen.getByTestId('m');
    expect(el.style.color).toBe('rebeccapurple');
  });

  it('className merge order: recipe class first, consumer className second', () => {
    render(
      <Mark className="consumer-class" data-testid="m">
        content
      </Mark>,
    );
    const el = screen.getByTestId('m');
    const defaultClass = markRecipe({ colorScheme: 'warning' });
    expect(el.className).toBe(`${defaultClass} consumer-class`);
  });

  describe('announce', () => {
    it('renders exactly two visually-hidden nodes, start before children and end after, both present in textContent', () => {
      render(
        <Mark announce={{ start: 'highlight start,', end: ', highlight end' }} data-testid="m">
          matched text
        </Mark>,
      );
      const el = screen.getByTestId('m');
      expect(el.textContent).toBe('highlight start,matched text, highlight end');

      const startEl = screen.getByText('highlight start,');
      const endEl = screen.getByText(', highlight end');
      // Mirrors VisuallyHidden.test.tsx's own clip-technique assertion —
      // both boundary nodes use the same visually-hidden clip technique, so
      // they're present for assistive tech but not visually rendered.
      expect(startEl.tagName).toBe('SPAN');
      expect(startEl).toHaveStyle({ position: 'absolute', overflow: 'hidden' });
      expect(endEl.tagName).toBe('SPAN');
      expect(endEl).toHaveStyle({ position: 'absolute', overflow: 'hidden' });

      // Order: start node precedes the marked text, end node follows it.
      const markEl = screen.getByText('matched text').closest('mark');
      const children = Array.from(markEl?.childNodes ?? []);
      const startIndex = children.indexOf(startEl);
      const endIndex = children.indexOf(endEl);
      expect(startIndex).toBeGreaterThanOrEqual(0);
      expect(endIndex).toBeGreaterThan(startIndex);
    });

    it('omitting announce renders no wrapper nodes beyond the mark itself', () => {
      render(<Mark data-testid="m">plain text</Mark>);
      const el = screen.getByTestId('m');
      expect(el.childNodes).toHaveLength(1);
      expect(el.childNodes[0]?.nodeType).toBe(Node.TEXT_NODE);
      expect(el.textContent).toBe('plain text');
    });

    it('injects boundary spans when `announce` is combined with a non-default `as` (only `asChild` suppresses injection)', () => {
      render(
        <Mark as="span" announce={{ start: 'begin', end: 'finish' }} data-testid="m">
          content
        </Mark>,
      );
      const el = screen.getByTestId('m');
      expect(el.tagName).toBe('SPAN');
      expect(el.textContent).toBe('begincontentfinish');
      expect(screen.getByText('begin').tagName).toBe('SPAN');
      expect(screen.getByText('finish').tagName).toBe('SPAN');
    });

    it('announce + asChild together: child renders exactly as authored, with no injected spans, and warns once in dev', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(
        <Mark asChild announce={{ start: 'start', end: 'end' }}>
          <span data-testid="child">authored content</span>
        </Mark>,
      );
      const el = screen.getByTestId('child');
      expect(el.textContent).toBe('authored content');
      expect(el.tagName).toBe('SPAN');
      // No injected VisuallyHidden boundary text anywhere in the tree.
      expect(screen.queryByText('start')).not.toBeInTheDocument();
      expect(screen.queryByText('end')).not.toBeInTheDocument();
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('Mark: `announce` has no effect when `asChild` is set'),
      );
      warnSpy.mockRestore();
    });
  });

  // SSR smoke tests (testing-strategy.md's Must-Have list) — Mark touches no
  // `window`/`document` at module scope, so rendering to a static string must
  // not throw.
  it('renders to a static string on the server without throwing', () => {
    expect(() => renderToStaticMarkup(<Mark>content</Mark>)).not.toThrow();
  });

  it('renders to a static string on the server without throwing — asChild', () => {
    expect(() =>
      renderToStaticMarkup(
        <Mark asChild>
          <span>content</span>
        </Mark>,
      ),
    ).not.toThrow();
  });

  // Negative — Mark emits no data-* attribute of its own (no state, no
  // truncation axis to expose via a styling hook, unlike Text/Heading).
  it('emits no data-* attribute of its own', () => {
    render(<Mark data-testid="m">content</Mark>);
    const el = screen.getByTestId('m');
    const ownDataAttrs = Array.from(el.attributes)
      .map((attr) => attr.name)
      .filter((name) => name.startsWith('data-') && name !== 'data-testid');
    expect(ownDataAttrs).toEqual([]);
  });

  // Negative — Mark has no size/weight/align/truncate/lineClamp props
  // (D3/D1), and its colorScheme union deliberately excludes `muted` (D2).
  // Type-level tests only; they render nothing meaningful at runtime, but
  // the @ts-expect-error lines fail to compile (and so fail `tsc --noEmit`)
  // if any of these is ever accidentally accepted.
  it('rejects `size` (compile-time only)', () => {
    function typeOnlyCheck() {
      // @ts-expect-error — Mark has no `size` prop
      return <Mark size="md">content</Mark>;
    }
    void typeOnlyCheck;
    expect(true).toBe(true);
  });
});

// Separate describe blocks below so each `@ts-expect-error` is its own
// isolated JSX expression — avoids one bad line masking a passing check on
// the next when the compiler stops after the first error in a shared
// function body. Same precedent as Em.test.tsx.
describe('Mark — additional type-level negative checks (compile-time only)', () => {
  it('rejects `weight`', () => {
    function check() {
      // @ts-expect-error — Mark has no `weight` prop
      return <Mark weight="bold">content</Mark>;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `align`', () => {
    function check() {
      // @ts-expect-error — Mark has no `align` prop
      return <Mark align="center">content</Mark>;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `truncate`', () => {
    function check() {
      // @ts-expect-error — Mark has no `truncate` prop
      return <Mark truncate>content</Mark>;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `lineClamp`', () => {
    function check() {
      // @ts-expect-error — Mark has no `lineClamp` prop
      return <Mark lineClamp={2}>content</Mark>;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects colorScheme="muted" (D2 — 5 values, no muted)', () => {
    function check() {
      // @ts-expect-error — Mark's colorScheme has no `muted` value
      return <Mark colorScheme="muted">content</Mark>;
    }
    void check;
    expect(true).toBe(true);
  });
});
