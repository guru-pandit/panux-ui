import { warnOnce } from '@panux-ui/core/warn';
import { forwardRef, type ComponentPropsWithoutRef, type ElementType } from 'react';
// Direct sibling-module import, NEVER `'../index'` — the barrel is no longer a
// client boundary (R5: the build re-exports `./theme-provider` instead of
// inlining it), but a barrel import would still inline every other component
// into `dist/highlight.js` and make it import `./theme-provider.js` (a client
// reference), and the direct import is what keeps `Mark` owned by this entry
// (`Mark`'s CSS re-emitted verbatim, see COMPOSES in
// `../../scripts/verify-css-scoping.test.ts`). Pinned by a real-build guard in
// that file (`dist/highlight.js` carries no `"use client"` directive and no
// `./theme-provider` import). Whether the whole import graph is server-loadable
// (core subpaths only, no hook import) is pinned separately by
// `../../scripts/verify-rsc-import-graph.test.ts`.
import { Mark } from '../Mark/Mark';
import { highlightMatches } from './highlightMatches';

export type HighlightProps = ComponentPropsWithoutRef<'span'> & {
  /**
   * Term(s) to find inside `children` and wrap in a `Mark`. String-only —
   * `string | string[]`, NEVER a raw `RegExp`, enforced at the type level.
   * This is a load-bearing SECURITY property, not a convenience gap: with
   * `RegExp` accepted, an arbitrary consumer-authored pattern could not be
   * escaped, capped, or timed out of a ReDoS risk (JS regex execution isn't
   * interruptible once started). With string-only input, the only pattern
   * `highlightMatches` (colocated in this directory) ever compiles is a
   * literal alternation of escaped terms — zero quantifiers, zero nesting,
   * zero backreferences — which structurally rules out catastrophic
   * backtracking.
   *
   * **The type constraint is the first of TWO defenses, not the only one.**
   * A compile-time type has no enforcement at an untyped call site (plain
   * JS, or `any`-typed data from `JSON.parse`/an API response) — so
   * `highlightMatches` additionally re-checks `typeof term === 'string'` at
   * runtime, before anything else touches a term. Do not remove that runtime
   * check on the theory that this type already covers it. See
   * `highlightMatches.ts`'s header comment for the full mitigation (now 4
   * layers), and `Highlight.test.tsx`'s `@ts-expect-error query={/re/}`
   * assertion, which is treated as a security regression test, not
   * decoration.
   */
  query: string | string[];
  /**
   * Match case-sensitively. Compiled regex flags are `'g'` plus, when this
   * is `false`, `'i'` — deliberately never the `'u'` flag (see
   * `highlightMatches.ts`'s header comment for why).
   * @default false
   */
  caseSensitive?: boolean;
  /**
   * Passed through verbatim to every generated `Mark` — see `Mark`'s own
   * `colorScheme` JSDoc for the full 5-value union (no `muted`) and its
   * contrast guarantee. Left `undefined` here when unset, so `Mark.css.ts`'s
   * own `defaultVariants.colorScheme` decides — `Highlight.tsx` never sets a
   * default of its own for this prop; the value below is Mark's recipe
   * default, surfaced here for the props table.
   * @default 'warning'
   */
  colorScheme?: 'neutral' | 'accent' | 'danger' | 'success' | 'warning';
  /**
   * Passed through verbatim to every generated `Mark` — see `Mark`'s own
   * `announce` JSDoc. Every matched run gets the SAME `{ start, end }` pair;
   * there is no per-hit differentiation and no `Highlight`-level "N matches"
   * summary. A summary string is deliberately NOT added here: it's
   * inherently English unless consumer-supplied (Q5 already declined baking
   * an untranslated string ahead of the future `LocaleProvider`), its
   * placement relative to the snippet is ambiguous, and a live region would
   * be the wrong tool for static (non-dynamically-updating) content. There
   * is also no dev-only warning for "many hits with `announce` set" — a
   * many-hits scenario is a real, foreseeable consumer choice, not a misuse
   * pattern worth flagging.
   */
  announce?: { start: string; end: string };
  /** Element/component to render the wrapper as. @default 'span' */
  as?: ElementType;
  /**
   * Plain text to search and split. String only — rich/`ReactNode` children
   * are out of scope; `highlightMatches` operates on a single string, and a
   * tree of arbitrary elements has no single correct "search across all of
   * it" answer.
   */
  children: string;
};

/**
 * Splits `children` on `query` and wraps every match in a real `Mark`, so a
 * search-result snippet or filtered-list row can show WHERE a match landed
 * without the consumer hand-splitting strings. `Highlight` paints nothing
 * itself — every pixel comes from the composed `Mark` (background,
 * foreground, radius, padding, forced-colors mapping, all of it). There is
 * no `Highlight.css.ts` at all (not even an empty one — an empty `recipe()`
 * would emit a dead class name on every wrapper for the sole purpose of
 * ticking a "recipe" checklist box, which is worse than omitting the file):
 * see the real-build guard in `../../scripts/verify-css-scoping.test.ts`
 * proving `highlight.css`'s compiled rule set is exactly `mark.css`'s, with
 * zero `--panux-highlight-*` custom properties of its own.
 *
 * No `asChild`. Verified against `Slot`'s actual source
 * (`packages/core/src/Slot/Slot.tsx`), not just asserted: `asChild` merges
 * Slot's resolved props onto ONE child element, but `Highlight`'s `children`
 * is simultaneously "the `asChild` target" AND "the text to split into
 * matched/non-matched runs" — a structural contradiction, not a difficulty
 * that a cleverer implementation could resolve. Once `children` is split, it
 * is no longer a single element for `Slot` to clone onto. The default
 * wrapper is a plain `<span>` via `as` (default `'span'`), with `ref`
 * forwarded and full `ComponentPropsWithoutRef<'span'>` spreading — the same
 * escape hatch every other non-`asChild` element in this library uses.
 * `className` is applied to the wrapper exactly as given — there is no
 * recipe class to merge it with (see above), unlike `Mark`'s
 * `${recipeClassName} ${className}` merge.
 *
 * Non-string `children` at runtime (reachable only by bypassing the type
 * system, e.g. from untyped JS): rendered untouched, with a dev-only
 * `warnOnce('Highlight:non-string-children', ...)` — never a thrown error,
 * same pattern `Mark` already establishes for `announce` + `asChild`
 * misuse.
 *
 * Runs are keyed by array index. This is correct here (not merely
 * convenient) because the run array is FULLY RECOMPUTED from
 * `(children, query, caseSensitive)` on every render and never reordered —
 * the classic case where index keys are the right tool, not the usual
 * anti-pattern (which applies to reorderable/insertable lists, not a
 * from-scratch recomputation every time).
 *
 * **No hooks, by choice.** `highlightMatches` is recomputed on every render
 * instead of memoised: it is cheap (one regex compile, one linear scan — see
 * its own header comment for the complexity argument), and a cache keyed on
 * `(children, query, caseSensitive)` would add a stale-result risk for no
 * measurable win. This is a simplicity decision, not an RSC requirement:
 * `useMemo` and `useCallback` are exports of React's server build, so a
 * memoised version would still load in a Server Component; `useState`,
 * `useEffect` and `useRef` would not and would need `"use client"`. Do not
 * add a cache later without re-reading this comment first.
 */
export const Highlight = forwardRef<HTMLElement, HighlightProps>(function Highlight(
  { query, caseSensitive = false, colorScheme, announce, as: As = 'span', children, ...rest },
  ref,
) {
  if (typeof children !== 'string') {
    if (process.env.NODE_ENV !== 'production') {
      warnOnce(
        'Highlight:non-string-children',
        'Highlight: `children` must be a string — non-string children are rendered untouched, with no matching applied.',
      );
    }
    return (
      <As ref={ref} {...rest}>
        {children}
      </As>
    );
  }

  const runs = highlightMatches(children, query, caseSensitive);

  return (
    <As ref={ref} {...rest}>
      {runs.map((run, index) =>
        run.isMatch ? (
          <Mark key={index} colorScheme={colorScheme} announce={announce}>
            {run.text}
          </Mark>
        ) : (
          // Plain surrounding text — React's own text-node rendering
          // escapes it automatically; never `dangerouslySetInnerHTML` (see
          // `highlightMatches.ts`'s header comment, D9.4).
          run.text
        ),
      )}
    </As>
  );
});
