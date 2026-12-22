import { Slot } from '@panux-ui/core/slot';
import { warnOnce } from '@panux-ui/core/warn';
import {
  forwardRef,
  isValidElement,
  type ComponentPropsWithoutRef,
  type ReactElement,
} from 'react';
import { cx } from '../styles/cx';
import { iconRecipe } from './Icon.css';

export type IconProps = ComponentPropsWithoutRef<'svg'> & {
  /**
   * Edge length of the square the glyph is drawn in. Inherit (the default) is 1em,
   * so the icon follows the surrounding text size. Sm, md and lg are 1, 1.25 and
   * 1.5 rem. A default icon yields to a container rule that sizes its svg children
   * (a Button or an IconButton does); an explicit size always wins.
   * @default 'inherit'
   */
  size?: 'inherit' | 'sm' | 'md' | 'lg';
  /**
   * The accessible name of a meaningful icon. A non-empty label gives the svg
   * role="img" and aria-label. Without it the icon is decorative: aria-hidden="true"
   * and focusable="false". There is no title element. A whitespace-only label is
   * treated as no label and logs a development warning.
   */
  label?: string;
  /**
   * Flip the icon horizontally in a right-to-left context (a directional arrow or
   * chevron). It sets data-mirror; a wrapped child may also carry
   * data-panux-icon-mirror. Nothing flips in a left-to-right context.
   * @default false
   */
  mirror?: boolean;
  /** Render onto the single child svg element or component instead of Icon's own svg. */
  asChild?: boolean;
};

/**
 * An svg icon frame: 24 by 24 grid, no fill, a 1.75 round stroke in currentColor, so
 * it takes the text colour of its container in every theme and under forced
 * colours. Those svg attributes are defaults (viewBox, fill, stroke, strokeWidth,
 * strokeLinecap, strokeLinejoin) and any of them can be overridden by a prop.
 *
 * Without a label the icon is decorative (aria-hidden, not focusable); with a
 * non-empty label it is an image named by it. Never rely on an icon alone inside a
 * button: name the button. With asChild, Icon merges its props onto your svg or an
 * icon component (a child prop wins, as with every asChild part), so an icon that
 * forces aria-hidden on itself cannot be labelled through Icon; in development that
 * combination logs a warning.
 *
 * Icon is presentational: no context, no state, no client directive, so a Server
 * Component can import it. It imports only the slot and warn subpaths of
 * @panux-ui/core and does not import @panux-ui/icons; the icon set renders through
 * asChild. The only component-tier CSS variable is --panux-icon-size.
 *
 * @dataAttribute data-mirror Present, with an empty value, when mirror is set.
 */
// The public `size` union is hand-declared, not derived via RecipeVariants of the
// recipe (see Icon.css.ts): every derived shape breaks react-docgen-typescript.
export const Icon = forwardRef<SVGSVGElement, IconProps>(function Icon(
  { asChild, size, label, mirror, className, children, ...props },
  ref,
) {
  const named = typeof label === 'string' && label.trim() !== '';

  if (process.env.NODE_ENV !== 'production') {
    if (typeof label === 'string' && label !== '' && !named) {
      warnOnce(
        'Icon:empty-label',
        'Icon received a whitespace-only `label`, so it is treated as decorative. Pass a real name, or omit `label` for a decorative icon.',
      );
    }
    if (named && asChild && isValidElement(children)) {
      const hidden = (children as ReactElement<Record<string, unknown>>).props['aria-hidden'];
      if (hidden === true || hidden === 'true') {
        warnOnce(
          'Icon:label-hidden-child',
          'Icon has a `label` but its asChild child sets aria-hidden, which wins over the label, so the icon stays hidden from assistive technology. Remove aria-hidden from the child, or drop the label.',
        );
      }
    }
  }

  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    ...(named
      ? { role: 'img' as const, 'aria-label': label }
      : { 'aria-hidden': true as const, focusable: 'false' as const }),
    ...props,
    className: cx(iconRecipe({ size }), className),
  };

  // The svg and Slot receive the same props; Slot's own types are HTML-element ones.
  const Comp = (asChild ? Slot : 'svg') as 'svg';
  return (
    <Comp data-mirror={mirror ? '' : undefined} {...common} ref={ref}>
      {children}
    </Comp>
  );
});
