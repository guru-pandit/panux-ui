'use client';

import {
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type FocusEvent,
} from 'react';
import { getFieldStateProps, joinIds } from '../fieldState/fieldState';
import { useFieldCompositeControl, useFieldContext } from '../Field/Field';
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
} from './toggleInput';

/** The state of a checkbox, as the parts below the Root read it (the styled layer picks the check or the dash from `data-indeterminate` in CSS). */
export interface CheckboxContextValue {
  /** `true`, `false` or `'indeterminate'`. An item of a group is never indeterminate. */
  checked: boolean | 'indeterminate';
  disabled: boolean;
  required: boolean;
  readOnly: boolean;
  invalid: boolean;
  /** The id of the native input, which the Label's `for` points at. */
  inputId: string;
}

interface CheckboxInternalContext extends CheckboxContextValue {
  toggle: ToggleModel;
  stateProps: Record<string, string | undefined>;
}

const CheckboxContext = createContext<CheckboxInternalContext | null>(null);

/** The value of the surrounding `Checkbox.Group`, as its items and a styled layer read it. */
export interface CheckboxGroupContextValue {
  /** The values of the checked items. */
  value: readonly string[];
  /** The `name` every item input carries, or `undefined` when the group has none. */
  name: string | undefined;
  disabled: boolean;
  readOnly: boolean;
  orientation: 'horizontal' | 'vertical';
}

interface CheckboxGroupInternalContext extends CheckboxGroupContextValue {
  flags: ControlFlags;
  setItem(itemValue: string, checked: boolean): void;
}

const CheckboxGroupContext = createContext<CheckboxGroupInternalContext | null>(null);

/** The state of the surrounding `Checkbox.Root`. It throws outside one, naming `part`. */
export function useCheckboxContext(part = 'useCheckboxContext'): CheckboxContextValue {
  return useRequiredContext(CheckboxContext, part, 'Checkbox.Root');
}

/** The surrounding `Checkbox.Group`, or `null` outside one. It never throws. */
export function useCheckboxGroupContext(): CheckboxGroupContextValue | null {
  return useContext(CheckboxGroupContext);
}

const NO_VALUES: string[] = [];

export interface CheckboxRootProps extends Omit<
  ComponentPropsWithoutRef<'span'>,
  'defaultChecked' | 'onChange'
> {
  /**
   * The displayed state, which makes the checkbox controlled: `true`, `false`
   * or `'indeterminate'` (the mixed state of a parent whose children differ).
   * Inside a `Checkbox.Group` the group owns the state and this prop is
   * ignored. It is named `checked`, not `value`, because `value` is the string
   * the native input submits with the form.
   */
  checked?: boolean | 'indeterminate';
  /** The starting state of an uncontrolled checkbox, which a form reset returns to. */
  defaultChecked?: boolean | 'indeterminate';
  /**
   * Called with the new state after the user changes it, always a boolean:
   * a click on an indeterminate checkbox checks it, and `'indeterminate'` is
   * never reported. It is not called for a form reset or a prop change.
   */
  onCheckedChange?: (checked: boolean) => void;
  /** The `name` the input submits under. An item of a `Checkbox.Group` uses the group's. */
  name?: string;
  /** The string the input submits when checked, and the identity of an item in a `Checkbox.Group` (default `'on'`, the native default). */
  value?: string;
  /** Disables the input. A disabled Field, Fieldset or Group disables it too. */
  disabled?: boolean;
  /** Makes the input required (a native `required`, so an unchecked box blocks a native submit). A read-only checkbox is never required, like a read-only text input. */
  required?: boolean;
  /** Blocks changes by click and Space and sets `aria-readonly`; the box stays focusable and submits its value. */
  readOnly?: boolean;
  /** Marks the checkbox invalid on its own, OR-ed with the surrounding Field's state. */
  invalid?: boolean;
  /** Render the single child element in place of the `<span>`, merging this component's props and ref onto it through the shared `Slot`. */
  asChild?: boolean;
}

/**
 * Owns the state of one checkbox and its form attributes. It renders a `<span>`
 * (or its single child with `asChild`) that holds the parts: it must contain one
 * `Checkbox.Input`, which is the native input, or development throws. The state
 * is `checked` / `defaultChecked` / `onCheckedChange` through
 * `useControllableState`, and an uncontrolled checkbox returns to its default
 * when its form resets (a reset button, `form.reset()` and React's form reset
 * all work). It is tri-state: `checked` may be `'indeterminate'`, set on the
 * native input as its `indeterminate` property, and a click then checks it.
 * An indeterminate checkbox submits as unchecked, like the browser's own.
 *
 * Every part carries `data-checked` and `data-indeterminate` as presence
 * attributes (never `"true"` or `"false"`) and the five Field attributes
 * (`data-invalid`, `data-validating`, `data-required`, `data-disabled`,
 * `data-readonly`), owned by the component: a consumer value is replaced. Inside
 * a `Field.Root` the input registers with the Field, takes its description and
 * error ids and its disabled, required and read-only state, and validates on
 * change; inside a `Checkbox.Group` the group owns the state, the name and the
 * Field registration instead.
 */
export const CheckboxRoot = forwardRef<HTMLSpanElement, CheckboxRootProps>(function CheckboxRoot(
  {
    checked: checkedProp,
    defaultChecked = false,
    onCheckedChange,
    name: nameProp,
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
  const group = useContext(CheckboxGroupContext);
  const field = useFieldContext();
  const ownId = useId();
  const [reportedId, setReportedId] = useState<string | undefined>(undefined);
  const own = { disabled, required, readOnly, invalid };
  const singleFlags = useControlFlags(own);
  const flags = group ? mergeItemFlags(group.flags, own) : singleFlags;

  const silent = useRef(false);
  const [state, setState] = useControllableState<boolean | 'indeterminate'>({
    value: checkedProp,
    defaultValue: defaultChecked,
    onChange: (next) => {
      if (!silent.current) onCheckedChange?.(next === true);
    },
    name: 'Checkbox',
  });
  const itemValue = value ?? 'on';
  const displayed = group ? group.value.includes(itemValue) : state;
  const checked = displayed === true;
  const indeterminate = displayed === 'indeterminate';

  const registerInput = useInputRegistry(
    'Checkbox.Root must contain a Checkbox.Input, the native input',
  );

  const inputId = reportedId ?? (field && !group ? field.ids.control : ownId);
  const stateProps: Record<string, string | undefined> = {
    ...getFieldStateProps(flags),
    'data-checked': checked ? '' : undefined,
    'data-indeterminate': indeterminate ? '' : undefined,
  };

  const toggle: ToggleModel = {
    type: 'checkbox',
    register: !group,
    id: inputId,
    consumerId: undefined,
    name: group ? group.name : nameProp,
    value,
    checked,
    indeterminate,
    flags,
    nativeRequired: Boolean(group ? required : flags.required) && !flags.readOnly,
    stateProps,
    busy: false,
    blocked: false,
    onToggle: (next) => {
      if (group) {
        group.setItem(itemValue, next);
        onCheckedChange?.(next);
      } else {
        setState(next);
      }
    },
    onFormReset:
      !group && checkedProp === undefined
        ? () => {
            silent.current = true;
            setState(defaultChecked);
            silent.current = false;
          }
        : undefined,
    registerInput,
    reportId: setReportedId,
  };

  const context: CheckboxInternalContext = {
    checked: indeterminate ? 'indeterminate' : checked,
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
    <CheckboxContext.Provider value={context}>
      <Comp ref={ref} {...rest} {...stateProps}>
        {children}
      </Comp>
    </CheckboxContext.Provider>
  );
});

export type CheckboxInputProps = Omit<ToggleInputProps, 'toggle'>;

/**
 * The native `<input type="checkbox">`: the element that is focused, toggled by
 * the keyboard and submitted with the form. It must be rendered inside
 * `Checkbox.Root`, otherwise it throws. It is visually hidden by the styled
 * layer, never removed, and it carries the state: `checked`, the
 * `indeterminate` property, `disabled`, `required`, `aria-invalid` while
 * invalid, `aria-readonly` while read-only and the ids that name and describe
 * it. Those, the form attributes and the data attributes are the component's:
 * a consumer value is replaced, and so is `type`. Its `id` is honoured and the
 * Label follows it.
 */
export const CheckboxInput = forwardRef<HTMLInputElement, CheckboxInputProps>(
  function CheckboxInput({ id, ...rest }, ref) {
    const context = useRequiredContext(CheckboxContext, 'Checkbox.Input', 'Checkbox.Root');
    const consumerId = id || undefined;
    return (
      <ToggleInput
        ref={ref}
        {...rest}
        toggle={{ ...context.toggle, consumerId, id: consumerId ?? context.toggle.id }}
      />
    );
  },
);

export interface CheckboxControlProps extends ComponentPropsWithoutRef<'span'> {
  /** Render the single child element in place of the `<span>`. */
  asChild?: boolean;
}

/**
 * The visible box. It renders an `aria-hidden` `<span>` that a styled layer
 * draws from `data-checked`, `data-indeterminate` and the Field attributes; it
 * is not focusable and not named. It must be rendered inside `Checkbox.Root`,
 * otherwise it throws.
 */
export const CheckboxControl = forwardRef<HTMLSpanElement, CheckboxControlProps>(
  function CheckboxControl({ asChild, ...rest }, ref) {
    const context = useRequiredContext(CheckboxContext, 'Checkbox.Control', 'Checkbox.Root');
    const Comp = asChild ? Slot : 'span';
    return <Comp ref={ref} {...rest} {...context.stateProps} aria-hidden="true" />;
  },
);

export interface CheckboxIndicatorProps extends ComponentPropsWithoutRef<'span'> {
  /** Render the single child element in place of the `<span>`. */
  asChild?: boolean;
}

/**
 * The mark inside the box: an `aria-hidden` `<span>` that is always rendered
 * (the styled layer shows or hides it from `data-checked` and
 * `data-indeterminate`) and whose children are the glyphs: render both the
 * check and the dash and let CSS choose from `data-indeterminate`, because this
 * part has no state hook a Server Component could branch on. It must be
 * rendered inside `Checkbox.Root`, otherwise it throws.
 */
export const CheckboxIndicator = forwardRef<HTMLSpanElement, CheckboxIndicatorProps>(
  function CheckboxIndicator({ asChild, ...rest }, ref) {
    const context = useRequiredContext(CheckboxContext, 'Checkbox.Indicator', 'Checkbox.Root');
    const Comp = asChild ? Slot : 'span';
    return <Comp ref={ref} {...rest} {...context.stateProps} aria-hidden="true" />;
  },
);

export interface CheckboxLabelProps extends ComponentPropsWithoutRef<'label'> {
  /** Render the single child element in place of the `<label>`. A child that is not a native `<label>` does not name the input through `for`. */
  asChild?: boolean;
}

/**
 * The visible name of the checkbox: a `<label>` whose `for` is the input's id,
 * so a click on the text toggles the box and the input is named from the first
 * byte of HTML. It must be rendered inside `Checkbox.Root`, otherwise it
 * throws. Use it or `Field.Label`, not both: the second names the input twice
 * and development warns (`Toggle:two-labels`). Its `for` and the data
 * attributes are the component's.
 */
export const CheckboxLabel = forwardRef<HTMLLabelElement, CheckboxLabelProps>(
  function CheckboxLabel({ asChild, ...rest }, ref) {
    const context = useRequiredContext(CheckboxContext, 'Checkbox.Label', 'Checkbox.Root');
    const Comp = asChild ? Slot : 'label';
    return <Comp ref={ref} {...rest} {...context.stateProps} htmlFor={context.inputId} />;
  },
);

export interface CheckboxGroupProps extends Omit<
  ComponentPropsWithoutRef<'div'>,
  'defaultValue' | 'onChange'
> {
  /** The values of the checked items, which makes the group controlled. */
  value?: string[];
  /** The values checked at the start of an uncontrolled group, which a form reset returns to. */
  defaultValue?: string[];
  /** Called with the new array of checked values after the user checks or unchecks an item (never for a form reset or a prop change). */
  onValueChange?: (value: string[]) => void;
  /** The `name` every item input submits under. */
  name?: string;
  /** Disables every item. A disabled Field or Fieldset disables the group too. */
  disabled?: boolean;
  /** Blocks changes to every item by click and Space. */
  readOnly?: boolean;
  /** Marks the group invalid on its own, OR-ed with the surrounding Field's state. */
  invalid?: boolean;
  /**
   * The direction the items are laid out in, exposed as `data-orientation`
   * for the styled layer. There is no roving focus: every item is its own tab
   * stop, as native checkboxes are.
   * @default 'vertical'
   */
  orientation?: 'horizontal' | 'vertical';
  /** Render the single child element in place of the `<div>`. */
  asChild?: boolean;
}

/**
 * A set of related checkboxes that share one array of checked values and one
 * `name`. It renders a `<div role="group">` and must contain `Checkbox.Root`
 * items that each have a `value`; the items read their checked state from the
 * group and ignore their own `checked`. The state is `value` / `defaultValue`
 * / `onValueChange` through `useControllableState`, and an uncontrolled group
 * returns to its default when its form resets.
 *
 * Inside a `Field.Root` the group, not its items, is the Field's control: it
 * registers through `useFieldCompositeControl`, is named by
 * `aria-labelledby` pointing at the Field's label (present in the server
 * HTML) and described by the Field's description and error, the validator
 * receives the first checked value as `value` and every checked value as
 * `values`, the native validity lives on the first enabled item's input, and a
 * change validates at once even under `validateOn="blur"`. A Form focuses the
 * first enabled item when the group blocks a submit. A group with no enabled
 * item (no items, or every item disabled) is not validated: the native
 * validity needs an enabled input to live on, so the validator is not run.
 * Every item needs its own `value`; development warns when two items share one
 * (an item without `value` is `on`, so two of them collide). The Field's `required` is
 * reflected as `data-required` only: a set of checkboxes has no native
 * "at least one" rule, so enforce it with a validator that reads `values`.
 */
export const CheckboxGroup = forwardRef<HTMLDivElement, CheckboxGroupProps>(function CheckboxGroup(
  {
    value: valueProp,
    defaultValue = NO_VALUES,
    onValueChange,
    name,
    disabled,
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
  const flags = useControlFlags({ disabled, readOnly, invalid });

  const silent = useRef(false);
  const [value, setValue] = useControllableState<string[]>({
    value: valueProp,
    defaultValue,
    onChange: (next) => {
      if (!silent.current) onValueChange?.(next);
    },
    name: 'Checkbox.Group',
  });

  const inputs = () =>
    Array.from(element.current?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]') ?? []);
  const enabled = () => inputs().filter((input) => !input.disabled);
  const checkedValues = () =>
    inputs()
      .filter((input) => input.checked)
      .map((input) => input.value);

  // Two items with one value check and uncheck together; an item with no `value` is `on`, so two of those collide.
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    const values = inputs().map((input) => input.value);
    if (values.some((entry, index) => values.indexOf(entry) !== index)) {
      warnOnce(
        'Checkbox.Group:duplicate-value',
        'Two items of a Checkbox.Group have the same value (an item with no `value` is "on", so two of those collide). The items check and uncheck together; give every Checkbox.Root a distinct `value`.',
      );
    }
  });

  const composite = useFieldCompositeControl({
    elementRef: element,
    id,
    labelMode: 'labelledby',
    value: () => checkedValues()[0] ?? '',
    values: checkedValues,
    validityTarget: () => enabled()[0] ?? null,
    focus: () => {
      const items = enabled();
      (items.find((input) => input.checked) ?? items[0])?.focus();
    },
    name: () => name,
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
    // Nothing to write back here: every item input restores its own DOM state after a reset.
    () => undefined,
  );

  const context: CheckboxGroupInternalContext = {
    value,
    name,
    disabled: flags.disabled,
    readOnly: flags.readOnly,
    orientation,
    flags,
    setItem: (itemValue, checked) => {
      const without = value.filter((entry) => entry !== itemValue);
      setValue(checked ? [...without, itemValue] : without);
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
    <CheckboxGroupContext.Provider value={context}>
      <Comp
        ref={merged}
        role="group"
        {...rest}
        {...getFieldStateProps(flags)}
        data-orientation={orientation}
        id={composite.id}
        aria-labelledby={joinIds(labelledByProp, composite.labelledBy)}
        aria-describedby={joinIds(describedByProp, composite.describedBy)}
        onBlur={handleBlur}
      />
    </CheckboxGroupContext.Provider>
  );
});
