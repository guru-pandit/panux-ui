import { Slot } from '@panux-ui/core/slot';
import { warnOnce } from '@panux-ui/core/warn';
import { forwardRef, type CSSProperties, type ComponentPropsWithoutRef } from 'react';
import { headingLineClampVarName, headingRecipe } from './Heading.css';

type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

export type HeadingProps = ComponentPropsWithoutRef<'h1'> & {
  /** Semantic heading level (h1–h6) — drives the rendered tag. Deliberately no `as` prop: unlike Box/Stack/Text, level IS the element here (visual `size` is independent, so a document-correct `<h2>` can still look like the largest heading). @default 2 */
  level?: HeadingLevel;
  /** Visual font size step, independent of `level`. @default 'md' */
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  /** Font weight step. @default 'semibold' */
  weight?: 'semibold' | 'bold';
  /** Semantic text color — reads a token, so it follows the active theme. @default 'neutral' */
  colorScheme?: 'neutral' | 'muted' | 'accent' | 'danger' | 'success' | 'warning';
  /**
   * Text alignment — logical values only (`start`/`end`, never `left`/
   * `right`) for RTL correctness. Unset inherits from an ancestor.
   *
   * Works natively on Heading's default rendered element — `<h1>`–`<h6>`
   * are `display: block` by default, and `text-align` already applies to a
   * block box's own line boxes, unlike `Text`'s inline `<span>` default (see
   * `Text.tsx`'s `align` JSDoc). If the `asChild` target is itself an inline
   * element (`<span>`, `<a>`), `align` degrades the same way it does on
   * Text's default element — this is documentation-only, no runtime
   * detection.
   */
  align?: 'start' | 'center' | 'end' | 'justify';
  /**
   * Single-line truncation with an ellipsis. The `truncate` recipe variant
   * sets ONLY `white-space: nowrap; overflow: hidden; text-overflow:
   * ellipsis` — deliberately NOT `Text`'s `display: inline-block; max-width:
   * 100%` (see `Heading.css.ts`'s `truncate` variant comment): Heading's
   * `<h1>`–`<h6>` are already `display: block` by default, so `overflow`/
   * `text-overflow` already apply and no `max-width` rescue is needed;
   * adding `inline-block` here would make the heading shrink-to-fit instead
   * of filling its container, which then visibly breaks `align` on the same
   * instance. It still needs a width-constrained ancestor (or an explicit
   * `width`/`maxWidth` of its own) to actually overflow. Ignored if
   * `lineClamp` is also set — `lineClamp` wins. If the `asChild` target is
   * an inline element, `truncate` degrades the same way `align` does above
   * — documentation-only, no runtime detection.
   */
  truncate?: boolean;
  /**
   * Clamp text to this many lines via CSS `-webkit-line-clamp`, ellipsizing
   * overflow — a genuinely open-ended integer, so it's a dynamic prop
   * applied via inline style rather than a recipe variant (same reasoning
   * as `Text.lineClamp`/`AspectRatio.ratio`/`SimpleGrid.columns`). Takes
   * priority over `truncate` if both are set.
   */
  lineClamp?: number;
  /** Render onto the single child instead of Heading's own element. */
  asChild?: boolean;
};

/**
 * Section titles — semantic level (`h1`–`h6`) decoupled from visual `size`,
 * with the same token-driven `size`/`weight`/`colorScheme`/`align`/
 * `truncate`/`lineClamp` variant shape as `Text`. See `Text` for inline/block
 * body copy.
 *
 * The public prop union types above are hand-declared, not derived via
 * `RecipeVariants<typeof headingRecipe>` (see Heading.css.ts) narrowed with
 * `Omit`/`Pick`/an indexed-access type — every one of those was verified (in
 * Text's own pipeline, which this component copies) to silently break
 * `react-docgen-typescript`'s prop extraction (the type cell collapses to
 * `"any"`/`"unknown"` or the prop drops out of the generated table
 * entirely), which would violate CLAUDE.md's "props tables are
 * auto-generated from TypeScript, never hand-written" the moment the table
 * generator ran against it. `headingRecipe`'s own internal `clamp` variant
 * (see Heading.css.ts) is deliberately NOT part of this type at all — it's
 * derived below from the public `lineClamp` prop and never settable
 * directly.
 */
export const Heading = forwardRef<HTMLHeadingElement, HeadingProps>(function Heading(
  {
    asChild,
    level = 2,
    size,
    weight,
    colorScheme,
    align,
    truncate,
    lineClamp,
    className,
    style,
    ...props
  },
  ref,
) {
  // TEMPORARY migration aid — delete before the first npm publish (tracked
  // in .claude/PROGRESS.md's "Carried open items" table, alongside Text's
  // identical warning — see that table for both). `HeadingProps` extends
  // `ComponentPropsWithoutRef<'h1'>`,
  // which includes React's own deprecated `color?: string` DOM prop — so a
  // stale `<Heading color="muted">` (pre-rename call site that should now
  // read `colorScheme="muted"`) still typechecks with zero compiler error,
  // and silently renders a dead `color="muted"` DOM attribute instead of the
  // intended text color. Warn once in development so the silent-migration
  // hazard is at least visible at runtime.
  if (process.env.NODE_ENV !== 'production' && 'color' in props) {
    warnOnce(
      'Heading:stale-color-prop',
      '<Heading color="..."> is not a Heading prop (color was renamed to colorScheme) — it is being forwarded as a raw DOM `color` attribute, which almost certainly is not what you want. Use `colorScheme` instead.',
    );
  }
  const Tag = `h${level}` as const;
  const Comp = asChild ? Slot : Tag;
  const clamping = lineClamp !== undefined;
  const recipeClassName = headingRecipe({
    size,
    weight,
    colorScheme,
    align,
    // `lineClamp` wins over `truncate` when both are set — never apply both
    // the `truncate` and `clamp` recipe variants on the same instance.
    truncate: clamping ? false : truncate,
    clamp: clamping,
  });
  // Consumer's own `style` spreads AFTER the dynamic line-clamp var, so a
  // consumer override always wins — same order as Text.tsx.
  const resolvedStyle: CSSProperties | undefined = clamping
    ? ({ [headingLineClampVarName]: String(lineClamp), ...style } as CSSProperties)
    : style;
  return (
    <Comp
      ref={ref}
      className={className ? `${recipeClassName} ${className}` : recipeClassName}
      style={resolvedStyle}
      // Styling hooks reflecting which truncation mode is active — never
      // both at once, since `lineClamp` wins over `truncate` above.
      data-truncate={!clamping && truncate ? '' : undefined}
      data-line-clamp={clamping ? String(lineClamp) : undefined}
      {...props}
    />
  );
});
