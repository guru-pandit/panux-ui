import { Slot } from '@panux-ui/core/slot';
import {
  forwardRef,
  type CSSProperties,
  type ComponentPropsWithoutRef,
  type ElementType,
} from 'react';
import { textLineClampVarName, textRecipe } from './Text.css';
import { cx } from '../styles/cx';

export type TextProps = Omit<ComponentPropsWithoutRef<'span'>, 'color'> & {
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
 *
 * `color` is omitted from the inherited span props: it was renamed to
 * `colorScheme`, and React's own deprecated `color` DOM prop would otherwise
 * let a stale `<Text color="muted">` typecheck and render a dead attribute.
 *
 * @dataAttribute data-truncate Present, with an empty value, when `truncate` is `true` and `lineClamp` is unset.
 * @dataAttribute data-line-clamp The `lineClamp` line count as a string; present when `lineClamp` is set, and it takes priority over `data-truncate`.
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
      className={cx(recipeClassName, className)}
      style={resolvedStyle}
      // Styling hooks reflecting which truncation mode is active — never
      // both at once, since `lineClamp` wins over `truncate` above.
      data-truncate={!clamping && truncate ? '' : undefined}
      data-line-clamp={clamping ? String(lineClamp) : undefined}
      {...props}
    />
  );
});
