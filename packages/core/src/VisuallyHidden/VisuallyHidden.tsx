import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { Slot } from '../Slot/Slot';
import { visuallyHiddenStyle } from './visuallyHiddenStyle';

/**
 * Exported so other primitives (and `announce()`, which cannot import React)
 * apply the exact same clip technique. Inline styles are the one legitimate
 * exception to "no inline style" here: this is a headless primitive with no
 * dependency on the styling engine, and the technique's exact values are part
 * of its correctness, not a themeable concern. See
 * .claude/context/coding-standards.md §Forbidden Patterns.
 */
export { visuallyHiddenStyle };

export interface VisuallyHiddenProps extends ComponentPropsWithoutRef<'span'> {
  asChild?: boolean;
}

export const VisuallyHidden = forwardRef<HTMLElement, VisuallyHiddenProps>(function VisuallyHidden(
  { asChild, style, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'span';
  return <Comp ref={ref} style={{ ...visuallyHiddenStyle, ...style }} {...props} />;
});
