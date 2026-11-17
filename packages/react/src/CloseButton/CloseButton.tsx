import { Children, forwardRef, Fragment, isValidElement, type ReactNode } from 'react';
// Direct sibling-module import, NEVER `'../index'` (same reasoning as
// IconButton.tsx and Highlight.tsx): IconButton, and through it Button, are
// inlined into `dist/close-button.js`. CloseButton has no `'use client'` of its
// own; Button reaches the client primitive @panux-ui/core/action-button as a
// reference.
import type { ButtonProps } from '../Button/Button';
import { IconButton, type IconButtonProps } from '../IconButton/IconButton';
import { cx } from '../styles/cx';
import { closeButtonRecipe } from './CloseButton.css';

// `variant` and `colorScheme` are re-declared below because their defaults
// differ from Button's (the docgen props table reads each entry's own @default).
export type CloseButtonProps = Omit<IconButtonProps, 'children' | 'variant' | 'colorScheme'> & {
  /**
   * Visual weight, as for Button: solid, subtle, outline or ghost. Unlike
   * Button, a close button defaults to ghost, the quietest.
   * @default 'ghost'
   */
  variant?: ButtonProps['variant'];
  /**
   * Semantic color, as for Button. Unlike Button, a close button defaults to
   * neutral, so it does not compete with the content it dismisses.
   * @default 'neutral'
   */
  colorScheme?: ButtonProps['colorScheme'];
  /**
   * A custom icon that replaces the built-in X. Leave it out for the X: any
   * empty children (undefined, null, false, true, an empty string, an empty
   * fragment, or an array of only those) also give the X. Anything else
   * replaces it, including 0 and a whitespace-only string. A custom icon
   * should be an svg with aria-hidden, like any IconButton child. With asChild
   * the X is never drawn: the single child element is the button.
   */
  children?: ReactNode;
};

/**
 * The X glyph: two crossed strokes drawn in currentColor, so it follows the
 * button's text color in every variant, theme and forced-colors mode. It is
 * decorative (aria-hidden, not focusable) because the name comes only from
 * label. Its size is set by the recipe from `--panux-button-icon-size`.
 */
function CloseGlyph() {
  return (
    <svg
      data-panux-close-glyph=""
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    >
      <path d="M4.25 4.25 11.75 11.75" />
      <path d="M11.75 4.25 4.25 11.75" />
    </svg>
  );
}

/**
 * Whether the children hold anything to draw. React drops null, undefined and
 * booleans, an empty string is no content, and a fragment is judged by what it
 * wraps. Everything else (a number including 0, a whitespace-only string, an
 * element) is real content that replaces the X. It uses no hooks, so it runs
 * on the server.
 */
function hasRenderableChildren(children: ReactNode): boolean {
  return Children.toArray(children).some((child) => {
    if (typeof child === 'string') return child !== '';
    if (isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment) {
      return hasRenderableChildren(child.props.children);
    }
    return true;
  });
}

/**
 * The dismiss button for a dialog, a toast, a tag or a panel: an IconButton
 * that shows an X. It takes every IconButton prop, so the variant, size,
 * colorScheme and radius axes, asChild, the action lifecycle (onAction, state,
 * onStateChange, resetAfter) and every DOM prop work as they do there. There is
 * no as prop and no aria-label prop.
 *
 * The label is required and has no default: it is the accessible name, and the
 * library holds no message table, so the text comes from the caller ("Close",
 * "Dismiss notification"). An empty label logs IconButton's development
 * warning. The X is the default child, drawn whenever the children are empty;
 * pass children to use another icon, or use asChild to render your own element,
 * in which case the X is never injected.
 *
 * It sets variant to ghost and colorScheme to neutral by default, where
 * IconButton and Button default to solid and accent. These are prop defaults in
 * this component, not recipe defaults, because CloseButton passes them down to
 * IconButton; a value you pass always wins. The type stays button, so it never
 * submits a form. Like Button it renders on the server.
 *
 * @composes icon-button
 */
export const CloseButton = forwardRef<HTMLButtonElement, CloseButtonProps>(function CloseButton(
  { variant = 'ghost', colorScheme = 'neutral', className, children, asChild, ...rest },
  ref,
) {
  return (
    <IconButton
      {...rest}
      ref={ref}
      variant={variant}
      colorScheme={colorScheme}
      asChild={asChild}
      className={cx(closeButtonRecipe(), className)}
    >
      {asChild ? children : hasRenderableChildren(children) ? children : <CloseGlyph />}
    </IconButton>
  );
});
