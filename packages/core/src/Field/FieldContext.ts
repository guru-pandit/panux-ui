import {
  cloneElement,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useState,
  type MutableRefObject,
  type ReactElement,
  type ReactNode,
} from 'react';
import { getFieldStateProps, type FieldStateProps } from '../fieldState/fieldState';
import { invariant } from '../warn/warn';

/** When a field validates on its own: when the control loses focus, on every change, or only when the form is submitted. */
export type ValidateOn = 'blur' | 'change' | 'submit';

/** What triggered a validation run. Only `blur`, `change` and `compositionend` are user-driven and may announce. */
export type FieldValidationReason = 'blur' | 'change' | 'compositionend' | 'submit';

/** The second argument of a {@link FieldValidator}. */
export interface FieldValidatorContext {
  /** Aborted when a newer run starts, the field resets or unmounts. Pass it to `fetch` to cancel a stale request. */
  signal: AbortSignal;
  /**
   * The control's live native `ValidityState` (the browser's own object, not a
   * copy, so it keeps changing with the control). When the validator runs the
   * control is natively valid, because a natively invalid control is not passed
   * to the validator; read it synchronously if you need that snapshot.
   */
  validity: ValidityState;
  /** The control element. For a composite control (see `useFieldCompositeControl`) it is the control's validity target, the input that carries the native validity. */
  element: HTMLElement;
  /** The values of a composite control that holds several (a checkbox group), in the group's own order. Absent for every other control. */
  values?: readonly string[];
}

/**
 * Validates the control's current value. A non-empty string is the error
 * message and means invalid; `null`, `undefined` and the empty string mean
 * valid. May return a promise.
 */
export type FieldValidator = (
  value: string,
  context: FieldValidatorContext,
) => string | null | undefined | PromiseLike<string | null | undefined>;

/**
 * What a Form can do with one registered field. A Form only ever calls the
 * handle: it never treats `element()` as an input, so a composite control can
 * register without the Form knowing its parts.
 */
export interface FieldHandle {
  /** The control's `name`, or `undefined` when it has none. */
  name: string | undefined;
  /** The node used for DOM order and scrolling (the control's element; a composite control's validity target, the input that carries its native validity), or `null` when it is gone. Use `focus()` to move focus, not this node. */
  element(): HTMLElement | null;
  /** Whether the control is read-only through its own flag (a checkbox, radio or switch has no native `readOnly`); a Form applies it with the shared `canShowExternalMessage` rule. Absent means the control's element says it. */
  readonly readOnly?: boolean;
  /** Whether the field shows as invalid right now: the displayed state (the `invalid` prop when controlled, the engine or an external message otherwise). */
  readonly invalid: boolean;
  /**
   * Runs validation as a submit and resolves to whether the field is valid. A
   * run that a newer run supersedes resolves to the newest run's result. When
   * the validator throws or rejects, that run is discarded: the field is not
   * marked invalid and the promise resolves with the field's current validity
   * (it fails open), so a Form must never treat `true` as proof of server-side
   * validity; server-side validation is still required.
   */
  validate(reason: 'submit'): Promise<boolean>;
  /** Moves focus to the field's primary focus target (the control itself for a native control). */
  focus(): void;
  /**
   * Shows a message that comes from the Form (its `errors` map merged with the
   * form-level validator, one slot per field), or clears it with `undefined`
   * (an empty string counts as `undefined`). A message makes the field invalid
   * through the same path as an engine error (the controlled `onInvalidChange`
   * fires and the display follows the prop), shows after the error children,
   * the validator message and the native message, is mirrored with
   * `setCustomValidity` unless the control is natively invalid, and is never
   * announced by the field (the Form announces). It is ignored for a disabled,
   * read-only or otherwise barred control, the same skip as `validate`;
   * clearing always works. The user's next change clears it before the usual
   * re-validation, and so does `reset()`; validation runs never clear it.
   */
  setExternalMessage(message: string | undefined): void;
  /** Clears the invalid state, the external message, the custom validity and any pending validation. */
  reset(): void;
}

/**
 * The registration seam between a Form and its fields. A Form provides it; a
 * field outside a Form sees `null`. While a seam is present and the control's
 * own form is the seam's form (`formElement()`), the field's form `submit`
 * listener does not run validation (the Form calls `handle.validate('submit')`
 * once per field, so the validator is not called twice); the native `invalid`
 * listener stays. A control associated with another form keeps the standalone
 * behaviour. A validator that throws fails open, see {@link FieldHandle.validate}.
 *
 * A Form must give `register` and `notify` a stable identity (memoise them):
 * a field re-registers whenever `register` changes.
 */
export interface FieldFormSeam {
  /** Registers a field and returns its unregister function. Calling it again for the same handle is harmless. The handle's identity is stable from `register` to the returned unregister function; a field that re-registers (a swapped control, a new seam) passes a new handle. */
  register(handle: FieldHandle): () => void;
  /**
   * Called by a registered field, in a layout effect, when its displayed
   * `invalid` state changes and when its external message is cleared by a user
   * change. The Form reads the handle again.
   */
  notify(handle: FieldHandle): void;
  /** The Form's own `<form>` element, or `null` before it mounts. */
  formElement(): HTMLFormElement | null;
  /** While `true`, fields announce nothing: the Form announces one summary instead. */
  announcementsSuppressed: boolean;
}

/** Provided by a Form (F1b). Fields read it to register themselves and to stay silent while the Form announces a summary. */
export const FieldFormContext = createContext<FieldFormSeam | null>(null);

/** What the error part tells its Field. Mutated in place, never rendered from. */
export interface FieldErrorInfo {
  hasChildren: boolean;
  element: HTMLElement | null;
  /** A `Field.Error` part is mounted (it renders nothing while there is no message, so `element` can be `null` while it is present). */
  present: boolean;
}

/** The public value of `Field.Root`'s context, what `useFieldContext()` returns. */
export interface FieldContextValue {
  /** The ids of the parts. `control` follows a consumer `id` on the control once it registers. */
  ids: { control: string; label: string; description: string; error: string };
  invalid: boolean;
  validating: boolean;
  required: boolean;
  /** The Field's own `disabled` OR the surrounding Fieldset's. */
  disabled: boolean;
  readOnly: boolean;
  /** A `Field.Description` is mounted. */
  hasDescription: boolean;
  /** A `Field.Error` is currently rendering. */
  hasError: boolean;
  /** The label is not a native `<label>` (an `asChild` span, say), so the control needs `aria-labelledby`. */
  labelledBy: boolean;
  /** The message text from the validator, if any. */
  validatorMessage: string | undefined;
  /** The browser's `validationMessage` for a natively invalid control, if any. */
  nativeMessage: string | undefined;
  /** The message a Form pushed into this field, if any (it shows after the error children, the validator and the native message). */
  externalMessage: string | undefined;
}

/** Whether the label names the control through `for` (a labelable element) or the control names itself with `aria-labelledby` (a group). */
export type FieldLabelMode = 'for' | 'labelledby';

/**
 * @internal What a composite control (several inputs behind one Field) tells
 * the Field so the validation engine and the Form can treat it as one control.
 * Every member is read lazily, at event or effect time, never during render.
 */
export interface FieldControlAdapter {
  /** The control's value as one string, what the validator receives. */
  value(): string;
  /** The group's values, passed to the validator context as `values`. */
  values?(): readonly string[];
  /** The input that carries the native validity (`validity`, `setCustomValidity`, `:disabled`, `form`), or `null` while it is not mounted. */
  validityTarget(): HTMLElement | null;
  /** Moves focus to the control's primary focus target. */
  focus(): void;
  /** The `name` a Form's `errors` map is looked up by. */
  name(): string | undefined;
  /** Whether the control is read-only: a read-only composite is barred from validation and takes no Form message, as a read-only text input is (a checkbox, radio or switch has no native `readOnly`, so the engine cannot read it off the input). */
  readOnly(): boolean;
  labelMode: FieldLabelMode;
}

/** @internal What the parts of the Field entry share on top of the public value. Not exported from the entry. */
export interface FieldInternalContextValue extends FieldContextValue {
  /** How `Field.Label` points at the control: `for` (default) or, once a group registers with `labelMode: 'labelledby'`, not at all (the group renders `aria-labelledby`). */
  labelMode: FieldLabelMode;
  /** Called by the control. Returns the unregister function. A composite control passes an adapter. */
  registerControl(
    element: HTMLElement,
    id: string | undefined,
    adapter?: FieldControlAdapter,
  ): () => void;
  registerDescription(): () => void;
  registerError(): () => void;
  registerLabelledBy(): () => void;
  errorInfo: MutableRefObject<FieldErrorInfo>;
  /** Event hooks the control calls. */
  controlEvents: {
    onBlur(): void;
    onChange(isComposing: boolean): void;
    onCompositionStart(): void;
    onCompositionEnd(): void;
  };
}

/** The public value of `Fieldset.Root`'s context, what `useFieldsetContext()` returns. */
export interface FieldsetContextValue {
  ids: { legend: string; description: string; error: string };
  disabled: boolean;
  invalid: boolean;
}

/** @internal What the parts of the Fieldset share on top of the public value. Not exported from the entry. */
export interface FieldsetInternalContextValue extends FieldsetContextValue {
  registerDescription(): () => void;
  registerError(): () => void;
  /** `native` is whether the legend is a real `<legend>` element; a group not named natively gets `aria-labelledby`. */
  registerLegend(native: boolean): () => void;
}

export const FieldContext = createContext<FieldInternalContextValue | null>(null);
export const FieldsetContext = createContext<FieldsetInternalContextValue | null>(null);

/** The surrounding Field's context, or `null` outside one. It never throws. */
export function useFieldContext(): FieldContextValue | null {
  return useContext(FieldContext);
}

/** The surrounding Fieldset's context, or `null` outside one. It never throws. */
export function useFieldsetContext(): FieldsetContextValue | null {
  return useContext(FieldsetContext);
}

/** @internal The Field context for a part that cannot work without a Field.Root. */
export function useRequiredFieldContext(part: string): FieldInternalContextValue {
  const context = useContext(FieldContext);
  invariant(context, `${part} must be rendered inside Field.Root`);
  return context;
}

/** @internal The Fieldset context for a part that cannot work without a Fieldset.Root. */
export function useRequiredFieldsetContext(part: string): FieldsetInternalContextValue {
  const context = useContext(FieldsetContext);
  invariant(context, `${part} must be rendered inside Fieldset.Root`);
  return context;
}

/** @internal A count-based registration, so two StrictMode mounts or two parts of one kind never unbalance it. */
export function useCounter(): [boolean, () => () => void] {
  const [count, setCount] = useState(0);
  const register = useCallback(() => {
    setCount((value) => value + 1);
    return () => setCount((value) => value - 1);
  }, []);
  return [count > 0, register];
}

/** @internal The state attributes every part of a Field carries, from the Field's context. */
export function partState(field: FieldContextValue): FieldStateProps {
  return getFieldStateProps({
    invalid: field.invalid,
    validating: field.validating,
    required: field.required,
    disabled: field.disabled,
    readOnly: field.readOnly,
  });
}

/** The five state attributes a Field part owns. */
export const STATE_KEYS = [
  'data-invalid',
  'data-validating',
  'data-required',
  'data-disabled',
  'data-readonly',
] as const;

/** The two state attributes a Fieldset part owns. */
export const GROUP_STATE_KEYS = ['data-invalid', 'data-disabled'] as const;

/**
 * @internal For an `asChild` part: reads the keys the part owns from the single
 * child element's props and clears them on the child (set to `undefined`, which
 * the shared Slot's merge treats as unset), so the part's own value wins instead
 * of the child's. It returns what the child had, so a part can fold a consumer
 * `id`, `disabled`, `aria-describedby` and the like into its own inputs rather
 * than lose them. A children value that is not a single element is returned
 * unchanged. The Slot's merge rule itself is untouched.
 */
export function liftOwned(
  children: ReactNode,
  keys: readonly string[],
): { children: ReactNode; lifted: Record<string, unknown> } {
  if (!isValidElement(children)) return { children, lifted: {} };
  const element = children as ReactElement<Record<string, unknown>>;
  const lifted: Record<string, unknown> = {};
  const cleared: Record<string, undefined> = {};
  for (const key of keys) {
    if (key in element.props) {
      lifted[key] = element.props[key];
      cleared[key] = undefined;
    }
  }
  return Object.keys(cleared).length > 0
    ? { children: cloneElement(element, cleared), lifted }
    : { children, lifted };
}
