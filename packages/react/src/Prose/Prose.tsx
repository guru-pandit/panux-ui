import { Slot } from '@panux-ui/core/slot';
import { forwardRef, type ComponentPropsWithoutRef, type ElementType } from 'react';
import { proseRecipe } from './Prose.css';

export type ProseProps = ComponentPropsWithoutRef<'div'> & {
  /**
   * Body text size. Md is the default and sets the body font size. Lg raises
   * the body text to the large step, widens the spacing between blocks, and
   * moves every heading level up one step on the font scale.
   * @default 'md'
   */
  size?: 'md' | 'lg';
  /**
   * Maximum line length. Narrow, default and wide cap the container at 45, 65
   * and 80 characters wide (the measure scale in the tokens), and none removes
   * the cap. The cap is a maximum inline size on the container and never
   * centres it: place the container yourself.
   * @default 'default'
   */
  measure?: 'narrow' | 'default' | 'wide' | 'none';
  /**
   * Element to render. Use article or section when the content is a
   * self-contained piece or a thematic section; for any other element, use
   * asChild.
   * @default 'div'
   */
  as?: 'div' | 'article' | 'section';
  /** Render onto the single child instead of Prose's own element. Takes priority over `as`. */
  asChild?: boolean;
};

/**
 * A container that styles the raw HTML inside it, the markup you do not render
 * yourself: MDX, markdown or CMS output. It sets the vertical spacing between
 * its direct children and the line length, and styles paragraphs, headings
 * h1 to h6, links that have an href, strong, em, mark, inline and block code,
 * blockquote, figure and figcaption, lists, description lists, hr, images and
 * video, small, sub and sup, kbd, and tables. It leaves alone anything it does
 * not list and a link without an href.
 *
 * A Panux component placed inside keeps its own styling for every property it
 * declares itself (checked for Link, Code, Mark, Em, Heading, Text and
 * Blockquote). A Panux component rendered as a list or table element, or one
 * containing such an element, still receives the Prose styling for the
 * properties it does not declare.
 *
 * Prose adds nothing to the DOM: it renders one element, never wraps or
 * rewrites its children, adds no raw-HTML prop of its own, and emits no data
 * attribute. React's dangerouslySetInnerHTML still passes through like any DOM
 * prop, and Prose does no sanitising: it styles whatever HTML it is given. Sanitise
 * untrusted CMS or markdown HTML (for example with DOMPurify or rehype-sanitize)
 * before it reaches dangerouslySetInnerHTML, or render it through MDX or React.
 * Put data-prose-ignore on any element inside the container to opt it, and
 * everything within it, out of the styling; the element still takes part in the
 * spacing between blocks. The opt-out is honoured only inside a Prose root. A
 * Prose placed inside such an island is not supported in v1 and renders
 * unstyled, while a Prose nested directly in another Prose works. There is no
 * not-prose class support: with Tailwind Typography, put className="not-prose"
 * on the Prose root itself, which is that utility's own job.
 *
 * The spacing rule applies to the container's direct children and, at a lower
 * priority, between the blocks inside list items, blockquotes and description
 * details. To change the gap for one child, set --panux-prose-flow-space on
 * that child. A pre element scrolls horizontally, so give it tabindex="0" for
 * keyboard users to be able to scroll it. The component-tier CSS variables are
 * --panux-prose-measure, -color, -font-size, -line-height, -flow-space,
 * -heading-space, -heading-gap, -list-indent and -h1-font-size to
 * -h6-font-size (see Prose.css.ts).
 *
 * Prose has no hooks and no client directive, so a Server Component can import
 * it from the subpath @panux-ui/react/prose and render it, asChild included,
 * because the built entry imports only the hook-free @panux-ui/core/slot
 * subpath. Refs are not available in a Server Component, which is a React
 * rule. There is no colorScheme, variant, radius, truncate, align or lineClamp.
 */
// The public unions in ProseProps are hand-declared, not derived via
// RecipeVariants of the recipe (see Prose.css.ts): every derived shape was
// verified to break react-docgen-typescript's prop extraction.
export const Prose = forwardRef<HTMLElement, ProseProps>(function Prose(
  { asChild, as: As = 'div', size, measure, className, ...props },
  ref,
) {
  // Widened to ElementType: a ref to HTMLElement is not assignable to the div tag's
  // own ref type, and Slot is the other branch.
  const Comp = (asChild ? Slot : As) as ElementType;
  const recipeClassName = proseRecipe({ size, measure });
  return (
    <Comp
      ref={ref}
      className={className ? `${recipeClassName} ${className}` : recipeClassName}
      {...props}
    />
  );
});
