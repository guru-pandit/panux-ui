'use client';

import {
  cloneElement,
  createContext,
  forwardRef,
  isValidElement,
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
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MutableRefObject,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';
import { getFieldStateProps, joinIds, type FieldStateProps } from '../fieldState/fieldState';
import { useFieldCompositeControl } from '../Field/Field';
import {
  useFormReset,
  useRequiredContext,
  useControlFlags,
} from '../controlShared';
import {
  clamp,
  createNumberFormatter,
  gridPrecision,
  roundToPrecision,
  snapToStep,
} from '../number/number';
import { Slot } from '../Slot/Slot';
import { resolveStreamedChild } from '../Slot/streamedChild';
import { useControllableState } from '../useControllableState/useControllableState';
import { useMergedRefs } from '../useMergedRefs/useMergedRefs';
import { visuallyHiddenStyle } from '../VisuallyHidden/visuallyHiddenStyle';
import { warnOnce } from '../warn/warn';

export type SliderOrientation = 'horizontal' | 'vertical';

/** The state of a slider, as the parts below the Root read it. */
export interface SliderContextValue {
  /** The values, one per thumb (one or two), ascending, each clamped to the range and snapped to `step`. */
  values: readonly number[];
  /** Where each thumb sits, as a fraction from 0 (at `min`) to 1 (at the largest reachable value). The same numbers the inline `--panux-slider-position-*` variables carry. */
  positions: readonly number[];
  min: number;
  max: number;
  step: number;
  /** The amount PageUp and PageDown change a value by. */
  largeStep: number;
  orientation: SliderOrientation;
  disabled: boolean;
  required: boolean;
  readOnly: boolean;
  invalid: boolean;
  /** The index of the thumb being dragged, or `null` when no drag is in progress. */
  dragging: number | null;
}

interface FieldEvents {
  onBlur(): void;
  onChange(): void;
}

interface Latest {
  values: number[];
  lo: number;
  hi: number;
  step: number;
  largeStep: number;
  gap: number;
  precision: number;
  orientation: SliderOrientation;
  blocked: boolean;
  isRange: boolean;
  /** `true` when the `value` prop is set: a refused change needs a render to snap back. */
  controlled: boolean;
  setValues(next: number[]): void;
  onValueCommit: ((values: number[]) => void) | undefined;
}

/**
 * The thumb indexes of one Root render. Each Thumb takes the next index in
 * render order, which is tree order, so the first Thumb is 0 on the server and
 * the client alike. A Root render makes a new pass; a pass is `committed` once
 * the Root's layout effect has run, after every Thumb's own.
 */
interface ThumbPass {
  /** Thumb `useId` to index, so a repeated render (Strict Mode) hands out the same index. */
  readonly ids: Map<string, number>;
  committed: boolean;
}

interface Geometry {
  rect: DOMRect;
  thumbSize: number;
  horizontal: boolean;
  rtl: boolean;
}

interface DragState {
  pointerId: number;
  index: number;
  geometry: Geometry;
  /** The distance, in value units, between the pointer and the centre of the thumb that was pressed (0 for a press on the track). */
  offset: number;
  start: number[];
  surface: HTMLElement;
}

interface SliderInternalContext extends SliderContextValue {
  stateProps: FieldStateProps;
  rootRef: RefObject<HTMLDivElement | null>;
  trackRef: RefObject<HTMLDivElement | null>;
  thumbEls: MutableRefObject<(HTMLElement | null)[]>;
  inputEls: MutableRefObject<(HTMLInputElement | null)[]>;
  /** The thumb indexes of this Root render, handed out in render order. */
  thumbPass: ThumbPass;
  /** Renders the Root again, so every Thumb takes its index afresh in tree order. */
  requestReindex(): void;
  /** The indexes of the Thumb parts that mounted, to compare with the number of values. */
  thumbIndexes: MutableRefObject<Set<number>>;
  name: string | undefined;
  form: string | undefined;
  isRange: boolean;
  /** The id the Field gives the control: the first thumb's input for a single thumb. */
  controlId: string | undefined;
  describedBy: string | undefined;
  bounds(index: number): { lower: number; upper: number };
  valueText(index: number): string | undefined;
  setThumb(index: number, raw: number): boolean;
  commit(): void;
  /** Handles a slider key for the thumb at `index`; `'ignored'` leaves the key to the browser. */
  applyKey(index: number, key: string): 'ignored' | 'handled';
  fromNative(index: number, raw: number): void;
  beginDrag(event: PointerEvent<HTMLElement>, thumbIndex: number | null): void;
  moveDrag(event: PointerEvent<HTMLElement>): void;
  endDrag(event: PointerEvent<HTMLElement>, commit: boolean): void;
  reportId(id: string | undefined): void;
}

const SliderContext = createContext<SliderInternalContext | null>(null);

/** The state of the surrounding `Slider.Root`. It throws outside one, naming `part`. */
export function useSliderContext(part = 'useSliderContext'): SliderContextValue {
  return useRequiredContext(SliderContext, part, 'Slider.Root');
}

/** The most thumbs a slider has. */
const MAX_THUMBS = 2;
const VOID_ELEMENTS = new Set(['input', 'img', 'br', 'hr', 'area', 'base', 'col', 'embed', 'link', 'meta', 'source', 'track', 'wbr']);

function isRtl(element: Element | null): boolean {
  return element !== null && getComputedStyle(element).direction === 'rtl';
}

/** The range a thumb may move in: the other thumb's value, kept `gap` away, and the ends of the track. A thumb never sits outside its own bounds, even when a controlled value broke the gap. */
function boundsOf(
  values: readonly number[],
  index: number,
  lo: number,
  hi: number,
  gap: number,
  precision: number,
): { lower: number; upper: number } {
  const own = values[index] ?? lo;
  const before = index > 0 ? roundToPrecision((values[index - 1] ?? lo) + gap, precision) : lo;
  const after = index < values.length - 1 ? roundToPrecision((values[index + 1] ?? hi) - gap, precision) : hi;
  return { lower: Math.min(Math.max(lo, before), own), upper: Math.max(Math.min(hi, after), own) };
}

function sameValues(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

/** A fraction rounded to six digits, so the inline variable never carries float noise. */
function fraction(value: number, lo: number, hi: number): number {
  if (hi <= lo) return 0;
  return Number(clamp((value - lo) / (hi - lo), 0, 1).toFixed(6));
}

export interface SliderRootProps extends Omit<ComponentPropsWithoutRef<'div'>, 'defaultValue'> {
  /** The values, which make the slider controlled: one number for one thumb, two for a range. More than two warns in development (`Slider:too-many-thumbs`) and the first two are used. */
  value?: number[];
  /**
   * The starting values of an uncontrolled slider, which a form reset returns to. Values outside the range are clamped.
   * @default [min]
   */
  defaultValue?: number[];
  /** Called with all the values whenever one changes, many times during a drag. Not called for a form reset or a prop change. */
  onValueChange?: (values: number[]) => void;
  /** Called with all the values once a change is final: when a drag ends (`pointerup` or `pointercancel`, only if the drag changed a value), after each key that changed a value, and after a native `input` event from assistive technology. */
  onValueCommit?: (values: number[]) => void;
  /**
   * The smallest value.
   * @default 0
   */
  min?: number;
  /**
   * The largest value. At or below `min` the slider has no room to move and development warns (`Slider:min-not-below-max`). When `max - min` is not a multiple of `step` the largest reachable value is the last step below `max`, as for a native range input.
   * @default 100
   */
  max?: number;
  /**
   * The amount an arrow key changes a value by, and the grid every value is snapped to, counted from `min`. It must be above zero; anything else falls back to `1`.
   * @default 1
   */
  step?: number;
  /**
   * The amount PageUp and PageDown change a value by.
   * @default 10 * step
   */
  largeStep?: number;
  /**
   * The fewest steps between the two thumbs of a range: each thumb stops that many steps short of its neighbour.
   * @default 0
   */
  minStepsBetweenThumbs?: number;
  /**
   * The direction the value grows in: from left to right (right to left in an RTL context) or from bottom to top.
   * @default 'horizontal'
   */
  orientation?: SliderOrientation;
  /** The `name` every thumb input submits its value under. A range submits two entries with this name, lower value first. */
  name?: string;
  /** The id of the `<form>` the inputs belong to, when they are not inside it. */
  form?: string;
  /** Disables the thumbs and the pointer. A disabled Field or Fieldset disables it too. */
  disabled?: boolean;
  /** Reflected as `data-required` and as the `required` attribute of each thumb input. Native validation ignores `required` on a range input, so it never blocks a submit: enforce a rule with a validator on the Field. */
  required?: boolean;
  /** Blocks the keyboard, the pointer and native changes, and sets `aria-readonly` on each thumb input. */
  readOnly?: boolean;
  /** Marks the slider invalid on its own, OR-ed with the surrounding Field's state. */
  invalid?: boolean;
  /**
   * The locale of the value text, used with `formatOptions`. The default is a fixed string, never the browser's language, so server and client render the same text.
   * @default 'en-US'
   */
  locale?: string;
  /** `Intl.NumberFormat` options that turn each value into its `aria-valuetext` (percent, currency, units). Without them, and without `getValueText`, a thumb has no value text. */
  formatOptions?: Intl.NumberFormatOptions;
  /** Returns the `aria-valuetext` of a thumb, for example `"3 days"`. Wins over `formatOptions`. */
  getValueText?: (value: number, index: number) => string;
  /** Render the single child element in place of the `<div>`, merging this component's props and ref onto it through the shared `Slot`. */
  asChild?: boolean;
}

/**
 * Owns the state of one slider: a control that picks a number, or a range of
 * two, by dragging a thumb along a track or by keyboard. It renders a `<div>`
 * (or its single child with `asChild`) that holds `Slider.Track`,
 * `Slider.Range` and one or two `Slider.Thumb` parts. The value is a
 * `number[]` through `useControllableState` (`value` / `defaultValue` /
 * `onValueChange`), and an uncontrolled slider returns to its default when its
 * form resets. With two values the Root is `role="group"` and two thumbs that
 * never cross.
 *
 * The thumbs are real inputs: each `Slider.Thumb` holds one visually hidden
 * native `input[type=range]`, which owns focus, the keyboard, the slider role,
 * form submission, `setCustomValidity` and the screen-reader adjust gesture.
 * Track, Range and Thumb are custom visuals that follow the values. A single
 * thumb registers with a surrounding `Field.Root` as its control (the
 * `Field.Label` names the thumb input); a range registers the Root group, which
 * `aria-labelledby` points at the label, and each thumb needs its own
 * `aria-label`. The validator receives `String(value)` for one thumb, and the
 * joined `a,b` as `value` and the array as `values` for a range.
 *
 * The Root, each Thumb and each thumb input carry the five Field attributes
 * (`data-invalid`, `data-validating`, `data-required`, `data-disabled`,
 * `data-readonly`) where they apply, and the Root, Track, Range and Thumb carry
 * `data-orientation`. While a pointer drag is in progress the Root and the
 * dragged Thumb carry `data-dragging`. The pointer is captured on the Track
 * (on the Root when there is none) for a drag, and the move, up, cancel and
 * lost-capture events are handled on the Root, so a drag ends with or without a
 * Track. The Root sets the inline custom
 * properties `--panux-slider-position-0` and `--panux-slider-position-1`: the
 * unitless fraction (0 to 1) of each thumb along the track. They are internal
 * to the styled layer, not public CSS variables.
 */
export const SliderRoot = forwardRef<HTMLDivElement, SliderRootProps>(function SliderRoot(
  {
    value: valueProp,
    defaultValue,
    onValueChange,
    onValueCommit,
    min = 0,
    max = 100,
    step: stepProp = 1,
    largeStep: largeStepProp,
    minStepsBetweenThumbs = 0,
    orientation = 'horizontal',
    name,
    form,
    disabled,
    required,
    readOnly,
    invalid,
    locale = 'en-US',
    formatOptions,
    getValueText,
    asChild,
    id,
    style,
    children,
    onBlur,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onLostPointerCapture,
    'aria-describedby': describedByProp,
    'aria-labelledby': labelledByProp,
    ...rest
  },
  ref,
) {
  const flags = useControlFlags({ disabled, required, readOnly, invalid });
  const rootRef = useRef<HTMLDivElement | null>(null);
  const merged = useMergedRefs<HTMLDivElement>(ref, rootRef);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const thumbEls = useRef<(HTMLElement | null)[]>([]);
  const inputEls = useRef<(HTMLInputElement | null)[]>([]);
  const thumbIndexes = useRef(new Set<number>());
  const drag = useRef<DragState | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const [reportedId, setReportedId] = useState<string | undefined>(undefined);
  const [, rerender] = useReducer((count: number) => count + 1, 0);

  // A new pass every render, passed through the context value (never a ref), so an abandoned render leaves nothing behind. A Thumb that mounts or unmounts without a Root render asks for a new pass (`requestReindex`) from its layout effect, before paint.
  const thumbPass: ThumbPass = { ids: new Map(), committed: false };
  useLayoutEffect(() => {
    thumbPass.committed = true;
  });

  const lo = Number.isFinite(min) ? min : 0;
  const maxFinite = Number.isFinite(max) ? max : lo;
  // A step is valid when it is positive and finite and the whole range holds a finite number of them (a step of 5e-324, or a span wider than MAX_VALUE, would reach Infinity).
  const stepValid =
    Number.isFinite(stepProp) &&
    stepProp > 0 &&
    (maxFinite <= lo || Number.isFinite((maxFinite - lo) / stepProp));
  const step = stepValid ? stepProp : 1;
  const largeStep =
    largeStepProp !== undefined && Number.isFinite(largeStepProp) && largeStepProp > 0
      ? largeStepProp
      : 10 * step;
  const precision = gridPrecision(step, lo);
  const stepCount = maxFinite > lo ? Math.floor(Number(((maxFinite - lo) / step).toPrecision(12))) : 0;
  // The largest value on the step grid, which is what a native range input can reach.
  const hi = roundToPrecision(lo + stepCount * step, precision);
  const gap = roundToPrecision(Math.max(0, minStepsBetweenThumbs) * step, precision);

  const silent = useRef(false);
  const [rawState, setRawState] = useControllableState<number[]>({
    value: valueProp,
    defaultValue: defaultValue ?? [min],
    onChange: (next) => {
      if (!silent.current) onValueChange?.(next);
    },
    name: 'Slider',
  });

  const normalize = (raw: readonly number[]): number[] => {
    const source = raw.length > 0 ? raw.slice(0, MAX_THUMBS) : [lo];
    const list = source.map((entry) =>
      Number.isFinite(entry) ? clamp(snapToStep(entry, lo, step), lo, hi) : lo,
    );
    return list.length === 2 ? list.sort((a, b) => a - b) : list;
  };
  const values = normalize(rawState);
  const isRange = values.length === 2;

  const tooMany = rawState.length > MAX_THUMBS;
  const outOfRange = rawState.some((entry) => Number.isFinite(entry) && (entry < lo || entry > maxFinite));
  const minNotBelowMax = !(lo < maxFinite);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    if (tooMany) {
      warnOnce(
        'Slider:too-many-thumbs',
        'Slider takes one or two values and got more. Only the first two are used; a slider has at most two thumbs.',
      );
    }
  }, [tooMany]);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    if (outOfRange) {
      warnOnce(
        'Slider:value-out-of-range',
        'A Slider value is outside `min` and `max`. It is clamped into the range.',
      );
    }
  }, [outOfRange]);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    if (!stepValid) {
      warnOnce(
        'Slider:step-invalid',
        'Slider `step` must be a number above 0 that fits the range a finite number of times. Falling back to 1.',
      );
    }
  }, [stepValid]);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    if (minNotBelowMax) {
      warnOnce(
        'Slider:min-not-below-max',
        'Slider `min` is not below `max`, so the slider has no room to move. Make `max` larger than `min`.',
      );
    }
  }, [minNotBelowMax]);
  // After every Thumb's layout effect: the Thumb parts must match the values one to one.
  const valueCount = values.length;
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    if (thumbIndexes.current.size !== valueCount) {
      warnOnce(
        'Slider:thumb-count-mismatch',
        'The number of Slider.Thumb parts does not match the number of values. Render one Slider.Thumb for each value; a thumb without a value renders nothing.',
      );
    }
  }, [valueCount]);

  const blocked = flags.disabled || flags.readOnly;
  const controlled = valueProp !== undefined;
  const latest = useRef<Latest>({
    values,
    lo,
    hi,
    step,
    largeStep,
    gap,
    precision,
    orientation,
    blocked,
    isRange,
    controlled,
    setValues: setRawState,
    onValueCommit,
  });
  useLayoutEffect(() => {
    latest.current = {
      values,
      lo,
      hi,
      step,
      largeStep,
      gap,
      precision,
      orientation,
      blocked,
      isRange,
      controlled,
      setValues: setRawState,
      onValueCommit,
    };
  });

  // Formatting for `aria-valuetext`. The options are plain data, so their JSON is a stable memo key for an inline object.
  const optionsKey = JSON.stringify(formatOptions ?? null);
  const { formatter, optionsInvalid } = useMemo(() => {
    const parsed = JSON.parse(optionsKey) as Intl.NumberFormatOptions | null;
    let invalid = false;
    const made = parsed
      ? createNumberFormatter(locale, parsed, () => {
          invalid = true;
        })
      : null;
    return { formatter: made, optionsInvalid: invalid };
  }, [locale, optionsKey]);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    if (optionsInvalid) {
      warnOnce(
        'Slider:format-options-invalid',
        'Slider `formatOptions` are not valid for `Intl.NumberFormat` (for example a currency that is not a code). The value text is a plain number instead.',
      );
    }
  }, [optionsInvalid]);
  const valueText = (index: number): string | undefined => {
    const current = values[index];
    if (current === undefined) return undefined;
    if (getValueText) return getValueText(current, index);
    return formatter ? formatter.format(current) : undefined;
  };

  const bounds = (index: number) => boundsOf(values, index, lo, hi, gap, precision);
  const latestBounds = useCallback((index: number) => {
    const cur = latest.current;
    return boundsOf(cur.values, index, cur.lo, cur.hi, cur.gap, cur.precision);
  }, []);

  const fieldEvents = useRef<FieldEvents>({ onBlur: () => {}, onChange: () => {} });

  const setThumb = useCallback(
    (index: number, raw: number): boolean => {
      const cur = latest.current;
      if (cur.blocked || !Number.isFinite(raw) || cur.values[index] === undefined) return false;
      const { lower, upper } = latestBounds(index);
      const next = clamp(snapToStep(raw, cur.lo, cur.step), lower, upper);
      const unchanged = next === cur.values[index];
      if (!unchanged) {
        const nextValues = cur.values.slice();
        nextValues[index] = next;
        // Written at once so a second event before the next render builds on this value.
        cur.values = nextValues;
        cur.setValues(nextValues);
        fieldEvents.current.onChange();
      }
      // A controlled parent may refuse the change: render again so the refs fall back to what is displayed. An uncontrolled change renders through its own state.
      if (cur.controlled) rerender();
      return !unchanged;
    },
    [latestBounds],
  );

  const commit = useCallback(() => {
    latest.current.onValueCommit?.(latest.current.values.slice());
  }, []);

  const applyKey = useCallback(
    (index: number, key: string): 'ignored' | 'handled' => {
      const cur = latest.current;
      const rtl = isRtl(rootRef.current);
      const current = cur.values[index];
      if (current === undefined) return 'ignored';
      let target: number | undefined;
      switch (key) {
        case 'ArrowRight':
          target = current + (rtl ? -cur.step : cur.step);
          break;
        case 'ArrowLeft':
          target = current + (rtl ? cur.step : -cur.step);
          break;
        case 'ArrowUp':
          target = current + cur.step;
          break;
        case 'ArrowDown':
          target = current - cur.step;
          break;
        case 'PageUp':
          target = current + cur.largeStep;
          break;
        case 'PageDown':
          target = current - cur.largeStep;
          break;
        case 'Home':
          target = latestBounds(index).lower;
          break;
        case 'End':
          target = latestBounds(index).upper;
          break;
        default:
          return 'ignored';
      }
      // A blocked slider still takes the key (the page must not scroll or the native input move), it just changes nothing.
      if (cur.blocked) return 'handled';
      if (setThumb(index, target)) commit();
      return 'handled';
    },
    [latestBounds, commit, setThumb],
  );

  const fromNative = useCallback(
    (index: number, raw: number) => {
      if (setThumb(index, raw)) commit();
    },
    [commit, setThumb],
  );

  /** The value under the pointer, unsnapped, from the geometry taken at pointerdown. */
  const rawValueAt = (event: PointerEvent<HTMLElement>, geometry: Geometry): number => {
    const cur = latest.current;
    const { rect, thumbSize, horizontal, rtl } = geometry;
    const length = horizontal ? rect.width : rect.height;
    const position = horizontal ? event.clientX - rect.left : rect.bottom - event.clientY;
    const travel = length - thumbSize;
    let ratio = travel > 0 ? clamp((position - thumbSize / 2) / travel, 0, 1) : 0;
    if (horizontal && rtl) ratio = 1 - ratio;
    return cur.lo + ratio * (cur.hi - cur.lo);
  };

  const beginDrag = useCallback(
    (event: PointerEvent<HTMLElement>, thumbIndex: number | null) => {
      const cur = latest.current;
      if (cur.blocked || event.button !== 0) return;
      // A second pointer (another finger) does not take over a drag in progress.
      if (drag.current && drag.current.pointerId !== event.pointerId) return;
      // The hidden input is the keyboard and assistive technology's way in, never the pointer's.
      if (event.target instanceof HTMLInputElement) return;
      const surface = trackRef.current ?? rootRef.current;
      if (!surface) return;
      // Keeps the browser from moving focus or selecting text: the thumb input is focused below.
      event.preventDefault();
      const horizontal = cur.orientation === 'horizontal';
      const thumbRect = thumbEls.current[0]?.getBoundingClientRect();
      const geometry: Geometry = {
        rect: surface.getBoundingClientRect(),
        thumbSize: thumbRect ? (horizontal ? thumbRect.width : thumbRect.height) : 0,
        horizontal,
        rtl: horizontal && isRtl(rootRef.current),
      };
      try {
        surface.setPointerCapture?.(event.pointerId);
      } catch {
        // A pointer that is already gone cannot be captured; the drag still works through the events that arrive.
      }
      const raw = rawValueAt(event, geometry);
      let index: number;
      let offset = 0;
      if (thumbIndex !== null) {
        // A press on a thumb picks that thumb (so one of two stacked thumbs can be grabbed) and does not move it.
        index = thumbIndex;
        offset = raw - (cur.values[index] ?? raw);
      } else {
        index = nearestThumb(cur.values, snapToStep(raw, cur.lo, cur.step));
      }
      drag.current = { pointerId: event.pointerId, index, geometry, offset, start: cur.values.slice(), surface };
      setDragging(index);
      if (thumbIndex === null) setThumb(index, raw);
      inputEls.current[index]?.focus({ preventScroll: true });
    },
    // `rawValueAt` only reads refs and its arguments.
    [setThumb],
  );

  const moveDrag = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      const active = drag.current;
      if (!active || event.pointerId !== active.pointerId) return;
      setThumb(active.index, rawValueAt(event, active.geometry) - active.offset);
    },
    [setThumb],
  );

  const endDrag = useCallback(
    (event: PointerEvent<HTMLElement>, shouldCommit: boolean) => {
      const active = drag.current;
      if (!active || event.pointerId !== active.pointerId) return;
      drag.current = null;
      setDragging(null);
      try {
        active.surface.releasePointerCapture?.(active.pointerId);
      } catch {
        // Already released.
      }
      if (shouldCommit && !sameValues(latest.current.values, active.start)) commit();
    },
    [commit],
  );

  // The element the Field registers: the group for a range, the first thumb's input for one thumb. A getter, because it is read when the Field registers, after the thumbs mounted.
  const controlRef = useMemo<RefObject<HTMLElement | null>>(
    () => ({
      get current() {
        return latest.current.isRange ? rootRef.current : (inputEls.current[0] ?? null);
      },
    }),
    [],
  );
  const consumerId = isRange ? id || undefined : reportedId;
  const composite = useFieldCompositeControl({
    elementRef: controlRef,
    id: consumerId,
    labelMode: isRange ? 'labelledby' : 'for',
    value: () => latest.current.values.join(','),
    values: () => latest.current.values.map(String),
    validityTarget: () => inputEls.current[0] ?? null,
    focus: () => inputEls.current[0]?.focus(),
    name: () => name,
    readOnly: () => flags.readOnly,
  });
  useLayoutEffect(() => {
    fieldEvents.current = composite.events;
  });

  useFormReset(
    () => inputEls.current[0] ?? null,
    valueProp === undefined
      ? () => {
          silent.current = true;
          setRawState(defaultValue ?? [min]);
          silent.current = false;
        }
      : undefined,
    () => {
      inputEls.current.forEach((input, index) => {
        const shown = latest.current.values[index];
        if (input && shown !== undefined) input.value = String(shown);
      });
    },
  );

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    onBlur?.(event);
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) composite.events.onBlur();
  };

  const stateProps = getFieldStateProps({
    invalid: flags.invalid,
    validating: flags.validating,
    required: flags.required,
    disabled: flags.disabled,
    readOnly: flags.readOnly,
  });
  const positions = values.map((entry) => fraction(entry, lo, hi));

  const context: SliderInternalContext = {
    values,
    positions,
    min: lo,
    max: maxFinite,
    step,
    largeStep,
    orientation,
    disabled: flags.disabled,
    required: flags.required,
    readOnly: flags.readOnly,
    invalid: flags.invalid,
    dragging,
    stateProps,
    rootRef,
    trackRef,
    thumbEls,
    inputEls,
    thumbPass,
    requestReindex: rerender,
    thumbIndexes,
    name,
    form,
    isRange,
    controlId: composite.id,
    describedBy: composite.describedBy,
    bounds,
    valueText,
    setThumb,
    commit,
    applyKey,
    fromNative,
    beginDrag,
    moveDrag,
    endDrag,
    reportId: setReportedId,
  };

  const variables = {
    '--panux-slider-position-0': String(positions[0] ?? 0),
    ...(positions[1] !== undefined ? { '--panux-slider-position-1': String(positions[1]) } : {}),
  } as CSSProperties;

  const Comp = asChild ? Slot : 'div';
  return (
    <SliderContext.Provider value={context}>
      <Comp
        ref={merged}
        {...rest}
        {...stateProps}
        {...(isRange
          ? {
              role: 'group',
              id: composite.id,
              'aria-labelledby': joinIds(labelledByProp, composite.labelledBy),
              'aria-describedby': joinIds(describedByProp, composite.describedBy),
            }
          : { id, 'aria-labelledby': labelledByProp, 'aria-describedby': describedByProp })}
        data-orientation={orientation}
        data-dragging={dragging !== null ? '' : undefined}
        style={{ ...style, ...variables }}
        onBlur={handleBlur}
        onPointerMove={(event: PointerEvent<HTMLDivElement>) => {
          onPointerMove?.(event);
          moveDrag(event);
        }}
        onPointerUp={(event: PointerEvent<HTMLDivElement>) => {
          onPointerUp?.(event);
          endDrag(event, true);
        }}
        onPointerCancel={(event: PointerEvent<HTMLDivElement>) => {
          onPointerCancel?.(event);
          endDrag(event, true);
        }}
        onLostPointerCapture={(event: PointerEvent<HTMLDivElement>) => {
          onLostPointerCapture?.(event);
          endDrag(event, true);
        }}
      >
        {children}
      </Comp>
    </SliderContext.Provider>
  );
});

/** The index of the value closest to `target`. A tie between two different values goes to the lower thumb; when both thumbs share a value the side of the click decides. */
function nearestThumb(values: readonly number[], target: number): number {
  const first = values[0] ?? 0;
  const second = values[1];
  if (second === undefined) return 0;
  if (first === second) return target > first ? 1 : 0;
  return Math.abs(target - second) < Math.abs(target - first) ? 1 : 0;
}

export interface SliderTrackProps extends ComponentPropsWithoutRef<'div'> {
  /** Render the single child element in place of the `<div>`, merging this component's props and ref onto it. */
  asChild?: boolean;
}

/**
 * The bar the thumbs travel along, and the pointer surface: a press on it moves
 * the nearest thumb to that point and starts a drag, and the pointer is
 * captured on it for the length of the drag (its move, up and cancel events
 * bubble to the Root, which ends the drag). It must be rendered inside
 * `Slider.Root`, otherwise it throws, and it carries `data-orientation`. Put
 * `touch-action: pan-y` on it (`pan-x` for a vertical slider) in the styled
 * layer so a horizontal drag is not taken over by the page scroll. A press on a
 * thumb is handled by the thumb whether or not it is inside the Track.
 */
export const SliderTrack = forwardRef<HTMLDivElement, SliderTrackProps>(function SliderTrack(
  { asChild, onPointerDown, ...rest },
  ref,
) {
  const context = useRequiredContext(SliderContext, 'Slider.Track', 'Slider.Root');
  const merged = useMergedRefs<HTMLDivElement>(ref, context.trackRef as Ref<HTMLDivElement>);
  const Comp = asChild ? Slot : 'div';
  return (
    <Comp
      ref={merged}
      {...rest}
      data-orientation={context.orientation}
      onPointerDown={(event: PointerEvent<HTMLDivElement>) => {
        onPointerDown?.(event);
        // A thumb inside the track has already taken the press (it calls preventDefault).
        if (event.defaultPrevented) return;
        context.beginDrag(event, null);
      }}
    />
  );
});

export interface SliderRangeProps extends ComponentPropsWithoutRef<'div'> {
  /** Render the single child element in place of the `<div>`, merging this component's props and ref onto it. */
  asChild?: boolean;
}

/**
 * The filled part of the track: from the start of the track to the thumb for
 * one value, between the two thumbs for a range. It must be rendered inside
 * `Slider.Root`, otherwise it throws. It carries `data-orientation` and sets the
 * inline variables `--panux-slider-position-start` and
 * `--panux-slider-position-end`, the unitless fractions (0 to 1) where the fill
 * begins and ends.
 */
export const SliderRange = forwardRef<HTMLDivElement, SliderRangeProps>(function SliderRange(
  { asChild, style, ...rest },
  ref,
) {
  const context = useRequiredContext(SliderContext, 'Slider.Range', 'Slider.Root');
  const last = context.positions.length - 1;
  const variables = {
    '--panux-slider-position-start': String(last > 0 ? (context.positions[0] ?? 0) : 0),
    '--panux-slider-position-end': String(context.positions[last] ?? 0),
  } as CSSProperties;
  const Comp = asChild ? Slot : 'div';
  return (
    <Comp
      ref={ref}
      {...rest}
      data-orientation={context.orientation}
      style={{ ...style, ...variables }}
    />
  );
});

export interface SliderThumbProps extends Omit<ComponentPropsWithoutRef<'div'>, 'aria-label' | 'aria-labelledby' | 'aria-describedby' | 'id'> {
  /** Names the thumb for assistive technology; it goes on the hidden `input`, which is the slider. Required on each thumb of a range (`Slider:thumb-no-name`). */
  'aria-label'?: string;
  /** Names the thumb from other elements; it goes on the hidden `input`. */
  'aria-labelledby'?: string;
  /** Describes the thumb; it goes on the hidden `input`, joined with the Field's description and error. */
  'aria-describedby'?: string;
  /** The `id` of the hidden `input` (what a label's `for` points at), not of the thumb element. A lone thumb inside a Field takes the Field's control id when none is given. */
  id?: string;
  /** Render the single child element in place of the `<div>`, merging this component's props and ref onto it. The child must be able to hold children (the hidden input is placed inside it); a void element such as `<img>` warns in development (`Slider:thumb-asChild-void`) and gets no input. */
  asChild?: boolean;
}

/**
 * One thumb: a `<div>` that holds a visually hidden native
 * `input[type=range]`, which is the slider for the keyboard and assistive
 * technology. It must be rendered inside `Slider.Root`, otherwise it throws.
 * The thumbs take their value by order: the first `Slider.Thumb` is the first
 * value and the second is the second. A thumb with no value renders nothing.
 * `aria-label`, `aria-labelledby`, `aria-describedby` and `id` go on the input;
 * every other prop and the ref go on the thumb element. The input carries the
 * form `name` and `value`, `min` and `max` and `aria-valuemin` and
 * `aria-valuemax` set to the thumb's bounds (the other thumb's value, less
 * `minStepsBetweenThumbs`, in a range), `aria-valuenow`, `aria-valuetext` when
 * there is one, `aria-orientation` for a vertical slider, `aria-readonly`,
 * `aria-invalid` and the five Field attributes. The thumb element carries
 * `data-orientation`, the Field attributes, `data-dragging` while it is
 * dragged, and the inline variable `--panux-slider-position`, the unitless
 * fraction (0 to 1) of its centre along the track. A thumb centred on that
 * fraction sits flush with the track ends at `calc(fraction * (100% -
 * thumbSize) + thumbSize / 2)`; the pointer geometry measures the first thumb's
 * size, so core needs no thumb size of its own. The input is positioned
 * `absolute`, so make the thumb element positioned in the styled layer.
 *
 * The arrow keys work in a vertical slider as well (Right and Left follow the reading direction), so the browser never moves the native input itself.
 *
 * @keyboard ArrowRight => Increases the value by step (decreases it in an RTL context: arrows follow the visual direction).
 * @keyboard ArrowLeft => Decreases the value by step (increases it in an RTL context).
 * @keyboard ArrowUp => Increases the value by step.
 * @keyboard ArrowDown => Decreases the value by step.
 * @keyboard PageUp => Increases the value by largeStep.
 * @keyboard PageDown => Decreases the value by largeStep.
 * @keyboard Home => Sets the value to min, or to the other thumb's value plus minStepsBetweenThumbs for the upper thumb of a range.
 * @keyboard End => Sets the value to max, or to the other thumb's value minus minStepsBetweenThumbs for the lower thumb of a range.
 * @keyboard Tab => Moves focus to the next thumb or out of the slider (native browser behavior).
 */
export const SliderThumb = forwardRef<HTMLDivElement, SliderThumbProps>(function SliderThumb(
  {
    asChild,
    id: idProp,
    style,
    children: given,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    'aria-describedby': describedByProp,
    ...rest
  },
  ref,
) {
  // A child that a Server Component is still streaming in (a client navigation) is waited for: read as "not an element" it would count as a void child and the hidden input would be dropped.
  const children = asChild ? resolveStreamedChild(given) : given;
  const context = useRequiredContext(SliderContext, 'Slider.Thumb', 'Slider.Root');
  const ownId = useId();
  // The index is the place in this Root render's tree order. A Thumb that renders alone (it remounted, or was added, inside a wrapper that rendered without the Root) finds a committed pass without its id: it gets a provisional index (written to no shared map) and asks the Root for a new pass before paint.
  const { thumbPass, requestReindex } = context;
  let index = thumbPass.ids.get(ownId);
  const late = index === undefined && thumbPass.committed;
  if (index === undefined) {
    index = thumbPass.ids.size;
    if (!thumbPass.committed) thumbPass.ids.set(ownId, index);
  }
  const thumbRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const merged = useMergedRefs<HTMLDivElement>(ref, thumbRef);

  const { thumbEls, inputEls, thumbIndexes, reportId } = context;
  const consumerId = idProp || undefined;
  const hasValue = context.values[index] !== undefined;
  useLayoutEffect(() => {
    thumbEls.current[index] = thumbRef.current;
    inputEls.current[index] = inputRef.current;
    thumbIndexes.current.add(index);
    return () => {
      if (thumbEls.current[index] === thumbRef.current) thumbEls.current[index] = null;
      if (inputEls.current[index] === inputRef.current) inputEls.current[index] = null;
      thumbIndexes.current.delete(index);
    };
  }, [thumbEls, inputEls, thumbIndexes, index, hasValue]);
  useLayoutEffect(() => {
    if (late) requestReindex();
  }, [late, requestReindex]);
  // A Thumb that goes away without a Root render leaves the others with stale indexes: ask for a new pass.
  useLayoutEffect(() => requestReindex, [requestReindex]);
  // The first thumb of a lone-thumb slider is the Field's control: its consumer id is what the Field label follows.
  useLayoutEffect(() => {
    if (index !== 0) return;
    reportId(consumerId);
    return () => reportId(undefined);
  }, [reportId, consumerId, index]);

  const named = ariaLabel !== undefined || ariaLabelledBy !== undefined;
  const needsName = context.isRange && hasValue && !named;
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    if (needsName) {
      warnOnce(
        'Slider:thumb-no-name',
        'Each thumb of a range Slider needs its own accessible name: pass `aria-label` or `aria-labelledby` to every Slider.Thumb (the Field label names the group, not the thumbs).',
      );
    }
  }, [needsName]);

  const current = context.values[index];
  const text = context.valueText(index);
  // The server text may differ from the client's ICU data, and `suppressHydrationWarning` only hides the warning: write the client text once after hydration.
  useLayoutEffect(() => {
    const element = inputRef.current;
    if (element && text !== undefined && element.getAttribute('aria-valuetext') !== text) {
      element.setAttribute('aria-valuetext', text);
    }
    // Mount only: later renders are controlled by React.
  }, []);

  // No element to hold the input: a void element (<img>) or no element at all (text).
  const asChildVoid =
    asChild &&
    (!isValidElement(children) || (typeof children.type === 'string' && VOID_ELEMENTS.has(children.type)));
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    if (asChildVoid) {
      warnOnce(
        'Slider:thumb-asChild-void',
        'Slider.Thumb `asChild` needs a single child element that can hold children (for example a <div> or <span>): the hidden range input is rendered inside it. A void element or text cannot, so no input was rendered.',
      );
    }
  }, [asChildVoid]);

  if (current === undefined) return null;

  const { lower, upper } = context.bounds(index);
  const controlId =
    consumerId ?? (!context.isRange && index === 0 ? (context.controlId ?? ownId) : ownId);
  const state = context.stateProps;
  const input = (
    <input
      ref={inputRef}
      suppressHydrationWarning
      type="range"
      id={controlId}
      name={context.name}
      form={context.form}
      min={lower}
      max={upper}
      step={context.step}
      value={String(current)}
      disabled={context.disabled}
      required={context.required}
      style={visuallyHiddenStyle}
      {...state}
      aria-valuemin={lower}
      aria-valuemax={upper}
      aria-valuenow={current}
      aria-valuetext={text}
      aria-orientation={context.orientation === 'vertical' ? 'vertical' : undefined}
      aria-readonly={context.readOnly ? true : undefined}
      aria-invalid={context.invalid ? true : undefined}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={
        !context.isRange && index === 0 ? joinIds(describedByProp, context.describedBy) : describedByProp
      }
      onChange={(event: ChangeEvent<HTMLInputElement>) => {
        context.fromNative(index, Number(event.currentTarget.value));
      }}
      onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
        // preventDefault so every engine agrees: the browser's own range keys never run.
        if (context.applyKey(index, event.key) === 'handled') event.preventDefault();
      }}
    />
  );

  const dragged = context.dragging === index;
  const variables = { '--panux-slider-position': String(context.positions[index] ?? 0) } as CSSProperties;
  const common = {
    ref: merged as Ref<HTMLDivElement>,
    ...rest,
    ...state,
    'data-orientation': context.orientation,
    'data-dragging': dragged ? '' : undefined,
    style: { ...style, ...variables },
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      rest.onPointerDown?.(event);
      if (event.defaultPrevented) return;
      context.beginDrag(event, index);
    },
  };

  if (asChild) {
    if (asChildVoid) return <Slot {...common}>{children}</Slot>;
    // The one `cloneElement` in the library: the hidden input goes inside the child, which `Slot` (it only merges props) cannot do. Recorded in react-patterns.md (F3).
    const child = children as ReactElement<{ children?: ReactNode }>;
    return <Slot {...common}>{cloneElement(child, undefined, child.props.children, input)}</Slot>;
  }
  return (
    <div {...common}>
      {children}
      {input}
    </div>
  );
});

// The compound namespace, so the parts read as Slider.Root, Slider.Track, Slider.Range
// and Slider.Thumb. A plain object, not a component.
export const Slider = {
  Root: SliderRoot,
  Track: SliderTrack,
  Range: SliderRange,
  Thumb: SliderThumb,
};
