import { warnOnce } from '@panux-ui/core/warn';
import { forwardRef } from 'react';
// Direct sibling-module import, NEVER `'../index'` (same reasoning as
// Highlight.tsx): a barrel import would inline every other component into
// `dist/icon-button.js`. IconButton has no `'use client'` of its own; Button
// reaches the client primitive @panux-ui/core/action-button as a reference.
import { Button, type ButtonProps } from '../Button/Button';
import { cx } from '../styles/cx';
import { iconButtonRecipe } from './IconButton.css';

// The three status-label props are re-declared below because their Button
// JSDoc says the text is shown, which is false here (the docgen props table
// reads each entry's own description).
export type IconButtonProps = Omit<
  ButtonProps,
  'aria-label' | 'pendingLabel' | 'successLabel' | 'errorLabel'
> & {
  /**
   * The accessible name of the button, set as its aria-label. Required,
   * because an icon-only button has no text of its own. Write what the button
   * does ("Close", "Copy link"), not what the icon looks like. An empty or
   * whitespace-only label logs a development warning. An aria-labelledby on
   * the same element still takes precedence over it, as it does for any
   * element.
   */
  label: string;
  /**
   * Announced politely to screen readers when the button becomes pending;
   * never drawn: the layer of an icon-only button shows only its glyph.
   * Nothing is announced when it is omitted.
   */
  pendingLabel?: string;
  /**
   * Announced politely to screen readers when the button becomes success;
   * never drawn: the layer of an icon-only button shows only its glyph.
   * Nothing is announced when it is omitted.
   */
  successLabel?: string;
  /**
   * Announced politely to screen readers when the button becomes error; never
   * drawn: the layer of an icon-only button shows only its glyph. Nothing is
   * announced when it is omitted.
   */
  errorLabel?: string;
};

/**
 * A square button that holds only an icon. It renders a Button, so it takes
 * Button's variant, size, colorScheme and radius axes, asChild, the action
 * lifecycle (onAction, state, onStateChange, resetAfter) and every DOM prop,
 * and it inherits Button's defaults (solid, md, accent, md radius). There is
 * no as prop and no aria-label prop: the accessible name is the required
 * label.
 *
 * The children are the icon and are decorative: give the svg aria-hidden so
 * the name comes only from label. The box is square at the control height and
 * its hit area is at least the target-size minimum on both axes. Like Button
 * it renders on the server, and a Server Component can use it without onAction
 * or state.
 *
 * With the lifecycle, the pending, success and error layers show only their
 * glyph (a ring, a check or, for error, an exclamation mark that the recipe also
 * tints with the danger color, so the failure is visible to sighted users). The pendingLabel, successLabel and
 * errorLabel props are not rendered, so no status text is ever visible next to
 * the label (WCAG 2.5.3, Label in Name); they are announced politely to screen
 * readers when the state changes, as they are for Button.
 *
 * @composes button
 */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, className, ...rest },
  ref,
) {
  // The type already requires a string; this catches an untyped call site and
  // a label that is empty once trimmed, either of which leaves no name.
  if (process.env.NODE_ENV !== 'production' && (typeof label !== 'string' || label.trim() === '')) {
    warnOnce(
      'IconButton:empty-label',
      'IconButton needs a non-empty `label`: it is the only accessible name of an icon-only button. Pass a short description of the action, such as label="Close".',
    );
  }

  return (
    <Button
      {...rest}
      ref={ref}
      aria-label={label}
      className={cx(iconButtonRecipe(), className)}
      data-panux-icon-only=""
    />
  );
});
