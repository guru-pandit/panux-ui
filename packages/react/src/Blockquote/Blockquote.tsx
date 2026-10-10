import { Slot } from '@panux-ui/core/slot';
import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import {
  blockquoteCaptionRecipe,
  blockquoteContentRecipe,
  blockquoteRootRecipe,
} from './Blockquote.css';

export type BlockquoteRootProps = ComponentPropsWithoutRef<'figure'> & {
  /**
   * Visual treatment. Rule (the default) draws a rule along the inline-start
   * edge of the quotation over a transparent surface. Subtle adds a filled
   * surface with padding and rounded corners behind the whole figure, caption
   * included, and keeps the rule. Plain has no rule and no indent, so the
   * quotation is set off by its element and its typography alone.
   * @default 'rule'
   */
  variant?: 'rule' | 'subtle' | 'plain';
  /**
   * Semantic colour of the rule. It changes the rule only; the quotation and
   * caption text colours do not change, and the colour carries no meaning for
   * assistive technology. The rule is decorative, so it is not held to the
   * WCAG 1.4.11 non-text contrast minimum, and the default neutral rule is
   * deliberately quiet. Reads a token, so it follows the active theme. Has no
   * visible effect on the plain variant, which draws no rule.
   * @default 'neutral'
   */
  colorScheme?: 'neutral' | 'muted' | 'accent' | 'danger' | 'success' | 'warning';
  /**
   * Font size step for the quotation. The caption renders one step smaller on
   * the font scale, and the line height is the same at every size.
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg';
  /** Render onto the single child instead of Blockquote.Root's own figure element. */
  asChild?: boolean;
};

export type BlockquoteContentProps = Omit<ComponentPropsWithoutRef<'blockquote'>, 'cite'> & {
  /**
   * A machine-readable URL for the source of the quotation. Browsers do not
   * show it and it is not exposed to assistive technology, so the visible
   * source belongs in Blockquote.Caption. Use a cite element inside the
   * caption for the title of a work, and set lang on this element when the
   * quotation is in a different language from the page. The value is passed
   * to the element as given and is never transformed.
   */
  cite?: string;
  /** Render onto the single child instead of Blockquote.Content's own blockquote element. */
  asChild?: boolean;
};

export type BlockquoteCaptionProps = ComponentPropsWithoutRef<'figcaption'> & {
  /** Render onto the single child instead of Blockquote.Caption's own figcaption element. */
  asChild?: boolean;
};

/**
 * The figure that groups a quotation with its attribution and owns every
 * visual axis. It renders a figure element, which names the group by its
 * caption for assistive technology, and assigns the component-tier CSS
 * variables that Blockquote.Content and Blockquote.Caption read. Use it as
 * Blockquote.Root.
 *
 * Blockquote is presentational: it has no context and no state, so no part
 * needs a client directive of its own and none reaches the built output, so a
 * Server Component can import the subpath directly and render it, including
 * with asChild, because the built entry imports only the hook-free
 * @panux-ui/core/slot subpath. (Refs are not available in a Server Component,
 * which is a React rule.) The consequence of having
 * no context is that misuse is silent. A Content or Caption rendered outside
 * a Root still renders, with the default look, and a Caption outside a Root is
 * a figcaption outside a figure, which is invalid HTML. A lint rule is planned
 * to catch both.
 *
 * Root accepts variant, colorScheme and size. There is no radius prop (set the
 * --panux-blockquote-radius variable), no truncate, align or lineClamp (a
 * truncated quotation misquotes its source), and no as prop. No quotation marks
 * or dashes are generated, so write any you want. The component-tier CSS
 * variables are --panux-blockquote-rule-color, -rule-width, -indent, -color,
 * -caption-color, -gap, -background, -padding, -radius, -font-size,
 * -line-height and -caption-font-size (see Blockquote.css.ts).
 */
// The public unions in BlockquoteRootProps are hand-declared, not derived via
// RecipeVariants of the recipe (see Blockquote.css.ts): every derived shape was
// verified to break react-docgen-typescript's prop extraction.
export const BlockquoteRoot = forwardRef<HTMLElement, BlockquoteRootProps>(function BlockquoteRoot(
  { asChild, variant, colorScheme, size, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'figure';
  const recipeClassName = blockquoteRootRecipe({ variant, colorScheme, size });
  return (
    <Comp
      ref={ref}
      className={className ? `${recipeClassName} ${className}` : recipeClassName}
      {...props}
    />
  );
});

/**
 * The quotation itself: a blockquote element that carries the rule, the
 * indent, and the quotation typography. Use it as Blockquote.Content, as a
 * child of Blockquote.Root. Put the quoted text inside it, as flow content.
 * Attribution goes in Blockquote.Caption, never inside the blockquote element.
 *
 * It takes no axis props: every visual choice is made on Root. Rendered
 * outside a Root it falls back to the default look rather than throwing.
 */
export const BlockquoteContent = forwardRef<HTMLQuoteElement, BlockquoteContentProps>(
  function BlockquoteContent({ asChild, className, ...props }, ref) {
    const Comp = asChild ? Slot : 'blockquote';
    const recipeClassName = blockquoteContentRecipe();
    return (
      <Comp
        ref={ref}
        className={className ? `${recipeClassName} ${className}` : recipeClassName}
        {...props}
      />
    );
  },
);

/**
 * The attribution for the quotation: a figcaption element in a smaller,
 * muted type, aligned with the quotation's text. Use it as Blockquote.Caption,
 * as a child of Blockquote.Root, before or after Blockquote.Content; the
 * spacing is the same either way. It names the figure for assistive
 * technology, so put the visible source here (and a cite element around the
 * title of a work).
 *
 * It takes no axis props. A Caption outside a Root is a figcaption outside a
 * figure, which is invalid HTML.
 */
export const BlockquoteCaption = forwardRef<HTMLElement, BlockquoteCaptionProps>(
  function BlockquoteCaption({ asChild, className, ...props }, ref) {
    const Comp = asChild ? Slot : 'figcaption';
    const recipeClassName = blockquoteCaptionRecipe();
    return (
      <Comp
        ref={ref}
        className={className ? `${recipeClassName} ${className}` : recipeClassName}
        {...props}
      />
    );
  },
);

// The compound namespace, so the parts read as Blockquote.Root,
// Blockquote.Content and Blockquote.Caption. A plain object, not a component:
// there is no bare Blockquote element to render. Deliberately a line comment,
// not a JSDoc block: react-docgen-typescript turns a documented export into a
// props-table entry, and this object must not get one (its parts are keyed by
// their own named exports above; see apps/docs/scripts/generate-props-tables.mjs).
export const Blockquote = {
  Root: BlockquoteRoot,
  Content: BlockquoteContent,
  Caption: BlockquoteCaption,
};
