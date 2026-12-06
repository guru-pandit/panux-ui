'use client';

import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type Ref,
} from 'react';
import { useFormStatus } from 'react-dom';
import { announce } from '../announce/announce';
import { FieldFormContext, type FieldFormSeam, type FieldHandle } from '../Field/Field';
import { canShowExternalMessage } from '../Field/useFieldValidation';
import { Slot, type SlotProps } from '../Slot/Slot';
import { useAction, type ActionState } from '../useAction/useAction';
import { useControllableState } from '../useControllableState/useControllableState';
import { useMergedRefs } from '../useMergedRefs/useMergedRefs';
import type { FormErrors, FormValidator } from '../validation/validation';
import { warnOnce } from '../warn/warn';

export type { ActionState, FormErrors, FormValidator };

/** What `useFormContext()` returns: the Form's displayed lifecycle state and its two live flags. */
export interface FormContextValue {
  /** The displayed lifecycle state (the `state` prop when controlled). */
  state: ActionState;
  /** `true` while any registered field shows as invalid, or while an unmapped message or an unregistered invalid control blocks the form. */
  invalid: boolean;
  /** `true` from the start of a submit until its validation has settled. */
  validating: boolean;
}

const FormContext = createContext<FormContextValue | null>(null);

/** The surrounding Form's state, or `null` outside one. It never throws. */
export function useFormContext(): FormContextValue | null {
  return useContext(FormContext);
}

/** The props both arms share: the native form props minus `noValidate` (the Form owns it) and the two function-valued ones typed by each arm. */
type FormBaseProps = Omit<ComponentPropsWithoutRef<'form'>, 'noValidate' | 'action'> & {
  /**
   * The displayed lifecycle state (`idle`, `pending`, `success`, `error`),
   * which makes it controlled. There is no `defaultState`: uncontrolled, the
   * state starts at `idle`. On the `onAction` arm the transitions `onAction`
   * causes are reported through `onStateChange` and, controlled, do not change
   * what is displayed. On the `action` arm Form only knows that the action is
   * pending (through `useFormStatus`); `success` and `error` can only come from
   * this prop, for example from `useActionState`.
   */
  state?: ActionState;
  /** Called with each state the lifecycle moves to, in both modes. Not called when you change `state` yourself. */
  onStateChange?: (state: ActionState) => void;
  /**
   * Milliseconds after `success` or `error` before the state returns to
   * `idle` (the `onAction` arm). `0`, a negative number, `NaN` or `Infinity`
   * keep the state until the next submit or a reset. An invalid submit does not
   * start this timer.
   * @default 2000
   */
  resetAfter?: number;
  /** Announced politely once when the state becomes `pending`. No message when omitted or empty. */
  pendingLabel?: string;
  /** Announced politely once when the state becomes `success`. No message when omitted or empty. */
  successLabel?: string;
  /** Announced politely once when the state becomes `error`. No message when omitted or empty. */
  errorLabel?: string;
  /** Announced politely once when a submit is stopped because the form is invalid, and when new `errors` arrive. No message when omitted or empty. */
  invalidLabel?: string;
  /**
   * Messages to show on the fields, by field `name`, for example the map a
   * server returned. It is compared by CONTENT, not identity, so a new object
   * with the same entries does nothing; a content change after mount applies
   * every entry, moves focus to the first invalid control and announces
   * `invalidLabel`. An entry goes away when the user changes that field and
   * when a new submit starts, and it is applied again when a submission
   * settles, whatever its outcome and even when the form was invalid (so the
   * same server error twice in a row survives React 19's automatic form reset).
   * A user reset (the reset button or `form.reset()`) also dismisses them until
   * the next submit settles or the content changes; on the `action` arm React's
   * own reset after a submission does not. A name that no Field can show, because
   * none has that `name` or its control is disabled or read-only, is ignored
   * (with a development warning) and never blocks the form. The key `''` is
   * ignored silently.
   */
  errors?: Readonly<Record<string, string>>;
  /**
   * Render the single child element (it must render a `<form>`, for example
   * `next/form`) in place of the `<form>`, merging this component's props and
   * ref onto it through the shared `Slot`. With `asChild` the pending
   * bridge for the `action` arm is not rendered.
   */
  asChild?: boolean;
};

/** The `onAction` arm: a client handler that receives the form data. */
export interface FormOnActionProps extends FormBaseProps {
  /**
   * Called when the form is submitted and valid, with EXACTLY ONE argument: a
   * snapshot `FormData` taken when the submit started (including the submitter's
   * `name` and `value`). This is the shape of a Server Action, so one can be
   * passed as is. While the returned promise is pending the Form is busy and
   * further submits are ignored; its settlement moves the state to `success`
   * (resolved) or `error` (rejected or thrown). A synchronous return leaves the
   * state at `idle`. If it resolves with a {@link FormErrors} map (a plain object
   * with at least one non-empty string value) the state goes to `idle`, the
   * messages are shown on the fields by `name`, focus moves to the first invalid
   * control and `invalidLabel` is announced; any other resolved value is a
   * success. A key of that map that no Field can show (no Field has that `name`,
   * or its control is disabled or read-only) is ignored with a development
   * warning and does not block the form, as for the `errors` prop. A rejection is
   * absorbed into the state, never rethrown.
   */
  onAction: (formData: FormData) => void | FormErrors | PromiseLike<void | FormErrors>;
  /**
   * Validates the whole form at submit time, in parallel with every Field's own
   * validation. See {@link FormValidator}. A thrown error or a rejection fails
   * open (the form is treated as valid, with a development warning). A key
   * that no Field can show (no Field has that `name`, or its control is disabled
   * or read-only) blocks the submit and warns, because nobody could see it.
   */
  validate?: FormValidator;
  action?: never;
}

/** The `action` arm: a native URL or a React 19 form action function. Form validates, then lets the action run. */
export interface FormActionProps extends FormBaseProps {
  /** A URL, or a function (a Server Action, say) that React 19 runs on submit. Passed through unchanged. */
  action: string | ((formData: FormData) => void | Promise<void>);
  onAction?: never;
  validate?: never;
}

export type FormRootProps = FormOnActionProps | FormActionProps;

type FormDomProps = ComponentPropsWithoutRef<'form'>;
type SubmitEvt = Parameters<NonNullable<FormDomProps['onSubmit']>>[0];
type ResetEvt = Parameters<NonNullable<FormDomProps['onReset']>>[0];

/** The message for a displayed state. A `switch`, never an object lookup. */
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

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return (
    value !== null &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof (value as { then?: unknown }).then === 'function'
  );
}

/**
 * The non-empty string entries of a plain object (own keys only, held in a Map so a key such as `__proto__` is
 * ordinary data). Empty for an array, a class instance, a number, a Response ...; `onSkipped` hears each own key
 * whose value is empty or not a string.
 */
function readErrorMap(value: unknown, onSkipped?: (key: string) => void): Map<string, string> {
  const map = new Map<string, string>();
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return map;
  const proto = Object.getPrototypeOf(value) as unknown;
  if (proto !== Object.prototype && proto !== null) return map;
  for (const key of Object.keys(value)) {
    const message = (value as Record<string, unknown>)[key];
    if (typeof message === 'string' && message !== '') map.set(key, message);
    else onSkipped?.(key);
  }
  return map;
}

/** The same map, or `null` when it has no entry. */
function toErrorMap(value: unknown): Map<string, string> | null {
  const map = readErrorMap(value);
  return map.size > 0 ? map : null;
}

/** A stable text key for a map's content, so a new object with the same entries is not a change. */
function contentKey(map: Map<string, string> | null): string {
  if (!map) return '';
  return JSON.stringify([...map.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

function snapshotOf(form: HTMLFormElement, submitter: HTMLElement | null): FormData {
  if (submitter) {
    try {
      return new FormData(form, submitter);
    } catch {
      // An engine without the two-argument constructor: take the form and add the submitter by hand.
      const data = new FormData(form);
      const named = submitter as HTMLButtonElement;
      if (named.name) data.append(named.name, named.value);
      return data;
    }
  }
  return new FormData(form);
}

function copyOf(data: FormData): FormData {
  const copy = new FormData();
  data.forEach((value, key) => copy.append(key, value));
  return copy;
}

/** Reads `useFormStatus` inside the `<form>` and reports `pending` upward. Renders nothing. */
function FormStatusBridge({ onPending }: { onPending: (pending: boolean) => void }) {
  const { pending } = useFormStatus();
  useEffect(() => {
    onPending(pending);
  }, [pending, onPending]);
  return null;
}

/** The form-associated controls a native check can run on. */
function isCheckable(element: Element): element is HTMLInputElement {
  return typeof (element as HTMLInputElement).validity === 'object';
}

/**
 * A headless `<form>` that owns the submit lifecycle and coordinates its
 * Fields. It provides the registration seam every `Field.Root` reads, so the
 * Form validates all of them in one pass.
 *
 * On a submit it first runs your `onSubmit` (a `preventDefault` there stops the
 * Form), then prevents the native submit and, unless the submitter has
 * `formNoValidate`, runs every registered Field's validation, the native
 * validity of controls that are not in a Field and the form-level `validate`,
 * all in parallel against one snapshot of the form data. When anything is
 * invalid it focuses the first invalid control in document order, announces
 * `invalidLabel` once and stops: the state stays `idle` and `onAction` is not
 * called. When all is valid it calls `onAction(formData)` with exactly one
 * argument and follows `idle -> pending -> success | error`. A submit while
 * the Form is validating or pending is ignored. The Form is invalid while any
 * Field shows as invalid, so a Field with a controlled `invalid` of `true`
 * blocks every submit until its `onInvalidChange` handler clears the prop.
 *
 * The `action` arm (a URL or a function) validates the same way and then
 * submits the form again once, with an internal flag, so React 19 or the
 * browser performs the action. The second submit is queued as a timer task
 * after the first submit event has finished (a browser ignores `requestSubmit`
 * while it is still firing the first event); a reset, an unmount or a newer
 * submit before it runs cancels it, so the action runs after validation and a
 * moment later, never inside the click's own event. `noValidate` is set on that arm only after
 * hydration, so without JavaScript the browser's own validation still applies.
 * The `onAction` arm renders `noValidate` and defaults `method` to `post`, so
 * values never reach the URL before hydration.
 *
 * It exposes `data-state` (always `idle`, `pending`, `success` or `error`),
 * `data-invalid`, `data-validating` and `aria-busy` while pending, applied
 * after the rest props so they cannot be overridden. It announces through the
 * global `announce()`, politely, and only the labels you pass; there are no
 * built-in strings and the first render announces nothing. A reset (the reset
 * button, `form.reset()` or React 19's automatic reset) clears every message
 * the Form pushed, the blocked flag and any validation in flight; a pending
 * action is not cancelled. The ref is the `<form>` element (or the `asChild`
 * element).
 */
export const FormRoot = forwardRef<HTMLFormElement, FormRootProps>(function FormRoot(
  props,
  forwardedRef,
) {
  const {
    state: stateProp,
    onStateChange,
    resetAfter = 2000,
    pendingLabel,
    successLabel,
    errorLabel,
    invalidLabel,
    errors,
    asChild,
    onAction,
    validate,
    action,
    method,
    onSubmit,
    onReset,
    children,
    ...rest
  } = props;
  const onActionArm = typeof onAction === 'function';

  const formRef = useRef<HTMLFormElement | null>(null);
  const mergedRef = useMergedRefs<HTMLFormElement>(formRef, forwardedRef);

  const [displayed, setDisplayed] = useControllableState<ActionState>({
    value: stateProp,
    defaultValue: 'idle',
    onChange: onStateChange,
    name: 'Form',
  });

  // What the returned map of the last `onAction` was; read by the submit after the run settles.
  const returnedRef = useRef<unknown>(undefined);
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  const { run, state: runState } = useAction<[FormData], unknown>(
    (formData) => {
      returnedRef.current = undefined;
      // EXACTLY one argument: a Server Action receives the form data and nothing else.
      const returned = onActionRef.current?.(formData);
      if (isThenable(returned)) {
        return Promise.resolve(returned).then((value) => {
          returnedRef.current = value;
          return value;
        });
      }
      returnedRef.current = returned;
      return returned;
    },
    {
      resetAfter,
      onStateChange: setDisplayed,
      resolveAs: (value) => (toErrorMap(value) ? 'idle' : 'success'),
    },
  );

  const [invalid, setInvalid] = useState(false);
  const [validating, setValidating] = useState(false);

  // Everything the stable callbacks read, refreshed during render like `useAction` does for its handler.
  const latest = useRef({ displayed, runState, invalidLabel, validate });
  latest.current = { displayed, runState, invalidLabel, validate };

  const registry = useRef(new Set<FieldHandle>());
  const suppressed = useRef(false);
  const blocked = useRef(false);
  const mounted = useRef(false);
  const submitId = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const validatingRef = useRef(false);
  // `onAction` has been called and has not settled yet (the state prop can lag behind it).
  const acting = useRef(false);
  const bypass = useRef(false);
  const bridgePending = useRef(false);

  // The messages by layer. The effective message of a name is errors prop, then the returned map, then the validator.
  const layers = useRef({
    prop: new Map<string, string>(),
    returned: new Map<string, string>(),
    validator: new Map<string, string>(),
    dismissed: new Set<string>(),
    // A submit hides the `errors` prop entries until its submission settles (or the content changes).
    propHidden: false,
  });

  const effective = useCallback((name: string | undefined): string | undefined => {
    if (name === undefined || name === '') return undefined;
    const { prop, returned, validator, dismissed } = layers.current;
    const fromProp = layers.current.propHidden || dismissed.has(name) ? undefined : prop.get(name);
    return fromProp ?? returned.get(name) ?? validator.get(name);
  }, []);

  const recompute = useCallback(() => {
    let next = blocked.current;
    if (!next) {
      for (const handle of registry.current) {
        if (handle.invalid) {
          next = true;
          break;
        }
      }
    }
    setInvalid(next);
  }, []);

  /** Pushes the effective message to every registered handle (one slot per field, `undefined` clears it). */
  const applyAll = useCallback(() => {
    for (const handle of registry.current) handle.setExternalMessage(effective(handle.name));
  }, [effective]);

  const register = useCallback(
    (handle: FieldHandle) => {
      registry.current.add(handle);
      const message = effective(handle.name);
      if (message !== undefined) handle.setExternalMessage(message);
      recompute();
      return () => {
        registry.current.delete(handle);
        recompute();
      };
    },
    [effective, recompute],
  );
  const notify = useCallback(() => recompute(), [recompute]);
  const formElement = useCallback(() => formRef.current, []);

  // The seam is created once and never changes identity; `announcementsSuppressed` is read live, so a field that
  // commits later still sees the current value.
  const seam = useMemo<FieldFormSeam>(
    () => ({
      register,
      notify,
      formElement,
      get announcementsSuppressed() {
        return suppressed.current;
      },
    }),
    [register, notify, formElement],
  );

  /** The handles of Fields whose control belongs to this form (registration order: only `focusFirst` orders by the document). */
  const eligibleHandles = useCallback((form: HTMLFormElement) => {
    const found: Array<{ handle: FieldHandle; element: HTMLElement }> = [];
    for (const handle of registry.current) {
      const element = handle.element();
      if (!element || !element.isConnected) continue;
      if ((element as HTMLInputElement).form !== form) continue;
      found.push({ handle, element });
    }
    return found;
  }, []);

  /** Focuses the earliest of the given controls in document order: through the handle for a Field, `reportValidity` for a bare control. */
  const focusFirst = useCallback(
    (candidates: Array<{ element: HTMLElement; handle?: FieldHandle }>) => {
      const first = [...candidates].sort((a, b) =>
        a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
      )[0];
      if (!first) return;
      if (first.handle) first.handle.focus();
      else {
        // A bare control: focus it, then let the browser show its own message (`reportValidity` also focuses in a browser, not in every engine).
        first.element.focus();
        (first.element as HTMLInputElement).reportValidity();
      }
    },
    [],
  );

  const announceInvalid = useCallback(() => {
    const label = latest.current.invalidLabel;
    if (label) announce(label, { politeness: 'polite' });
  }, []);

  /** The Fields of this form that can show a message: the one shared rule (`canShowExternalMessage`) the Field applies too. */
  const showableHandles = useCallback(
    (form: HTMLFormElement) =>
      eligibleHandles(form).filter(({ handle, element }) =>
        canShowExternalMessage(element, handle.readOnly),
      ),
    [eligibleHandles],
  );

  /** The keys of a map that no Field of this form can show (the key `''` always counts, unless `ignoreEmpty`). */
  const unmatchedKeys = useCallback(
    (map: Map<string, string>, form: HTMLFormElement, ignoreEmpty = false) => {
      const names = new Set<string | undefined>();
      for (const { handle } of showableHandles(form)) names.add(handle.name);
      return [...map.keys()].filter((key) => (key === '' ? !ignoreEmpty : !names.has(key)));
    },
    [showableHandles],
  );

  /** Warns once about validator messages that no Field can show. Returns whether any did (such a submit is blocked). */
  const reportUnmapped = useCallback(
    (map: Map<string, string>, form: HTMLFormElement) => {
      const keys = unmatchedKeys(map, form);
      if (keys.length === 0) return false;
      if (process.env.NODE_ENV !== 'production')
        warnOnce(
          'Form:unmapped-errors',
          `Form: a message names no registered Field that can show it (${keys.map((key) => (key === '' ? '""' : `"${key}"`)).join(', ')}), so nobody can see it and the submit was blocked. A Field whose control is disabled or read-only cannot show a message. Give every message the \`name\` of an editable Field control; for a schema, add \`refine(..., { path: ['fieldName'] })\`.`,
        );
      return true;
    },
    [unmatchedKeys],
  );

  /** Warns once about `errors` or returned messages that no Field can show. They are ignored and never block. */
  const reportUnmatched = useCallback(
    (map: Map<string, string>, form: HTMLFormElement, source: 'prop' | 'returned') => {
      const keys = unmatchedKeys(map, form, source === 'prop');
      if (keys.length === 0) return;
      if (process.env.NODE_ENV !== 'production')
        warnOnce(
          'Form:unmatched-errors',
          `Form: ${source === 'prop' ? 'the `errors` prop' : 'the map `onAction` returned'} names no registered Field that can show it (${keys.map((key) => `"${key}"`).join(', ')}), so those messages are ignored. A Field whose control is disabled or read-only cannot show a message. Use the \`name\` of an editable Field control as the key.`,
        );
    },
    [unmatchedKeys],
  );

  /** The submit: validate everything, then either stop (invalid) or hand over (valid). Returns once the work is started. */
  const submit = useCallback(
    async (form: HTMLFormElement, submitter: HTMLElement | null) => {
      const skip = Boolean((submitter as HTMLButtonElement | null)?.formNoValidate);
      const snapshot = snapshotOf(form, submitter);
      const id = ++submitId.current;
      controller.current?.abort();
      const abort = new AbortController();
      controller.current = abort;
      suppressed.current = true;
      blocked.current = false;
      layers.current.dismissed.clear();
      layers.current.returned.clear();
      layers.current.validator.clear();
      layers.current.propHidden = true;
      applyAll();
      const stale = () => id !== submitId.current || !mounted.current;

      let invalidHandles: Array<{ element: HTMLElement; handle?: FieldHandle }> = [];
      let unmapped = false;

      if (!skip) {
        validatingRef.current = true;
        setValidating(true);
        const eligible = eligibleHandles(form);
        const validator = latest.current.validate;

        const runValidator = async (): Promise<Map<string, string>> => {
          if (!validator) return new Map();
          try {
            const result = await validator(copyOf(snapshot), { signal: abort.signal });
            return readErrorMap(result, (key) => {
              if (process.env.NODE_ENV !== 'production')
                warnOnce(
                  'Form:empty-message',
                  `Form: validate returned an empty or non-string message for "${key}". It was ignored (the form is treated as valid for that field); return a non-empty string.`,
                );
            });
          } catch {
            if (process.env.NODE_ENV !== 'production')
              warnOnce(
                'Form:validate-threw',
                'Form: validate threw or rejected. The run was discarded and the form was not marked invalid; return messages instead of throwing.',
              );
            return new Map();
          }
        };

        const [fieldResults, validatorMap] = await Promise.all([
          Promise.all(eligible.map(({ handle }) => handle.validate('submit'))),
          runValidator(),
        ]);
        if (stale()) return;

        layers.current.validator = validatorMap;
        unmapped = validatorMap.size > 0 && reportUnmapped(validatorMap, form);
        applyAll();

        const owned = new Set<Element>(eligible.map((entry) => entry.element));
        eligible.forEach(({ handle, element }, index) => {
          const pushed =
            effective(handle.name) !== undefined && canShowExternalMessage(element, handle.readOnly);
          if (fieldResults[index] === false || pushed || handle.invalid) {
            invalidHandles.push({ element, handle });
          }
        });
        // Controls that are not in a Field: read `validity.valid` (never `checkValidity()`, which fires `invalid` and would run validators twice).
        const bare: Array<{ element: HTMLElement }> = [];
        for (const control of Array.from(form.elements)) {
          if (owned.has(control) || !isCheckable(control)) continue;
          if (control.willValidate && !control.validity.valid) bare.push({ element: control });
        }
        invalidHandles = invalidHandles.concat(bare);
        blocked.current = unmapped || bare.length > 0;
        validatingRef.current = false;
        setValidating(false);
      }

      recompute();
      if (invalidHandles.length > 0 || unmapped) {
        suppressed.current = false;
        // No new answer replaced the `errors` entries, so they come back (a field the user edited since still shows its own message).
        layers.current.propHidden = false;
        applyAll();
        recompute();
        focusFirst(invalidHandles);
        announceInvalid();
        return;
      }
      suppressed.current = false;

      if (onActionRef.current) {
        acting.current = true;
        const result = await run(snapshot).finally(() => {
          acting.current = false;
        });
        if (stale()) return;
        // The submission settled (any status, even before React rendered `pending`): the `errors` entries show again.
        layers.current.propHidden = false;
        const returned = result.status === 'success' ? toErrorMap(returnedRef.current) : null;
        if (returned) layers.current.returned = returned;
        applyAll();
        recompute();
        if (!returned) return;
        // As in the `errors` flow: a key no Field can show is ignored with a warning and never blocks.
        reportUnmatched(returned, form, 'returned');
        const shown = showableHandles(form).filter(({ handle }) => effective(handle.name) !== undefined);
        if (shown.length === 0) return;
        focusFirst(shown);
        announceInvalid();
        return;
      }

      // The action arm: submit again, once, with the bypass flag, so React or the browser performs the action. The
      // re-submit is deferred to a later task: with synchronous validation this code still runs in a microtask of the
      // first submit event, while the browser's "firing submission events" flag is set, and `requestSubmit` then
      // returns without firing a second event (Chromium and WebKit never run the action, Firefox only on Enter).
      // A reset, an unmount or a newer submit before the timer fires makes this one stale and cancels it.
      window.setTimeout(() => {
        if (stale() || !form.isConnected) return;
        bypass.current = true;
        try {
          if (submitter && typeof form.requestSubmit === 'function') form.requestSubmit(submitter);
          else form.requestSubmit();
        } catch {
          form.requestSubmit();
        } finally {
          bypass.current = false;
        }
      }, 0);
    },
    [
      announceInvalid,
      applyAll,
      effective,
      eligibleHandles,
      focusFirst,
      recompute,
      reportUnmapped,
      reportUnmatched,
      run,
      showableHandles,
    ],
  );

  const handleSubmit = (event: SubmitEvt) => {
    // The second dispatch of the action arm: the consumer's `onSubmit` already ran on the first.
    if (bypass.current) return;
    onSubmit?.(event);
    // A consumer `preventDefault` stops the Form: no validation, no action.
    if (event.defaultPrevented) return;
    event.preventDefault();
    const busy =
      validatingRef.current ||
      acting.current ||
      latest.current.runState === 'pending' ||
      latest.current.displayed === 'pending' ||
      bridgePending.current;
    if (busy) return;
    const native = event.nativeEvent as SubmitEvent;
    void submit(event.currentTarget, native.submitter ?? null);
  };

  const handleReset = (event: ResetEvt) => {
    onReset?.(event);
    // A consumer `preventDefault` cancels the reset, so the Form clears nothing. Each Field's own native `reset`
    // listener has already run (it clears the Field's own state), so the messages the Form pushed are pushed again.
    if (event.defaultPrevented) {
      applyAll();
      recompute();
      return;
    }
    // A user reset dismisses the `errors` entries too. The one exception is the action arm while a submission is
    // unsettled: React 19's automatic reset after the action must not hide them, they come back when it settles.
    if (onActionArm || !layers.current.propHidden) {
      for (const key of layers.current.prop.keys()) layers.current.dismissed.add(key);
    }
    submitId.current += 1;
    controller.current?.abort();
    controller.current = null;
    suppressed.current = false;
    validatingRef.current = false;
    blocked.current = false;
    layers.current.returned.clear();
    layers.current.validator.clear();
    for (const handle of registry.current) handle.reset();
    setValidating(false);
    recompute();
  };

  // Mount bookkeeping: an unmount aborts the validator and makes every in-flight submit stale.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      submitId.current += 1;
      controller.current?.abort();
      controller.current = null;
    };
  }, []);

  // The action arm renders no `noValidate` (so without JavaScript the browser validates); it is set after hydration.
  useLayoutEffect(() => {
    const form = formRef.current;
    if (!form || onActionArm) return;
    const previous = form.noValidate;
    form.noValidate = true;
    return () => {
      form.noValidate = previous;
    };
  }, [onActionArm]);

  useEffect(() => {
    if (!asChild) return;
    const form = formRef.current;
    if (form && form.tagName !== 'FORM') {
      if (process.env.NODE_ENV !== 'production')
        warnOnce(
          'Form:asChild-not-form',
          'Form with asChild needs a child that renders a <form> element (for example next/form); the child rendered something else, so submit handling will not work.',
        );
    }
  }, [asChild]);

  // A user change dismisses that field's message: the Field clears its own slot, the Form forgets the entry.
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const onChange = (event: Event) => {
      const name = (event.target as HTMLInputElement | null)?.name;
      if (!name) return;
      layers.current.dismissed.add(name);
      layers.current.returned.delete(name);
      layers.current.validator.delete(name);
    };
    form.addEventListener('input', onChange);
    form.addEventListener('change', onChange);
    return () => {
      form.removeEventListener('input', onChange);
      form.removeEventListener('change', onChange);
    };
  }, []);

  // The `errors` prop, by content.
  const errorMap = useMemo(() => toErrorMap(errors), [errors]);
  const errorsKey = contentKey(errorMap);
  const appliedKey = useRef<string | null>(null);
  useEffect(() => {
    layers.current.prop = errorMap ?? new Map();
    layers.current.dismissed.clear();
    layers.current.propHidden = false;
    applyAll();
    recompute();
    const first = appliedKey.current === null;
    const changed = appliedKey.current !== errorsKey;
    appliedKey.current = errorsKey;
    if (first || !changed || !errorMap) return;
    // After mount, a content change: focus the first control that shows one, and announce once.
    const form = formRef.current;
    if (!form) return;
    const shown = showableHandles(form).filter(({ handle }) => effective(handle.name) !== undefined);
    reportUnmatched(errorMap, form, 'prop');
    if (shown.length === 0) return;
    focusFirst(shown);
    announceInvalid();
    // `errorMap` is derived from `errorsKey`'s content on purpose: this runs when the content changes, not the identity.
  }, [errorsKey]);

  // A submission settles (pending to not pending): show the errors again, after any automatic form reset.
  const wasPending = useRef(false);
  const isPending = displayed === 'pending' || runState === 'pending';
  useEffect(() => {
    if (wasPending.current && !isPending) {
      layers.current.propHidden = false;
      applyAll();
      recompute();
    }
    wasPending.current = isPending;
  }, [isPending, applyAll, recompute]);

  // The action arm cannot see its own action: pending comes from `useFormStatus`.
  const displayedRef = useRef(displayed);
  displayedRef.current = displayed;
  const reportPending = useCallback(
    (pending: boolean) => {
      bridgePending.current = pending;
      if (pending) setDisplayed('pending');
      else if (displayedRef.current === 'pending') setDisplayed('idle');
    },
    [setDisplayed],
  );

  // Announce when the displayed state changes, never on mount (same `seen` pattern as ActionButton).
  const seen = useRef<ActionState>(displayed);
  useEffect(() => {
    if (seen.current === displayed) return;
    seen.current = displayed;
    const message = labelFor(displayed, { pendingLabel, successLabel, errorLabel });
    if (message) announce(message, { politeness: 'polite' });
  }, [displayed, pendingLabel, successLabel, errorLabel]);

  const context = useMemo<FormContextValue>(
    () => ({ state: displayed, invalid, validating }),
    [displayed, invalid, validating],
  );

  // Applied after the rest props, so a consumer cannot override them without `asChild` (with it, the child's
  // own props win: see the `asChild` JSDoc of the react Form). The two flags are written inline,
  // with the same values `getFieldStateProps` gives (an empty string or absent), so the docs spec scan
  // sees exactly the three attributes a Form emits and not the five a Field emits.
  const lifecycle = {
    'data-state': displayed,
    'data-invalid': invalid ? '' : undefined,
    'data-validating': validating ? '' : undefined,
    'aria-busy': displayed === 'pending' ? (true as const) : undefined,
  };

  const common = {
    ...rest,
    ...lifecycle,
    onSubmit: handleSubmit,
    onReset: handleReset,
  };

  const element = asChild ? (
    <Slot
      ref={mergedRef as Ref<HTMLElement>}
      {...(common as unknown as SlotProps)}
      {...(onActionArm ? { noValidate: true, method: method ?? 'post' } : { action, method })}
    >
      {children}
    </Slot>
  ) : onActionArm ? (
    <form ref={mergedRef} {...common} noValidate method={method ?? 'post'}>
      {children}
    </form>
  ) : (
    <form ref={mergedRef} {...common} action={action} method={method}>
      <FormStatusBridge onPending={reportPending} />
      {children}
    </form>
  );

  return (
    <FieldFormContext.Provider value={seam}>
      <FormContext.Provider value={context}>{element}</FormContext.Provider>
    </FieldFormContext.Provider>
  );
});
