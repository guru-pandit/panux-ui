import {
  CheckboxControl as CoreCheckboxControl,
  CheckboxGroup as CoreCheckboxGroup,
  CheckboxIndicator as CoreCheckboxIndicator,
  CheckboxInput as CoreCheckboxInput,
  CheckboxLabel as CoreCheckboxLabel,
  CheckboxRoot as CoreCheckboxRoot,
  type CheckboxInputProps as CoreCheckboxInputProps,
} from '@panux-ui/core/checkbox';
import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { cx } from '../styles/cx';
import { ToggleCheckGlyph, ToggleDashGlyph } from '../styles/toggleGlyphs';
import {
  checkboxControl,
  checkboxGroup,
  checkboxIndicator,
  checkboxInput,
  checkboxLabel,
  checkboxRecipe,
} from './Checkbox.css';

export type CheckboxRootProps = Omit<
  ComponentPropsWithoutRef<'span'>,
  'defaultChecked' | 'onChange'
> & {
  /**
   * The displayed state, which makes the checkbox controlled: true, false or
   * 'indeterminate' (the mixed state of a parent whose children differ). Inside
   * a Checkbox.Group the group owns the state and this prop is ignored. It is
   * named checked, not value, because value is the string the native input
   * submits with the form.
   */
  checked?: boolean | 'indeterminate';
  /** The starting state of an uncontrolled checkbox, which a form reset returns to. */
  defaultChecked?: boolean | 'indeterminate';
  /**
   * Called with the new state after the user changes it, always a boolean: a
   * click on an indeterminate checkbox checks it, and 'indeterminate' is never
   * reported. It is not called for a form reset or a prop change.
   */
  onCheckedChange?: (checked: boolean) => void;
  /** The name the input submits under. An item of a Checkbox.Group uses the group's. */
  name?: string;
  /** The string the input submits when checked, and the identity of an item in a Checkbox.Group (default 'on', the native default). */
  value?: string;
  /** Disables the input. A disabled Field, Fieldset or Checkbox.Group disables it too. */
  disabled?: boolean;
  /** Makes the input required (a native required, so an unchecked box blocks a native submit). A read-only checkbox is never required. */
  required?: boolean;
  /** Blocks changes by click and Space and sets aria-readonly; the box stays focusable and submits its value. */
  readOnly?: boolean;
  /** Marks the checkbox invalid on its own, combined with the surrounding Field's state. */
  invalid?: boolean;
  /**
   * How the unchecked box is filled. Solid fills it with the subtle surface
   * color; outline leaves it transparent. A checked or indeterminate box is
   * the colorScheme fill in both.
   * @default 'solid'
   */
  variant?: 'solid' | 'outline';
  /**
   * The box edge, the gap to the label and the label type size. The box grows
   * and shrinks with the density but never falls under 12px, and the hit area
   * keeps the minimum target size.
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg';
  /**
   * Corner radius of the box, read from the radius tokens.
   * @default 'sm'
   */
  radius?: 'none' | 'sm' | 'md' | 'lg' | 'full';
  /**
   * The color of the checked fill, of the hover edge and of the focus ring.
   * An invalid checkbox is always the danger color whatever the scheme. For a
   * custom color set the --panux-checkbox-accent variable, which moves all
   * three together.
   * @default 'accent'
   */
  colorScheme?: 'accent' | 'neutral' | 'danger' | 'success' | 'warning';
  /** Render the single child element in place of the span, merging this component's props and ref onto it. */
  asChild?: boolean;
};

export type CheckboxInputProps = CoreCheckboxInputProps;

export type CheckboxControlProps = ComponentPropsWithoutRef<'span'> & {
  /** Render the single child element in place of the span. */
  asChild?: boolean;
};

export type CheckboxIndicatorProps = ComponentPropsWithoutRef<'span'> & {
  /** Render the single child element in place of the span; the child then owns the glyph. */
  asChild?: boolean;
};

export type CheckboxLabelProps = ComponentPropsWithoutRef<'label'> & {
  /** Render the single child element in place of the label. A child that is not a native label does not name the input through for. */
  asChild?: boolean;
};

export type CheckboxGroupProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'defaultValue' | 'onChange'
> & {
  /** The values of the checked items, which makes the group controlled. */
  value?: string[];
  /** The values checked at the start of an uncontrolled group, which a form reset returns to. */
  defaultValue?: string[];
  /** Called with the new array of checked values after the user checks or unchecks an item (never for a form reset or a prop change). */
  onValueChange?: (value: string[]) => void;
  /** The name every item input submits under. */
  name?: string;
  /** Disables every item. A disabled Field or Fieldset disables the group too. */
  disabled?: boolean;
  /** Blocks changes to every item by click and Space. */
  readOnly?: boolean;
  /** Marks the group invalid on its own, combined with the surrounding Field's state. */
  invalid?: boolean;
  /**
   * The direction the items are laid out in. Vertical stacks them in a column,
   * horizontal lays them in a wrapping row. Every item is its own tab stop, as
   * native checkboxes are: there is no roving focus.
   * @default 'vertical'
   */
  orientation?: 'horizontal' | 'vertical';
  /** Render the single child element in place of the div. */
  asChild?: boolean;
};

/**
 * Owns the state of one checkbox: a span that holds the parts, built on the
 * headless checkbox from @panux-ui/core. It must contain one Checkbox.Input, the
 * native input, otherwise development throws. The state is checked,
 * defaultChecked and onCheckedChange, controlled or uncontrolled, and an
 * uncontrolled checkbox returns to its default when its form resets. It is
 * tri-state: checked may be 'indeterminate', and a click then checks it; an
 * indeterminate checkbox submits as unchecked, like the browser's own.
 *
 * It is server-safe: it renders the headless parts and adds only a class, so
 * the unchecked and checked markup is in the server HTML. Compose it as
 * Checkbox.Root with Checkbox.Input, Checkbox.Control holding a
 * Checkbox.Indicator, and Checkbox.Label. A native input laid over the whole
 * root makes the label and the box one hit area that is never under the minimum
 * target size. Inside a Field it takes its description, error and validation
 * from the Field; use Checkbox.Label or Field.Label, not both. Inside a
 * Checkbox.Group the group owns the state and the name. The component-tier CSS
 * variables are --panux-checkbox-bg, -border-color, -accent, -mark, -size, -gap,
 * -font-size, -radius and -mark-size.
 *
 * @example
 * <Checkbox.Root>
 *   <Checkbox.Input />
 *   <Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>
 *   <Checkbox.Label>Accept the terms</Checkbox.Label>
 * </Checkbox.Root>
 *
 * @dataAttribute data-checked Present, with an empty value, on every part while the checkbox is checked.
 * @dataAttribute data-indeterminate Present, with an empty value, on every part while the checkbox is indeterminate.
 * @dataAttribute data-invalid Present, with an empty value, when the checkbox is invalid, from its own invalid prop or from the surrounding Field.
 * @dataAttribute data-validating Present, with an empty value, while an asynchronous validator of the surrounding Field is running.
 * @dataAttribute data-required Present, with an empty value, when the checkbox is required.
 * @dataAttribute data-disabled Present, with an empty value, when the checkbox is disabled, from its own prop, the group, the Field or a disabled Fieldset.
 * @dataAttribute data-readonly Present, with an empty value, when the checkbox is read-only.
 * @keyboard Tab => Moves focus to the checkbox (native browser behavior).
 * @keyboard Space => Toggles the checkbox; an indeterminate checkbox becomes checked.
 * @keyboard Shift+Tab => Moves focus to the previous focusable element (native browser behavior).
 */
export const CheckboxRoot = forwardRef<HTMLSpanElement, CheckboxRootProps>(function CheckboxRoot(
  { variant, size, radius, colorScheme, className, ...rest },
  ref,
) {
  return (
    <CoreCheckboxRoot
      ref={ref}
      {...rest}
      className={cx(checkboxRecipe({ variant, size, radius, colorScheme }), className)}
    />
  );
});

/**
 * The native checkbox input: the element that is focused, toggled by the keyboard
 * and submitted with the form. It must be inside Checkbox.Root. It is laid over
 * the whole root at zero opacity, never removed, so the label click, the box and
 * assistive technology all reach the real input. Its state attributes and ids
 * are the component's; its id is honoured and the label follows it.
 */
export const CheckboxInput = forwardRef<HTMLInputElement, CheckboxInputProps>(
  function CheckboxInput({ className, ...rest }, ref) {
    return <CoreCheckboxInput ref={ref} {...rest} className={cx(checkboxInput, className)} />;
  },
);

/**
 * The visible box, an aria-hidden span drawn from the state data attributes. It
 * holds the Checkbox.Indicator and must be inside Checkbox.Root.
 */
export const CheckboxControl = forwardRef<HTMLSpanElement, CheckboxControlProps>(
  function CheckboxControl({ className, ...rest }, ref) {
    return <CoreCheckboxControl ref={ref} {...rest} className={cx(checkboxControl, className)} />;
  },
);

/**
 * The mark inside the box, an aria-hidden span that draws the check, or the
 * dash while the checkbox is indeterminate, from a private 45 degree glyph.
 * Both glyphs are rendered and CSS chooses from data-indeterminate, so the
 * server HTML is already right. It has no icon slot and takes no children of its
 * own unless asChild is set. It must be inside Checkbox.Root.
 */
export const CheckboxIndicator = forwardRef<HTMLSpanElement, CheckboxIndicatorProps>(
  function CheckboxIndicator({ asChild, children, className, ...rest }, ref) {
    return (
      <CoreCheckboxIndicator
        ref={ref}
        {...rest}
        asChild={asChild}
        className={cx(checkboxIndicator, className)}
      >
        {asChild ? (
          children
        ) : (
          <>
            <ToggleCheckGlyph />
            <ToggleDashGlyph />
          </>
        )}
      </CoreCheckboxIndicator>
    );
  },
);

/**
 * The visible name of the checkbox, a label tied to the input through for, so a
 * click on the text toggles the box and the input is named from the first byte of
 * HTML. A link or button inside it keeps its own click. It must be inside
 * Checkbox.Root. Use it or Field.Label, not both: the second names the input
 * twice and development warns.
 */
export const CheckboxLabel = forwardRef<HTMLLabelElement, CheckboxLabelProps>(
  function CheckboxLabel({ className, ...rest }, ref) {
    return <CoreCheckboxLabel ref={ref} {...rest} className={cx(checkboxLabel, className)} />;
  },
);

/**
 * A set of related checkboxes that share one array of checked values and one
 * name, a div with role group. Its Checkbox.Root items each need a distinct value
 * and read their state from the group. The state is value, defaultValue and
 * onValueChange, controlled or uncontrolled, and an uncontrolled group returns
 * to its default when its form resets.
 *
 * Inside a Field the group, not its items, is the Field's control: it is named by
 * the Field's label through aria-labelledby, the validator receives the first
 * checked value and every checked value, and a change validates at once. A
 * group with no enabled item is not validated. A set of checkboxes has no native
 * at-least-one rule: enforce it with a validator that reads the values.
 *
 * @dataAttribute data-orientation Always present: vertical or horizontal.
 * @dataAttribute data-invalid Present, with an empty value, when the group is invalid, from its own invalid prop or from the surrounding Field.
 * @dataAttribute data-validating Present, with an empty value, while an asynchronous validator of the surrounding Field is running.
 * @dataAttribute data-required Present, with an empty value, when the group is required.
 * @dataAttribute data-disabled Present, with an empty value, when the group is disabled.
 * @dataAttribute data-readonly Present, with an empty value, when the group is read-only.
 */
export const CheckboxGroup = forwardRef<HTMLDivElement, CheckboxGroupProps>(function CheckboxGroup(
  { className, ...rest },
  ref,
) {
  return <CoreCheckboxGroup ref={ref} {...rest} className={cx(checkboxGroup, className)} />;
});

// The compound namespace, so the parts read as Checkbox.Root, Checkbox.Input,
// Checkbox.Control, Checkbox.Indicator, Checkbox.Label and Checkbox.Group. A plain object, not a
// component, and deliberately a line comment so the props-table generator gives it no entry.
export const Checkbox = {
  Root: CheckboxRoot,
  Input: CheckboxInput,
  Control: CheckboxControl,
  Indicator: CheckboxIndicator,
  Label: CheckboxLabel,
  Group: CheckboxGroup,
};
