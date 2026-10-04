import { Slot, warnOnce } from '@panux-ui/core';
import {
  cloneElement,
  forwardRef,
  isValidElement,
  type ComponentPropsWithoutRef,
  type ElementType,
  type ReactElement,
} from 'react';
import { linkRecipe } from './Link.css';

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
   * read too, and a child rel that is undefined counts as not set, so a rel on
   * Link itself still applies. A rel counts as supplied even when it is an
   * empty string, and an existing rel value is never modified. Link never sets target itself,
   * and it does not announce that a link opens in a new tab: compose that
   * yourself with VisuallyHidden inside the link.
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
  // `mergeProps` in @panux-ui/core: the child wins for anything that is not
  // a handler, className, or style). So `target`/`rel` are read the way they
  // will actually render: the child's value if the child declares the key at
  // all, otherwise Link's own. A pure prop read, no DOM access.
  const childProps =
    asChild && isValidElement(children)
      ? (children.props as { target?: string; rel?: string })
      : undefined;
  const effectiveTarget = childProps && 'target' in childProps ? childProps.target : props.target;
  // A child's explicit `rel={undefined}` (or null, from untyped callers) counts
  // as "not set", so Link's own `rel` still applies; `??` keeps an empty string
  // as supplied.
  const effectiveRel = childProps?.rel ?? props.rel;

  const isExternal =
    external ?? (typeof effectiveTarget === 'string' && effectiveTarget.toLowerCase() === '_blank');
  // `rel` supplied at all, even as an empty string, is left exactly as given.
  const addRel = isExternal && effectiveRel === undefined;

  // A child that declares the `rel` key as `undefined` still wins Slot's
  // merge over Link's `rel`, and would erase both the added external `rel` and
  // a `rel` set on Link itself. Setting the value on the child is the only way
  // it survives, so that case clones the child with the intended value.
  const childDeclaresUndefinedRel =
    childProps !== undefined && 'rel' in childProps && childProps.rel == null;
  const renderedChildren =
    childDeclaresUndefinedRel && (addRel || props.rel !== undefined) && isValidElement(children)
      ? cloneElement(children as ReactElement<{ rel?: string }>, {
          rel: addRel ? EXTERNAL_REL : props.rel,
        })
      : children;

  const Comp = asChild ? Slot : As;
  const recipeClassName = linkRecipe({ variant, colorScheme });
  return (
    <Comp
      ref={ref}
      className={className ? `${recipeClassName} ${className}` : recipeClassName}
      data-external={isExternal ? '' : undefined}
      {...props}
      // After the consumer spread on purpose: `addRel` is only true when no
      // `rel` value was supplied, and a spread `rel={undefined}` key must not
      // erase it.
      {...(addRel ? { rel: EXTERNAL_REL } : null)}
    >
      {renderedChildren}
    </Comp>
  );
});
