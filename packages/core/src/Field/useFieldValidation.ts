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
  // A fresh object per user-driven or submit result, so the announce effect runs once per result and never because of a prop change.
  const [surfaced, setSurfaced] = useState<{ announce: boolean } | null>(null);

  // Everything the stable callbacks below read; refreshed after every commit, never during render.
  const latest = useRef({ ...options, invalidProp: options.invalid, invalid, messages, setInvalid });
  useLayoutEffect(() => {
    latest.current = { ...options, invalidProp: options.invalid, invalid, messages, setInvalid };
    onInvalidChangeRef.current = options.onInvalidChange;
  });

  const runId = useRef(0);
  // The newest run's result: a superseded run resolves to it, so every handle agrees with the final outcome.
  const latestRun = useRef<Promise<boolean>>(Promise.resolve(true));
  const controller = useRef<AbortController | undefined>(undefined);
  const ownCustomValidity = useRef(false);
  const nativeInvalid = useRef(false);
  const composing = useRef(false);
  const lastSurfaced = useRef<string | undefined>(undefined);

  /** The message the user sees right now for the given sources: the Error's own text, else the validator's, else the native one. */
  const displayedMessage = useCallback(
    (validator: string | undefined, native: string | undefined) => {
      const info = latest.current.errorInfo.current;
      const text = info.hasChildren ? info.element?.textContent?.trim() || undefined : undefined;
      const resolved = resolveFieldMessage({
        hasChildren: Boolean(text),
        validatorMessage: validator,
        nativeMessage: native,
      });
      return resolved.source === 'children' ? text : resolved.message;
    },
    [],
  );

  const cancel = useCallback(() => {
    runId.current += 1;
    controller.current?.abort();
    controller.current = undefined;
    // Nothing newer will settle: a run cut short here resolves to true and never waits on itself.
    latestRun.current = Promise.resolve(true);
  }, []);

  /** Keeps the native validity in step with what is displayed: it mirrors the shown message while invalid and is released when valid. */
  const mirror = useCallback(
    (el: Validatable, displayedInvalid: boolean, shown: Messages) => {
      if (!displayedInvalid) {
        if (ownCustomValidity.current) {
          el.setCustomValidity('');
          ownCustomValidity.current = false;
        }
        return;
      }
      if (nativeInvalid.current) return;
      const message = displayedMessage(shown.validator, shown.native);
      if (!message) return;
      if (!ownCustomValidity.current || el.validationMessage !== message) {
        el.setCustomValidity(message);
        ownCustomValidity.current = true;
      }
    },
    [displayedMessage],
  );

  const run = useCallback(
    (reason: FieldValidationReason): Promise<boolean> => {
      const { controlEl: element, validate } = latest.current;
      const el = asValidatable(element);
      if (!el) return Promise.resolve(true);
      // A disabled (also through a disabled ancestor fieldset), read-only or otherwise barred control is not validated (the browser does not either).
      if (el.matches(':disabled') || el.readOnly || el.willValidate === false) {
        return Promise.resolve(true);
      }

      const id = ++runId.current;
      controller.current?.abort();
      controller.current = undefined;

      // Order: clear our own custom validity, read the native validity, then ask the validator.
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
        if (isInvalid !== latest.current.invalid) latest.current.setInvalid(isInvalid);
        // What is displayed: the prop when controlled, this result otherwise. The native validity follows it right now, not only on the next render.
        mirror(el, latest.current.invalidProp ?? isInvalid, next);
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
          const returned = validate(el.value, {
            signal: abort.signal,
            validity: el.validity,
            element: el,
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
    [displayedMessage, mirror],
  );

  const reset = useCallback(() => {
    cancel();
    const el = asValidatable(latest.current.controlEl);
    if (el && ownCustomValidity.current) el.setCustomValidity('');
    ownCustomValidity.current = false;
    nativeInvalid.current = false;
    composing.current = false;
    lastSurfaced.current = undefined;
    setValidating(false);
    setMessages(NO_MESSAGES);
    setSurfaced(null);
    if (latest.current.invalid) latest.current.setInvalid(false);
  }, [cancel]);

  // Aborts the in-flight run on unmount; a result that lands afterwards is ignored by its run id.
  useEffect(() => cancel, [cancel]);

  // Keeps the native validity in step with what is displayed after every commit.
  useLayoutEffect(() => {
    const el = asValidatable(controlEl);
    if (el) mirror(el, invalid, messages);
  });

  // The one announcement: only for a result `run` produced, never for a prop change, mount or a suppressed seam.
  useEffect(() => {
    if (!surfaced) return;
    const current = latest.current;
    if (!current.invalid) return;
    const message = displayedMessage(current.messages.validator, current.messages.native);
    if (!message || message === lastSurfaced.current) return;
    lastSurfaced.current = message;
    if (surfaced.announce && !current.seam?.announcementsSuppressed)
      announce(message, { politeness: 'polite' });
  }, [surfaced, displayedMessage]);

  // The control's form can change (the `form` attribute, a moved element): it is re-read whenever the Field renders and the listeners follow it.
  const [formEl, setFormEl] = useState<HTMLFormElement | null>(null);
  useLayoutEffect(() => {
    setFormEl(asValidatable(controlEl)?.form ?? null);
  });

  // Submit and reset are listened to on the control's form; a failed native check fires `invalid` on the control itself.
  useEffect(() => {
    const el = asValidatable(controlEl);
    if (!el) return;
    const form = formEl;
    const onInvalid = () => {
      void run('submit');
    };
    const onSubmit = (event: Event) => {
      // A Form (seam) validates every field itself through its handle; running here too would call the validator twice.
      if (latest.current.seam) return;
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
  }, [controlEl, formEl, run, reset]);

  // Registers with the surrounding Form, if any.
  const register = seam?.register;
  useEffect(() => {
    if (!register || !controlEl) return;
    const handle: FieldHandle = {
      get name() {
        return asValidatable(latest.current.controlEl)?.name || undefined;
      },
      element: () => latest.current.controlEl,
      validate: () => run('submit'),
      focus: () => latest.current.controlEl?.focus(),
      reset,
    };
    return register(handle);
  }, [register, controlEl, run, reset]);

  const controlEvents = useMemo(() => {
    const shouldRevalidate = () => latest.current.validateOn === 'change' || latest.current.invalid;
    return {
      onBlur() {
        composing.current = false;
        if (latest.current.validateOn === 'blur') void run('blur');
      },
      onChange(isComposing: boolean) {
        // IME: nothing is validated or announced mid-composition; compositionend validates once.
        if (isComposing || composing.current) return;
        if (shouldRevalidate()) void run('change');
      },
      onCompositionStart() {
        composing.current = true;
      },
      onCompositionEnd() {
        composing.current = false;
        if (shouldRevalidate()) void run('compositionend');
      },
    };
  }, [run]);

  return { invalid, validating, messages, controlEvents };
}
