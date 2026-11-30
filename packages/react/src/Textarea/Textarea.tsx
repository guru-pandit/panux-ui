import { FieldControl } from '@panux-ui/core/field';
import { forwardRef, type ChangeEvent, type ComponentPropsWithoutRef } from 'react';
import { cx } from '../styles/cx';
import { knownAxisValue } from '../styles/controlHook';
import { TEXTAREA_DEFAULTS, textareaRecipe } from './Textarea.css';

type ControlChange = ChangeEvent<HTMLInputElement | HTMLTextAreaElement>;

// The native attributes are all accepted as they are (rows, cols, wrap, maxLength, minLength,
// name, form, spellCheck, ...); the props below are the ones the component adds, each with its
// own JSDoc that the docgen props table reads.
export type TextareaProps = ComponentPropsWithoutRef<'textarea'> & {
  /**
   * Surface treatment. Outline is a transparent field with a border. Subtle
   * fills the field with the tint of its colorScheme (a faint accent tint by
   * default) and keeps the border.
   * @default 'outline'
   */
  variant?: 'outline' | 'subtle';
  /**
   * Inline and block padding and type size. Unlike a single-line control a
   * textarea has no fixed height: its height is its rows (the native rows
   * attribute, two by default) plus the padding, and never falls under the
   * minimum target size.
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg';
  /**
   * Corner radius, read from the radius tokens. Unlike a single-line control,
   * full is not a pill: a box several lines tall would become a lozenge, so full
   * is capped at one and a half times the large radius.
   * @default 'md'
   */
  radius?: 'none' | 'sm' | 'md' | 'lg' | 'full';
  /**
   * The color of the focus ring, of the hover border and of the subtle variant
   * fill. It changes nothing else: an invalid textarea is always the danger color
   * (its border, its thicker edge and its focus ring), whatever the scheme, and
   * the invalid state never reads as the scheme. The danger scheme looks like an
   * invalid textarea on hover and focus (a danger edge and ring), apart from the
   * thicker edge and the error text; at rest it keeps the neutral edge (outline)
   * or the danger tint fill (subtle). It signals a destructive or critical field,
   * not an error. For a custom color set the --panux-textarea-accent variable,
   * which moves the ring and the hover border together.
   * @default 'accent'
   */
  colorScheme?: 'accent' | 'neutral' | 'danger' | 'success' | 'warning';
  /**
   * Which edges the user can drag to resize the textarea. The handle follows the
   * writing direction, and horizontal moves the inline axis in right-to-left text
   * too. Ignored by browsers that support autoGrow while autoGrow is on.
   * @default 'vertical'
   */
  resize?: 'none' | 'vertical' | 'horizontal' | 'both';
  /**
   * Grow with the content instead of scrolling, using the CSS field-sizing
   * property: no script measures the text. Bound the height with the
   * --panux-textarea-min-block-size and --panux-textarea-max-block-size variables
   * (past the maximum the textarea scrolls). While it grows the drag handle is
   * removed, because a manual size would stop the growing. It grows where
   * field-sizing is supported (checked in current Chromium, in Firefox 159 and in
   * the Playwright WebKit port); a browser without it keeps the native rows and
   * keeps the resize axis, so it scrolls and can still be dragged, and nothing
   * breaks.
   */
  autoGrow?: boolean;
  /**
   * Marks the textarea invalid on its own. It is combined with the surrounding
   * Field: either one being invalid makes the textarea invalid, which sets
   * aria-invalid and data-invalid and draws the danger edge.
   */
  invalid?: boolean;
  /**
   * Called with the new text and the change event on every change, after
   * onChange, including each step of an IME composition. value and
   * defaultValue are the native attributes, not React state: the value is not
   * mirrored, so form.reset() and browser autofill keep working. Pass value
   * together with onValueChange (or onChange) to control the textarea.
   */
  onValueChange?: (value: string, event: ChangeEvent<HTMLTextAreaElement>) => void;
  /**
   * Render the single child element (a textarea-like element) in place of the
   * native textarea, merging this component's props and ref onto it. The child's
   * own id, disabled, required and readOnly are honored, and the data
   * attributes are always the textarea's own.
   */
  asChild?: boolean;
};

/**
 * A multi-line text input: a native textarea with variant, size, radius,
 * colorScheme and resize axes, optional content-driven growth, token-driven
 * styling, and Field integration. Inside a Field it takes its id, its
 * described-by list and its validation triggers from the Field; outside one it
 * is a standalone control with the same attributes. Set disabled, required and
 * read-only on the Field when there is one, so the label, description and error
 * stay in step.
 *
 * It is server-safe: it renders the headless field control from
 * @panux-ui/core, which carries the state wiring. The state is exposed as data
 * attributes for styling, and the native disabled, required and readOnly
 * attributes are always set. State is never carried by color alone: an invalid
 * textarea also gets a thicker border, and a disabled textarea in the contrast
 * theme gets a dashed one. The text is at least 16px on a coarse pointer so
 * mobile browsers do not zoom on focus.
 *
 * The value is uncontrolled by default (defaultValue) or controlled (value with
 * onValueChange or onChange), as the native element: it is not held in React
 * state, which is why form.reset() restores defaultValue. A value without a
 * handler logs a development warning. There is no as prop, no character counter
 * and no addon. The textarea always renders a placeholder attribute (a single
 * space when you pass none, which a Field uses to detect an empty textarea with
 * CSS alone); a placeholder you pass, even an empty one, wins. In development a
 * textarea with no accessible name (a label, aria-label, aria-labelledby or
 * title; a placeholder does not count) logs one warning.
 *
 * Inside a Field with a floating or inside label, the label sits over the first
 * line on an opaque band that follows the textarea's corner radius and takes its
 * color from the textarea's own fill (the Field derives its --panux-field-label-bg
 * variable: the canvas for outline, the scheme tint for subtle, the neutral fill
 * when disabled), and the text starts below it, so a long
 * text scrolls under the band and the label never overlaps typed text.
 *
 * The component-tier CSS variables are --panux-textarea-bg, -fg, -placeholder,
 * -border-color, -radius, -padding-inline, -padding-block, -font-size, -accent,
 * -min-block-size and -max-block-size (see Textarea.css.ts). The accepted props
 * are every native textarea attribute plus the props above.
 *
 * The public unions above are hand-declared, not derived via RecipeVariants of
 * textareaRecipe (see Textarea.css.ts): every derived shape was verified to break
 * react-docgen-typescript's prop extraction.
 *
 * @example
 * <Textarea aria-label="Message" placeholder="Write a message" rows={4} />
 *
 * @dataAttribute data-invalid Present, with an empty value, when the textarea is invalid, from its own invalid prop or from the surrounding Field.
 * @dataAttribute data-validating Present, with an empty value, while an asynchronous validator of the surrounding Field is running.
 * @dataAttribute data-required Present, with an empty value, when the textarea is required, from its own required prop or from the surrounding Field.
 * @dataAttribute data-disabled Present, with an empty value, when the textarea is disabled, from its own disabled prop, the surrounding Field or a disabled Fieldset.
 * @dataAttribute data-readonly Present, with an empty value, when the textarea is read-only, from its own readOnly prop or from the surrounding Field.
 * @keyboard Enter => Inserts a line break. It never submits the enclosing form.
 * @keyboard Tab => Moves focus to the textarea (native browser behavior).
 * @keyboard Shift+Tab => Moves focus to the previous focusable element (native browser behavior).
 */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  {
    variant,
    size,
    radius,
    colorScheme,
    resize,
    autoGrow,
    asChild,
    className,
    placeholder,
    onChange,
    onValueChange,
    ...rest
  },
  ref,
) {
  return (
    <FieldControl
      {...rest}
      ref={ref}
      as="textarea"
      asChild={asChild}
      // Always present, so a Field can tell an empty textarea from a filled one with
      // `:placeholder-shown` alone. A consumer's own value (even '') wins, and so
      // does an asChild child's own placeholder (a defined child prop beats the slot's).
      placeholder={placeholder ?? ' '}
      // The reserved internal hook (`data-panux-*`, never part of the documented contract): the
      // kind, the resolved axes and the radius a Field reads (it derives the label band's colour
      // and rounds its corners with it; `radius-` keeps the radius step apart from the size
      // steps). Each value is a known recipe key or the default, so a loose value cannot add a
      // token. It is Textarea's own, so it is spread after `rest`.
      data-panux-control={[
        'textarea',
        knownAxisValue(textareaRecipe.classNames.variants.variant, variant, TEXTAREA_DEFAULTS.variant),
        knownAxisValue(textareaRecipe.classNames.variants.size, size, TEXTAREA_DEFAULTS.size),
        knownAxisValue(textareaRecipe.classNames.variants.colorScheme, colorScheme, TEXTAREA_DEFAULTS.colorScheme),
        `radius-${knownAxisValue(textareaRecipe.classNames.variants.radius, radius, TEXTAREA_DEFAULTS.radius)}`,
      ].join(' ')}
      className={cx(textareaRecipe({ variant, size, radius, colorScheme, resize, autoGrow }), className)}
      // The core control types its change event for either native element; a Textarea only ever
      // renders a textarea, so the event target is an HTMLTextAreaElement and the casts only widen it.
      onChange={onChange as ((event: ControlChange) => void) | undefined}
      onValueChange={onValueChange as ((value: string, event: ControlChange) => void) | undefined}
    />
  );
});
