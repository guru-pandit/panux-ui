import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from 'react';
import { announce } from '../announce/announce';
import { resolveFieldMessage } from '../fieldState/fieldState';
import { useControllableState } from '../useControllableState/useControllableState';
import { warnOnce } from '../warn/warn';
import type {
  FieldControlAdapter,
  FieldErrorInfo,
  FieldFormSeam,
  FieldHandle,
  FieldValidationReason,
  FieldValidator,
  ValidateOn,
} from './FieldContext';

export interface UseFieldValidationOptions {
  invalid?: boolean;
  onInvalidChange?: (invalid: boolean) => void;
  validate?: FieldValidator;
  validateOn: ValidateOn;
  controlEl: HTMLElement | null;
  /** Set when the control is composite: the validation engine reads value, validity target, focus and name through it. */
  adapter?: FieldControlAdapter | null;
  errorInfo: MutableRefObject<FieldErrorInfo>;
  seam: FieldFormSeam | null;
}

interface Messages {
  validator: string | undefined;
  native: string | undefined;
}

const NO_MESSAGES: Messages = { validator: undefined, native: undefined };

/** The constraint-validation surface of a control; an `asChild` target that is not a form control has none of it. */
type Validatable = HTMLElement & {
  validity: ValidityState;
  validationMessage: string;
  setCustomValidity(message: string): void;
  value: string;
  disabled?: boolean;
  readOnly?: boolean;
  willValidate?: boolean;
  form?: HTMLFormElement | null;
  name?: string;
};

function asValidatable(element: HTMLElement | null): Validatable | null {
  if (!element) return null;
  const candidate = element as Partial<Validatable>;
  return candidate.validity && typeof candidate.setCustomValidity === 'function'
    ? (element as Validatable)
    : null;
}

/**
 * Whether a control can show a message a Form pushes in: it takes part in
 * validation (not disabled, also through a disabled ancestor fieldset, not
 * read-only and not barred from constraint validation). The Form asks it to
 * decide whether a message has a visible home, and `setExternalMessage` applies
 * the same rule, so the two cannot disagree. A checkbox, radio or switch has no
 * native `readOnly`, so a composite control passes its own read-only flag as
 * `readOnly`.
 */
export function canShowExternalMessage(element: HTMLElement | null, readOnly = false): boolean {
  const el = asValidatable(element);
  return (
    el !== null &&
    !readOnly &&
    !el.matches(':disabled') &&
    !el.readOnly &&
    el.willValidate !== false
  );
}

/** A native checkbox or radio: its validator value and its change commit follow the checkable rule. */
function isCheckableInput(element: HTMLElement | null): element is HTMLInputElement {
  if (!element || element.tagName !== 'INPUT') return false;
  const type = (element as HTMLInputElement).type;
  return type === 'checkbox' || type === 'radio';
}

/** What the validator receives as the value: `el.value` for most controls, and for a checkbox or radio `el.value` when checked and the empty string when not. */
function readValue(el: Validatable): string {
  return isCheckableInput(el) ? (el.checked ? el.value : '') : el.value;
}

function isThenable<T>(value: unknown): value is PromiseLike<T> {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { then?: unknown }).then === 'function'
  );
}

/**
 * The validation engine of a `Field.Root`: the `invalid` state (controlled
 * through `useControllableState`), the validating flag, the message sources,
 * the triggers (blur, change, IME composition end, form submit and the native
 * `invalid` event, form reset), the abortable and stale-proof async run, the
 * `setCustomValidity` mirroring, the announcement and the Form seam
 * registration. It is internal to the Field entry.
 *
 * Submit: with a Form seam present the Form calls each handle's
 * `validate('submit')` and this hook adds no `submit` listener work (the
 * native `invalid` listener stays), so the validator runs once. Without a seam
 * the control's own form is listened to, and a form that is not `noValidate`
 * has its submission cancelled when a synchronous validator (or the browser)
 * finds the control invalid; an asynchronous validator cannot hold a native
 * submit back, which is what the Form is for.
 */
export function useFieldValidation(options: UseFieldValidationOptions) {
  const { controlEl, seam } = options;
  const adapter = options.adapter ?? null;
  // A consumer callback that throws must not become an unhandled rejection of a run: it is re-thrown from a microtask, as the other consumer callbacks of the library are.
  const onInvalidChangeRef = useRef(options.onInvalidChange);
  const notifyInvalidChange = useCallback((next: boolean) => {
    try {
      onInvalidChangeRef.current?.(next);
    } catch (error) {
      queueMicrotask(() => {
        throw error;
      });
    }
  }, []);
  const [invalid, setInvalid] = useControllableState<boolean>({
    value: options.invalid,
    defaultValue: false,
    onChange: notifyInvalidChange,
    name: 'Field',
  });
  const [validating, setValidating] = useState(false);
  const [messages, setMessages] = useState<Messages>(NO_MESSAGES);
  // The Form's message for this field: one slot, set only through the handle, cleared by a user change, `reset()` or the Form itself, never by an engine run.
  const [external, setExternal] = useState<string | undefined>(undefined);
  // Counts user changes that cleared an external message, so the Form is notified once per clearing (see the notify effect).
  const [clearTick, setClearTick] = useState(0);
  // A fresh object per user-driven or submit result, so the announce effect runs once per result and never because of a prop change.
  const [surfaced, setSurfaced] = useState<{ announce: boolean } | null>(null);

  // Everything the stable callbacks below read; refreshed after every commit, never during render.
  const latest = useRef({
    ...options,
    adapter,
    invalidProp: options.invalid,
    invalid,
    messages,
    setInvalid,
  });
  useLayoutEffect(() => {
    latest.current = {
      ...options,
      adapter,
      invalidProp: options.invalid,
      invalid,
      messages,
      setInvalid,
    };
    onInvalidChangeRef.current = options.onInvalidChange;
  });

  /** The element that carries the native validity: the control itself, or a composite control's validity target, read live. */
  const currentTarget = useCallback((): HTMLElement | null => {
    const { adapter: current, controlEl: element } = latest.current;
    return current ? current.validityTarget() : element;
  }, []);
  // A composite control's target is only known once its parts mount: it is re-read after every commit, like the form below.
  const [targetEl, setTargetEl] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (adapter) setTargetEl(adapter.validityTarget());
  });
  const target = adapter ? targetEl : controlEl;

  const runId = useRef(0);
  // The newest run's result: a superseded run resolves to it, so every handle agrees with the final outcome.
  const latestRun = useRef<Promise<boolean>>(Promise.resolve(true));
  const controller = useRef<AbortController | undefined>(undefined);
  const ownCustomValidity = useRef(false);
  // The element this engine last wrote a custom validity to: a composite control's validity target can move (the first enabled item gets disabled), and the message must not stay behind on the old one.
  const mirroredEl = useRef<Validatable | null>(null);
  const nativeInvalid = useRef(false);
  const composing = useRef(false);
  const lastSurfaced = useRef<string | undefined>(undefined);
  // Mirrors `external` synchronously, for the callbacks that must see a message set in the same tick.
  const externalRef = useRef<string | undefined>(undefined);
  // Whether the engine itself (the browser or the validator) found the field invalid: an external message never changes it.
  const engineInvalid = useRef(false);
  // Whether the handle is registered with the Form: the notify effect stays quiet until then (the Form reads the handle when it registers).
  const registered = useRef(false);

  /** The message the user sees right now for the given sources, and where it came from: the Error's own text, else the validator's, else the native one, else the Form's. */
  const shownMessage = useCallback(
    (validator: string | undefined, native: string | undefined, withExternal: boolean) => {
      const info = latest.current.errorInfo.current;
      const text = info.hasChildren ? info.element?.textContent?.trim() || undefined : undefined;
      const resolved = resolveFieldMessage({
        hasChildren: Boolean(text),
        validatorMessage: validator,
        nativeMessage: native,
        externalMessage: withExternal ? externalRef.current : undefined,
      });
      return {
        source: resolved.source,
        message: resolved.source === 'children' ? text : resolved.message,
      };
    },
    [],
  );
  const displayedMessage = useCallback(
    (validator: string | undefined, native: string | undefined, withExternal = true) =>
      shownMessage(validator, native, withExternal).message,
    [shownMessage],
  );

  /** Asks the invalid state to become `target` unless it already is. Uncontrolled, the same-tick view follows at once so two calls in one tick cannot disagree. */
  const requestInvalid = useCallback((target: boolean) => {
    const current = latest.current;
    if (target === current.invalid) return;
    current.setInvalid(target);
    if (current.invalidProp === undefined) current.invalid = target;
  }, []);

  const cancel = useCallback(() => {
    runId.current += 1;
    controller.current?.abort();
    controller.current = undefined;
    // Nothing newer will settle: a run cut short here resolves to true and never waits on itself.
    latestRun.current = Promise.resolve(true);
  }, []);

  /** Clears the custom validity this engine left on an element that is no longer the validity target. */
  const releaseStale = useCallback((el: Validatable) => {
    const previous = mirroredEl.current;
    if (previous && previous !== el && ownCustomValidity.current) {
      previous.setCustomValidity('');
      ownCustomValidity.current = false;
    }
    if (!ownCustomValidity.current) mirroredEl.current = null;
  }, []);

  /** Keeps the native validity in step with what is displayed: it mirrors the shown message while invalid and is released when valid. */
  const mirror = useCallback(
    (el: Validatable, displayedInvalid: boolean, shown: Messages) => {
      releaseStale(el);
      if (!displayedInvalid) {
        if (ownCustomValidity.current) {
          el.setCustomValidity('');
          ownCustomValidity.current = false;
        }
        return;
      }
      if (nativeInvalid.current) return;
      const { message, source } = shownMessage(shown.validator, shown.native, true);
      if (!message) return;
      // An external message arrives without a run, so the control can be natively invalid without this engine knowing: the browser's own message stays.
      if (source === 'external' && !ownCustomValidity.current && !el.validity.valid) return;
      if (!ownCustomValidity.current || el.validationMessage !== message) {
        el.setCustomValidity(message);
        ownCustomValidity.current = true;
        mirroredEl.current = el;
      }
    },
    [shownMessage, releaseStale],
  );

  const run = useCallback(
    (reason: FieldValidationReason): Promise<boolean> => {
      const { validate, adapter: composite } = latest.current;
      const el = asValidatable(currentTarget());
      if (!el) return Promise.resolve(true);
      // A disabled (also through a disabled ancestor fieldset), read-only or otherwise barred control is not validated (the browser does not either).
      if (
        composite?.readOnly() ||
        el.matches(':disabled') ||
        el.readOnly ||
        el.willValidate === false
      ) {
        return Promise.resolve(true);
      }

      const id = ++runId.current;
      controller.current?.abort();
      controller.current = undefined;

      // Order: clear our own custom validity, read the native validity, then ask the validator.
      releaseStale(el);
      if (ownCustomValidity.current) {
        el.setCustomValidity('');
        ownCustomValidity.current = false;
      }

      const settle = (isInvalid: boolean, next: Messages) => {
        setValidating(false);
        setMessages((previous) =>
          previous.validator === next.validator && previous.native === next.native
            ? previous
            : next,
        );
        engineInvalid.current = isInvalid;
        // An external message keeps the field invalid when the engine finds it valid; only a clear (a user change, a reset or the Form) lifts it.
        const target = isInvalid || externalRef.current !== undefined;
        requestInvalid(target);
        // What is displayed: the prop when controlled, this result otherwise. The native validity follows it right now, not only on the next render.
        mirror(el, latest.current.invalidProp ?? target, next);
        if (isInvalid) {
          const message = displayedMessage(next.validator, next.native);
          if (!message && !latest.current.errorInfo.current.hasChildren) {
            warnOnce(
              'Field:invalid-no-message',
              'A Field is invalid but has no message to show: the validator returned no text and the browser gave no validationMessage. Pass children to Field.Error or return a message from the validator.',
            );
          }
          setSurfaced({ announce: reason !== 'submit' });
        } else {
          lastSurfaced.current = undefined;
          setSurfaced(null);
        }
      };

      const execute = async (): Promise<boolean> => {
        if (!el.validity.valid) {
          nativeInvalid.current = true;
          settle(true, { validator: undefined, native: el.validationMessage || undefined });
          return false;
        }
        nativeInvalid.current = false;

        if (!validate) {
          settle(false, NO_MESSAGES);
          return true;
        }

        const abort = new AbortController();
        controller.current = abort;
        let outcome: string | null | undefined;
        try {
          const values = composite?.values?.();
          const returned = validate(composite ? composite.value() : readValue(el), {
            signal: abort.signal,
            validity: el.validity,
            element: el,
            ...(values ? { values } : {}),
          });
          if (isThenable<string | null | undefined>(returned)) {
            setValidating(true);
            // Raced with the abort: a run that is superseded, reset or unmounted stops waiting at once, even for a validator that ignores its signal.
            outcome = await Promise.race([
              Promise.resolve(returned),
              new Promise<undefined>((resolve) => {
                abort.signal.addEventListener('abort', () => resolve(undefined), { once: true });
              }),
            ]);
          } else {
            outcome = returned;
          }
        } catch {
          if (id !== runId.current) return latestRun.current;
          // A validator that throws or rejects discards its run: the field is not marked invalid (it fails open; the server still validates).
          setValidating(false);
          warnOnce(
            'Field:validate-threw',
            'A Field validator threw or rejected. The run was discarded and the field was not marked invalid; return a message instead of throwing.',
          );
          return !latest.current.invalid;
        }
        if (id !== runId.current) return latestRun.current;

        if (typeof outcome === 'string' && outcome !== '') {
          settle(true, { validator: outcome, native: undefined });
          return false;
        }
        settle(false, NO_MESSAGES);
        return true;
      };

      const result = execute();
      latestRun.current = result;
      return result;
    },
    [currentTarget, displayedMessage, mirror, releaseStale, requestInvalid],
  );

  /** Shows (or clears) the message a Form pushed in. See `FieldHandle.setExternalMessage`. */
  const setExternalMessage = useCallback(
    (message: string | undefined) => {
      const next = message ? message : undefined;
      if (next === externalRef.current) return;
      if (next !== undefined) {
        // The same skip as `run`: a disabled (also through a disabled ancestor fieldset), read-only or otherwise barred control takes no message.
        if (!canShowExternalMessage(currentTarget(), latest.current.adapter?.readOnly() ?? false))
          return;
        if (process.env.NODE_ENV !== 'production' && !latest.current.errorInfo.current.present) {
          warnOnce(
            'Field:external-no-error-part',
            'A Form pushed a message into a Field that has no Field.Error, so nobody can see it. Add a Field.Error to the Field.',
          );
        }
      }
      externalRef.current = next;
      setExternal(next);
      if (next !== undefined) requestInvalid(true);
      else if (!engineInvalid.current) requestInvalid(false);
    },
    [currentTarget, requestInvalid],
  );

  const reset = useCallback(() => {
    cancel();
    externalRef.current = undefined;
    engineInvalid.current = false;
    setExternal(undefined);
    const el = asValidatable(currentTarget());
    if (el) releaseStale(el);
    if (el && ownCustomValidity.current) el.setCustomValidity('');
    ownCustomValidity.current = false;
    mirroredEl.current = null;
    nativeInvalid.current = false;
    composing.current = false;
    lastSurfaced.current = undefined;
    setValidating(false);
    setMessages(NO_MESSAGES);
    setSurfaced(null);
    requestInvalid(false);
  }, [cancel, currentTarget, releaseStale, requestInvalid]);

  // Aborts the in-flight run on unmount; a result that lands afterwards is ignored by its run id.
  useEffect(() => cancel, [cancel]);

  // Keeps the native validity in step with what is displayed after every commit.
  useLayoutEffect(() => {
    const el = asValidatable(target);
    if (el) mirror(el, invalid, messages);
  });

  // The one announcement: only for a result `run` produced, never for a prop change, mount or a suppressed seam.
  useEffect(() => {
    if (!surfaced) return;
    const current = latest.current;
    if (!current.invalid) return;
    // Never an external message: the Form announces those once, as a summary.
    const message = displayedMessage(current.messages.validator, current.messages.native, false);
    if (!message || message === lastSurfaced.current) return;
    lastSurfaced.current = message;
    if (surfaced.announce && !current.seam?.announcementsSuppressed)
      announce(message, { politeness: 'polite' });
  }, [surfaced, displayedMessage]);

  // The control's form can change (the `form` attribute, a moved element): it is re-read whenever the Field renders and the listeners follow it.
  const [formEl, setFormEl] = useState<HTMLFormElement | null>(null);
  useLayoutEffect(() => {
    setFormEl(asValidatable(target)?.form ?? null);
  });

  // Submit and reset are listened to on the control's form; a failed native check fires `invalid` on the control itself.
  useEffect(() => {
    const el = asValidatable(target);
    if (!el) return;
    const form = formEl;
    const onInvalid = () => {
      void run('submit');
    };
    const onSubmit = (event: Event) => {
      // A Form (seam) validates every field of its own form through the handle; running here too would call the validator twice. A control of another form keeps this path.
      const seamForm = latest.current.seam?.formElement();
      if (seamForm && seamForm === form) return;
      void run('submit');
      const submitter = (event as SubmitEvent).submitter as
        | (HTMLElement & { formNoValidate?: boolean })
        | null
        | undefined;
      const skipsValidation = Boolean(form?.noValidate || submitter?.formNoValidate);
      // A synchronous validator has already marked the control by now; an asynchronous one cannot hold a native submit back.
      if (!skipsValidation && el.willValidate && !el.validity.valid) event.preventDefault();
    };
    el.addEventListener('invalid', onInvalid);
    form?.addEventListener('submit', onSubmit, true);
    form?.addEventListener('reset', reset);
    return () => {
      el.removeEventListener('invalid', onInvalid);
      form?.removeEventListener('submit', onSubmit, true);
      form?.removeEventListener('reset', reset);
    };
  }, [target, formEl, run, reset]);

  // A fresh handle per registration (a swapped control registers its own): its identity is what a Form keys on, and it is stable from register to unregister.
  const createHandle = useCallback(
    (): FieldHandle => ({
      get name() {
        const composite = latest.current.adapter;
        if (composite) return composite.name() || undefined;
        return asValidatable(latest.current.controlEl)?.name || undefined;
      },
      get invalid() {
        return latest.current.invalid;
      },
      // A composite control hands the Form its validity target: the Form reads `form` off it and applies the shared `canShowExternalMessage` rule to it.
      element: () => (latest.current.adapter ? currentTarget() : latest.current.controlEl),
      get readOnly() {
        return latest.current.adapter?.readOnly() ?? false;
      },
      validate: () => run('submit'),
      focus: () => {
        const composite = latest.current.adapter;
        if (composite) composite.focus();
        else latest.current.controlEl?.focus();
      },
      setExternalMessage,
      reset,
    }),
    [currentTarget, run, setExternalMessage, reset],
  );
  const handleRef = useRef<FieldHandle | null>(null);

  // Tells the Form when the displayed invalid state changes and when a user change clears the external message. Declared after the layout effect that refreshes `latest`.
  const seen = useRef({ invalid, clearTick });
  useLayoutEffect(() => {
    const changed = seen.current.invalid !== invalid || seen.current.clearTick !== clearTick;
    seen.current = { invalid, clearTick };
    const handle = handleRef.current;
    if (changed && registered.current && handle) latest.current.seam?.notify(handle);
  });

  // Registers with the surrounding Form, if any.
  const register = seam?.register;
  useEffect(() => {
    if (!register || !controlEl) return;
    const handle = createHandle();
    handleRef.current = handle;
    const unregister = register(handle);
    registered.current = true;
    return () => {
      registered.current = false;
      handleRef.current = null;
      unregister();
    };
  }, [register, controlEl, createHandle]);

  const controlEvents = useMemo(() => {
    const shouldRevalidate = () => latest.current.validateOn === 'change' || latest.current.invalid;
    /** Dismisses the external message because the user changed the value. Returns whether there was one. */
    const clearExternal = () => {
      if (externalRef.current === undefined) return false;
      externalRef.current = undefined;
      setExternal(undefined);
      if (!engineInvalid.current) requestInvalid(false);
      setClearTick((tick) => tick + 1);
      return true;
    };
    return {
      onBlur() {
        composing.current = false;
        if (latest.current.validateOn === 'blur') void run('blur');
      },
      onChange(isComposing: boolean) {
        // IME: nothing is validated or announced mid-composition; compositionend validates once.
        if (isComposing || composing.current) return;
        // The user's change dismisses the Form's message first; the field was invalid, so it re-validates.
        // A checkbox or radio has no meaningful blur moment (Safari does not even focus a clicked checkbox), so its change always commits.
        const cleared = clearExternal();
        if (cleared || shouldRevalidate() || isCheckableInput(currentTarget())) void run('change');
      },
      onCompositionStart() {
        composing.current = true;
      },
      onCompositionEnd() {
        composing.current = false;
        if (clearExternal() || shouldRevalidate()) void run('compositionend');
      },
    };
  }, [run, requestInvalid, currentTarget]);

  return { invalid, validating, messages, external, controlEvents };
}
