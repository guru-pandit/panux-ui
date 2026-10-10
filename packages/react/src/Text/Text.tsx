import { Slot } from '@panux-ui/core/slot';
import { warnOnce } from '@panux-ui/core/warn';
import { forwardRef, type CSSProperties, type ComponentPropsWithoutRef, type ElementType } from 'react';
import { textLineClampVarName, textRecipe } from './Text.css';

export type TextProps = ComponentPropsWithoutRef<'span'> & {
  /** Font size step. @default 'md' */
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  /** Font weight step. @default 'regular' */
  weight?: 'regular' | 'medium' | 'semibold' | 'bold';
  /** Semantic text color — reads a token, so it follows the active theme. @default 'neutral' */
  colorScheme?: 'neutral' | 'muted' | 'accent' | 'danger' | 'success' | 'warning';
  /**
   * Text alignment — logical values only (`start`/`end`, never `left`/
   * `right`) for RTL correctness. Unset inherits from an ancestor.
   *
   * **Requires a block-level rendered element to have any visible effect.**
   * `text-align` only applies within a block container's own line boxes;
   * `Text` renders an inline `<span>` by default, which never establishes
   * one, so `align` alone is a no-op on the default element. Pair it with
   * `as="p"`/`as="div"`/any other block-level `as`, or an `asChild` target
   * that is itself block-level. (Unlike `truncate` below, `align`'s default
   * element is deliberately left unchanged rather than switched to a block
   * display to compensate — see `Text.css.ts`'s `align` variant comment.)
   */
  align?: 'start' | 'center' | 'end' | 'justify';
  /**
   * Single-line truncation with an ellipsis. Works standalone on `Text`'s
   * default inline `<span>` — the `truncate` recipe variant sets
   * `display: inline-block; max-width: 100%; white-space: nowrap; overflow:
   * hidden; text-overflow: ellipsis` (see `Text.css.ts`), so no `as="p"`/
   * block element is required, unlike `align` above. It still needs a
   * width-constrained ancestor (or an explicit `width`/`maxWidth` of its
   * own) to actually overflow — `max-width: 100%` clamps to whatever width
   * is available, it doesn't invent a constraint that isn't there. Ignored
   * if `lineClamp` is also set — `lineClamp` wins.
   */
  truncate?: boolean;
  /** Render onto the single child instead of Text's own element. Takes priority over `as`. */
  asChild?: boolean;
  /** Element/component to render as. @default 'span' */
  as?: ElementType;
  /**
   * Clamp text to this many lines via CSS `-webkit-line-clamp`,
   * ellipsizing overflow — a genuinely open-ended integer, so it's a
   * dynamic prop applied via inline style rather than a recipe variant
   * (same reasoning as `AspectRatio`'s `ratio`/`SimpleGrid`'s `columns`).
   * Takes priority over `truncate` if both are set (mirrors `SimpleGrid`'s
   * `columns`-wins-over-`minChildWidth` precedent).
   */
  lineClamp?: number;
};

/**
 * Inline/block text with token-driven `size`/`weight`/`colorScheme`/`align`
 * variants — the base for any body copy, labels, or captions. See `Heading`
 * for section titles (semantic `h1`–`h6`, larger default sizes).
 *
 * The public prop union types above are hand-declared, not derived via
 * `RecipeVariants<typeof textRecipe>` (see Text.css.ts) narrowed with
 * `Omit`/`Pick`/an indexed-access type — every one of those was verified to
 * silently break `react-docgen-typescript`'s prop extraction (the type cell
 * collapses to `"any"`/`"unknown"` or the prop drops out of the generated
 * table entirely), which would violate CLAUDE.md's "props tables are
 * auto-generated from TypeScript, never hand-written" the moment the table
 * generator ran against it. `textRecipe`'s own internal `clamp` variant
 * (see Text.css.ts) is deliberately NOT part of this type at all — it's
 * derived below from the public `lineClamp` prop and never settable
 * directly.
 */
export const Text = forwardRef<HTMLSpanElement, TextProps>(function Text(
  {
    asChild,
    as: As = 'span',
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
  // in .claude/PROGRESS.md's "Carried open items" table; see the Phase 2
  // Typography `Text` review-cleanup pass that added this tracking entry).
  // `TextProps` extends
  // `ComponentPropsWithoutRef<'span'>`, which includes React's own
  // deprecated `color?: string` DOM prop — so a stale `<Text color="muted">`
  // (pre-rename call site that should now read `colorScheme="muted"`) still
  // typechecks with zero compiler error, and silently renders a dead
  // `color="muted"` DOM attribute instead of the intended text color. Warn
  // once in development so the silent-migration hazard is at least visible
  // at runtime.
  if (process.env.NODE_ENV !== 'production' && 'color' in props) {
    warnOnce(
      'Text:stale-color-prop',
      '<Text color="..."> is not a Text prop (color was renamed to colorScheme) — it is being forwarded as a raw DOM `color` attribute, which almost certainly is not what you want. Use `colorScheme` instead.',
    );
  }
  const Comp = asChild ? Slot : As;
  const clamping = lineClamp !== undefined;
  const recipeClassName = textRecipe({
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
  // consumer override always wins — same order as AspectRatio.ratio/
  // SimpleGrid.columns's inline styles.
  const resolvedStyle: CSSProperties | undefined = clamping
    ? ({ [textLineClampVarName]: String(lineClamp), ...style } as CSSProperties)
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
