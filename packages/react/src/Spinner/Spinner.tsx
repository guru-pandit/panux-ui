import { Slot } from '@panux-ui/core/slot';
import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { cx } from '../styles/cx';
import { spinnerRecipe } from './Spinner.css';

export type SpinnerProps = ComponentPropsWithoutRef<'span'> & {
  /**
   * Edge length of the ring. Inherit (the default) is 1em, so the spinner follows
   * the surrounding text size. Sm, md and lg are 1, 1.25 and 1.5 rem.
   * @default 'inherit'
   */
  size?: 'inherit' | 'sm' | 'md' | 'lg';
  /**
   * The accessible name of a spinner that stands alone. A non-empty label gives the
   * span role="progressbar" (indeterminate, with no value attributes) and aria-label.
   * Without it, or with an empty or whitespace-only one, the spinner is decorative
   * and gets aria-hidden="true": name the busy region or button instead. There is
   * never a status role and no warning.
   */
  label?: string;
  /** Render onto the single child element instead of Spinner's own span. */
  asChild?: boolean;
};

/**
 * An indeterminate loading ring drawn in CSS, in the text colour of its container
 * (currentColor), so it follows every theme and forced colours. With a non-empty
 * label it is an indeterminate progressbar named by it; without one it is decorative
 * (aria-hidden), the usual case beside a text that already says what is loading.
 * Under reduced motion the ring stops spinning and stays as a static open ring.
 *
 * Spinner is presentational: no state, no context, no client directive, so a Server
 * Component can import it. The only component-tier CSS variables are
 * --panux-spinner-size and --panux-spinner-thickness.
 */
// The public `size` union is hand-declared, not derived via RecipeVariants of the
// recipe (see Spinner.css.ts): every derived shape breaks react-docgen-typescript.
export const Spinner = forwardRef<HTMLSpanElement, SpinnerProps>(function Spinner(
  { asChild, size, label, className, ...props },
  ref,
) {
  const named = typeof label === 'string' && label.trim() !== '';
  const Comp = asChild ? Slot : 'span';
  return (
    <Comp
      {...(named
        ? { role: 'progressbar' as const, 'aria-label': label }
        : { 'aria-hidden': true as const })}
      {...props}
      className={cx(spinnerRecipe({ size }), className)}
      ref={ref}
    />
  );
});
