'use client';

import {
  createContext,
  forwardRef,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type FocusEvent,
} from 'react';
import { getFieldStateProps, joinIds } from '../fieldState/fieldState';
import { useFieldCompositeControl } from '../Field/Field';
import { Slot } from '../Slot/Slot';
import { useControllableState } from '../useControllableState/useControllableState';
import { useMergedRefs } from '../useMergedRefs/useMergedRefs';
import { warnOnce } from '../warn/warn';
import {
  mergeItemFlags,
  useFormReset,
  useInputRegistry,
  useRequiredContext,
  useControlFlags,
  type ControlFlags,
} from '../controlShared';
import {
  ToggleInput,
  type ToggleInputProps,
  type ToggleModel,
} from '../Checkbox/toggleInput';

/** The value of the surrounding `RadioGroup`, as its items and a styled layer read it. */
export interface RadioGroupContextValue {
  /** The selected value; the empty string means none. */
  value: string;
  /** The `name` every radio carries: the consumer's, else a generated one. */
  name: string;
  disabled: boolean;
  readOnly: boolean;
  orientation: 'horizontal' | 'vertical';
}

interface RadioGroupInternalContext extends RadioGroupContextValue {
  flags: ControlFlags;
  select(value: string): void;
}

const RadioGroupContext = createContext<RadioGroupInternalContext | null>(null);

/** The state of the surrounding `RadioGroup`. It throws outside one, naming `part`. */
export function useRadioGroupContext(part = 'useRadioGroupContext'): RadioGroupContextValue {
  return useRequiredContext(RadioGroupContext, part, 'RadioGroup');
}

/** The state of one radio item, as the parts below the item read it. */
export interface RadioItemContextValue {
  checked: boolean;
  value: string;
  disabled: boolean;
  required: boolean;
  readOnly: boolean;
  invalid: boolean;
  /** The id of the native input, which the Label's `for` points at. */
  inputId: string;
}

interface RadioItemInternalContext extends RadioItemContextValue {
  toggle: ToggleModel;
  stateProps: Record<string, string | undefined>;
}

const RadioItemContext = createContext<RadioItemInternalContext | null>(null);

/** The state of the surrounding `RadioItem`. It throws outside one, naming `part`. */
export function useRadioItemContext(part = 'useRadioItemContext'): RadioItemContextValue {
  return useRequiredContext(RadioItemContext, part, 'RadioItem');
}

export interface RadioGroupProps extends Omit<
  ComponentPropsWithoutRef<'div'>,
  'defaultValue' | 'onChange'
> {
  /** The selected value, which makes the group controlled. The empty string means no radio is selected. */
  value?: string;
  /** The value selected at the start of an uncontrolled group (none when omitted), which a form reset returns to. */
  defaultValue?: string;
  /** Called with the new value after the user selects a radio (never for a form reset or a prop change). */
  onValueChange?: (value: string) => void;
  /**
   * The `name` every radio shares, and the key the form submits and a Form's
   * `errors` map uses. Without one a stable generated name groups the radios
   * (so arrow keys still move between them) but the value reaches the form
   * under a name nobody chose: inside a `<form>` development warns.
   */
  name?: string;
  /** Disables every radio. A disabled Field or Fieldset disables the group too. */
  disabled?: boolean;
  /** Makes the group required: a native `required` on every radio, so a native submit is blocked until one is selected. A read-only group is never required. */
  required?: boolean;
  /** Blocks changes by click and keyboard and sets `aria-readonly` on the group. */
  readOnly?: boolean;
  /** Marks the group invalid on its own, OR-ed with the surrounding Field's state. */
  invalid?: boolean;
  /**
   * The direction the radios are laid out in, exposed as `data-orientation`
   * for the styled layer. Arrow keys follow the browser's own radio
   * navigation (all four arrows, in reading order; how the browser mirrors them
   * in a right-to-left layout is checked in a real browser, not assumed here);
   * there is no script-driven roving focus and no Home or End.
   * @default 'vertical'
   */
  orientation?: 'horizontal' | 'vertical';
  /** Render the single child element in place of the `<div>`. */
  asChild?: boolean;
}

/**
 * A set of radios that share one selected value and one `name`. It renders a
 * `<div role="radiogroup">` that must contain `RadioItem` parts, each with a
 * `value`. The state is `value` / `defaultValue` / `onValueChange` through
 * `useControllableState`, and an uncontrolled group returns to its default when
 * its form resets. Keyboard behaviour is the browser's native one for radios
 * with a shared name: the group is one tab stop (the selected radio, or the
 * first when none is), and the arrow keys move and select.
 *
 * Inside a `Field.Root` the group, not its items, is the Field's control: it
 * registers through `useFieldCompositeControl`, is named by `aria-labelledby`
 * pointing at the Field's label (present in the server HTML) and described by
 * the Field's description and error, the validator receives the selected value
 * (empty when none), the native validity lives on the first enabled radio (a
 * group with no enabled item is not validated: the validator is not run), a
 * change validates at once even under `validateOn="blur"`, and a Form focuses
 * the selected radio (else the first enabled one) when the group blocks a
 * submit. The group carries the five Field attributes, `data-orientation`,
 * `aria-invalid` while invalid and `aria-readonly` while read-only.
 */
export const RadioGroup = forwardRef<HTMLDivElement, RadioGroupProps>(function RadioGroup(
  {
    value: valueProp,
    defaultValue = '',
    onValueChange,
    name: nameProp,
    disabled,
    required,
    readOnly,
    invalid,
    orientation = 'vertical',
    asChild,
    id,
    onBlur,
    'aria-describedby': describedByProp,
    'aria-labelledby': labelledByProp,
    ...rest
  },
  ref,
) {
  const element = useRef<HTMLDivElement | null>(null);
  const merged = useMergedRefs<HTMLDivElement>(ref, element);
  const flags = useControlFlags({ disabled, required, readOnly, invalid });
  const generatedName = useId();
  const name = nameProp ?? generatedName;

  const silent = useRef(false);
  const [value, setValue] = useControllableState<string>({
    value: valueProp,
    defaultValue,
    onChange: (next) => {
      if (!silent.current) onValueChange?.(next);
    },
    name: 'RadioGroup',
  });

  const inputs = () =>
    Array.from(element.current?.querySelectorAll<HTMLInputElement>('input[type="radio"]') ?? []);
  const enabled = () => inputs().filter((input) => !input.disabled);

  const composite = useFieldCompositeControl({
    elementRef: element,
    id,
    labelMode: 'labelledby',
    value: () => inputs().find((input) => input.checked)?.value ?? '',
    validityTarget: () => enabled()[0] ?? null,
    focus: () => {
      const items = enabled();
      (items.find((input) => input.checked) ?? items[0])?.focus();
    },
    name: () => nameProp,
    readOnly: () => flags.readOnly,
  });

  useFormReset(
    () => enabled()[0] ?? inputs()[0] ?? null,
    valueProp === undefined
      ? () => {
          silent.current = true;
          setValue(defaultValue);
          silent.current = false;
        }
      : undefined,
    // Nothing to write back here: every radio restores its own DOM state after a reset.
    () => undefined,
  );

  // Two items with one value are both shown checked when that value is selected.
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    const values = inputs().map((input) => input.value);
    if (values.some((entry, index) => values.indexOf(entry) !== index)) {
      warnOnce(
        'RadioGroup:duplicate-value',
        'Two items of a RadioGroup have the same value, so selecting one shows both as checked. Give every RadioItem a distinct `value`.',
      );
    }
  });

  // A radio group with no `name` inside a form submits nothing under a name the author chose.
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || nameProp) return;
    const first = inputs()[0];
    if (first?.form ?? element.current?.closest('form')) {
      warnOnce(
        'RadioGroup:no-name',
        "A RadioGroup inside a <form> has no `name`, so its value is submitted under a generated name. Pass `name` so the value reaches the form (and a Form's `errors` map) under the key you expect.",
      );
    }
  }, [nameProp]);

  const context: RadioGroupInternalContext = {
    value,
    name,
    disabled: flags.disabled,
    readOnly: flags.readOnly,
    orientation,
    flags,
    select: (next) => {
      setValue(next);
      composite.events.onChange();
    },
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    onBlur?.(event);
    if (!event.currentTarget.contains(event.relatedTarget as Node | null))
      composite.events.onBlur();
  };

  const Comp = asChild ? Slot : 'div';
  return (
    <RadioGroupContext.Provider value={context}>
      <Comp
        ref={merged}
        role="radiogroup"
        {...rest}
        {...getFieldStateProps(flags)}
        data-orientation={orientation}
        id={composite.id}
        aria-invalid={flags.invalid ? true : undefined}
        aria-readonly={flags.readOnly ? true : undefined}
        aria-labelledby={joinIds(labelledByProp, composite.labelledBy)}
        aria-describedby={joinIds(describedByProp, composite.describedBy)}
        onBlur={handleBlur}
      />
    </RadioGroupContext.Provider>
  );
});

export interface RadioItemProps extends ComponentPropsWithoutRef<'span'> {
  /** The value this radio selects, and the string it submits when selected. Required, and unique within the group. */
  value: string;
  /** Disables this radio. A disabled group disables it too. */
  disabled?: boolean;
  /** Marks this radio invalid on its own, OR-ed with the group's state. */
  invalid?: boolean;
  /** Render the single child element in place of the `<span>`, merging this component's props and ref onto it through the shared `Slot`. */
  asChild?: boolean;
}

/**
 * One radio of a group: a `<span>` (or its single child with `asChild`) that
 * holds the parts. It must be rendered inside `RadioGroup`, otherwise it
 * throws, and it must contain one `RadioInput`, the native input, or
 * development throws. It does not register with a surrounding Field, the group
 * does. Every part carries `data-checked` as a presence attribute and the five
 * Field attributes, owned by the component.
 */
export const RadioItem = forwardRef<HTMLSpanElement, RadioItemProps>(function RadioItem(
  { value, disabled, invalid, asChild, children, ...rest },
  ref,
) {
  const group = useRequiredContext(RadioGroupContext, 'RadioItem', 'RadioGroup');
  const ownId = useId();
  const [reportedId, setReportedId] = useState<string | undefined>(undefined);
  const flags = mergeItemFlags(group.flags, { disabled, invalid });
  const checked = group.value === value;
  const registerInput = useInputRegistry('RadioItem must contain a RadioInput, the native input');
  const inputId = reportedId ?? ownId;
  const stateProps: Record<string, string | undefined> = {
    ...getFieldStateProps(flags),
    'data-checked': checked ? '' : undefined,
  };

  const toggle: ToggleModel = {
    type: 'radio',
    register: false,
    id: inputId,
    consumerId: undefined,
    name: group.name,
    value,
    checked,
    indeterminate: false,
    flags,
    // Every radio of a required group carries `required`; a read-only group is barred from validation, like a read-only text input.
    nativeRequired: flags.required && !flags.readOnly,
    stateProps,
    busy: false,
    blocked: false,
    onToggle: (next) => {
      if (next) group.select(value);
    },
    onFormReset: undefined,
    registerInput,
    reportId: setReportedId,
  };

  const context: RadioItemInternalContext = {
    checked,
    value,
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
    <RadioItemContext.Provider value={context}>
      <Comp ref={ref} {...rest} {...stateProps}>
        {children}
      </Comp>
    </RadioItemContext.Provider>
  );
});

export type RadioInputProps = Omit<ToggleInputProps, 'toggle'>;

/**
 * The native `<input type="radio">`: focused, selected by the arrow keys and
 * Space, and submitted with the form under the group's `name`. It must be
 * rendered inside `RadioItem`, otherwise it throws. It is visually hidden by
 * the styled layer, never removed. Its `name`, `value`, `checked`, `disabled`,
 * `required`, `type`, the data attributes and the ids that name it are the
 * component's: a consumer value is replaced. Its `id` is honoured and the
 * Label follows it. It does not register with a Field and carries no
 * `aria-invalid` (the group does).
 */
export const RadioInput = forwardRef<HTMLInputElement, RadioInputProps>(function RadioInput(
  { id, ...rest },
  ref,
) {
  const context = useRequiredContext(RadioItemContext, 'RadioInput', 'RadioItem');
  const consumerId = id || undefined;
  return (
    <ToggleInput
      ref={ref}
      {...rest}
      toggle={{ ...context.toggle, consumerId, id: consumerId ?? context.toggle.id }}
    />
  );
});

export interface RadioControlProps extends ComponentPropsWithoutRef<'span'> {
  /** Render the single child element in place of the `<span>`. */
  asChild?: boolean;
}

/**
 * The visible circle: an `aria-hidden` `<span>` a styled layer draws from
 * `data-checked` and the Field attributes. It must be rendered inside
 * `RadioItem`, otherwise it throws.
 */
export const RadioControl = forwardRef<HTMLSpanElement, RadioControlProps>(function RadioControl(
  { asChild, ...rest },
  ref,
) {
  const context = useRequiredContext(RadioItemContext, 'RadioControl', 'RadioItem');
  const Comp = asChild ? Slot : 'span';
  return <Comp ref={ref} {...rest} {...context.stateProps} aria-hidden="true" />;
});

export interface RadioIndicatorProps extends ComponentPropsWithoutRef<'span'> {
  /** Render the single child element in place of the `<span>`. */
  asChild?: boolean;
}

/**
 * The dot inside the circle: an `aria-hidden` `<span>` that is always rendered
 * (the styled layer shows it from `data-checked`) and whose children are the
 * glyph. It must be rendered inside `RadioItem`, otherwise it throws.
 */
export const RadioIndicator = forwardRef<HTMLSpanElement, RadioIndicatorProps>(
  function RadioIndicator({ asChild, ...rest }, ref) {
    const context = useRequiredContext(RadioItemContext, 'RadioIndicator', 'RadioItem');
    const Comp = asChild ? Slot : 'span';
    return <Comp ref={ref} {...rest} {...context.stateProps} aria-hidden="true" />;
  },
);

export interface RadioLabelProps extends ComponentPropsWithoutRef<'label'> {
  /** Render the single child element in place of the `<label>`. A child that is not a native `<label>` does not name the input through `for`. */
  asChild?: boolean;
}

/**
 * The visible name of one radio: a `<label>` whose `for` is the input's id, so
 * a click on the text selects the radio. It must be rendered inside
 * `RadioItem`, otherwise it throws. The group is named by `Field.Label` (or an
 * `aria-label`), each radio by this part; a radio with two labels warns in
 * development (`Toggle:two-labels`). Its `for` and the data attributes are
 * the component's.
 */
export const RadioLabel = forwardRef<HTMLLabelElement, RadioLabelProps>(function RadioLabel(
  { asChild, ...rest },
  ref,
) {
  const context = useRequiredContext(RadioItemContext, 'RadioLabel', 'RadioItem');
  const Comp = asChild ? Slot : 'label';
  return <Comp ref={ref} {...rest} {...context.stateProps} htmlFor={context.inputId} />;
});
