import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { markRecipe } from '../Mark/Mark.css';
import { Highlight } from './Highlight';

// `warnOnce` de-dupes by key across the whole test run (module-level `Set`,
// see `@panux-ui/core`'s `warn.ts`) — same one-shot-per-run caveat this
// codebase already accepts for `warnOnce`-backed dev warnings (see
// `Mark.test.tsx`'s equivalent comment). Only the first test that triggers
// `Highlight:non-string-children` observes the actual `console.warn` call.

describe('Highlight', () => {
  it('renders the correct <mark> count and content for a single-term query', () => {
    render(<Highlight query="fox">the quick fox jumps</Highlight>);
    const marks = document.querySelectorAll('mark');
    expect(marks).toHaveLength(1);
    expect(marks[0]?.textContent).toBe('fox');
  });

  it('renders the correct <mark> count and content for a string[] query with multiple hits', () => {
    render(<Highlight query={['quick', 'fox']}>the quick brown fox jumps</Highlight>);
    const marks = document.querySelectorAll('mark');
    expect(marks).toHaveLength(2);
    expect(marks[0]?.textContent).toBe('quick');
    expect(marks[1]?.textContent).toBe('fox');
  });

  it('renders zero <mark> elements when nothing matches', () => {
    const { container } = render(<Highlight query="zebra">the quick fox jumps</Highlight>);
    expect(container.querySelectorAll('mark')).toHaveLength(0);
    expect(container.textContent).toBe('the quick fox jumps');
  });

  it('renders zero <mark> elements when query is empty', () => {
    const { container } = render(<Highlight query="">the quick fox jumps</Highlight>);
    expect(container.querySelectorAll('mark')).toHaveLength(0);
    expect(container.textContent).toBe('the quick fox jumps');
  });

  it.each([
    ['the quick fox jumps', 'fox'],
    ['a fox and a fox', 'fox'],
    ['', 'fox'],
    ['no hits here', 'zzz'],
    ['abcd', ['ab', 'cd']],
    ['the quick brown fox', ['quick', 'fox']],
  ] as const)(
    'container.textContent equals children exactly for children=%j query=%j (nothing lost/duplicated by splitting)',
    (children, query) => {
      const { container } = render(<Highlight query={query as string | string[]}>{children}</Highlight>);
      expect(container.textContent).toBe(children);
    },
  );

  it('forwards ref to the wrapper element', () => {
    const ref = createRef<HTMLElement>();
    render(
      <Highlight ref={ref} query="fox">
        the quick fox
      </Highlight>,
    );
    expect(ref.current?.tagName).toBe('SPAN');
  });

  it('renders as a different element via `as`', () => {
    render(
      <Highlight as="p" query="fox">
        the quick fox
      </Highlight>,
    );
    expect(screen.getByText(/the quick/).tagName).toBe('P');
  });

  it('forwards ref onto the element requested via `as`', () => {
    const ref = createRef<HTMLElement>();
    render(
      <Highlight as="p" ref={ref} query="fox">
        the quick fox
      </Highlight>,
    );
    expect(ref.current?.tagName).toBe('P');
  });

  it('spreads full DOM props (id/data-*/onClick/style)', () => {
    const handleClick = vi.fn();
    render(
      <Highlight
        query="fox"
        id="my-highlight"
        data-custom="value"
        onClick={handleClick}
        style={{ color: 'rebeccapurple' }}
        data-testid="h"
      >
        the quick fox
      </Highlight>,
    );
    const el = screen.getByTestId('h');
    expect(el).toHaveAttribute('id', 'my-highlight');
    expect(el).toHaveAttribute('data-custom', 'value');
    expect(el.style.color).toBe('rebeccapurple');
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  // Negative — Highlight emits no data-* attribute of its own (no state, no
  // variant axis to expose via a styling hook — same reasoning as Mark's
  // equivalent test). Flagged as missing during the /docs pass; added here.
  it('emits no data-* attribute of its own on the wrapper', () => {
    render(
      <Highlight query="fox" data-testid="h">
        the quick fox
      </Highlight>,
    );
    const el = screen.getByTestId('h');
    const ownDataAttrs = Array.from(el.attributes)
      .map((attr) => attr.name)
      .filter((name) => name.startsWith('data-') && name !== 'data-testid');
    expect(ownDataAttrs).toEqual([]);
  });

  it('applies a consumer className to the wrapper', () => {
    render(
      <Highlight query="fox" className="consumer-class" data-testid="h">
        the quick fox
      </Highlight>,
    );
    expect(screen.getByTestId('h')).toHaveClass('consumer-class');
  });

  it('passes colorScheme through to every generated Mark', () => {
    render(
      <Highlight query={['quick', 'fox']} colorScheme="accent">
        the quick brown fox
      </Highlight>,
    );
    const expectedClass = markRecipe({ colorScheme: 'accent' });
    const marks = document.querySelectorAll('mark');
    expect(marks).toHaveLength(2);
    for (const mark of Array.from(marks)) {
      expect(mark.className).toBe(expectedClass);
    }
  });

  it('every generated Mark falls back to Mark\'s own default colorScheme when unset', () => {
    render(<Highlight query="fox">the quick fox</Highlight>);
    const expectedClass = markRecipe({ colorScheme: 'warning' });
    const mark = document.querySelector('mark');
    expect(mark?.className).toBe(expectedClass);
  });

  // Gap test — added during /review-implementation Phase 3. The two tests
  // above only exercise one non-default colorScheme ("accent") plus the
  // unset default ("warning") — this closes the Must-Have "every
  // variant/colorScheme combination renders [with the right class]" gap for
  // the remaining 3 values, matching the thoroughness Mark.test.tsx's own
  // `it.each` already applies to Mark directly. Also doubles as a
  // class-identity proof for the Manual QA forced-colors note: a
  // Highlight-generated `<mark>` for colorScheme="%s" gets the EXACT SAME
  // recipe class a hand-authored `<Mark colorScheme="%s">` would, so it is
  // structurally guaranteed to receive identical forced-colors treatment —
  // there is no separate Highlight-owned styling path that could drift from
  // Mark's.
  it.each(['neutral', 'accent', 'danger', 'success', 'warning'] as const)(
    'passes colorScheme="%s" through to the generated Mark with the exact same class Mark itself would produce',
    (colorScheme) => {
      render(
        <Highlight query="fox" colorScheme={colorScheme}>
          the quick fox
        </Highlight>,
      );
      const mark = document.querySelector('mark');
      expect(mark?.className).toBe(markRecipe({ colorScheme }));
    },
  );

  describe('announce', () => {
    it('renders VisuallyHidden boundary text on every generated Mark', () => {
      render(
        <Highlight query={['quick', 'fox']} announce={{ start: 'match: ', end: ' :end' }}>
          the quick brown fox
        </Highlight>,
      );
      const marks = document.querySelectorAll('mark');
      expect(marks).toHaveLength(2);
      for (const mark of Array.from(marks)) {
        expect(mark.textContent?.startsWith('match: ')).toBe(true);
        expect(mark.textContent?.endsWith(' :end')).toBe(true);
      }
    });

    it('omitting announce renders no boundary text on generated Marks', () => {
      render(<Highlight query="fox">the quick fox</Highlight>);
      const mark = document.querySelector('mark');
      expect(mark?.textContent).toBe('fox');
    });
  });

  describe('XSS / security', () => {
    it('children containing <script>alert(1)</script> renders as literal text, never a real <script> element', () => {
      const { container } = render(
        <Highlight query="fox">{'<script>alert(1)</script> a fox appears'}</Highlight>,
      );
      expect(container.querySelector('script')).toBeNull();
      expect(container.textContent).toBe('<script>alert(1)</script> a fox appears');
    });

    it('query containing script-like text renders as literal text, never a real <script> element', () => {
      const { container } = render(
        <Highlight query="<script>alert(1)</script>">
          {'before <script>alert(1)</script> after'}
        </Highlight>,
      );
      expect(container.querySelector('script')).toBeNull();
      expect(container.querySelectorAll('mark')).toHaveLength(1);
      expect(container.textContent).toBe('before <script>alert(1)</script> after');
    });
  });

  // Gap test — added during /review-implementation Phase 3. This is the
  // load-bearing regression test for Highlight.tsx's central RSC design
  // decision ("no hooks at all, not even `useMemo` — `highlightMatches` is
  // recomputed on every render instead", see Highlight.tsx's own header
  // comment). Every other test in this file renders `Highlight` exactly
  // once, which can't distinguish "correctly recomputes every render" from
  // "accidentally cached the first render's runs forever" (e.g. a future
  // regression that hoisted `highlightMatches` behind a module-level cache
  // keyed incorrectly, or a `useMemo` added back in without an exhaustive
  // dependency array). `rerender` forces a second pass with new props on
  // the SAME mounted instance and asserts the DOM actually reflects the new
  // `query`/`children`, not stale output from the first render.
  it('recomputes matches on every render — changing `query` after mount updates the rendered <mark> set (no stale-closure caching)', () => {
    const { rerender, container } = render(<Highlight query="fox">the quick fox jumps</Highlight>);
    expect(container.querySelectorAll('mark')).toHaveLength(1);
    expect(container.querySelector('mark')?.textContent).toBe('fox');

    rerender(<Highlight query="quick">the quick fox jumps</Highlight>);
    const marksAfterQueryChange = container.querySelectorAll('mark');
    expect(marksAfterQueryChange).toHaveLength(1);
    expect(marksAfterQueryChange[0]?.textContent).toBe('quick');

    rerender(<Highlight query={['quick', 'fox']}>the quick fox jumps</Highlight>);
    const marksAfterMultiTerm = container.querySelectorAll('mark');
    expect(marksAfterMultiTerm).toHaveLength(2);

    rerender(<Highlight query="zebra">the quick fox jumps</Highlight>);
    expect(container.querySelectorAll('mark')).toHaveLength(0);
    expect(container.textContent).toBe('the quick fox jumps');
  });

  it('recomputes matches on every render — changing `children` after mount updates the rendered <mark> set for the same `query`', () => {
    const { rerender, container } = render(<Highlight query="fox">a fox in a box</Highlight>);
    expect(container.querySelectorAll('mark')).toHaveLength(1);

    rerender(<Highlight query="fox">no matching term here</Highlight>);
    expect(container.querySelectorAll('mark')).toHaveLength(0);
    expect(container.textContent).toBe('no matching term here');

    rerender(<Highlight query="fox">a fox and a fox</Highlight>);
    expect(container.querySelectorAll('mark')).toHaveLength(2);
  });

  it('non-string children renders untouched and fires warnOnce in dev', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const NonStringChildren = 42 as unknown as string;
    render(
      <Highlight query="fox" data-testid="h">
        {NonStringChildren}
      </Highlight>,
    );
    const el = screen.getByTestId('h');
    expect(el.textContent).toBe('42');
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('Highlight: `children` must be a string'),
    );
    warnSpy.mockRestore();
  });

  // SSR smoke tests (testing-strategy.md's Must-Have list) — Highlight
  // touches no `window`/`document` at module scope, so rendering to a
  // static string must not throw.
  it('renders to a static string on the server without throwing — with a match', () => {
    expect(() =>
      renderToStaticMarkup(<Highlight query="fox">the quick fox</Highlight>),
    ).not.toThrow();
  });

  it('renders to a static string on the server without throwing — no match', () => {
    expect(() =>
      renderToStaticMarkup(<Highlight query="zebra">the quick fox</Highlight>),
    ).not.toThrow();
  });

  // Gap test — added during /review-implementation Phase 3. The two SSR
  // smoke tests above never set `announce`, so they can't catch an SSR-only
  // defect in the composed `VisuallyHidden` boundary-span path (e.g. a
  // future change to `VisuallyHidden`/`Mark`'s `announce` handling that
  // works fine client-side via an effect but throws or touches `window`
  // during `renderToStaticMarkup`). `VisuallyHidden` itself has no such
  // access today, but `Highlight` composing `Mark` composing
  // `VisuallyHidden` is exactly the kind of three-deep composition chain
  // where an SSR regression could be introduced at the wrong layer and
  // still ship past `Highlight.test.tsx`'s other, `announce`-free SSR
  // checks.
  it('renders to a static string on the server without throwing — with `announce` set on multiple hits', () => {
    expect(() =>
      renderToStaticMarkup(
        <Highlight query={['quick', 'fox']} announce={{ start: 'match: ', end: ' :end' }}>
          the quick brown fox jumps
        </Highlight>,
      ),
    ).not.toThrow();
  });

  // Type-level negative checks (compile-time only) — separate `it`s so one
  // `@ts-expect-error` failing to compile can't mask another (same
  // precedent as Mark.test.tsx/Em.test.tsx).
  it('rejects `asChild` (compile-time only — D10, no asChild support)', () => {
    function check() {
      return (
        // @ts-expect-error — Highlight has no `asChild` prop
        <Highlight query="fox" asChild>
          the quick fox
        </Highlight>
      );
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects a raw RegExp query (compile-time only — SECURITY-CRITICAL, D3)', () => {
    function check() {
      // @ts-expect-error — `query` accepts string | string[] only, never a RegExp
      return <Highlight query={/fox/}>the quick fox</Highlight>;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `size` (compile-time only)', () => {
    function check() {
      return (
        // @ts-expect-error — Highlight has no `size` prop
        <Highlight query="fox" size="md">
          the quick fox
        </Highlight>
      );
    }
    void check;
    expect(true).toBe(true);
  });
});

describe('Highlight — additional type-level negative checks (compile-time only)', () => {
  it('rejects `weight`', () => {
    function check() {
      return (
        // @ts-expect-error — Highlight has no `weight` prop
        <Highlight query="fox" weight="bold">
          the quick fox
        </Highlight>
      );
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `truncate`', () => {
    function check() {
      return (
        // @ts-expect-error — Highlight has no `truncate` prop
        <Highlight query="fox" truncate>
          the quick fox
        </Highlight>
      );
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `align`', () => {
    function check() {
      return (
        // @ts-expect-error — Highlight has no `align` prop
        <Highlight query="fox" align="center">
          the quick fox
        </Highlight>
      );
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `lineClamp`', () => {
    function check() {
      return (
        // @ts-expect-error — Highlight has no `lineClamp` prop
        <Highlight query="fox" lineClamp={2}>
          the quick fox
        </Highlight>
      );
    }
    void check;
    expect(true).toBe(true);
  });
});
