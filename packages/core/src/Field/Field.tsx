'use client';

import {
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  isValidElement,
  type ChangeEvent,
  type CompositionEvent,
  type ComponentPropsWithoutRef,
  type FocusEvent,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type Ref,
  type TextareaHTMLAttributes,
} from 'react';
import {
  getFieldControlAria,
  getFieldStateProps,
  joinIds,
  resolveFieldMessage,
} from '../fieldState/fieldState';
import { Slot } from '../Slot/Slot';
import { resolveStreamedChild } from '../Slot/streamedChild';
import { useMergedRefs } from '../useMergedRefs/useMergedRefs';
import { warnOnce } from '../warn/warn';
import {
  FieldContext,
  FieldFormContext,
  FieldsetContext,
  liftOwned,
  partState,
  STATE_KEYS,
  useCounter,
  useRequiredFieldContext,
  type FieldControlAdapter,
  type FieldErrorInfo,
  type FieldInternalContextValue,
  type FieldLabelMode,
  type FieldValidator,
  type ValidateOn,
} from './FieldContext';
import { useFieldValidation } from './useFieldValidation';

export {
  FieldFormContext,
  useFieldContext,
  useFieldsetContext,
  type FieldContextValue,
  type FieldFormSeam,
  type FieldHandle,
  type FieldsetContextValue,
  type FieldValidator,
  type FieldValidatorContext,
  type ValidateOn,
} from './FieldContext';
export {
  useFieldCompositeControl,
  type FieldCompositeControl,
  type FieldCompositeControlOptions,
} from './useFieldCompositeControl';
export {
  FieldsetDescription,
  FieldsetError,
  FieldsetLegend,
  FieldsetRoot,
  type FieldsetDescriptionProps,
  type FieldsetErrorProps,
  type FieldsetLegendProps,
  type FieldsetRootProps,
} from './Fieldset';

function hasContent(children: unknown): boolean {
  return children != null && typeof children !== 'boolean' && children !== '';
}

export interface FieldRootProps extends ComponentPropsWithoutRef<'div'> {
  /**
   * Whether the field shows as invalid. Passing it makes `invalid` controlled:
   * the displayed state always follows the prop, and the validation engine
   * reports what it found through `onInvalidChange` without changing what is
   * displayed. There is no `defaultInvalid`: uncontrolled, the validator and
   * the browser's constraint validation drive it. Inside a Form the displayed
   * state is what blocks a submit, so a controlled `invalid` of `true` blocks
   * every submit until your `onInvalidChange` handler brings the prop back to
   * `false`.
   */
  invalid?: boolean;
  /**
   * Called when validation finds a state different from the one the field has:
   * uncontrolled, when the field moves into or out of the invalid state;
   * controlled, on every run that disagrees with the `invalid` prop (so it can
   * fire again until the prop follows).
   */
  onInvalidChange?: (invalid: boolean) => void;
  /**
   * Validates the control's value. A non-empty string is the error message and
   * means invalid; `null`, `undefined` and an empty string mean valid. It may
   * return a promise, and its `signal` is aborted when a newer run starts. It
   * is skipped for a disabled or read-only control and for a control the
   * browser already finds invalid. A validator that throws is discarded
   * without marking the field invalid.
   */
  validate?: FieldValidator;
  /**
   * When validation runs: `'blur'` (default), `'change'` or `'submit'`. Once a
   * field shows invalid it re-validates on every change whatever this is, and
   * a form submit always validates.
   * @default 'blur'
   */
  validateOn?: ValidateOn;
  /**
   * Disables the control. A surrounding Fieldset that is disabled disables it
   * too. Set it here, on the Field, not on the control: the Field's state
   * reaches the label, description and error as well.
   */
  disabled?: boolean;
  /** Marks the control required (the native `required` attribute and `data-required`). Set it on the Field, not on the control. */
  required?: boolean;
  /** Makes the control read-only (the native `readOnly` attribute and `data-readonly`). Set it on the Field, not on the control. */
  readOnly?: boolean;
  /** Render the single child element in place of the `<div>`, merging this component's props and ref onto it through the shared `Slot`. */
  asChild?: boolean;
}

/**
 * Owns one form field: the ids that tie its label, description, error and
 * control together, the invalid, validating, required, disabled and read-only
 * state, and the validation engine. It renders a `<div>` (or its single child
 * with `asChild`) carrying `data-invalid`, `data-validating`, `data-required`,
 * `data-disabled` and `data-readonly` (there is no `data-state`).
 *
 * The parts find it through context, so the label's `for` is computed during
 * render and is present in the server HTML. The description and the error
 * register in a layout effect, so the control's `aria-describedby` appears
 * only after hydration (a documented server-rendering gap). Validation mirrors
 * the displayed error into the control's native validity with
 * `setCustomValidity` and announces a message politely, once, when a user
 * action moves the field into the invalid state or changes its message; it
 * never announces on mount, on submit or when `invalid` changes by prop.
 *
 * State belongs on the Field: `disabled`, `required` and `readOnly` set here
 * reach every part, while the same props set on the control alone leave the
 * label, description and error out of step (a development warning says so).
 * With `asChild`, the data attributes the Field owns are Field's, not the
 * child's.
 */
export const FieldRoot = forwardRef<HTMLDivElement, FieldRootProps>(function FieldRoot(
  {
    invalid: invalidProp,
    onInvalidChange,
    validate,
    validateOn = 'blur',
    disabled: disabledProp,
    required: requiredProp,
    readOnly: readOnlyProp,
    asChild,
    children,
    ...rest
  },
  ref,
) {
  const baseId = useId();
  const fieldset = useContext(FieldsetContext);
  const seam = useContext(FieldFormContext);

  const controls = useRef<
    Array<{ element: HTMLElement; id: string | undefined; adapter: FieldControlAdapter | undefined }>
  >([]);
  const [controlEl, setControlEl] = useState<HTMLElement | null>(null);
  const [adapter, setAdapter] = useState<FieldControlAdapter | null>(null);
  const [customControlId, setCustomControlId] = useState<string | undefined>(undefined);
  const [hasDescription, registerDescription] = useCounter();
  const [hasError, registerError] = useCounter();
  const [labelledBy, registerLabelledBy] = useCounter();
  const errorInfo = useRef<FieldErrorInfo>({ hasChildren: false, element: null, present: false });

  const registerControl = useCallback(
    (element: HTMLElement, id: string | undefined, composite?: FieldControlAdapter) => {
      const list = controls.current;
      if (!list.some((entry) => entry.element === element)) {
        list.push({ element, id, adapter: composite });
      }
      if (list.length > 1) {
        warnOnce(
          'Field:multiple-controls',
          'A Field has more than one control. A Field wires one control: its label, description and error point at the first, and the rest share its id. Use a Fieldset to group several controls.',
        );
      }
      const first = list[0];
      if (first) {
        setControlEl(first.element);
        setAdapter(first.adapter ?? null);
        setCustomControlId(first.id);
      }
      return () => {
        const index = list.findIndex((entry) => entry.element === element);
        if (index >= 0) list.splice(index, 1);
        setControlEl(list[0]?.element ?? null);
        setAdapter(list[0]?.adapter ?? null);
        setCustomControlId(list[0]?.id);
      };
    },
    [],
  );
  const labelMode: FieldLabelMode = adapter?.labelMode ?? 'for';

  const { invalid, validating, messages, external, controlEvents } = useFieldValidation({
    invalid: invalidProp,
    onInvalidChange,
    validate,
    validateOn,
    controlEl,
    adapter,
    errorInfo,
    seam,
  });

  const disabled = Boolean(disabledProp || fieldset?.disabled);
  const required = Boolean(requiredProp);
  const readOnly = Boolean(readOnlyProp);

  const value = useMemo<FieldInternalContextValue>(
    () => ({
      ids: {
        control: customControlId ?? `${baseId}-control`,
        label: `${baseId}-label`,
        description: `${baseId}-description`,
        error: `${baseId}-error`,
      },
      invalid,
      validating,
      required,
      disabled,
      readOnly,
      hasDescription,
      hasError,
      labelledBy,
      labelMode,
      validatorMessage: messages.validator,
      nativeMessage: messages.native,
      externalMessage: external,
      registerControl,
      registerDescription,
      registerError,
      registerLabelledBy,
      errorInfo,
      controlEvents,
    }),
    [
      baseId,
      customControlId,
      invalid,
      validating,
      required,
      disabled,
      readOnly,
      hasDescription,
      hasError,
      labelledBy,
      labelMode,
      messages,
      external,
      registerControl,
      registerDescription,
      registerError,
      registerLabelledBy,
      controlEvents,
    ],
  );

  const owned = asChild ? liftOwned(children, STATE_KEYS) : { children };
  const Comp = asChild ? Slot : 'div';
  return (
    <FieldContext.Provider value={value}>
      <Comp
        ref={ref}
        {...rest}
        {...getFieldStateProps({ invalid, validating, required, disabled, readOnly })}
      >
        {owned.children}
      </Comp>
    </FieldContext.Provider>
  );
});

export interface FieldLabelProps extends ComponentPropsWithoutRef<'label'> {
  /**
   * Render the single child element in place of the `<label>`. A child that is
   * not a native `<label>` cannot label the control through `for`, so the
   * control gets `aria-labelledby` pointing at it instead, but only after
   * hydration (the registration is a layout effect): the server HTML and a page
   * without JavaScript leave that control unnamed. Prefer a `<label>` child,
   * which is named from the first byte of HTML.
   */
  asChild?: boolean;
}

/**
 * The visible name of the field's control. It renders a `<label>` whose `for`
 * is the control's id, computed during render (so it is in the server HTML),
 * and it must be rendered inside `Field.Root`, otherwise it throws. It adds no
 * required marker: a styled layer reads `required` from the field context. Its
 * `id` and `for` are the Field's: a consumer `id` or `htmlFor` (on the label or
 * on an `asChild` child) is replaced, and so are the state data attributes.
 *
 * A group of several inputs (a composite control registered with
 * `labelMode: 'labelledby'`, see `useFieldCompositeControl`) is named by
 * `aria-labelledby` pointing at this label's id, which is the same in the server
 * HTML. The first render, and so the server HTML, still carries `for` (the
 * control that will register is not known yet); the group puts the Field's
 * control id on its own element so that `for` never dangles, and once the group
 * registers the label drops `for`, because a group is not labelable.
 *
 * Server rendering gap: with `asChild` and a child that is not a `<label>`
 * (a `<span>`, say) the control is named through `aria-labelledby`, which is
 * added by a layout effect after hydration, so the server HTML has no accessible
 * name for that control (a page without JavaScript, and the moment before
 * hydration, are unnamed). The sibling parts cannot share a render-time flag
 * (the label may render after the control, and a streamed boundary renders
 * separately), so no render-time fix is deterministic. Use a `<label>` child
 * (`asChild` onto a real label is named in the server HTML), or skip
 * `Field.Label` and write `aria-labelledby` on the control yourself.
 */
export const FieldLabel = forwardRef<HTMLLabelElement, FieldLabelProps>(function FieldLabel(
  { asChild, children, ...rest },
  ref,
) {
  const field = useRequiredFieldContext('Field.Label');
  const own = useRef<HTMLElement | null>(null);
  const merged = useMergedRefs<HTMLLabelElement>(ref, own as Ref<HTMLLabelElement>);
  const { registerLabelledBy } = field;
  useLayoutEffect(() => {
    if (own.current && own.current.tagName !== 'LABEL') return registerLabelledBy();
    return undefined;
  }, [registerLabelledBy, asChild]);

  const owned = asChild ? liftOwned(children, ['id', 'htmlFor', ...STATE_KEYS]) : { children };
  const Comp = asChild ? Slot : 'label';
  return (
    <Comp
      ref={merged}
      {...rest}
      {...partState(field)}
      id={field.ids.label}
      htmlFor={field.labelMode === 'for' ? field.ids.control : undefined}
    >
      {owned.children}
    </Comp>
  );
});

export interface FieldDescriptionProps extends ComponentPropsWithoutRef<'div'> {
  /** Render the single child element in place of the `<div>`. */
  asChild?: boolean;
}

/**
 * Help text for the control. It renders a `<div>` with the id the control's
 * `aria-describedby` refers to (consumer ids first, then this, then the error)
 * and must be rendered inside `Field.Root`, otherwise it throws. It registers
 * in a layout effect, so the server HTML has no `aria-describedby` on the
 * control; it appears after hydration. Its `id` is the Field's: a consumer `id`
 * is replaced, and so are the state data attributes.
 */
export const FieldDescription = forwardRef<HTMLDivElement, FieldDescriptionProps>(
  function FieldDescription({ asChild, children, ...rest }, ref) {
    const field = useRequiredFieldContext('Field.Description');
    const { registerDescription } = field;
    useLayoutEffect(() => registerDescription(), [registerDescription]);

    const owned = asChild ? liftOwned(children, ['id', ...STATE_KEYS]) : { children };
    const Comp = asChild ? Slot : 'div';
    return (
      <Comp ref={ref} {...rest} {...partState(field)} id={field.ids.description}>
        {owned.children}
      </Comp>
    );
  },
);

export interface FieldErrorProps extends ComponentPropsWithoutRef<'div'> {
  /** Render the single child element in place of the `<div>`. */
  asChild?: boolean;
}

/**
 * The error message of the field. It renders nothing unless the field is
 * invalid and a message resolves; the message is this part's own children,
 * then the validator's message, then the browser's native `validationMessage`,
 * then the message a Form pushed into the field.
 * It must be rendered inside `Field.Root`, otherwise it throws. It is not a
 * live region: the Field announces a new message itself, once, after a user
 * action. While it renders, the control's `aria-describedby` includes its id.
 * Its `id` is the Field's: a consumer `id` is replaced, and so are the state
 * data attributes. Do not put an icon or other text in its children to
 * decorate it: children win the message precedence, so they replace the
 * validator's message.
 */
export const FieldError = forwardRef<HTMLDivElement, FieldErrorProps>(function FieldError(
  { asChild, children, ...rest },
  ref,
) {
  const field = useRequiredFieldContext('Field.Error');
  const { errorInfo, registerError } = field;
  const childrenPresent = hasContent(children);
  const resolved = resolveFieldMessage({
    hasChildren: childrenPresent,
    validatorMessage: field.validatorMessage,
    nativeMessage: field.nativeMessage,
    externalMessage: field.externalMessage,
  });
  const show = field.invalid && resolved.source !== 'none';

  // The part exists even while it renders nothing: a Form message with no part to show it is a developer mistake (a warning).
  useLayoutEffect(() => {
    errorInfo.current.present = true;
    return () => {
      errorInfo.current.present = false;
    };
  }, [errorInfo]);
  useLayoutEffect(() => {
    errorInfo.current.hasChildren = childrenPresent;
    return () => {
      errorInfo.current.hasChildren = false;
    };
  }, [errorInfo, childrenPresent]);
  useLayoutEffect(() => (show ? registerError() : undefined), [show, registerError]);
  const setElement = useCallback(
    (element: HTMLElement | null) => {
      errorInfo.current.element = element;
    },
    [errorInfo],
  );
  const merged = useMergedRefs<HTMLDivElement>(ref, setElement);

  if (!show) return null;
  const owned = asChild ? liftOwned(children, ['id', ...STATE_KEYS]) : { children };
  const Comp = asChild ? Slot : 'div';
  return (
    <Comp ref={merged} {...rest} {...partState(field)} id={field.ids.error}>
      {resolved.source === 'children' ? owned.children : resolved.message}
    </Comp>
  );
});

type ControlElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

export interface FieldControlProps
  extends
    Omit<InputHTMLAttributes<ControlElement>, 'onChange'>,
    Pick<TextareaHTMLAttributes<ControlElement>, 'rows' | 'cols' | 'wrap'> {
  /**
   * Which native element to render: `'input'` (default), `'textarea'` or `'select'`. With `asChild` the
   * element comes from the child, so `as` is ignored except that `'select'` tells the control the child is a
   * `<select>`, which has no native `readonly` and needs the read-only emulation described on `FieldControl`.
   * A child that is a plain `<select>` element is detected without `as`; pass `as="select"` when the child is
   * a component that renders a select.
   */
  as?: 'input' | 'textarea' | 'select';
  /** Marks the control invalid on its own, OR-ed with the surrounding Field's state. */
  invalid?: boolean;
  /**
   * The native change handler. `onValueChange` is usually what you want. Declared as a method so a handler
   * typed for the input or textarea event alone (the element this control rendered before `as="select"`
   * existed) stays assignable.
   */
  onChange?(event: ChangeEvent<ControlElement>): void;
  /**
   * Called with the new text and the change event on every change, including
   * each step of an IME composition. `value` and `defaultValue` are the native
   * attributes: the value is not mirrored into React state, so `form.reset()`
   * and browser autofill keep working.
   */
  onValueChange?(value: string, event: ChangeEvent<ControlElement>): void;
  /** Render the single child element (an input-like element) in place of the native one, merging props and ref onto it through the shared `Slot`. */
  asChild?: boolean;
}

/** Keys that open or change a native select without a change event the page can see first: F4 (the Windows open shortcut), arrows, Home, End, paging, Space, Enter and typeahead. */
const SELECT_NAVIGATION_KEYS: readonly string[] = [
  'F4',
  ' ',
  'Enter',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  'PageUp',
  'PageDown',
];

function blocksSelectKey(event: KeyboardEvent<ControlElement>): boolean {
  if (SELECT_NAVIGATION_KEYS.includes(event.key)) return true;
  // Typeahead: one printable character, not a shortcut such as Ctrl+C.
  return event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey;
}

/** What an `asChild` control owns: read off the child, folded into the control's own inputs, and cleared on the child. */
const CONTROL_OWNED = [
  'id',
  'disabled',
  'required',
  'readOnly',
  'aria-invalid',
  'aria-describedby',
  'aria-labelledby',
  ...STATE_KEYS,
] as const;

/**
 * The input, textarea or select of a field. Inside a `Field.Root` it takes its id, its
 * `aria-describedby` and its validation triggers from the field; outside one
 * it is a standalone control with the same attributes. Both paths compute the
 * state attributes once, with `getFieldStateProps` and `getFieldControlAria`,
 * from the control's own props OR-ed with the Field and the Fieldset
 * (invalid, disabled, required, read-only), applied after the rest props so a
 * consumer cannot override them. A consumer `aria-invalid` passes through only
 * while the control is not invalid; the native `disabled`, `required` and
 * `readOnly` attributes are always set; `aria-describedby` lists the consumer's
 * ids first, then the description, then the error.
 *
 * With `asChild` the same guarantees hold for the child element's own props:
 * its `id` is honoured (and the label's `for` follows it), its `disabled`,
 * `required` and `readOnly` are OR-ed in, its `aria-describedby` and
 * `aria-labelledby` come first in the lists, its `aria-invalid` passes through
 * only while the control is not invalid, and the data attributes are
 * Field's, never the child's. Its className, style, handlers and ref still
 * merge through the shared `Slot`.
 *
 * Set `disabled`, `required` and `readOnly` on the `Field.Root`, not here: on
 * the control alone they leave the label, description and error out of step,
 * and in development a warning names the prop. An empty `id` counts as no id.
 *
 * In development a control without an accessible name (no label, `aria-label`,
 * `aria-labelledby` or `title`; a placeholder does not count) logs one warning.
 *
 * With `as="select"` (also with `asChild` onto a `<select>`) the control is a
 * native select: it registers, carries the same five state attributes, mirrors
 * validation through `setCustomValidity` and reports `required` as `valueMissing`
 * (an empty selected option) as an input does. A select has no native `readonly`,
 * so read-only is emulated: no `readonly` attribute is written, `aria-readonly` and
 * `data-readonly` are, opening it (pointer, Space, Enter, F4, Alt+ArrowDown) and the
 * keys that change it (ArrowUp, ArrowDown, Home, End, PageUp, PageDown and
 * typeahead) are blocked, any change event that still arrives is reverted to the
 * last value without calling `onChange` or `onValueChange`, and the value still
 * submits. A read-only select is not validated and takes no Form message, as a
 * read-only input does, and it carries no native `required` (an empty one would
 * block a native submit the person cannot fix): `data-required` and
 * `aria-required` say it is required instead. The revert happens after the
 * browser has already written the new value, so a consumer `onInput` or a form
 * listener on a read-only select can see the temporary value for the length of
 * one event; the control does not intercept `input` events (a capture-phase
 * block would hide them from the consumer's own listeners too). A select child of
 * `asChild` is detected when it is a plain `<select>` element; a component that
 * renders a select needs `as="select"`. `multiple` is not supported by the
 * read-only emulation and warns in development.
 */
export const FieldControl = forwardRef<ControlElement, FieldControlProps>(function FieldControl(
  {
    as = 'input',
    asChild,
    children: given,
    invalid: invalidProp,
    disabled: disabledProp,
    required: requiredProp,
    readOnly: readOnlyProp,
    id: idProp,
    onValueChange,
    onChange,
    onBlur,
    onCompositionStart,
    onCompositionEnd,
    'aria-describedby': describedByProp,
    'aria-labelledby': labelledByProp,
    ...rest
  },
  ref,
) {
  const field = useContext(FieldContext);
  const fieldset = useContext(FieldsetContext);
  const own = useRef<ControlElement | null>(null);
  const merged = useMergedRefs<ControlElement>(ref, own);
  // A child that a Server Component is still streaming in (a client navigation) is waited for: read as "not an element" its `id` would not be lifted and a `select` child would not be recognised.
  const children = asChild ? resolveStreamedChild(given) : given;

  const owned = asChild ? liftOwned(children, CONTROL_OWNED) : { children, lifted: {} };
  const lifted = owned.lifted;
  const liftedString = (key: string) =>
    typeof lifted[key] === 'string' ? (lifted[key] as string) : undefined;
  // An empty id is no id, for the control and for the label that points at it.
  const controlId = idProp || liftedString('id') || undefined;

  const isSelect = as === 'select' || (asChild === true && isValidElement(children) && children.type === 'select');
  const readOnlyRef = useRef(false);
  // A select has no native `readOnly`, so the validation engine cannot read it off the element: a select registers with this adapter, which tells the engine itself.
  const selectAdapter = useMemo<FieldControlAdapter>(
    () => ({
      value: () => own.current?.value ?? '',
      validityTarget: () => own.current,
      focus: () => own.current?.focus(),
      name: () => own.current?.name || undefined,
      readOnly: () => readOnlyRef.current,
      labelMode: 'for',
    }),
    [],
  );
  const adapter = isSelect ? selectAdapter : undefined;

  const registerControl = field?.registerControl;
  useLayoutEffect(() => {
    if (!registerControl || !own.current) return;
    return registerControl(own.current, controlId, adapter);
  }, [registerControl, controlId, adapter]);

  const ownDisabled = Boolean(disabledProp || lifted.disabled);
  const ownRequired = Boolean(requiredProp || lifted.required);
  const ownReadOnly = Boolean(readOnlyProp || lifted.readOnly);
  const invalid = Boolean(invalidProp || field?.invalid);
  const disabled = Boolean(ownDisabled || field?.disabled || fieldset?.disabled);
  const required = Boolean(ownRequired || field?.required);
  const readOnly = Boolean(ownReadOnly || field?.readOnly);
  // After the render commits, with the other refs the validation engine reads (a render that is thrown away must not change what it sees).
  useLayoutEffect(() => {
    readOnlyRef.current = readOnly;
  });
  // The value a read-only select goes back to; refreshed whenever focus, a pointer or a key could precede a change.
  const settledValue = useRef('');
  useLayoutEffect(() => {
    if (isSelect && own.current) settledValue.current = own.current.value;
  });

  if (process.env.NODE_ENV !== 'production') {
    if (isSelect && (rest as { multiple?: boolean }).multiple) {
      warnOnce(
        'FieldControl:select-multiple',
        'A Field control with `as="select"` does not support `multiple`: the read-only emulation and the single value the Field validates assume a single select. Use a listbox or a group of checkboxes for several values.',
      );
    }
    if (rest.value !== undefined && !onChange && !onValueChange && !readOnly) {
      warnOnce(
        'FieldControl:value-without-handler',
        'A Field control has a `value` but no `onValueChange`, `onChange` or `readOnly`, so it cannot be edited. Use `defaultValue` for an uncontrolled control.',
      );
    }
    if (field) {
      const stray: Array<[string, boolean, boolean]> = [
        ['disabled', ownDisabled, field.disabled],
        ['required', ownRequired, field.required],
        ['readOnly', ownReadOnly, field.readOnly],
      ];
      for (const [prop, onControl, onField] of stray) {
        if (onControl && !onField) {
          warnOnce(
            `FieldControl:own-${prop}`,
            `\`${prop}\` is set on a Field.Control but not on its Field.Root, so the label, description and error do not see it. Set \`${prop}\` on the Field.Root.`,
          );
        }
      }
    }
  }

  // After mount, once the layout-effect registrations have settled: a control no assistive technology can name is a defect.
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    const timer = setTimeout(() => {
      const element = own.current;
      if (!element || !element.isConnected) return;
      const named =
        (element.labels?.length ?? 0) > 0 ||
        Boolean(element.getAttribute('aria-label')?.trim()) ||
        Boolean(element.getAttribute('aria-labelledby')?.trim()) ||
        Boolean(element.getAttribute('title')?.trim());
      if (!named) {
        warnOnce(
          'FieldControl:no-name',
          'A Field control has no accessible name: add a Field.Label, an aria-label, an aria-labelledby or a title. A placeholder is not a name.',
        );
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const handleChange = (event: ChangeEvent<ControlElement>) => {
    if (isSelect && readOnly) {
      // Safety net: the open and change paths are blocked, but a picker the page cannot reach (a touch picker) may still change it.
      event.currentTarget.value = settledValue.current;
      return;
    }
    if (isSelect) settledValue.current = event.currentTarget.value;
    onChange?.(event);
    onValueChange?.(event.currentTarget.value, event);
    field?.controlEvents.onChange(
      Boolean((event.nativeEvent as { isComposing?: boolean } | undefined)?.isComposing),
    );
  };

  const attributes = {
    ...getFieldStateProps({ invalid, validating: field?.validating, required, disabled, readOnly }),
    ...getFieldControlAria({
      invalid,
      describedBy: joinIds(
        liftedString('aria-describedby'),
        describedByProp,
        field?.hasDescription && field.ids.description,
        field?.hasError && field.ids.error,
      ),
    }),
    disabled,
    // A read-only select is never natively required: an empty one would block a native submit nobody can fix. `data-required` and `aria-required` carry the fact.
    required: isSelect && readOnly ? false : required,
    // A select has no native `readonly`: it says so through `aria-readonly` (`data-readonly` is in the state props above).
    ...(isSelect
      ? readOnly
        ? { 'aria-readonly': true as const, ...(required ? { 'aria-required': true as const } : {}) }
        : {}
      : { readOnly }),
  };

  const common = {
    ...rest,
    // A child's own aria-invalid passes through while the control is not invalid, as a consumer's does.
    ...(lifted['aria-invalid'] != null ? { 'aria-invalid': lifted['aria-invalid'] } : {}),
    ...attributes,
    'aria-labelledby': joinIds(
      liftedString('aria-labelledby'),
      labelledByProp,
      field?.labelledBy && field.ids.label,
    ),
    id: controlId || field?.ids.control,
    children: owned.children,
    onChange: handleChange,
    onBlur: (event: FocusEvent<ControlElement>) => {
      onBlur?.(event);
      field?.controlEvents.onBlur();
    },
    onCompositionStart: (event: CompositionEvent<ControlElement>) => {
      onCompositionStart?.(event);
      field?.controlEvents.onCompositionStart();
    },
    onCompositionEnd: (event: CompositionEvent<ControlElement>) => {
      onCompositionEnd?.(event);
      field?.controlEvents.onCompositionEnd();
    },
  };

  if (isSelect) {
    const remember = (element: ControlElement) => {
      settledValue.current = element.value;
    };
    const selectProps = {
      ...common,
      ...(readOnly
        ? {
            onFocus: (event: FocusEvent<ControlElement>) => {
              remember(event.currentTarget);
              rest.onFocus?.(event);
            },
            onPointerDown: (event: PointerEvent<ControlElement>) => {
              remember(event.currentTarget);
              rest.onPointerDown?.(event);
              event.preventDefault();
              event.currentTarget.focus();
            },
            onMouseDown: (event: MouseEvent<ControlElement>) => {
              remember(event.currentTarget);
              rest.onMouseDown?.(event);
              event.preventDefault();
              event.currentTarget.focus();
            },
            onKeyDown: (event: KeyboardEvent<ControlElement>) => {
              remember(event.currentTarget);
              rest.onKeyDown?.(event);
              if (blocksSelectKey(event)) event.preventDefault();
            },
          }
        : {}),
    };
    const SelectComp = asChild ? Slot : 'select';
    return (
      <SelectComp
        ref={merged as Ref<HTMLSelectElement>}
        {...(selectProps as ComponentPropsWithoutRef<'select'>)}
      />
    );
  }

  if (!asChild && as === 'textarea') {
    return (
      <textarea
        ref={merged as Ref<HTMLTextAreaElement>}
        {...(common as ComponentPropsWithoutRef<'textarea'>)}
      />
    );
  }
  const Comp = asChild ? Slot : 'input';
  return (
    <Comp
      ref={merged as Ref<HTMLInputElement>}
      {...(common as ComponentPropsWithoutRef<'input'>)}
    />
  );
});
