'use client';

import {
  createContext,
  forwardRef,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentPropsWithoutRef,
} from 'react';
import { announce } from '../announce/announce';
import { getFieldStateProps } from '../fieldState/fieldState';
import { useFieldContext } from '../Field/Field';
import { Slot } from '../Slot/Slot';
import { useAction, type ActionState } from '../useAction/useAction';
import { useControllableState } from '../useControllableState/useControllableState';
import {
  useInputRegistry,
  useRequiredContext,
  useControlFlags,
} from '../controlShared';
import {
  ToggleInput,
  type ToggleInputProps,
  type ToggleModel,
} from '../Checkbox/toggleInput';

export type { ActionState };

/** The state of a switch, as the parts below the Root read it. */
export interface SwitchContextValue {
  checked: boolean;
  /** The displayed lifecycle state: `idle`, `pending`, `success` or `error`. */
  state: ActionState;
  disabled: boolean;
  required: boolean;
  readOnly: boolean;
  invalid: boolean;
  /** The id of the native input, which the Label's `for` points at. */
  inputId: string;
}

interface SwitchInternalContext extends SwitchContextValue {
  toggle: ToggleModel;
  stateProps: Record<string, string | undefined>;
}

const SwitchContext = createContext<SwitchInternalContext | null>(null);

/** The state of the surrounding `Switch.Root`. It throws outside one, naming `part`. */
export function useSwitchContext(part = 'useSwitchContext'): SwitchContextValue {
  return useRequiredContext(SwitchContext, part, 'Switch.Root');
}

/** The message for a displayed state. A `switch`, never an object lookup: an unknown state such as `'constructor'` yields nothing. */
function labelFor(
  state: ActionState,
  labels: { pendingLabel?: string; successLabel?: string; errorLabel?: string },
): string | undefined {
  switch (state) {
    case 'pending':
      return labels.pendingLabel;
    case 'success':
      return labels.successLabel;
    case 'error':
      return labels.errorLabel;
    default:
      return undefined;
  }
}

export interface SwitchRootProps extends Omit<
  ComponentPropsWithoutRef<'span'>,
  'defaultChecked' | 'onChange'
> {
  /**
   * Whether the switch is on, which makes it controlled. It is named
   * `checked`, not `value`, because `value` is the string the native input
   * submits with the form.
   */
  checked?: boolean;
  /** The starting state of an uncontrolled switch, which a form reset returns to. */
  defaultChecked?: boolean;
  /** Called with the new state after the user flips the switch, and with the previous one when an `onAction` rejects and the flip is reverted. Not called for a form reset or a prop change. */
  onCheckedChange?: (checked: boolean) => void;
  /**
   * Saves the new setting, called with the new state and the change event
   * after `onCheckedChange`. A flip is optimistic: the switch shows the new
   * value at once. While the returned promise is pending further clicks are
   * ignored (`preventDefault`, never the native `disabled`, so focus stays); a
   * resolution moves the lifecycle to `success`, a rejection or a throw to
   * `error` and reverts the switch to the previous value (through
   * `onCheckedChange` with that value, so a controlled parent follows). A
   * handler that returns synchronously leaves the state at `idle`. Without
   * `onAction` the switch has no lifecycle and stays `idle`.
   */
  onAction?: (
    checked: boolean,
    event: ChangeEvent<HTMLInputElement>,
  ) => void | PromiseLike<unknown>;
  /**
   * The displayed lifecycle state, which makes it controlled. With it set the
   * displayed state and `data-state` follow the prop; `onAction` still runs and
   * the transitions it causes (and the `resetAfter` return to `idle`) are
   * reported through `onStateChange`. A click while an action is in flight is
   * ignored even if the prop says `idle`. There is no `defaultState`.
   */
  state?: ActionState;
  /** Called with each state the lifecycle moves to, in both modes. Not called when you change `state` yourself. */
  onStateChange?: (state: ActionState) => void;
  /**
   * Milliseconds after entering `success` or `error` before returning to
   * `idle`. Only a finite number from just above `0` up to `2147483647`
   * schedules a reset; `0`, a negative number, `NaN` and `Infinity` keep the
   * state until the next flip.
   * @default 2000
   */
  resetAfter?: number;
  /** Screen-reader message announced politely when the displayed state becomes `pending`. No message when omitted or empty; there is no built-in text. */
  pendingLabel?: string;
  /** Screen-reader message announced politely when the displayed state becomes `success`. No message when omitted or empty. */
  successLabel?: string;
  /** Screen-reader message announced politely when the displayed state becomes `error`. No message when omitted or empty. */
  errorLabel?: string;
  /** The `name` the input submits under. */
  name?: string;
  /** The string the input submits when on (default `'on'`, the native default). */
  value?: string;
  /** Disables the input. A disabled Field or Fieldset disables it too. */
  disabled?: boolean;
  /** Makes the input required (a native `required`, so an off switch blocks a native submit). A read-only switch is never required. */
  required?: boolean;
  /** Blocks changes by click and Space and sets `aria-readonly`. */
  readOnly?: boolean;
  /** Marks the switch invalid on its own, OR-ed with the surrounding Field's state. */
  invalid?: boolean;
  /** Render the single child element in place of the `<span>`, merging this component's props and ref onto it through the shared `Slot`. */
  asChild?: boolean;
}

/**
 * Owns the state of one switch: an on/off setting that takes effect when it is
 * flipped. It renders a `<span>` (or its single child with `asChild`) that holds
 * the parts and must contain one `Switch.Input`, the native input, or
 * development throws. The state is `checked` / `defaultChecked` /
 * `onCheckedChange` through `useControllableState`, and an uncontrolled switch
 * returns to its default when its form resets.
 *
 * `onAction` gives it the action lifecycle of a button (see `ActionButton`):
 * `data-state` on every part is always one of `idle`, `pending`, `success`,
 * `error`; the input carries `aria-busy` while pending; a click while pending
 * is `preventDefault`-ed and does nothing else. It announces nothing by
 * itself: a polite message is spoken through `announce()` only when the
 * displayed state changes to `pending`, `success` or `error` and the matching
 * label is a non-empty string, never on the first render. Every part also
 * carries `data-checked` as a presence attribute and the five Field attributes
 * (`data-invalid`, `data-validating`, `data-required`, `data-disabled`,
 * `data-readonly`), owned by the component. Inside a `Field.Root` the input
 * registers with the Field like any native control.
 *
 * A controlled switch (`checked`) is optimistic too: `onAction` receives the
 * value the user asked for even when the parent ignores `onCheckedChange` and
 * keeps `checked` as it was, so an action can run for a change the parent then
 * refuses. Keep `onAction` and `checked` in step when the parent can reject a
 * change.
 */
export const SwitchRoot = forwardRef<HTMLSpanElement, SwitchRootProps>(function SwitchRoot(
  {
    checked: checkedProp,
    defaultChecked = false,
    onCheckedChange,
    onAction,
    state: stateProp,
    onStateChange,
    resetAfter = 2000,
    pendingLabel,
    successLabel,
    errorLabel,
    name,
    value,
    disabled,
    required,
    readOnly,
    invalid,
    asChild,
    children,
    ...rest
  },
  ref,
) {
  const field = useFieldContext();
  const ownId = useId();
  const [reportedId, setReportedId] = useState<string | undefined>(undefined);
  const flags = useControlFlags({ disabled, required, readOnly, invalid });

  const silent = useRef(false);
  const [checked, setChecked] = useControllableState<boolean>({
    value: checkedProp,
    defaultValue: defaultChecked,
    onChange: (next) => {
      if (!silent.current) onCheckedChange?.(next);
    },
    name: 'Switch',
  });
  const [displayed, setDisplayed] = useControllableState<ActionState>({
    value: stateProp,
    defaultValue: 'idle',
    onChange: onStateChange,
    name: 'Switch.state',
  });

  // The value before the optimistic flip, restored when the action fails.
  const previous = useRef(checked);
  const { run, state: runState } = useAction<[boolean, ChangeEvent<HTMLInputElement>]>(
    (next, event) => onAction?.(next, event) as void | PromiseLike<void>,
    {
      resetAfter,
      onStateChange: (next) => {
        setDisplayed(next);
        if (next === 'error') setChecked(previous.current);
      },
    },
  );

  // Announce when the displayed state changes, never on mount (the ref holds the last state seen, so a double-invoked StrictMode effect stays silent).
  const seen = useRef<ActionState>(displayed);
  useEffect(() => {
    if (seen.current === displayed) return;
    seen.current = displayed;
    const message = labelFor(displayed, { pendingLabel, successLabel, errorLabel });
    if (message) announce(message, { politeness: 'polite' });
  }, [displayed, pendingLabel, successLabel, errorLabel]);

  const registerInput = useInputRegistry(
    'Switch.Root must contain a Switch.Input, the native input',
  );
  const inputId = reportedId ?? (field ? field.ids.control : ownId);
  const pending = displayed === 'pending';
  const stateProps: Record<string, string | undefined> = {
    ...getFieldStateProps(flags),
    'data-checked': checked ? '' : undefined,
    'data-state': displayed,
  };

  const toggle: ToggleModel = {
    type: 'checkbox',
    role: 'switch',
    register: true,
    id: inputId,
    consumerId: undefined,
    name,
    value,
    checked,
    indeterminate: false,
    flags,
    nativeRequired: flags.required && !flags.readOnly,
    stateProps,
    busy: pending,
    // The displayed state can say idle (controlled) while an action is still in flight.
    blocked: pending || runState === 'pending',
    onToggle: (next, event) => {
      previous.current = checked;
      setChecked(next);
      if (onAction) void run(next, event);
    },
    onFormReset:
      checkedProp === undefined
        ? () => {
            silent.current = true;
            setChecked(defaultChecked);
            silent.current = false;
            // A rejection that lands after the reset reverts to the default, not to the value from before the reset.
            previous.current = defaultChecked;
          }
        : undefined,
    registerInput,
    reportId: setReportedId,
  };

  const context: SwitchInternalContext = {
    checked,
    state: displayed,
    disabled: flags.disabled,
    required: flags.required,
    readOnly: flags.readOnly,
    invalid: flags.invalid,
    inputId,
    toggle,
    stateProps,
  };

  const Comp = asChild ? Slot : 'span';
  return (
    <SwitchContext.Provider value={context}>
      <Comp ref={ref} {...rest} {...stateProps}>
        {children}
      </Comp>
    </SwitchContext.Provider>
  );
});

export type SwitchInputProps = Omit<ToggleInputProps, 'toggle'>;

/**
 * The native `<input type="checkbox" role="switch">`: focused, toggled by
 * Space and submitted with the form. It must be rendered inside
 * `Switch.Root`, otherwise it throws. It is visually hidden by the styled
 * layer, never removed, and it carries the state: `checked`, `disabled`,
 * `required`, `aria-busy` while an action is pending, `aria-invalid` while
 * invalid, `aria-readonly` while read-only and the ids that name and describe
 * it. Those, the form attributes, `role` and the data attributes are the
 * component's: a consumer value is replaced. Its `id` is honoured and the
 * Label follows it.
 */
export const SwitchInput = forwardRef<HTMLInputElement, SwitchInputProps>(function SwitchInput(
  { id, ...rest },
  ref,
) {
  const context = useRequiredContext(SwitchContext, 'Switch.Input', 'Switch.Root');
  const consumerId = id || undefined;
  return (
    <ToggleInput
      ref={ref}
      {...rest}
      toggle={{ ...context.toggle, consumerId, id: consumerId ?? context.toggle.id }}
    />
  );
});

export interface SwitchControlProps extends ComponentPropsWithoutRef<'span'> {
  /** Render the single child element in place of the `<span>`. */
  asChild?: boolean;
}

/**
 * The visible track: an `aria-hidden` `<span>` a styled layer draws from
 * `data-checked`, `data-state` and the Field attributes. It must be rendered
 * inside `Switch.Root`, otherwise it throws.
 */
export const SwitchControl = forwardRef<HTMLSpanElement, SwitchControlProps>(function SwitchControl(
  { asChild, ...rest },
  ref,
) {
  const context = useRequiredContext(SwitchContext, 'Switch.Control', 'Switch.Root');
  const Comp = asChild ? Slot : 'span';
  return <Comp ref={ref} {...rest} {...context.stateProps} aria-hidden="true" />;
});

export interface SwitchThumbProps extends ComponentPropsWithoutRef<'span'> {
  /** Render the single child element in place of the `<span>`. */
  asChild?: boolean;
}

/**
 * The knob that slides along the track: an `aria-hidden` `<span>` that is
 * always rendered, styled from `data-checked` and `data-state`, whose children
 * are an optional glyph. It must be rendered inside `Switch.Root`, otherwise it
 * throws.
 */
export const SwitchThumb = forwardRef<HTMLSpanElement, SwitchThumbProps>(function SwitchThumb(
  { asChild, ...rest },
  ref,
) {
  const context = useRequiredContext(SwitchContext, 'Switch.Thumb', 'Switch.Root');
  const Comp = asChild ? Slot : 'span';
  return <Comp ref={ref} {...rest} {...context.stateProps} aria-hidden="true" />;
});

export interface SwitchLabelProps extends ComponentPropsWithoutRef<'label'> {
  /** Render the single child element in place of the `<label>`. A child that is not a native `<label>` does not name the input through `for`. */
  asChild?: boolean;
}

/**
 * The visible name of the switch: a `<label>` whose `for` is the input's id, so
 * a click on the text flips it. It must be rendered inside `Switch.Root`,
 * otherwise it throws. Use it or `Field.Label`, not both: the second names the
 * input twice and development warns (`Toggle:two-labels`). Its `for` and the
 * data attributes are the component's.
 */
export const SwitchLabel = forwardRef<HTMLLabelElement, SwitchLabelProps>(function SwitchLabel(
  { asChild, ...rest },
  ref,
) {
  const context = useRequiredContext(SwitchContext, 'Switch.Label', 'Switch.Root');
  const Comp = asChild ? Slot : 'label';
  return <Comp ref={ref} {...rest} {...context.stateProps} htmlFor={context.inputId} />;
});
