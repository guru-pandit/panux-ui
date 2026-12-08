import {
  SwitchControl as CoreSwitchControl,
  SwitchInput as CoreSwitchInput,
  SwitchLabel as CoreSwitchLabel,
  SwitchRoot as CoreSwitchRoot,
  SwitchThumb as CoreSwitchThumb,
  type SwitchInputProps as CoreSwitchInputProps,
} from '@panux-ui/core/switch';
import { forwardRef, type ChangeEvent, type ComponentPropsWithoutRef } from 'react';
import { cx } from '../styles/cx';
import { ToggleCheckGlyph } from '../styles/toggleGlyphs';
import { switchControl, switchInput, switchLabel, switchRecipe, switchThumb } from './Switch.css';

export type SwitchRootProps = Omit<
  ComponentPropsWithoutRef<'span'>,
  'defaultChecked' | 'onChange'
> & {
  /**
   * Whether the switch is on, which makes it controlled. It is named checked,
   * not value, because value is the string the native input submits with the form.
   */
  checked?: boolean;
  /** The starting state of an uncontrolled switch, which a form reset returns to. */
  defaultChecked?: boolean;
  /** Called with the new state after the user flips the switch, and with the previous one when an onAction rejects and the flip is reverted. Not called for a form reset or a prop change. */
  onCheckedChange?: (checked: boolean) => void;
  /**
   * Saves the new setting, called with the new state and the change event after
   * onCheckedChange. A flip is optimistic: the switch shows the new value at
   * once. While the returned promise is pending further clicks are ignored and
   * focus stays; a resolution moves the lifecycle to success, a rejection or a
   * throw to error and reverts the switch to the previous value. A handler that
   * returns synchronously leaves the state at idle. Without onAction the switch
   * has no lifecycle and stays idle.
   */
  onAction?: (
    checked: boolean,
    event: ChangeEvent<HTMLInputElement>,
  ) => void | PromiseLike<unknown>;
  /**
   * The displayed lifecycle state, which makes it controlled: idle, pending,
   * success or error. With it set, data-state follows the prop and the
   * transitions onAction causes are reported through onStateChange. There is no
   * defaultState.
   */
  state?: 'idle' | 'pending' | 'success' | 'error';
  /** Called with each state the lifecycle moves to, in both modes. Not called when you change state yourself. */
  onStateChange?: (state: 'idle' | 'pending' | 'success' | 'error') => void;
  /**
   * Milliseconds after entering success or error before returning to idle. Only
   * a finite number from just above 0 up to 2147483647 schedules a reset; 0, a
   * negative number, NaN and Infinity keep the state until the next flip.
   * @default 2000
   */
  resetAfter?: number;
  /** Screen-reader message announced politely when the state becomes pending. No message when omitted or empty; there is no built-in text. */
  pendingLabel?: string;
  /** Screen-reader message announced politely when the state becomes success. No message when omitted or empty. */
  successLabel?: string;
  /** Screen-reader message announced politely when the state becomes error. No message when omitted or empty. */
  errorLabel?: string;
  /** The name the input submits under. */
  name?: string;
  /** The string the input submits when on (default 'on', the native default). */
  value?: string;
  /** Disables the input. A disabled Field or Fieldset disables it too. */
  disabled?: boolean;
  /** Makes the input required (a native required, so an off switch blocks a native submit). A read-only switch is never required. */
  required?: boolean;
  /** Blocks changes by click and Space and sets aria-readonly; the switch stays focusable and submits its value. */
  readOnly?: boolean;
  /** Marks the switch invalid on its own, combined with the surrounding Field's state. */
  invalid?: boolean;
  /**
   * The track height, the gap to the label and the label type size. The track
   * grows and shrinks with the density but never falls under 12px, and the hit
   * area keeps the minimum target size.
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg';
  /**
   * Corner radius of the track, read from the radius tokens; the thumb takes half
   * of it. The default is a rounded rectangle, not a pill: full gives the pill.
   * @default 'md'
   */
  radius?: 'none' | 'sm' | 'md' | 'lg' | 'full';
  /**
   * The color of the on track, of the hover edge and of the focus ring. An
   * invalid switch is always the danger color whatever the scheme. For a custom
   * color set the --panux-switch-accent variable, which moves all three together.
   * @default 'accent'
   */
  colorScheme?: 'accent' | 'neutral' | 'danger' | 'success' | 'warning';
  /** Render the single child element in place of the span, merging this component's props and ref onto it. */
  asChild?: boolean;
};

export type SwitchInputProps = CoreSwitchInputProps;

export type SwitchControlProps = ComponentPropsWithoutRef<'span'> & {
  /** Render the single child element in place of the span. */
  asChild?: boolean;
};

export type SwitchThumbProps = ComponentPropsWithoutRef<'span'> & {
  /** Render the single child element in place of the span; the child then owns the glyph. */
  asChild?: boolean;
};

export type SwitchLabelProps = ComponentPropsWithoutRef<'label'> & {
  /** Render the single child element in place of the label. A child that is not a native label does not name the input through for. */
  asChild?: boolean;
};

/**
 * Owns the state of one switch: an on/off setting that takes effect when it is
 * flipped, a span that holds the parts, built on the headless switch from
 * @panux-ui/core. It must contain one Switch.Input, the native input with
 * role switch, otherwise development throws. The state is checked,
 * defaultChecked and onCheckedChange, controlled or uncontrolled, and an
 * uncontrolled switch returns to its default when its form resets.
 *
 * onAction gives it the lifecycle of an action button: data-state on every part
 * is idle, pending, success or error, the flip is optimistic, a click while
 * pending is ignored, and a rejected action reverts the switch. It says nothing
 * by itself: pendingLabel, successLabel and errorLabel are announced politely
 * when the state changes to them, and there is no built-in text. A pending
 * thumb is dimmed and, unless the user prefers reduced motion, pulses; a
 * success shows a check on the thumb for resetAfter milliseconds; an error
 * shows the thicker danger edge.
 *
 * It is server-safe: it renders the headless parts and adds only a class, so
 * the off and on markup is in the server HTML. Compose it as Switch.Root with
 * Switch.Input, Switch.Control holding a Switch.Thumb, and Switch.Label. A
 * native input laid over the whole root makes the label and the track one hit
 * area that is never under the minimum target size. The track is a rounded
 * rectangle with a square-ish thumb, and the thumb travels along the inline
 * axis, so it mirrors in right-to-left. Inside a Field it takes its description,
 * error and validation from the Field; use Switch.Label or Field.Label, not
 * both. The component-tier CSS variables are --panux-switch-bg, -border-color,
 * -accent, -thumb, -size, -width, -gap, -font-size and -radius.
 *
 * @example
 * <Switch.Root onAction={save} successLabel="Saved">
 *   <Switch.Input />
 *   <Switch.Control><Switch.Thumb /></Switch.Control>
 *   <Switch.Label>Email alerts</Switch.Label>
 * </Switch.Root>
 *
 * @dataAttribute data-state idle|pending|success|error Always present: the action lifecycle.
 * @dataAttribute data-checked Present, with an empty value, on every part while the switch is on.
 * @dataAttribute data-invalid Present, with an empty value, when the switch is invalid, from its own invalid prop or from the surrounding Field.
 * @dataAttribute data-validating Present, with an empty value, while an asynchronous validator of the surrounding Field is running.
 * @dataAttribute data-required Present, with an empty value, when the switch is required.
 * @dataAttribute data-disabled Present, with an empty value, when the switch is disabled, from its own prop, the Field or a disabled Fieldset.
 * @dataAttribute data-readonly Present, with an empty value, when the switch is read-only.
 * @keyboard Tab => Moves focus to the switch (native browser behavior).
 * @keyboard Space => Flips the switch.
 * @keyboard Shift+Tab => Moves focus to the previous focusable element (native browser behavior).
 */
export const SwitchRoot = forwardRef<HTMLSpanElement, SwitchRootProps>(function SwitchRoot(
  { size, radius, colorScheme, className, ...rest },
  ref,
) {
  return (
    <CoreSwitchRoot
      ref={ref}
      {...rest}
      className={cx(switchRecipe({ size, radius, colorScheme }), className)}
    />
  );
});

/**
 * The native switch input, an input of type checkbox with role switch: the
 * element that is focused, flipped by the keyboard and submitted with the form.
 * It must be inside Switch.Root. It is laid over the whole root at zero
 * opacity, never removed, so the label click, the track and assistive
 * technology all reach the real input. Its state attributes and ids are the
 * component's; its id is honoured and the label follows it.
 */
export const SwitchInput = forwardRef<HTMLInputElement, SwitchInputProps>(function SwitchInput(
  { className, ...rest },
  ref,
) {
  return <CoreSwitchInput ref={ref} {...rest} className={cx(switchInput, className)} />;
});

/**
 * The visible track, an aria-hidden span drawn from the state data attributes.
 * It holds the Switch.Thumb and must be inside Switch.Root.
 */
export const SwitchControl = forwardRef<HTMLSpanElement, SwitchControlProps>(function SwitchControl(
  { className, ...rest },
  ref,
) {
  return <CoreSwitchControl ref={ref} {...rest} className={cx(switchControl, className)} />;
});

/**
 * The knob that slides along the track, an aria-hidden span. It is square-ish and
 * holds a private check glyph that shows only while the state is success. It has no
 * icon slot and takes no children of its own unless asChild is set. It must be
 * inside Switch.Root.
 */
export const SwitchThumb = forwardRef<HTMLSpanElement, SwitchThumbProps>(function SwitchThumb(
  { asChild, children, className, ...rest },
  ref,
) {
  return (
    <CoreSwitchThumb ref={ref} {...rest} asChild={asChild} className={cx(switchThumb, className)}>
      {asChild ? children : <ToggleCheckGlyph />}
    </CoreSwitchThumb>
  );
});

/**
 * The visible name of the switch, a label tied to the input through for, so a click
 * on the text flips it and the input is named from the first byte of HTML. A link
 * or button inside it keeps its own click. It must be inside Switch.Root. Use it or
 * Field.Label, not both: the second names the input twice and development warns.
 */
export const SwitchLabel = forwardRef<HTMLLabelElement, SwitchLabelProps>(function SwitchLabel(
  { className, ...rest },
  ref,
) {
  return <CoreSwitchLabel ref={ref} {...rest} className={cx(switchLabel, className)} />;
});

// The compound namespace, so the parts read as Switch.Root, Switch.Input, Switch.Control,
// Switch.Thumb and Switch.Label. A plain object, not a component, and deliberately a line comment
// so the props-table generator gives it no entry.
export const Switch = {
  Root: SwitchRoot,
  Input: SwitchInput,
  Control: SwitchControl,
  Thumb: SwitchThumb,
  Label: SwitchLabel,
};
