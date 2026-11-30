import { FieldControl } from '@panux-ui/core/field';
import { forwardRef, type ChangeEvent, type ComponentPropsWithoutRef } from 'react';
import { cx } from '../styles/cx';
import { knownAxisValue } from '../styles/controlHook';
import { INPUT_DEFAULTS, inputRecipe } from './Input.css';

type ControlChange = ChangeEvent<HTMLInputElement | HTMLTextAreaElement>;

// `size` is the native character-width attribute and `type` is narrowed below, so both are
// re-declared with their own JSDoc; the docgen props table reads those entries.
export type InputProps = Omit<ComponentPropsWithoutRef<'input'>, 'size' | 'type'> & {
  /**
   * Surface treatment. Outline is a transparent field with a border. Subtle
   * fills the field with the tint of its colorScheme (a faint accent tint by
   * default) and keeps the border.
   * @default 'outline'
   */
  variant?: 'outline' | 'subtle';
  /**
   * Control height, inline padding and type size. The height reads the
   * density-aware control height token and never falls under the minimum
   * target size.
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg';
  /**
   * Corner radius, read from the radius tokens.
   * @default 'md'
   */
  radius?: 'none' | 'sm' | 'md' | 'lg' | 'full';
  /**
   * The color of the focus ring, of the hover border and of the subtle variant
   * fill. It changes nothing else: an invalid input is always the danger color
   * (its border, its thicker edge and its focus ring), whatever the scheme, and
   * the invalid state never reads as the scheme. The danger scheme looks like an
   * invalid input on hover and focus (a danger edge and ring), apart from the
   * thicker edge and the error text; at rest it keeps the neutral edge (outline)
   * or the danger tint fill (subtle). It signals a destructive or critical field,
   * not an error. For a custom color set the --panux-input-accent variable, which
   * moves the ring and the hover border together.
   * @default 'accent'
   */
  colorScheme?: 'accent' | 'neutral' | 'danger' | 'success' | 'warning';
  /**
   * The kind of text the input collects. It is limited to the text-entry types:
   * checkboxes, radios, files, buttons, ranges and colors have their own
   * components or no styled text box. Native text types keep their native
   * keyboard and mobile keyboard behavior.
   * @default 'text'
   */
  type?:
    | 'text'
    | 'email'
    | 'password'
    | 'search'
    | 'tel'
    | 'url'
    | 'number'
    | 'date'
    | 'datetime-local'
    | 'month'
    | 'time'
    | 'week';
  /**
   * Marks the input invalid on its own. It is combined with the surrounding
   * Field: either one being invalid makes the input invalid, which sets
   * aria-invalid and data-invalid and draws the danger edge.
   */
  invalid?: boolean;
  /**
   * Called with the new text and the change event on every change, after
   * onChange, including each step of an IME composition. value and
   * defaultValue are the native attributes, not React state: the value is not
   * mirrored, so form.reset() and browser autofill keep working. Pass value
   * together with onValueChange (or onChange) to control the input.
   */
  onValueChange?: (value: string, event: ChangeEvent<HTMLInputElement>) => void;
  /**
   * Render the single child element (an input-like element) in place of the
   * native input, merging this component's props and ref onto it. The child's
   * own id, disabled, required and readOnly are honored, and the data
   * attributes are always the input's own.
   */
  asChild?: boolean;
};

/**
 * A single-line text input: a native input with variant, size, radius and
 * colorScheme axes, token-driven styling, and Field integration. Inside a Field
 * it takes its id, its described-by list and its validation triggers from the
 * Field; outside one it is a standalone control with the same attributes. Set disabled, required
 * and read-only on the Field when there is one, so the label, description and
 * error stay in step.
 *
 * It is server-safe: it renders the headless field control from
 * @panux-ui/core, which carries the state wiring. The state is exposed as data
 * attributes for styling, and the native disabled, required and readOnly
 * attributes are always set. State is never carried by color alone: an invalid
 * input also gets a thicker border, and a disabled input in the contrast theme
 * gets a dashed one. The text is at least 16px on a coarse pointer so mobile
 * browsers do not zoom on focus.
 *
 * The value is uncontrolled by default (defaultValue) or controlled (value
 * with onValueChange or onChange), as the native element: it is not held in
 * React state, which is why form.reset() restores defaultValue. A value without
 * a handler logs a development warning. There is no as prop and no addon, icon
 * or clear-button prop. The input always renders a placeholder attribute (a
 * single space when you pass none, which a Field uses to detect an empty input
 * with CSS alone); a placeholder you pass, even an empty one, wins. In development an input with no accessible name (a label,
 * aria-label, aria-labelledby or title; a placeholder does not count) logs one
 * warning.
 *
 * The component-tier CSS variables are --panux-input-bg, -fg, -placeholder,
 * -border-color, -radius, -height, -padding-inline, -font-size and -accent (the
 * focus ring and hover border color; see Input.css.ts). The accepted props are
 * every native input attribute except size and type, which are re-declared
 * here, plus the props above.
 *
 * The public unions above are hand-declared, not derived via RecipeVariants of
 * inputRecipe (see Input.css.ts): every derived shape was verified to break
 * react-docgen-typescript's prop extraction.
 *
 * @example
 * <Input aria-label="Email" type="email" placeholder="you@example.com" />
 *
 * @dataAttribute data-invalid Present, with an empty value, when the input is invalid, from its own invalid prop or from the surrounding Field.
 * @dataAttribute data-validating Present, with an empty value, while an asynchronous validator of the surrounding Field is running.
 * @dataAttribute data-required Present, with an empty value, when the input is required, from its own required prop or from the surrounding Field.
 * @dataAttribute data-disabled Present, with an empty value, when the input is disabled, from its own disabled prop, the surrounding Field or a disabled Fieldset.
 * @dataAttribute data-readonly Present, with an empty value, when the input is read-only, from its own readOnly prop or from the surrounding Field.
 * @keyboard Tab => Moves focus to the input (native browser behavior).
 * @keyboard Shift+Tab => Moves focus to the previous focusable element (native browser behavior).
 * @keyboard Enter => Submits the enclosing form (native implicit submission).
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { variant, size, radius, colorScheme, asChild, className, placeholder, onChange, onValueChange, ...rest },
  ref,
) {
  return (
    <FieldControl
      {...rest}
      ref={ref}
      as="input"
      asChild={asChild}
      // Always present, so a Field can tell an empty input from a filled one with
      // `:placeholder-shown` alone. A consumer's own value (even '') wins, and so
      // does an asChild child's own placeholder (a defined child prop beats the slot's).
      placeholder={placeholder ?? ' '}
      // The reserved internal hook (`data-panux-*`, never part of the documented
      // contract): the kind and the resolved axes a Field reads. Each value is a known
      // recipe key or the default, so a loose value cannot add a token. It is Input's own,
      // so it is spread after `rest`.
      data-panux-control={[
        'input',
        knownAxisValue(inputRecipe.classNames.variants.variant, variant, INPUT_DEFAULTS.variant),
        knownAxisValue(inputRecipe.classNames.variants.size, size, INPUT_DEFAULTS.size),
        knownAxisValue(inputRecipe.classNames.variants.colorScheme, colorScheme, INPUT_DEFAULTS.colorScheme),
      ].join(' ')}
      className={cx(inputRecipe({ variant, size, radius, colorScheme }), className)}
      // The core control types its change event for either native element; an Input only ever
      // renders an input, so the event target is an HTMLInputElement and the casts only widen it.
      onChange={onChange as ((event: ControlChange) => void) | undefined}
      onValueChange={onValueChange as ((value: string, event: ControlChange) => void) | undefined}
    />
  );
});
