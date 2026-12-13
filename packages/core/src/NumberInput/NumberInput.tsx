'use client';

import {
  createContext,
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentPropsWithoutRef,
  type CompositionEvent,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type MutableRefObject,
  type PointerEvent,
  type Ref,
  type RefObject,
} from 'react';
import { getFieldStateProps, joinIds, type FieldStateProps } from '../fieldState/fieldState';
import { useFieldCompositeControl, useFieldContext } from '../Field/Field';
import {
  useFormReset,
  useRequiredContext,
  useControlFlags,
} from '../controlShared';
import {
  clamp,
  createNumberFormatter,
  filterNumberText,
  getNumberSymbols,
  gridPrecision,
  parseNumber,
  roundToPrecision,
  type NumberSymbols,
} from '../number/number';
import { Slot } from '../Slot/Slot';
import { useControllableState } from '../useControllableState/useControllableState';
import { useMergedRefs } from '../useMergedRefs/useMergedRefs';
import { warnOnce } from '../warn/warn';

/** The state of a number input, as the parts below the Root read it. */
export interface NumberInputContextValue {
  /** The committed value, or `null` when the field is empty. */
  value: number | null;
  /** The text the visible input shows: what is being typed, else the formatted value. */
  text: string;
  /** The smallest allowed value, when set. */
  min: number | undefined;
  /** The largest allowed value, when set. */
  max: number | undefined;
  /** The amount an arrow key or a stepper changes the value by (always above zero). */
  step: number;
  /** The amount PageUp and PageDown change the value by. */
  largeStep: number;
  disabled: boolean;
  required: boolean;
  readOnly: boolean;
  invalid: boolean;
  /** The id of the visible input, which `aria-controls` of the steppers and the Label's `for` point at. */
  inputId: string;
  /** The mounted steppers. Their `aria-controls` is written from the Input's real DOM id (never rendered, so the server markup cannot carry an id that dangles). */
  steppers: MutableRefObject<Set<HTMLElement>>;
}

interface FieldEvents {
  onBlur(): void;
  onChange(): void;
}

interface NumberInputInternalContext extends NumberInputContextValue {
  stateProps: FieldStateProps;
  inputRef: RefObject<HTMLInputElement | null>;
  /** The Field's event hooks, filled in by the Input part (which registers with the Field). */
  fieldEvents: MutableRefObject<FieldEvents>;
  /** The latest committed value, written synchronously when a commit happens, for the Field's validator. */
  latestValue: MutableRefObject<number | null>;
  /** The committed value written the way the formatter writes it, for `aria-valuetext`; `undefined` while empty. */
  valueText: string | undefined;
  name: string | undefined;
  form: string | undefined;
  /** The string the hidden input submits. */
  canonical: string;
  stepBy(delta: number): boolean;
  stepSmall(direction: 1 | -1): boolean;
  stepLarge(direction: 1 | -1): boolean;
  toBound(bound: 'min' | 'max'): boolean;
  commitDraft(): void;
  setDraft(text: string): void;
  /** The number characters and separators of the Root's locale and format, for filtering typed text. */
  symbols: NumberSymbols;
  /** Restores the default after a form reset; `undefined` for a controlled input. */
  onFormReset: (() => void) | undefined;
  reportId(id: string | undefined): void;
}

const NumberInputContext = createContext<NumberInputInternalContext | null>(null);

/** The state of the surrounding `NumberInput.Root`. It throws outside one, naming `part`. */
export function useNumberInputContext(part = 'useNumberInputContext'): NumberInputContextValue {
  return useRequiredContext(NumberInputContext, part, 'NumberInput.Root');
}

/** The canonical, locale-free string a form submits and the Field validates: `String(n)`, or `''` when empty. */
function canonicalOf(value: number | null): string {
  return value === null ? '' : String(value);
}

// Strings, not `keyof Intl.NumberFormatOptions`: the newer rounding options are missing from older lib typings.
const DIGIT_OPTION_KEYS: readonly string[] = [
  'minimumFractionDigits',
  'maximumFractionDigits',
  'minimumSignificantDigits',
  'maximumSignificantDigits',
  'minimumIntegerDigits',
  'roundingIncrement',
  'roundingPriority',
  'roundingMode',
];

export interface NumberInputRootProps extends Omit<ComponentPropsWithoutRef<'div'>, 'defaultValue'> {
  /** The value, which makes the input controlled. `null` is a controlled empty field; `undefined` leaves it uncontrolled. A value that is not a finite number is read as empty, and a value outside `min` and `max` is shown and submitted clamped into the range (both warn in development), as the Slider does; the parent's own state is never rewritten. */
  value?: number | null;
  /**
   * The starting value of an uncontrolled input, which a form reset returns to. It is normalised like `value`: not a finite number is empty, outside the range is clamped.
   * @default null
   */
  defaultValue?: number | null;
  /** Called with the new value after a commit (blur, Enter, a step or a key), with `null` for an empty field. Not called for a form reset or a prop change. */
  onValueChange?: (value: number | null) => void;
  /** The smallest value. Every commit is clamped to it. */
  min?: number;
  /** The largest value. Every commit is clamped to it. When `min` is above `max`, `max` wins and development warns (`NumberInput:min-above-max`). */
  max?: number;
  /**
   * The amount ArrowUp, ArrowDown and the steppers change the value by, and the precision every commit is rounded to. It must be above zero; anything else warns in development (`NumberInput:step-not-positive`) and falls back to `1`.
   * @default 1
   */
  step?: number;
  /**
   * The amount PageUp and PageDown change the value by.
   * @default 10 * step
   */
  largeStep?: number;
  /**
   * The locale numbers are written and read in. The default is a fixed string, never the browser's language, so server and client render the same text; pass the user's locale to localise it.
   * @default 'en-US'
   */
  locale?: string;
  /** `Intl.NumberFormat` options for the displayed text (percent, currency, units, fraction digits). The text is parsed back with the same locale and options. */
  formatOptions?: Intl.NumberFormatOptions;
  /** The `name` the hidden input submits the canonical value under. The visible input has no `name`. */
  name?: string;
  /** The id of the `<form>` the inputs belong to, when they are not inside it. */
  form?: string;
  /** Disables the input and the steppers. A disabled Field or Fieldset disables it too. */
  disabled?: boolean;
  /** Makes the input required, so an empty field blocks a native submit. */
  required?: boolean;
  /** Blocks typing and stepping and sets `aria-readonly`. */
  readOnly?: boolean;
  /** Marks the input invalid on its own, OR-ed with the surrounding Field's state. */
  invalid?: boolean;
  /** Render the single child element in place of the `<div>`, merging this component's props and ref onto it through the shared `Slot`. */
  asChild?: boolean;
}

/**
 * Owns the state of one number input: a text field for a number that the user
 * can type into or step with the arrow keys and two buttons. It renders a
 * `<div>` (or its single child with `asChild`) that holds the parts
 * `NumberInput.Input`, `NumberInput.Increment` and `NumberInput.Decrement`.
 * The value is `number | null` through `useControllableState`
 * (`value` / `defaultValue` / `onValueChange`), and an uncontrolled input
 * returns to its default when its form resets.
 *
 * The commit model: typing is free while the input is focused and nothing is
 * parsed. The text is parsed on blur, on Enter and on a step, with the
 * locale's separators and digits. Text that is not a number reverts to the
 * last value, empty text becomes `null`, and every commit is clamped to `min`
 * and `max` and rounded to the precision of `step`. Nothing is parsed while an
 * IME composition is open. A hidden input carries the canonical value
 * (`String(n)`, a dot for the decimal, no grouping, or an empty string) under
 * `name`, so the form never sees the localised text. With `style: 'percent'` a
 * typed number is a percent (`50` and `50%` are both the value `0.5`); with
 * `currencySign: 'accounting'` a number in parentheses is negative; with
 * `notation: 'compact'` the suffixes the format writes (`1.5K`) are read back.
 * Every part carries the
 * five Field attributes (`data-invalid`, `data-validating`, `data-required`,
 * `data-disabled`, `data-readonly`) where they apply, owned by the component.
 */
export const NumberInputRoot = forwardRef<HTMLDivElement, NumberInputRootProps>(
  function NumberInputRoot(
    {
      value: valueProp,
      defaultValue = null,
      onValueChange,
      min,
      max,
      step: stepProp = 1,
      largeStep: largeStepProp,
      locale = 'en-US',
      formatOptions,
      name,
      form,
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
    const steppers = useRef(new Set<HTMLElement>());
    const flags = useControlFlags({ disabled, required, readOnly, invalid });
    const inputRef = useRef<HTMLInputElement | null>(null);
    const fieldEvents = useRef<FieldEvents>({ onBlur: () => {}, onChange: () => {} });
    const [, rerender] = useReducer((count: number) => count + 1, 0);

    const stepValid = Number.isFinite(stepProp) && stepProp > 0;
    const step = stepValid ? stepProp : 1;
    const largeStep =
      largeStepProp !== undefined && Number.isFinite(largeStepProp) && largeStepProp > 0
        ? largeStepProp
        : 10 * step;
    const minAboveMax = min !== undefined && max !== undefined && min > max;
    useEffect(() => {
      if (process.env.NODE_ENV === 'production') return;
      if (!stepValid) {
        warnOnce(
          'NumberInput:step-not-positive',
          'NumberInput `step` must be a number above 0. Falling back to 1.',
        );
      }
    }, [stepValid]);
    // Child effects and refs are done by now, so an empty input ref means no Input part rendered.
    useEffect(() => {
      if (process.env.NODE_ENV === 'production') return;
      if (inputRef.current === null) {
        warnOnce(
          'NumberInput:no-input',
          'NumberInput.Root has no NumberInput.Input, so nothing is shown or submitted. Render a NumberInput.Input inside the Root.',
        );
      }
    }, []);
    useEffect(() => {
      if (process.env.NODE_ENV === 'production') return;
      if (minAboveMax) {
        warnOnce(
          'NumberInput:min-above-max',
          'NumberInput `min` is above `max`. Every value is clamped to `max`.',
        );
      }
    }, [minAboveMax]);

    // A value the number input cannot show is normalised, never passed on: not finite is empty, outside the range is clamped (the Slider does the same).
    const sanitize = (candidate: number | null): number | null =>
      candidate === null || !Number.isFinite(candidate) ? null : clamp(candidate, min, max);
    const silent = useRef(false);
    const [rawValue, setValue] = useControllableState<number | null>({
      value: valueProp,
      defaultValue,
      onChange: (next) => {
        if (!silent.current) onValueChange?.(next);
      },
      name: 'NumberInput',
    });
    const value = sanitize(rawValue);
    const notFinite = rawValue !== null && !Number.isFinite(rawValue);
    const outOfRange = value !== null && value !== rawValue;
    useEffect(() => {
      if (process.env.NODE_ENV === 'production') return;
      if (notFinite) {
        warnOnce(
          'NumberInput:value-not-finite',
          'NumberInput `value` is not a finite number (NaN or Infinity). It is read as an empty field.',
        );
      }
    }, [notFinite]);
    useEffect(() => {
      if (process.env.NODE_ENV === 'production') return;
      if (outOfRange) {
        warnOnce(
          'NumberInput:value-out-of-range',
          'NumberInput `value` is outside `min` and `max`. It is shown and submitted clamped into the range; your own state is not changed.',
        );
      }
    }, [outOfRange]);
    const [draft, setDraftState] = useState<string | null>(null);

    // Formatting and parsing. `formatOptions` is plain data, so its JSON is a stable memo key for an inline object.
    const optionsKey = JSON.stringify(formatOptions ?? null);
    const precision = gridPrecision(step, min);
    const { formatter, symbols, optionsInvalid } = useMemo(() => {
      const parsed = JSON.parse(optionsKey) as Intl.NumberFormatOptions | null;
      let options: Intl.NumberFormatOptions | undefined = parsed ?? undefined;
      // The default fraction limit of three digits would hide a finer step, so widen it unless the consumer set any digit option or a non-decimal style.
      const plainDecimal = !options?.style || options.style === 'decimal';
      if (plainDecimal && !DIGIT_OPTION_KEYS.some((key) => (options as Record<string, unknown> | undefined)?.[key] !== undefined)) {
        options = { ...options, maximumFractionDigits: Math.min(100, Math.max(3, precision)) };
      }
      let invalid = false;
      return {
        formatter: createNumberFormatter(locale, options, () => {
          invalid = true;
        }),
        symbols: getNumberSymbols(locale, options),
        optionsInvalid: invalid,
      };
    }, [locale, optionsKey, precision]);
    useEffect(() => {
      if (process.env.NODE_ENV === 'production') return;
      if (optionsInvalid) {
        warnOnce(
          'NumberInput:format-options-invalid',
          'NumberInput `formatOptions` are not valid for `Intl.NumberFormat` (for example a currency that is not a code). The text is written as a plain number instead.',
        );
      }
    }, [optionsInvalid]);

    const text = draft ?? (value === null ? '' : formatter.format(value));
    const blocked = flags.disabled || flags.readOnly;

    // Everything the stable callbacks below read, refreshed after every render.
    const controlled = valueProp !== undefined;
    const latest = useRef({
      value,
      draft,
      controlled,
      min,
      max,
      step,
      largeStep,
      symbols,
      blocked,
      setValue,
    });
    useLayoutEffect(() => {
      latest.current = { value, draft, controlled, min, max, step, largeStep, symbols, blocked, setValue };
    });
    const latestValue = useRef<number | null>(value);
    useLayoutEffect(() => {
      latestValue.current = value;
    });

    const normalize = useCallback((raw: number): number => {
      const { min: lo, max: hi, step: increment } = latest.current;
      const rounded = roundToPrecision(raw, gridPrecision(increment, lo));
      const clamped = clamp(rounded, lo, hi);
      // -0 is 0 everywhere: the text, aria-valuenow and the canonical string.
      return clamped === 0 ? 0 : clamped;
    }, []);

    const updateDraft = useCallback((next: string | null) => {
      latest.current.draft = next;
      setDraftState(next);
    }, []);

    const apply = useCallback((next: number | null): boolean => {
      const changed = next !== latest.current.value;
      if (changed) {
        latest.current.value = next;
        latestValue.current = next;
        latest.current.setValue(next);
        fieldEvents.current.onChange();
      }
      // A controlled parent may refuse the change: render again so the refs fall back to what is displayed. An uncontrolled change renders through its own state.
      if (latest.current.controlled) rerender();
      return changed;
    }, []);

    const parseDraft = useCallback((): number | null | undefined => {
      const { draft: typed, symbols: current } = latest.current;
      if (typed === null) return undefined;
      if (typed.trim() === '') return null;
      return parseNumber(typed, current) ?? undefined;
    }, []);

    const commitDraft = useCallback(() => {
      const { draft: typed, blocked: isBlocked } = latest.current;
      if (typed === null) return;
      if (isBlocked) {
        // A read-only or disabled input never commits text: drop it and show the value.
        updateDraft(null);
        return;
      }
      const parsed = parseDraft();
      // Text that is not a number reverts to the last value.
      const next = parsed === undefined ? latest.current.value : parsed === null ? null : normalize(parsed);
      updateDraft(null);
      apply(next);
    }, [apply, normalize, parseDraft, updateDraft]);

    const stepBy = useCallback(
      (delta: number): boolean => {
        if (latest.current.blocked) return false;
        const typed = parseDraft();
        const base = typed === undefined ? latest.current.value : typed;
        const next = normalize((base ?? 0) + delta);
        updateDraft(null);
        return apply(next);
      },
      [apply, normalize, parseDraft, updateDraft],
    );
    const stepSmall = useCallback(
      (direction: 1 | -1) => stepBy(direction * latest.current.step),
      [stepBy],
    );
    const stepLarge = useCallback(
      (direction: 1 | -1) => stepBy(direction * latest.current.largeStep),
      [stepBy],
    );
    const toBound = useCallback(
      (bound: 'min' | 'max'): boolean => {
        if (latest.current.blocked) return false;
        const target = latest.current[bound];
        if (target === undefined) return false;
        updateDraft(null);
        return apply(normalize(target));
      },
      [apply, normalize, updateDraft],
    );

    const inputId = reportedId ?? (field ? field.ids.control : ownId);
    const stateProps = getFieldStateProps({
      invalid: flags.invalid,
      validating: flags.validating,
      required: flags.required,
      disabled: flags.disabled,
      readOnly: flags.readOnly,
    });
    // A draft typed before the input became read-only or disabled is dropped, not kept on screen.
    const hasDraft = draft !== null;
    useLayoutEffect(() => {
      if (blocked && hasDraft) updateDraft(null);
    }, [blocked, hasDraft, updateDraft]);

    const context: NumberInputInternalContext = {
      value,
      text,
      min,
      max,
      step,
      largeStep,
      disabled: flags.disabled,
      required: flags.required,
      readOnly: flags.readOnly,
      invalid: flags.invalid,
      inputId,
      steppers,
      stateProps,
      inputRef,
      fieldEvents,
      latestValue,
      valueText: value === null ? undefined : formatter.format(value),
      name,
      form,
      canonical: canonicalOf(value),
      stepBy,
      stepSmall,
      stepLarge,
      toBound,
      commitDraft,
      setDraft: updateDraft,
      symbols,
      onFormReset:
        valueProp === undefined
          ? () => {
              silent.current = true;
              updateDraft(null);
              // The value is normalised on every read, so the raw default is what the state holds; the Field's validator reads the normalised one.
              latestValue.current = sanitize(defaultValue);
              setValue(defaultValue);
              silent.current = false;
            }
          : undefined,
      reportId: setReportedId,
    };

    const Comp = asChild ? Slot : 'div';
    return (
      <NumberInputContext.Provider value={context}>
        <Comp ref={ref} {...rest} {...stateProps}>
          {children}
        </Comp>
      </NumberInputContext.Provider>
    );
  },
);

export interface NumberInputInputProps extends Omit<
  ComponentPropsWithoutRef<'input'>,
  | 'type'
  | 'value'
  | 'defaultValue'
  | 'checked'
  | 'defaultChecked'
  | 'name'
  | 'form'
  | 'min'
  | 'max'
  | 'step'
  | 'disabled'
  | 'required'
  | 'readOnly'
> {
  /** Render the single child element in place of the input, merging this component's props and ref onto it. Pass an input element: the component sets its value, role and state attributes. */
  asChild?: boolean;
}

/**
 * The visible `<input type="text">`: a text field with `role="spinbutton"`.
 * It must be rendered inside `NumberInput.Root`, otherwise it throws. Typed,
 * pasted and dropped text is filtered to the characters a number can hold for the
 * Root's locale and format (letters are dropped; an IME composition is filtered
 * when it ends), and parsing and committing are unchanged. It
 * carries `aria-valuenow` (left out while empty), `aria-valuemin` and
 * `aria-valuemax` when set, `aria-valuetext` with the formatted text,
 * `aria-readonly`, `autocomplete="off"`, `autocorrect="off"` and
 * `spellcheck="false"`, and an `inputmode` of `decimal` (`numeric` for an
 * integer step with a `min` of zero or more) that a consumer `inputMode`
 * replaces. It has no `name`: a hidden input next to it submits the canonical
 * value. Inside a `Field.Root` it registers with the Field (the label's `for`
 * points at it) and is the element the Field validates, so `required` and
 * `setCustomValidity` apply to it. Its `id` is honoured and the Label follows
 * it. The browser's language never reaches the markup: the server text and the
 * first client text are the same, and the text is formatted again right after
 * hydration.
 *
 * @keyboard ArrowUp => Increases the value by step.
 * @keyboard ArrowDown => Decreases the value by step.
 * @keyboard PageUp => Increases the value by largeStep.
 * @keyboard PageDown => Decreases the value by largeStep.
 * @keyboard Home => Sets the value to min, only when min is set; otherwise moves the caret as usual.
 * @keyboard End => Sets the value to max, only when max is set; otherwise moves the caret as usual.
 * @keyboard Enter => Commits the typed text, then the browser submits the form as usual.
 * @keyboard Tab => Commits the typed text on blur and moves focus (native browser behavior).
 */
export const NumberInputInput = forwardRef<HTMLInputElement, NumberInputInputProps>(
  function NumberInputInput(
    {
      asChild,
      id,
      inputMode: inputModeProp,
      onChange,
      onKeyDown,
      onBlur,
      onCompositionStart,
      onCompositionEnd,
      'aria-describedby': describedByProp,
      'aria-labelledby': labelledByProp,
      ...rest
    },
    ref,
  ) {
    const context = useRequiredContext(NumberInputContext, 'NumberInput.Input', 'NumberInput.Root');
    const merged = useMergedRefs<HTMLInputElement>(ref, context.inputRef as Ref<HTMLInputElement>);
    const consumerId = id || undefined;
    const composing = useRef(false);
    const blurPending = useRef(false);

    const composite = useFieldCompositeControl({
      elementRef: context.inputRef,
      id: consumerId,
      labelMode: 'for',
      value: () => canonicalOf(context.latestValue.current),
      validityTarget: () => context.inputRef.current,
      focus: () => context.inputRef.current?.focus(),
      name: () => context.name,
      readOnly: () => context.readOnly,
    });

    const { reportId, steppers, fieldEvents } = context;
    // After every render, so an id that changes (a consumer `id`, a Field's id) reaches the steppers. The input element's id is the source of truth: the steppers may have mounted before it.
    useLayoutEffect(() => {
      const id = context.inputRef.current?.id;
      if (!id) return;
      steppers.current.forEach((stepper) => stepper.setAttribute('aria-controls', id));
    });
    useLayoutEffect(() => {
      fieldEvents.current = composite.events;
    });
    useLayoutEffect(() => {
      reportId(consumerId);
      return () => reportId(undefined);
    }, [reportId, consumerId]);

    // The server text may differ from the client's ICU data, and `suppressHydrationWarning` only hides the warning: write the client text once after hydration.
    useLayoutEffect(() => {
      const element = context.inputRef.current;
      // Only while the element still holds what the server wrote: text typed before hydration finished is the person's, not stale server text.
      if (element && element.value !== context.text && element.value === element.defaultValue) {
        element.value = context.text;
      }
      // Mount only: later renders are controlled by React.
    }, []);

    useFormReset(
      () => context.inputRef.current,
      context.onFormReset,
      () => {
        if (context.inputRef.current) context.inputRef.current.value = context.text;
      },
    );

    const isComposing = (event: KeyboardEvent<HTMLInputElement>) =>
      composing.current || event.nativeEvent.isComposing || event.keyCode === 229;

    // Where the caret goes after a filtered change; applied once React has written the filtered text back.
    const pendingCaret = useRef<number | null>(null);
    const placeCaret = () => {
      const element = context.inputRef.current;
      const caret = pendingCaret.current;
      if (element && caret !== null && document.activeElement === element) {
        element.setSelectionRange(caret, caret);
      }
    };
    useLayoutEffect(() => {
      placeCaret();
      pendingCaret.current = null;
    });

    // Typing, pasting and dropping keep only the characters a number can hold for this locale and format; which separator is the decimal is for the commit to decide. An IME composition is left alone until it ends.
    const takeText = (element: HTMLInputElement) => {
      const raw = element.value;
      const filtered = filterNumberText(raw, context.symbols);
      if (filtered !== raw) {
        const caret = element.selectionStart ?? raw.length;
        pendingCaret.current = filterNumberText(raw.slice(0, caret), context.symbols).length;
        // React writes the controlled text back after the handler when the draft did not change, so place the caret again once it has.
        queueMicrotask(placeCaret);
        setTimeout(() => {
          pendingCaret.current = null;
        }, 0);
      }
      // The same text as now: the field does not change.
      if (filtered !== context.text) context.setDraft(filtered);
    };
    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
      onChange?.(event);
      // A blocked input (read-only, disabled) never starts a draft: a script or autofill setting its value commits nothing.
      if (context.readOnly || context.disabled) return;
      if (composing.current) {
        context.setDraft(event.target.value);
        return;
      }
      takeText(event.target);
    };
    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
      onKeyDown?.(event);
      if (event.defaultPrevented) return;
      // Nothing is parsed or stepped while an IME composition is open (keyCode 229 and `isComposing` cover browsers that fire keydown around it).
      if (isComposing(event)) return;
      if (event.key === 'Enter') {
        // No preventDefault: the browser's implicit form submission carries on with the committed value.
        context.commitDraft();
        return;
      }
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      switch (event.key) {
        case 'ArrowUp':
          event.preventDefault();
          context.stepSmall(1);
          break;
        case 'ArrowDown':
          event.preventDefault();
          context.stepSmall(-1);
          break;
        case 'PageUp':
          event.preventDefault();
          context.stepLarge(1);
          break;
        case 'PageDown':
          event.preventDefault();
          context.stepLarge(-1);
          break;
        case 'Home':
          if (context.min !== undefined && !context.readOnly && !context.disabled) {
            event.preventDefault();
            context.toBound('min');
          }
          break;
        case 'End':
          if (context.max !== undefined && !context.readOnly && !context.disabled) {
            event.preventDefault();
            context.toBound('max');
          }
          break;
        default:
          break;
      }
    };
    const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
      onBlur?.(event);
      if (composing.current) {
        blurPending.current = true;
        return;
      }
      context.commitDraft();
      composite.events.onBlur();
    };
    const handleCompositionStart = (event: CompositionEvent<HTMLInputElement>) => {
      onCompositionStart?.(event);
      composing.current = true;
    };
    const handleCompositionEnd = (event: CompositionEvent<HTMLInputElement>) => {
      onCompositionEnd?.(event);
      composing.current = false;
      if (!context.readOnly && !context.disabled) takeText(event.currentTarget);
      if (blurPending.current) {
        blurPending.current = false;
        context.commitDraft();
        composite.events.onBlur();
      }
    };

    const { value, min, max, step } = context;
    const integerOnly = Number.isInteger(step) && min !== undefined && min >= 0;
    const attributes = {
      ...context.stateProps,
      type: 'text',
      role: 'spinbutton',
      id: consumerId ?? context.inputId,
      value: context.text,
      form: context.form,
      disabled: context.disabled,
      readOnly: context.readOnly,
      required: context.required && !context.readOnly,
      inputMode: inputModeProp ?? (integerOnly ? 'numeric' : 'decimal'),
      autoComplete: 'off',
      autoCorrect: 'off',
      spellCheck: false,
      'aria-valuenow': value === null ? undefined : value,
      'aria-valuemin': min,
      'aria-valuemax': max,
      'aria-valuetext': context.valueText,
      'aria-readonly': context.readOnly ? true : undefined,
      'aria-invalid': context.invalid ? true : undefined,
      'aria-describedby': joinIds(describedByProp, composite.describedBy),
      'aria-labelledby': labelledByProp,
    };

    const Comp = asChild ? Slot : 'input';
    return (
      <>
        <Comp
          ref={merged as Ref<HTMLInputElement>}
          suppressHydrationWarning
          {...(rest as ComponentPropsWithoutRef<'input'>)}
          {...(attributes as ComponentPropsWithoutRef<'input'>)}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          onCompositionStart={handleCompositionStart}
          onCompositionEnd={handleCompositionEnd}
        />
        {context.name ? (
          <input
            type="hidden"
            name={context.name}
            value={context.canonical}
            form={context.form}
            disabled={context.disabled}
          />
        ) : null}
      </>
    );
  },
);

export interface NumberInputStepperProps extends ComponentPropsWithoutRef<'button'> {
  /** Render the single child element in place of the `<button>`. */
  asChild?: boolean;
}

/** Milliseconds a stepper is held before it starts repeating, then between repeats. */
const REPEAT_DELAY = 400;
const REPEAT_INTERVAL = 60;
/** A click this soon after a pointer press on the same stepper is the press's own click, already handled on pointerdown. */
const CLICK_ECHO_WINDOW = 500;
/** Accessible names a stepper gets when the consumer passes neither `aria-label` nor `aria-labelledby`. */
const DEFAULT_INCREMENT_NAME = 'Increase';
const DEFAULT_DECREMENT_NAME = 'Decrease';

interface StepperInternalProps extends NumberInputStepperProps {
  direction: 1 | -1;
  part: string;
}

const NumberInputStepper = forwardRef<HTMLButtonElement, StepperInternalProps>(
  function NumberInputStepper(
    {
      direction,
      part,
      asChild,
      disabled: disabledProp,
      onPointerDown,
      onPointerUp,
      onPointerCancel,
      onPointerLeave,
      onMouseDown,
      onClick,
      onBlur,
      'aria-label': ariaLabel,
      'aria-labelledby': ariaLabelledBy,
      ...rest
    },
    ref,
  ) {
    const context = useRequiredContext(NumberInputContext, part, 'NumberInput.Root');
    const own = useRef<HTMLButtonElement | null>(null);
    const merged = useMergedRefs<HTMLButtonElement>(ref, own);
    // `aria-controls` is written in a layout effect from the input's real id, and never rendered: the server markup cannot know an Input's own `id`, an auto id would dangle, and React does not patch an attribute that differs at hydration.
    const { steppers, inputRef: inputElement } = context;
    useLayoutEffect(() => {
      const element = own.current;
      if (!element) return;
      steppers.current.add(element);
      const id = inputElement.current?.id;
      if (id) element.setAttribute('aria-controls', id);
      return () => {
        steppers.current.delete(element);
      };
    }, [steppers, inputElement]);
    const timers = useRef<{
      delay?: ReturnType<typeof setTimeout>;
      repeat?: ReturnType<typeof setInterval>;
    }>({});
    const lastPointerAt = useRef(-Infinity);

    const { value, min, max } = context;
    const atBound =
      value !== null && (direction === 1 ? max !== undefined && value >= max : min !== undefined && value <= min);
    const disabled = Boolean(disabledProp) || context.disabled || context.readOnly || atBound;

    const stop = useCallback(() => {
      clearTimeout(timers.current.delay);
      clearInterval(timers.current.repeat);
      timers.current = {};
    }, []);
    useEffect(() => stop, [stop]);
    useEffect(() => {
      if (disabled) stop();
    }, [disabled, stop]);

    const { stepSmall } = context;
    const tick = useCallback(() => {
      if (!stepSmall(direction)) stop();
    }, [direction, stepSmall, stop]);

    const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
      onPointerDown?.(event);
      if (event.defaultPrevented || disabled || event.button !== 0) return;
      lastPointerAt.current = Date.now();
      if (event.pointerType !== 'touch') {
        // A mouse or pen press keeps (or moves) focus in the input; a touch press leaves the keyboard alone.
        event.preventDefault();
        context.inputRef.current?.focus();
      }
      stop();
      if (!stepSmall(direction)) return;
      timers.current.delay = setTimeout(() => {
        tick();
        timers.current.repeat = setInterval(tick, REPEAT_INTERVAL);
      }, REPEAT_DELAY);
    };
    const handlePointerUp = (event: PointerEvent<HTMLButtonElement>) => {
      onPointerUp?.(event);
      lastPointerAt.current = Date.now();
      stop();
    };
    const handlePointerCancel = (event: PointerEvent<HTMLButtonElement>) => {
      onPointerCancel?.(event);
      stop();
    };
    const handlePointerLeave = (event: PointerEvent<HTMLButtonElement>) => {
      onPointerLeave?.(event);
      stop();
    };
    const handleMouseDown = (event: MouseEvent<HTMLButtonElement>) => {
      onMouseDown?.(event);
      // Keeps focus where it is: the button never takes it from the input.
      if (!event.defaultPrevented) event.preventDefault();
    };
    const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      if (event.defaultPrevented || disabled) return;
      // The press already stepped on pointerdown; a click with no press before it comes from the keyboard or assistive technology.
      if (Date.now() - lastPointerAt.current < CLICK_ECHO_WINDOW) return;
      stepSmall(direction);
    };
    const handleBlur = (event: FocusEvent<HTMLButtonElement>) => {
      onBlur?.(event);
      stop();
    };

    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={merged}
        {...rest}
        type="button"
        aria-label={
          ariaLabel === undefined && ariaLabelledBy === undefined
            ? direction === 1
              ? DEFAULT_INCREMENT_NAME
              : DEFAULT_DECREMENT_NAME
            : ariaLabel
        }
        aria-labelledby={ariaLabelledBy}
        tabIndex={-1}
        disabled={disabled}
        data-disabled={disabled ? '' : undefined}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={handlePointerLeave}
        onMouseDown={handleMouseDown}
        onClick={handleClick}
        onBlur={handleBlur}
      />
    );
  },
);

/**
 * The button that raises the value by `step`: press it to step once, hold it to
 * repeat after 400 ms and then every 60 ms. It must be rendered inside
 * `NumberInput.Root`, otherwise it throws. It is out of the tab order
 * (`tabIndex={-1}`, the keyboard uses the input's arrow keys), points at the
 * input with `aria-controls`, and is a named button for assistive technology,
 * never hidden from it: the name defaults to "Increase" and `aria-label` or
 * `aria-labelledby` replaces it. Visible text children need a matching
 * `aria-label` (WCAG 2.5.3). It is natively disabled at `max`, while the input is disabled or read-only, and
 * carries `data-disabled` then. A mouse or pen press moves focus to the input;
 * a touch press does not, so the on-screen keyboard stays closed.
 */
export const NumberInputIncrement = forwardRef<HTMLButtonElement, NumberInputStepperProps>(
  function NumberInputIncrement(props, ref) {
    return <NumberInputStepper ref={ref} {...props} direction={1} part="NumberInput.Increment" />;
  },
);

/**
 * The button that lowers the value by `step`; it behaves like
 * `NumberInput.Increment` (press to step, hold to repeat, out of the tab order,
 * named "Decrease" by default, replaced by `aria-label` or `aria-labelledby`)
 * and is natively disabled at `min`. It must be
 * rendered inside `NumberInput.Root`, otherwise it throws.
 */
export const NumberInputDecrement = forwardRef<HTMLButtonElement, NumberInputStepperProps>(
  function NumberInputDecrement(props, ref) {
    return <NumberInputStepper ref={ref} {...props} direction={-1} part="NumberInput.Decrement" />;
  },
);

// The compound namespace, so the parts read as NumberInput.Root, NumberInput.Input,
// NumberInput.Increment and NumberInput.Decrement. A plain object, not a component.
export const NumberInput = {
  Root: NumberInputRoot,
  Input: NumberInputInput,
  Increment: NumberInputIncrement,
  Decrement: NumberInputDecrement,
};
