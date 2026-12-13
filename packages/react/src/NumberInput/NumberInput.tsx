import {
  NumberInputDecrement as CoreNumberInputDecrement,
  NumberInputIncrement as CoreNumberInputIncrement,
  NumberInputInput as CoreNumberInputInput,
  NumberInputRoot as CoreNumberInputRoot,
  type NumberInputInputProps as CoreNumberInputInputProps,
  type NumberInputRootProps as CoreNumberInputRootProps,
  type NumberInputStepperProps as CoreNumberInputStepperProps,
} from '@panux-ui/core/number-input';
import { forwardRef } from 'react';
import { cx } from '../styles/cx';
import { knownAxisValue } from '../styles/controlHook';
import {
  NUMBER_INPUT_DEFAULTS,
  numberInputDecrement,
  numberInputGlyph,
  numberInputIncrement,
  numberInputRecipe,
  numberInputRoot,
  numberInputStepper,
} from './NumberInput.css';

export type NumberInputRootProps = CoreNumberInputRootProps;

// `size` is the native input width attribute, replaced below by the size axis (as Input does).
export type NumberInputInputProps = Omit<CoreNumberInputInputProps, 'size'> & {
  /**
   * Surface treatment. Outline is a transparent field with a border. Subtle
   * fills the field with the tint of its colorScheme (a faint accent tint by
   * default) and keeps the border.
   * @default 'outline'
   */
  variant?: 'outline' | 'subtle';
  /**
   * Control height, inline padding and type size, and the width of the two
   * steppers. The height reads the density-aware control height token and never
   * falls under the minimum target size.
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
   * (its border, its thicker edge and its focus ring), whatever the scheme. For
   * a custom color set the --panux-number-input-accent variable, which moves
   * the ring and the hover border together.
   * @default 'accent'
   */
  colorScheme?: 'accent' | 'neutral' | 'danger' | 'success' | 'warning';
};

export type NumberInputStepperProps = CoreNumberInputStepperProps;

/**
 * Owns the state of one number input and holds its parts, built on the
 * headless number input from @panux-ui/core: a div that provides the value, the
 * range, the step, the locale and the form wiring to NumberInput.Input,
 * NumberInput.Increment and NumberInput.Decrement. The value is a number or null
 * (empty), controlled with value and onValueChange or uncontrolled with
 * defaultValue, and an uncontrolled input returns to its default when its form
 * resets. Typing is free; the text is parsed and committed on blur, on Enter and
 * on every step, clamped to min and max and rounded to the precision of step. A
 * hidden input carries the canonical value (a dot for the decimal, no grouping)
 * under name, so a form never sees the localised text. Inside a Field the
 * input is the Field's control: the label, the description, the error and the
 * validation all attach to it.
 *
 * It is server-safe: it renders the headless parts and adds only classes. The
 * look axes (variant, size, radius, colorScheme) are props of NumberInput.Input,
 * the element that draws the box, because a server component cannot share them
 * through context; the Root sizes its two steppers from the input's size by CSS.
 * The Root is the positioning context of the steppers and the scope of the two
 * stepper variables, so set --panux-number-input-stepper-size and
 * --panux-number-input-stepper-color on the Root.
 *
 * The component-tier CSS variables are --panux-number-input-bg, -fg, -placeholder,
 * -border-color, -radius, -height, -padding-inline, -font-size, -accent (set on
 * the input, as for Input), plus -stepper-size and -stepper-color (set on the
 * Root); see NumberInput.css.ts.
 *
 * @example
 * <NumberInput.Root min={0} max={10} defaultValue={2}>
 *   <NumberInput.Input aria-label="Quantity" />
 *   <NumberInput.Decrement />
 *   <NumberInput.Increment />
 * </NumberInput.Root>
 *
 * @dataAttribute data-invalid Present, with an empty value, when the input is invalid, from its own invalid prop or from the surrounding Field.
 * @dataAttribute data-validating Present, with an empty value, while an asynchronous validator of the surrounding Field is running.
 * @dataAttribute data-required Present, with an empty value, when the input is required, from its own required prop or from the surrounding Field.
 * @dataAttribute data-disabled Present, with an empty value, when the input is disabled, from its own disabled prop, the surrounding Field or a disabled Fieldset.
 * @dataAttribute data-readonly Present, with an empty value, when the input is read-only, from its own readOnly prop or from the surrounding Field.
 * @cssVariable --panux-number-input-stepper-size The width of each stepper (the hit area is as tall as the control; never under the minimum target size). Set it on the Root.
 * @cssVariable --panux-number-input-stepper-color The color of the stepper glyphs. Set it on the Root.
 */
export const NumberInputRoot = forwardRef<HTMLDivElement, NumberInputRootProps>(
  function NumberInputRoot({ className, ...rest }, ref) {
    return <CoreNumberInputRoot ref={ref} {...rest} className={cx(numberInputRoot, className)} />;
  },
);

/**
 * The visible text field, a role spinbutton, with variant, size, radius and
 * colorScheme axes and token-driven styling. It must be inside NumberInput.Root,
 * otherwise it throws. It reserves room on its inline-end side for the two
 * steppers, so the layout reads value, decrement, increment, mirrored in right
 * to left. It has no name of its own: a hidden input carries the canonical value
 * under the Root's name. Label it with Field.Label or an aria-label; with no
 * placeholder it passes a single space so a floating Field label can rest on it.
 *
 * The up and down arrow keys, the page keys and Home and End step the value
 * (there is no mouse wheel); the text commits on blur and Enter.
 *
 * @keyboard ArrowUp => Increases the value by step.
 * @keyboard ArrowDown => Decreases the value by step.
 * @keyboard PageUp => Increases the value by largeStep.
 * @keyboard PageDown => Decreases the value by largeStep.
 * @keyboard Home => Sets the value to min, only when min is set; otherwise moves the caret as usual.
 * @keyboard End => Sets the value to max, only when max is set; otherwise moves the caret as usual.
 * @keyboard Enter => Commits the typed text, then the browser submits the form as usual.
 * @keyboard Tab => Commits the typed text on blur and moves focus (native browser behavior).
 * @dataAttribute data-invalid Present, with an empty value, when the input is invalid, from the Root's invalid prop or from the surrounding Field.
 * @dataAttribute data-validating Present, with an empty value, while an asynchronous validator of the surrounding Field is running.
 * @dataAttribute data-required Present, with an empty value, when the input is required.
 * @dataAttribute data-disabled Present, with an empty value, when the input is disabled.
 * @dataAttribute data-readonly Present, with an empty value, when the input is read-only.
 * @cssVariable --panux-number-input-bg The background color of the input.
 * @cssVariable --panux-number-input-fg The text color of the input.
 * @cssVariable --panux-number-input-placeholder The placeholder color.
 * @cssVariable --panux-number-input-border-color The resting edge color.
 * @cssVariable --panux-number-input-radius The corner radius.
 * @cssVariable --panux-number-input-height The control height (the minimum target size still applies).
 * @cssVariable --panux-number-input-padding-inline The inline padding; the steppers sit inside the extra inline-end padding.
 * @cssVariable --panux-number-input-font-size The text size (never under 16px on a coarse pointer).
 * @cssVariable --panux-number-input-accent The focus ring and hover edge color, set by colorScheme.
 */
export const NumberInputInput = forwardRef<HTMLInputElement, NumberInputInputProps>(
  function NumberInputInput(
    { variant, size, radius, colorScheme, className, placeholder, ...rest },
    ref,
  ) {
    return (
      <CoreNumberInputInput
        {...rest}
        ref={ref}
        // The single space keeps a Field's floating label resting on an empty input (the
        // `:placeholder-shown` test needs a placeholder to match); a consumer's own text wins.
        placeholder={placeholder ?? ' '}
        // The reserved internal hook (`data-panux-*`, never part of the documented contract): the
        // kind and the resolved axes a Field reads. Each value is a known recipe key or the
        // default, so a loose value cannot add a token. It is NumberInput's own, so it is spread
        // after `rest`.
        data-panux-control={[
          'number-input',
          knownAxisValue(
            numberInputRecipe.classNames.variants.variant,
            variant,
            NUMBER_INPUT_DEFAULTS.variant,
          ),
          knownAxisValue(
            numberInputRecipe.classNames.variants.size,
            size,
            NUMBER_INPUT_DEFAULTS.size,
          ),
          knownAxisValue(
            numberInputRecipe.classNames.variants.colorScheme,
            colorScheme,
            NUMBER_INPUT_DEFAULTS.colorScheme,
          ),
        ].join(' ')}
        className={cx(numberInputRecipe({ variant, size, radius, colorScheme }), className)}
      />
    );
  },
);

/** The private plus glyph: two strokes on a 16 by 16 grid, drawn in currentColor. */
function PlusGlyph() {
  return (
    <svg
      className={numberInputGlyph}
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
    >
      <path d="M4 8H12M8 4V12" />
    </svg>
  );
}

/** The private minus glyph: one stroke on a 16 by 16 grid, drawn in currentColor. */
function MinusGlyph() {
  return (
    <svg
      className={numberInputGlyph}
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
    >
      <path d="M4 8H12" />
    </svg>
  );
}

/**
 * The button that raises the value by step, drawn as a plus glyph unless you pass
 * children. Press it to step once, hold it to repeat. It is as tall as the
 * control and sits on the inline-end edge, right of the decrement. It is out of
 * the tab order (the input's arrow keys are the keyboard way), a named button for
 * assistive technology (Increase by default, replaced by aria-label or
 * aria-labelledby; visible text children need a matching aria-label), disabled
 * at max and while the input is disabled or read-only, and carries data-disabled
 * then. It must be inside NumberInput.Root.
 *
 * @dataAttribute data-disabled Present, with an empty value, when the stepper cannot step: at the bound, or while the input is disabled or read-only.
 */
export const NumberInputIncrement = forwardRef<HTMLButtonElement, NumberInputStepperProps>(
  function NumberInputIncrement({ className, children, asChild, ...rest }, ref) {
    return (
      <CoreNumberInputIncrement
        ref={ref}
        {...rest}
        asChild={asChild}
        className={cx(numberInputStepper, numberInputIncrement, className)}
      >
        {asChild ? children : (children ?? <PlusGlyph />)}
      </CoreNumberInputIncrement>
    );
  },
);

/**
 * The button that lowers the value by step, drawn as a minus glyph unless you
 * pass children. It behaves like NumberInput.Increment, sits left of it (right of
 * the text), is named Decrease by default, and is disabled at min. It must be inside
 * NumberInput.Root.
 *
 * @dataAttribute data-disabled Present, with an empty value, when the stepper cannot step: at the bound, or while the input is disabled or read-only.
 */
export const NumberInputDecrement = forwardRef<HTMLButtonElement, NumberInputStepperProps>(
  function NumberInputDecrement({ className, children, asChild, ...rest }, ref) {
    return (
      <CoreNumberInputDecrement
        ref={ref}
        {...rest}
        asChild={asChild}
        className={cx(numberInputStepper, numberInputDecrement, className)}
      >
        {asChild ? children : (children ?? <MinusGlyph />)}
      </CoreNumberInputDecrement>
    );
  },
);

// The compound namespace, so the parts read as NumberInput.Root, NumberInput.Input,
// NumberInput.Increment and NumberInput.Decrement. A plain object, not a component, and
// deliberately a line comment so the props-table generator gives it no entry.
export const NumberInput = {
  Root: NumberInputRoot,
  Input: NumberInputInput,
  Increment: NumberInputIncrement,
  Decrement: NumberInputDecrement,
};
