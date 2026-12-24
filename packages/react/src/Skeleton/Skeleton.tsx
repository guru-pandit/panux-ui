import { Slot } from '@panux-ui/core/slot';
import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { cx } from '../styles/cx';
import { skeletonRecipe } from './Skeleton.css';

export type SkeletonProps = ComponentPropsWithoutRef<'span'> & {
  /**
   * The shape. Text is a one-line box (1em high), rect (the default) fills the
   * inline axis and is sized by its children or a height you give it, circle is a
   * square with a full radius.
   * @default 'rect'
   */
  variant?: 'text' | 'rect' | 'circle';
  /**
   * The corner radius. The circle variant always uses full, whatever is passed.
   * @default 'md'
   */
  radius?: 'none' | 'sm' | 'md' | 'lg' | 'full';
  /**
   * While true (the default) the box is a placeholder: it paints the pulsing fill,
   * gets aria-hidden="true", inert and data-loading, and its children stay in the
   * layout (they size the box) but are hidden (element children by visibility, bare
   * text by a transparent colour). When false the same element stays
   * (stable ref, props and layout) with no skeleton paint and none of those
   * attributes, so the children show. Set aria-busy on the region that is loading
   * yourself: Skeleton never sets it.
   * @default true
   */
  loading?: boolean;
  /**
   * Render onto the single child element instead of Skeleton's own span. While loading the
   * child gets the skeleton class and attributes; once loading is false the child renders
   * plainly, with no skeleton class at all.
   */
  asChild?: boolean;
};

/**
 * A placeholder box that stands in for content that is still loading. It is
 * decorative: while loading it is aria-hidden and inert (so a focusable child
 * cannot be reached), and the surrounding region should carry aria-busy="true" to
 * tell assistive technology what is going on. The pulse is an opacity animation
 * that stops under reduced motion, leaving a static fill.
 *
 * Skeleton is presentational: no state, no context, no client directive, so a
 * Server Component can import it. The component-tier CSS variables are
 * --panux-skeleton-bg, --panux-skeleton-radius, --panux-skeleton-inline-size and
 * --panux-skeleton-block-size, read only while loading.
 *
 * @dataAttribute data-loading Present, with an empty value, while the skeleton is loading (the default).
 */
// The public unions are hand-declared, not derived via RecipeVariants of the recipe
// (see Skeleton.css.ts): every derived shape breaks react-docgen-typescript.
export const Skeleton = forwardRef<HTMLSpanElement, SkeletonProps>(function Skeleton(
  { asChild, variant, radius, loading = true, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'span';
  // A loaded asChild child renders plainly: the recipe class (display:block, the radius) would restyle an
  // element the consumer owns. A loaded span keeps it, so the element and its layout stay stable.
  const plain = asChild && !loading;
  return (
    <Comp
      aria-hidden={loading || undefined}
      inert={loading || undefined}
      data-loading={loading ? '' : undefined}
      {...props}
      className={
        plain
          ? className
          : cx(
              skeletonRecipe({ variant, radius: variant === 'circle' ? 'full' : radius }),
              className,
            )
      }
      ref={ref}
    />
  );
});
