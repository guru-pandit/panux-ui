import { Slot } from '@panux-ui/core/slot';
import { VisuallyHidden } from '@panux-ui/core/visually-hidden';
import { warnOnce } from '@panux-ui/core/warn';
import { forwardRef, type ComponentPropsWithoutRef, type ElementType } from 'react';
import { markRecipe } from './Mark.css';

export type MarkProps = ComponentPropsWithoutRef<'mark'> & {
  /**
   * Semantic highlight surface — reads a token, so it follows the active
   * theme. 5 values, deliberately no `muted` (there is no `muted.bg`
   * semantic token, and `Mark`'s defining surface IS a background, so
   * `muted` has no correct mapping). @default 'warning'
   */
  colorScheme?: 'neutral' | 'accent' | 'danger' | 'success' | 'warning';
  /**
   * Consumer-supplied visually-hidden boundary text rendered immediately
   * before/after the marked run (via `VisuallyHidden` from `@panux-ui/core`)
   * — opt-in, `undefined` by default. Most screen readers don't announce
   * `<mark>` by default, so a search-result hit or diff callout is silent
   * without this; it's opt-in rather than a baked-in default string so a
   * `Highlight`-generated list of many hits doesn't double-announce every
   * one of them, and so the library never ships an untranslated English
   * string ahead of the future `LocaleProvider` (Phase 12).
   *
   * **Mutually exclusive with `asChild`.** `Slot`'s prop merge gives the
   * `asChild` target's own `children` priority over Slot's, so injecting
   * `VisuallyHidden` boundary spans around `children` before handing them to
   * `Slot` would either silently drop the announce spans or wrap the real
   * target in a broken `Fragment` that breaks `asChild`'s single-element
   * contract. When both are set, `Mark` renders the child exactly as
   * authored (no injected spans) and warns once in development — compose
   * `VisuallyHidden` inside your own child instead.
   */
  announce?: { start: string; end: string };
  /** Render onto the single child instead of Mark's own element. Takes priority over `as`. */
  asChild?: boolean;
  /** Element/component to render as. @default 'mark' */
  as?: ElementType;
};

/**
 * Semantic highlight (`<mark>`) for text marked/highlighted for reference —
 * a search-result hit, a diff callout, a defined term. Unlike `Em`, `Mark`
 * paints a real background+foreground surface (`colorScheme`), backed by a
 * `--panux-mark-*` component-tier token contract (`background`, `color`,
 * `borderRadius`, `paddingInline`). Foreground is forced, not inherited —
 * `base` declares `color` exactly once, reading `--panux-mark-color`, seeded
 * from the shared `mark` role object's `colorVars.fg.default`; no
 * `colorScheme` step ever reassigns it (see `Mark.css.ts`) — this is Mark's
 * defining contrast guarantee, since inheriting would let an arbitrary
 * ancestor color land on a highlighted background with no bound on the
 * resulting ratio.
 *
 * No `size`/`weight` axis (same reasoning as `Em`: a `<mark>` fragment
 * inside someone else's type context has no correct independent font-metrics
 * answer — font metrics inherit; only the surface is Mark's own). No
 * `truncate` axis either (a `<mark>` is a run inside someone else's
 * sentence — truncating it independently would produce a broken mid-sentence
 * ellipsis, and `display: inline-block` would make a highlighted phrase
 * unbreakable across lines, a real regression for `Highlight`'s multi-hit
 * search snippets (`Highlight` composes real `Mark` elements for its hits —
 * see `../Highlight/Highlight.tsx`) — see `../styles/typography.css.ts`'s
 * `CANONICAL RULE` comment). Wrap a `<Mark>` in `<Text truncate>` instead.
 *
 * No `role="mark"` — uneven assistive-tech support, redundant with the
 * native `<mark>` element. Most screen readers don't announce `<mark>` by
 * default, though, which is what the opt-in `announce` prop above exists for.
 *
 * `<mark>` maps to the DOM lib's `HTMLElement` interface, not a dedicated
 * `HTMLMarkElement` (there isn't one) — hence the ref type below.
 *
 * The public `colorScheme` union above is hand-declared, not derived via
 * `RecipeVariants<typeof markRecipe>` (see Mark.css.ts) — every
 * `RecipeVariants`-derived shape was verified (in `Text`'s own pipeline,
 * which this component copies) to silently break
 * `react-docgen-typescript`'s prop extraction.
 */
export const Mark = forwardRef<HTMLElement, MarkProps>(function Mark(
  { asChild, as: As = 'mark', colorScheme, announce, className, children, ...props },
  ref,
) {
  if (process.env.NODE_ENV !== 'production' && announce && asChild) {
    warnOnce(
      'Mark:announce-with-aschild',
      'Mark: `announce` has no effect when `asChild` is set — compose `VisuallyHidden` inside your own child instead.',
    );
  }
  const Comp = asChild ? Slot : As;
  const recipeClassName = markRecipe({ colorScheme });
  // `announce` only injects boundary spans when `asChild` is NOT set — see
  // this component's JSDoc and Mark.css.ts's header comment for the full
  // "why" (Slot's mergeProps would either drop the spans or break the
  // asChild target's single-element contract).
  const resolvedChildren =
    announce && !asChild ? (
      <>
        <VisuallyHidden>{announce.start}</VisuallyHidden>
        {children}
        <VisuallyHidden>{announce.end}</VisuallyHidden>
      </>
    ) : (
      children
    );
  return (
    <Comp
      ref={ref}
      className={className ? `${recipeClassName} ${className}` : recipeClassName}
      {...props}
    >
      {resolvedChildren}
    </Comp>
  );
});
