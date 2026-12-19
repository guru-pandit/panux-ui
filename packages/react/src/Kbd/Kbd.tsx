import { Slot } from '@panux-ui/core/slot';
import { VisuallyHidden } from '@panux-ui/core/visually-hidden';
import {
  cloneElement,
  forwardRef,
  isValidElement,
  type ComponentPropsWithoutRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { kbdRecipe } from './Kbd.css';
import { cx } from '../styles/cx';

export type KbdProps = ComponentPropsWithoutRef<'kbd'> & {
  /**
   * Visual treatment. Raised (the default) is a filled key with a thicker
   * block-end edge, the look of a physical key. Outline is a transparent surface
   * with an even border, for any background. Subtle is a filled surface with an
   * invisible border: the border box stays, so switching variant never reflows
   * text.
   * @default 'raised'
   */
  variant?: 'raised' | 'outline' | 'subtle';
  /**
   * Size step. The font size is relative to the surrounding text (about 0.75, 0.875
   * and 1 em), so a key fits inside any Text size.
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg';
  /**
   * A spoken name for a symbol key. The children (for example a command sign) are
   * hidden from assistive technology and the label is read instead, as visually
   * hidden text, so the accessible text of the key is exactly the label. Use it when
   * the children are a glyph a screen reader reads badly or not at all. It is not
   * an aria-label, so it is also found by text search and survives translation
   * tools. Leave it unset when the children are already words.
   */
  label?: string;
  /** Render onto the single child instead of Kbd's own kbd element. */
  asChild?: boolean;
};

/**
 * One keyboard key, rendered as a kbd element. Use it for a key name or symbol such
 * as Ctrl, Esc or a command sign; it is inline and sizes itself relative to the
 * surrounding text. For a combination, nest the keys in an outer kbd element the way
 * the HTML specification describes, with the separator as plain text between them,
 * and compose it yourself: there is no platform-aware combination prop in this
 * version.
 *
 * Kbd is presentational: no context, no state and no data attributes, so it needs
 * no client directive, and a Server Component can import it, including with
 * asChild. It imports only the hook-free slot and visually-hidden subpaths of
 * @panux-ui/core. With a label, the children are wrapped in a hidden span and a
 * visually hidden label follows; under asChild the same expansion wraps the
 * child's own children. There is no radius or colorScheme prop (set the
 * --panux-kbd-radius, --panux-kbd-color or --panux-kbd-background variables). The
 * component-tier CSS variables are --panux-kbd-color, -background, -border-color,
 * -border-width, -edge-width, -radius, -padding-inline and -font-size (see
 * Kbd.css.ts). The key is never mirrored in a right-to-left context, and under
 * forced colours it takes the system Canvas and CanvasText pair and keeps its edge.
 */
// The public unions in KbdProps are hand-declared, not derived via RecipeVariants of
// the recipe (see Kbd.css.ts): every derived shape was verified to break
// react-docgen-typescript's prop extraction.
export const Kbd = forwardRef<HTMLElement, KbdProps>(function Kbd(
  { asChild, variant, size, label, className, children, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'kbd';
  const recipeClassName = kbdRecipe({ variant, size });

  let content: ReactNode = children;
  if (label) {
    const expand = (symbol: ReactNode): ReactNode => (
      <>
        <span aria-hidden="true">{symbol}</span>
        <VisuallyHidden>{label}</VisuallyHidden>
      </>
    );
    // Under asChild the key IS the child, so the expansion goes inside it. A child
    // that is not an element (text, a fragment of nothing) has nothing to wrap and
    // is passed on unchanged.
    if (asChild && isValidElement(children)) {
      const child = children as ReactElement<{ children?: ReactNode }>;
      content = cloneElement(child, undefined, expand(child.props.children));
    } else if (!asChild) {
      content = expand(children);
    }
  }

  return (
    <Comp ref={ref} className={cx(recipeClassName, className)} {...props}>
      {content}
    </Comp>
  );
});
