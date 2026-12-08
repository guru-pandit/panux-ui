import {
  RadioControl as CoreRadioControl,
  RadioGroup as CoreRadioGroup,
  RadioIndicator as CoreRadioIndicator,
  RadioInput as CoreRadioInput,
  RadioItem as CoreRadioItem,
  RadioLabel as CoreRadioLabel,
  type RadioInputProps as CoreRadioInputProps,
} from '@panux-ui/core/radio-group';
import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { cx } from '../styles/cx';
import { ToggleDotGlyph } from '../styles/toggleGlyphs';
import {
  radioControl,
  radioGroup,
  radioIndicator,
  radioInput,
  radioLabel,
  radioRecipe,
} from './Radio.css';

export type RadioGroupProps = Omit<ComponentPropsWithoutRef<'div'>, 'defaultValue' | 'onChange'> & {
  /** The selected value, which makes the group controlled. The empty string means no radio is selected. */
  value?: string;
  /** The value selected at the start of an uncontrolled group (none when omitted), which a form reset returns to. */
  defaultValue?: string;
  /** Called with the new value after the user selects a radio (never for a form reset or a prop change). */
  onValueChange?: (value: string) => void;
  /**
   * The name every radio shares, and the key the form submits. Without one a
   * generated name groups the radios but the value reaches the form under a name
   * nobody chose: inside a form development warns.
   */
  name?: string;
  /** Disables every radio. A disabled Field or Fieldset disables the group too. */
  disabled?: boolean;
  /** Makes the group required: a native required on every radio, so a native submit is blocked until one is selected. A read-only group is never required. */
  required?: boolean;
  /** Blocks changes by click and keyboard and sets aria-readonly on the group. */
  readOnly?: boolean;
  /** Marks the group invalid on its own, combined with the surrounding Field's state. */
  invalid?: boolean;
  /**
   * The direction the radios are laid out in. Vertical stacks them in a column,
   * horizontal lays them in a wrapping row. The arrow keys follow the browser's
   * native radio navigation in both.
   * @default 'vertical'
   */
  orientation?: 'horizontal' | 'vertical';
  /** Render the single child element in place of the div. */
  asChild?: boolean;
};

export type RadioItemProps = ComponentPropsWithoutRef<'span'> & {
  /** The value this radio selects, and the string it submits when selected. Required, and unique within the group. */
  value: string;
  /** Disables this radio. A disabled group disables it too. */
  disabled?: boolean;
  /** Marks this radio invalid on its own, combined with the group's state. */
  invalid?: boolean;
  /**
   * How the unselected ring is filled. Solid fills it with the subtle surface
   * color; outline leaves it transparent. A selected radio is the same ring with
   * the colorScheme dot in both.
   * @default 'outline'
   */
  variant?: 'solid' | 'outline';
  /**
   * The ring edge, the gap to the label and the label type size. The ring grows
   * and shrinks with the density but never falls under 12px, and the hit area
   * keeps the minimum target size.
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg';
  /**
   * The color of the selected edge and dot, of the hover edge and of the focus
   * ring. An invalid radio is always the danger color whatever the scheme. For a
   * custom color set the --panux-radio-accent variable, which moves all of them
   * together.
   * @default 'accent'
   */
  colorScheme?: 'accent' | 'neutral' | 'danger' | 'success' | 'warning';
  /** Render the single child element in place of the span, merging this component's props and ref onto it. */
  asChild?: boolean;
};

export type RadioInputProps = CoreRadioInputProps;

export type RadioControlProps = ComponentPropsWithoutRef<'span'> & {
  /** Render the single child element in place of the span. */
  asChild?: boolean;
};

export type RadioIndicatorProps = ComponentPropsWithoutRef<'span'> & {
  /** Render the single child element in place of the span; the child then owns the dot. */
  asChild?: boolean;
};

export type RadioLabelProps = ComponentPropsWithoutRef<'label'> & {
  /** Render the single child element in place of the label. A child that is not a native label does not name the input through for. */
  asChild?: boolean;
};

/**
 * A set of radios that share one selected value and one name, a div with role
 * radiogroup, built on the headless radio group from @panux-ui/core. Its
 * Radio.Item parts each need a distinct value and read their state from the
 * group. The state is value, defaultValue and onValueChange, controlled or
 * uncontrolled, and an uncontrolled group returns to its default when its form
 * resets. Keyboard behavior is the browser's native one for radios with a shared
 * name: the group is one tab stop and the arrow keys move and select.
 *
 * Inside a Field the group, not its items, is the Field's control: it is named
 * by the Field's label through aria-labelledby, described by the Field's
 * description and error, and the validator receives the selected value (empty
 * when none). A change validates at once. Compose it as Radio.Group holding one
 * Radio.Item per choice, each with Radio.Input, a Radio.Control holding a
 * Radio.Indicator, and a Radio.Label. It is server-safe and carries no
 * client directive. The component-tier CSS variables, set on a Radio.Item, are
 * --panux-radio-bg, -border-color, -accent, -mark, -size, -gap, -font-size and
 * -mark-size.
 *
 * @example
 * <Radio.Group name="plan" defaultValue="free" aria-label="Plan">
 *   <Radio.Item value="free">
 *     <Radio.Input />
 *     <Radio.Control><Radio.Indicator /></Radio.Control>
 *     <Radio.Label>Free</Radio.Label>
 *   </Radio.Item>
 * </Radio.Group>
 *
 * @dataAttribute data-orientation Always present: vertical or horizontal.
 * @dataAttribute data-invalid Present, with an empty value, when the group is invalid, from its own invalid prop or from the surrounding Field.
 * @dataAttribute data-validating Present, with an empty value, while an asynchronous validator of the surrounding Field is running.
 * @dataAttribute data-required Present, with an empty value, when the group is required.
 * @dataAttribute data-disabled Present, with an empty value, when the group is disabled.
 * @dataAttribute data-readonly Present, with an empty value, when the group is read-only.
 * @keyboard Tab => Moves focus into the group, to the selected radio or the first one.
 * @keyboard ArrowDown => Selects and focuses the next radio (native browser behavior).
 * @keyboard ArrowUp => Selects and focuses the previous radio (native browser behavior).
 * @keyboard ArrowRight => Selects and focuses the next radio (native browser behavior).
 * @keyboard ArrowLeft => Selects and focuses the previous radio (native browser behavior).
 * @keyboard Space => Selects the focused radio.
 * @keyboard Shift+Tab => Moves focus out of the group to the previous focusable element (native browser behavior).
 */
export const RadioGroup = forwardRef<HTMLDivElement, RadioGroupProps>(function RadioGroup(
  { className, ...rest },
  ref,
) {
  return <CoreRadioGroup ref={ref} {...rest} className={cx(radioGroup, className)} />;
});

/**
 * One radio of a group: a span that holds the parts, with the recipe class. It
 * must be inside Radio.Group, otherwise it throws, and it must contain one
 * Radio.Input, the native input, otherwise development throws. A native input laid
 * over the whole item makes the label and the ring one hit area that is never
 * under the minimum target size.
 *
 * @dataAttribute data-checked Present, with an empty value, on every part while the radio is selected.
 * @dataAttribute data-invalid Present, with an empty value, when the radio is invalid, from its own prop or the group.
 * @dataAttribute data-validating Present, with an empty value, while an asynchronous validator of the surrounding Field is running.
 * @dataAttribute data-required Present, with an empty value, when the group is required.
 * @dataAttribute data-disabled Present, with an empty value, when the radio is disabled, from its own prop, the group, the Field or a disabled Fieldset.
 * @dataAttribute data-readonly Present, with an empty value, when the group is read-only.
 */
export const RadioItem = forwardRef<HTMLSpanElement, RadioItemProps>(function RadioItem(
  { variant, size, colorScheme, className, ...rest },
  ref,
) {
  return (
    <CoreRadioItem
      ref={ref}
      {...rest}
      className={cx(radioRecipe({ variant, size, colorScheme }), className)}
    />
  );
});

/**
 * The native radio input: the element that is focused, selected by the arrow
 * keys and submitted with the form under the group's name. It must be inside
 * Radio.Item. It is laid over the whole item at zero opacity, never removed, so the
 * label click, the ring and assistive technology all reach the real input. Its
 * state attributes and ids are the component's; its id is honoured and the label
 * follows it.
 */
export const RadioInput = forwardRef<HTMLInputElement, RadioInputProps>(function RadioInput(
  { className, ...rest },
  ref,
) {
  return <CoreRadioInput ref={ref} {...rest} className={cx(radioInput, className)} />;
});

/**
 * The visible ring, an aria-hidden span drawn from the state data attributes. It
 * holds the Radio.Indicator and must be inside Radio.Item.
 */
export const RadioControl = forwardRef<HTMLSpanElement, RadioControlProps>(function RadioControl(
  { className, ...rest },
  ref,
) {
  return <CoreRadioControl ref={ref} {...rest} className={cx(radioControl, className)} />;
});

/**
 * The dot inside the ring, an aria-hidden span that draws a private disc about
 * 37 percent of the ring's edge, in the scheme color, shown only while the radio is
 * selected. It has no icon slot and takes no children of its own unless asChild
 * is set. It must be inside Radio.Item.
 */
export const RadioIndicator = forwardRef<HTMLSpanElement, RadioIndicatorProps>(
  function RadioIndicator({ asChild, children, className, ...rest }, ref) {
    return (
      <CoreRadioIndicator
        ref={ref}
        {...rest}
        asChild={asChild}
        className={cx(radioIndicator, className)}
      >
        {asChild ? children : <ToggleDotGlyph />}
      </CoreRadioIndicator>
    );
  },
);

/**
 * The visible name of one radio, a label tied to the input through for, so a click
 * on the text selects the radio and the input is named from the first byte of HTML.
 * A link or button inside it keeps its own click. It must be inside Radio.Item. The
 * group is named by Field.Label or an aria-label, each radio by this part.
 */
export const RadioLabel = forwardRef<HTMLLabelElement, RadioLabelProps>(function RadioLabel(
  { className, ...rest },
  ref,
) {
  return <CoreRadioLabel ref={ref} {...rest} className={cx(radioLabel, className)} />;
});

// The compound namespace, so the parts read as Radio.Group, Radio.Item, Radio.Input,
// Radio.Control, Radio.Indicator and Radio.Label. A plain object, not a component, and
// deliberately a line comment so the props-table generator gives it no entry.
export const Radio = {
  Group: RadioGroup,
  Item: RadioItem,
  Input: RadioInput,
  Control: RadioControl,
  Indicator: RadioIndicator,
  Label: RadioLabel,
};
