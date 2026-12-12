import { useCallback, useContext, useEffect, useLayoutEffect, useRef, type Context } from 'react';
import { useFieldContext, useFieldsetContext } from './Field/Field';
import { invariant } from './warn/warn';

/*
 * Internal, shared by the checkbox, radio-group, switch, number-input, select and
 * slider entries and never exported: it is not an entry's source file (it sits
 * at the src root, outside the one-directory-one-entry rule), so the build
 * bundles a private copy into each of them. That is safe because it holds no
 * context and no module state (the warned-set lives in ./warn.js, the Field
 * seam in ./field.js, both imported, never copied).
 */

/** The five Field states a form-control part reports, after the part's own props are OR-ed with the Field and the Fieldset. */
export interface ControlFlags {
  invalid: boolean;
  validating: boolean;
  required: boolean;
  disabled: boolean;
  readOnly: boolean;
}

export interface ControlOwnFlags {
  invalid?: boolean;
  disabled?: boolean;
  required?: boolean;
  readOnly?: boolean;
}

/**
 * The flags of a single control: its own props OR-ed with the surrounding Field
 * and Fieldset (a Fieldset that is disabled disables it; the legend is exempt
 * because the Legend part hides the Fieldset context from what it contains).
 */
export function useControlFlags(own: ControlOwnFlags): ControlFlags {
  const field = useFieldContext();
  const fieldset = useFieldsetContext();
  return {
    invalid: Boolean(own.invalid || field?.invalid),
    validating: Boolean(field?.validating),
    required: Boolean(own.required || field?.required),
    disabled: Boolean(own.disabled || field?.disabled || fieldset?.disabled),
    readOnly: Boolean(own.readOnly || field?.readOnly),
  };
}

/** The flags of an item of a group: the group's (which already include the Field and the Fieldset) OR-ed with the item's own. */
export function mergeItemFlags(group: ControlFlags, own: ControlOwnFlags): ControlFlags {
  return {
    invalid: Boolean(own.invalid || group.invalid),
    validating: group.validating,
    required: Boolean(own.required || group.required),
    disabled: Boolean(own.disabled || group.disabled),
    readOnly: Boolean(own.readOnly || group.readOnly),
  };
}

/**
 * Counts the Input parts a Root (or a Radio item) has. In development a Root
 * whose Input never registered throws, the same way a part used outside its
 * Root does; the check runs once, after the children's layout effects.
 */
export function useInputRegistry(message: string): () => () => void {
  const count = useRef(0);
  const register = useCallback(() => {
    count.current += 1;
    return () => {
      count.current -= 1;
    };
  }, []);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    invariant(count.current > 0, message);
  }, []);
  return register;
}

/**
 * Calls `onReset` when the form that owns `input` (a native input or select) resets (a reset button,
 * `form.reset()` and React 19's reset after a form action all dispatch the
 * `reset` event), then, one task later, writes `sync()` back to the DOM so the
 * native input never ends up disagreeing with the displayed state (the
 * browser's own reset restores the checkedness the input was mounted with,
 * which a controlled consumer may have moved on from).
 */
export function useFormReset(
  getInput: () => { form: HTMLFormElement | null } | null,
  onReset: (() => void) | undefined,
  sync: () => void,
): void {
  const latest = useRef({ onReset, sync, getInput });
  useLayoutEffect(() => {
    latest.current = { onReset, sync, getInput };
  });
  // The pending sync lives in a ref, not in the listener effect: that effect re-runs after the re-render `onReset` causes, and clearing the timer in its cleanup would cancel the sync before it ran (the native select then stayed at what the browser reset it to).
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  // Re-attached every render: the input's form can change (the `form` attribute), and the cost of moving one listener is nil.
  useEffect(() => {
    const form = latest.current.getInput()?.form;
    if (!form) return;
    const handleReset = () => {
      latest.current.onReset?.();
      clearTimeout(timer.current);
      timer.current = setTimeout(() => latest.current.sync(), 0);
    };
    form.addEventListener('reset', handleReset);
    return () => {
      form.removeEventListener('reset', handleReset);
    };
  });
}

/** Reads a context that a part needs, or throws the documented misuse error naming the part and its Root. */
export function useRequiredContext<T>(context: Context<T | null>, part: string, root: string): T {
  const value = useContext(context);
  invariant(value, `${part} must be rendered inside ${root}`);
  return value;
}
