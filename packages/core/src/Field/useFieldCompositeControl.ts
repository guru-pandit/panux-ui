import { useContext, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { joinIds } from '../fieldState/fieldState';
import {
  FieldContext,
  type FieldContextValue,
  type FieldControlAdapter,
  type FieldLabelMode,
} from './FieldContext';

export interface FieldCompositeControlOptions {
  /** The element that stands for the whole control (a group's root). It is what the Field registers and what `aria-labelledby` and `aria-describedby` belong on. */
  elementRef: RefObject<HTMLElement | null>;
  /** A consumer `id` for the control; the Field's label follows it in `for` mode. Without one the Field's own control id is used. */
  id?: string;
  /**
   * How the label names the control: `'labelledby'` (default) for a group, which is not labelable, so
   * `Field.Label` renders no `for` and the group renders `aria-labelledby` with the label's id; `'for'`
   * when the control's primary element is a labelable input that carries the id.
   * @default 'labelledby'
   */
  labelMode?: FieldLabelMode;
  /** The control's value as one string, what the Field's validator receives. Read at validation time, not during render. */
  value(): string;
  /** The values of a group, passed to the validator as `context.values`. Read at validation time. */
  values?(): readonly string[];
  /** The input that carries the native validity, or `null` while it is not mounted. It decides `validity`, `setCustomValidity`, `disabled` and `form` for the whole control, so it must stay the same element between renders. */
  validityTarget(): HTMLElement | null;
  /** Moves focus to the control's primary focus target (a Form calls it on the first invalid field of a blocked submit). */
  focus(): void;
  /** The `name` the Form's `errors` map is looked up by. */
  name(): string | undefined;
  /** Whether the control is read-only (a checkbox, radio or switch has no native `readOnly`, so the Field cannot read it off the input). A read-only control is not validated and takes no Form message. Defaults to `false`. */
  readOnly?(): boolean;
}

export interface FieldCompositeControl {
  /** The surrounding Field's context, or `null` when the control is standalone. */
  field: FieldContextValue | null;
  /** The id for the control's element: the consumer `id`, else the Field's control id inside a Field (also in `labelledby` mode, so the label's `for` in the first render never dangles), else `undefined`. */
  id: string | undefined;
  /** The Field label's id in `labelledby` mode inside a Field, computed during render so it is in the server HTML, else `undefined`. Needs a `Field.Label` to point at something. */
  labelledBy: string | undefined;
  /** The description and error ids that are mounted, for `aria-describedby`. They appear after hydration, as for any Field control. */
  describedBy: string | undefined;
  /** Call from the control's own blur and change handlers; the Field decides when to validate. */
  events: { onBlur(): void; onChange(): void };
}

/**
 * Registers a control made of several inputs (a checkbox group, a radio group,
 * later a slider or a select) with the surrounding Field as one control, so the
 * Field's validation engine and a Form treat it like a native one. Inside a
 * `Field.Root` the Field reads the value, the values, the validity target, the
 * focus target and the name through the options (all lazily, never during
 * render); outside one the hook is inert and every field of the result is
 * empty. Pass stable-in-meaning callbacks: the Field reads the latest ones, so
 * inline functions are fine.
 */
export function useFieldCompositeControl(
  options: FieldCompositeControlOptions,
): FieldCompositeControl {
  const field = useContext(FieldContext);
  const labelMode: FieldLabelMode = options.labelMode ?? 'labelledby';
  const latest = useRef(options);
  useLayoutEffect(() => {
    latest.current = options;
  });

  // One adapter for the life of the control: a new identity would re-register on every render.
  const adapter = useMemo<FieldControlAdapter>(
    () => ({
      value: () => latest.current.value(),
      values: () => latest.current.values?.() ?? [],
      validityTarget: () => latest.current.validityTarget(),
      focus: () => latest.current.focus(),
      name: () => latest.current.name(),
      readOnly: () => latest.current.readOnly?.() ?? false,
      labelMode,
    }),
    [labelMode],
  );
  // `values` is only offered to the validator when the control has any (an absent member keeps the context shape of a plain control).
  const hasValues = options.values !== undefined;
  const registered = useMemo<FieldControlAdapter>(
    () => (hasValues ? adapter : { ...adapter, values: undefined }),
    [adapter, hasValues],
  );

  const registerControl = field?.registerControl;
  const consumerId = options.id || undefined;
  const { elementRef } = options;
  useLayoutEffect(() => {
    const element = elementRef.current;
    if (!registerControl || !element) return;
    return registerControl(element, consumerId, registered);
  }, [registerControl, elementRef, consumerId, registered]);

  const events = useMemo(
    () => ({
      onBlur: () => field?.controlEvents.onBlur(),
      onChange: () => field?.controlEvents.onChange(false),
    }),
    [field?.controlEvents],
  );

  return {
    field,
    id: consumerId ?? field?.ids.control,
    labelledBy: field && labelMode === 'labelledby' ? field.ids.label : undefined,
    describedBy: joinIds(
      field?.hasDescription && field.ids.description,
      field?.hasError && field.ids.error,
    ),
    events,
  };
}
