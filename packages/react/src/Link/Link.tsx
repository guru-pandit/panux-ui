import { Slot } from '@panux-ui/core/slot';
import { warnOnce } from '@panux-ui/core/warn';
import { forwardRef, isValidElement, type ComponentPropsWithoutRef, type ElementType } from 'react';
import { linkRecipe } from './Link.css';
import { cx } from '../styles/cx';

export type LinkProps = ComponentPropsWithoutRef<'a'> & {
  /**
   * Whether the link sits inside running text. Inline (the default) is
   * always underlined, at rest and on hover, because a link embedded in a
   * sentence must not rely on color alone to be recognizable. Standalone has
   * no underline at rest and gains one on hover and keyboard focus; use it for
   * links that are not embedded in running text, such as navigation rows,
   * footers, or lists of links, where position carries the cue. Under
   * forced-colors mode a standalone link is underlined at rest as well.
   * @default 'inline'
   */
  variant?: 'inline' | 'standalone';
  /**
   * Semantic text color. Reads a token, so it follows the active theme.
   * Unlike Text, the default is accent, so a bare Link reads as a link.
   * @default 'accent'
   */
  colorScheme?: 'neutral' | 'muted' | 'accent' | 'danger' | 'success' | 'warning';
  /**
   * Marks the link as leading to an external destination. When true, the link
   * gets a data-external attribute and, unless a rel value was supplied,
   * rel="noopener noreferrer". An explicit value always wins: external={false}
   * suppresses both even if target is "_blank". When left unset, it is
   * inferred from target alone (a case-insensitive "_blank"), never from the
   * href, since comparing origins would need a window read and break server
   * rendering. Under asChild the child element's own target and rel props are
   * read too, and a child target or rel that is undefined or null counts as
   * not set, so a target or rel on Link itself still applies. A rel that is
   * undefined or null, on Link or on an asChild child, counts as not supplied,
   * while a rel that is an empty string counts as supplied. An existing rel
   * value is never modified. Link never sets target itself, and it does not announce
   * that a link opens in a new tab: compose that yourself with VisuallyHidden
   * inside the link.
   */
  external?: boolean;
  /** Render onto the single child instead of Link's own element. Takes priority over as. */
  asChild?: boolean;
  /**
   * Element or component to render as, for example a router link component
   * that renders an anchor. Passing a plain HTML tag name other than "a"
   * warns once in development, since a non-anchor element has no native link
   * semantics or keyboard activation. @default 'a'
   */
  as?: ElementType;
};

const EXTERNAL_REL = 'noopener noreferrer';

/**
 * A hyperlink (a) with token-driven variant and colorScheme axes, a shared
 * focus ring, and an opt-in external-link treatment.
 *
 * Font metrics inherit, so there is no size or weight prop: a link is a
 * fragment inside someone else's type context, like Em, Mark, and Code. There
 * is no truncate, align, or lineClamp axis either. Each of those would turn
 * the link into a box (inline-block or block), which shifts its baseline
 * inside running text, clips the underline and focus ring, and makes align a
 * no-op on an inline element. To truncate, render the link and a truncating
 * Text as one element with asChild (a Link whose child is a Text with truncate
 * and as="a"), not a Link inside a separate truncating Text: that wrapper's
 * overflow would clip the link's focus ring.
 *
 * There is no disabled prop: a link without a destination is not a link. Use
 * a button for an action, or omit the href. There is no visited color either;
 * hover never changes the color; it thickens the underline, and on the
 * standalone variant it also reveals it.
 *
 * The component-tier CSS variables are --panux-link-color,
 * --panux-link-decoration-thickness, --panux-link-decoration-thickness-hover,
 * and --panux-link-underline-offset (see Link.css.ts).
 *
 * The public unions above are hand-declared, not derived via
 * RecipeVariants of linkRecipe (see Link.css.ts): every derived shape was
 * verified to break react-docgen-typescript's prop extraction.
 *
 * @dataAttribute data-external Present, with an empty value, when the link is external: `external` is `true`, or it is unset and `target` is `_blank`.
 */
export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { asChild, as: As = 'a', variant, colorScheme, external, className, children, ...props },
  ref,
) {
  if (process.env.NODE_ENV !== 'production' && !asChild && typeof As === 'string' && As !== 'a') {
    warnOnce(
      'Link:non-anchor-as',
      `<Link as="${As}"> renders a non-anchor element, which has no native link semantics or keyboard activation. Render an anchor (as="a", or a router link component that renders one), or use asChild with an anchor child.`,
    );
  }

  // Under `asChild`, the Slot merges the child's own props over Link's (see
  // `mergeProps` in @panux-ui/core): a defined child value wins, while a child
  // value of undefined or null counts as unset and leaves Link's value in
  // place. So `target` and `rel` are read the way they will actually render:
  // the child's value when it is set, otherwise Link's own. A pure prop read,
  // no DOM access.
  const childProps =
    asChild && isValidElement(children)
      ? (children.props as { target?: string | null; rel?: string | null })
      : undefined;
  // `??` keeps an empty string as supplied, and a child `undefined` or `null`
  // falls through to Link's own value. The `target` read matters for security:
  // were it to count a child `target={undefined}` as set, a Link `target` of
  // "_blank" would ship without the noopener `rel`.
  const effectiveTarget = childProps?.target ?? props.target;
  const effectiveRel = childProps?.rel ?? props.rel;

  const isExternal =
    external ?? (typeof effectiveTarget === 'string' && effectiveTarget.toLowerCase() === '_blank');
  // A `rel` supplied at all, even as an empty string, is left exactly as given;
  // `undefined` and `null` (from untyped callers) both count as not supplied,
  // on Link and on an `asChild` child alike.
  const addRel = isExternal && effectiveRel == null;

  const Comp = asChild ? Slot : As;
  const recipeClassName = linkRecipe({ variant, colorScheme });
  return (
    <Comp
      ref={ref}
      className={cx(recipeClassName, className)}
      data-external={isExternal ? '' : undefined}
      {...props}
      // After the consumer spread on purpose: `addRel` is only true when no
      // `rel` value was supplied, and a spread `rel={undefined}` or `rel={null}`
      // key must not erase it.
      {...(addRel ? { rel: EXTERNAL_REL } : null)}
    >
      {children}
    </Comp>
  );
});
