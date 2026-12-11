import {
  forwardRef,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  type ChangeEvent,
  type ComponentPropsWithoutRef,
  type KeyboardEvent,
  type MouseEvent,
  type FocusEvent,
  type Ref,
} from 'react';
import { joinIds } from '../fieldState/fieldState';
import { useFieldCompositeControl } from '../Field/Field';
import { useFormReset, type ControlFlags } from '../controlShared';
import { Slot } from '../Slot/Slot';
import { useMergedRefs } from '../useMergedRefs/useMergedRefs';
import { warnOnce } from '../warn/warn';

/*
 * Internal, shared by the checkbox, radio-group and switch entries and never
 * exported: it is not an entry's source file, so the build bundles a private
 * copy into each of them. The control-agnostic hooks it builds on live in
 * ../controlShared. It holds no context and no module state.
 */



/** What the native input needs from the part that renders it. */
export interface ToggleModel {
  type: 'checkbox' | 'radio';
  role?: 'switch';
  /** Registers the input with the surrounding Field (a single toggle). An item of a group does not: the group registers once for all of them. */
  register: boolean;
  /** The id the input renders, and the id its label points at. */
  id: string;
  /** The id the consumer put on the Input part, reported to the Field so its label follows. */
  consumerId: string | undefined;
  name: string | undefined;
  value: string | undefined;
  checked: boolean;
  indeterminate: boolean;
  flags: ControlFlags;
  /** The native `required` attribute. */
  nativeRequired: boolean;
  /** The data attributes of the part (the Field five, `data-checked`, `data-indeterminate`, `data-state`). */
  stateProps: Record<string, string | undefined>;
  /** `aria-busy` while an action is pending. */
  busy: boolean;
  /** Clicks are ignored (an action is pending). */
  blocked: boolean;
  /** Called with the new checkedness after a user change. */
  onToggle(next: boolean, event: ChangeEvent<HTMLInputElement>): void;
  /** Restores the default after a form reset; `undefined` for a controlled toggle and for an item of a group. */
  onFormReset: (() => void) | undefined;
  /** Registers the Input part with its Root. */
  registerInput(): () => void;
  /** Reports the consumer id to the Root, so the Label's `for` follows. */
  reportId(id: string | undefined): void;
}

export interface ToggleInputProps extends Omit<
  ComponentPropsWithoutRef<'input'>,
  'type' | 'checked' | 'defaultChecked' | 'name' | 'value' | 'disabled' | 'required' | 'readOnly'
> {
  toggle: ToggleModel;
  /** Render the single child element in place of the input, merging this component's props and ref onto it. The component sets type, checked, name, value and the state attributes on the child, so pass an input element. */
  asChild?: boolean;
}

/**
 * The one native `<input>` behind Checkbox, Radio and Switch. Everything that
 * is not specific to a component lives here: the Field registration, the
 * accessible name and description wiring, the read-only and pending guards,
 * the native `indeterminate` property, the form-reset listener and the
 * development warning for an input with two labels.
 */
export const ToggleInput = /* @__PURE__ */ forwardRef<HTMLInputElement, ToggleInputProps>(function ToggleInput(
  {
    toggle,
    asChild,
    onChange,
    onClick,
    onKeyDown,
    onKeyUp,
    onBlur,
    'aria-describedby': describedByProp,
    'aria-labelledby': labelledByProp,
    ...rest
  },
  ref,
) {
  const own = useRef<HTMLInputElement | null>(null);
  const idle = useRef<HTMLInputElement | null>(null);
  const merged = useMergedRefs<HTMLInputElement>(ref, own);
  const [, rerender] = useReducer((count: number) => count + 1, 0);
  const { flags } = toggle;

  const composite = useFieldCompositeControl({
    elementRef: toggle.register ? own : idle,
    id: toggle.consumerId,
    labelMode: 'for',
    value: () => (own.current?.checked ? own.current.value : ''),
    validityTarget: () => own.current,
    focus: () => own.current?.focus(),
    name: () => toggle.name,
    readOnly: () => flags.readOnly,
  });

  const { registerInput, reportId, consumerId } = toggle;
  useLayoutEffect(() => registerInput(), [registerInput]);
  useLayoutEffect(() => {
    reportId(consumerId);
    return () => reportId(undefined);
  }, [reportId, consumerId]);

  // The native property, not an attribute: set from the displayed state after every render, because a click clears it and a controlled consumer may keep the state.
  useLayoutEffect(() => {
    if (own.current && toggle.type === 'checkbox') own.current.indeterminate = toggle.indeterminate;
  });

  useFormReset(
    () => own.current,
    toggle.onFormReset,
    () => {
      if (own.current) own.current.checked = toggle.checked;
    },
  );

  // After mount, once the labels' `for` has settled: two labels name one input twice.
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    const timer = setTimeout(() => {
      const element = own.current;
      if (element && element.isConnected && (element.labels?.length ?? 0) > 1) {
        warnOnce(
          'Toggle:two-labels',
          'A checkbox, radio or switch input has more than one label (both its own Label part and a Field.Label). Use one: the second names the input twice for assistive technology.',
        );
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const blockedByUser = toggle.blocked || flags.readOnly || flags.disabled;
  const displayedChecked = useRef(toggle.checked);
  useLayoutEffect(() => {
    displayedChecked.current = toggle.checked;
  });
  // The write-back timer of a blocked click: cleared on unmount, and replaced by the next blocked click.
  const writeBack = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(writeBack.current), []);

  const handleClick = (event: MouseEvent<HTMLInputElement>) => {
    if (blockedByUser) {
      event.preventDefault();
      // The browser's canceled-click restore and React's controlled restore can disagree about the final checkedness; once the click has fully settled, write the displayed state back.
      clearTimeout(writeBack.current);
      writeBack.current = setTimeout(() => {
        if (own.current) own.current.checked = displayedChecked.current;
      }, 0);
      return;
    }
    onClick?.(event);
  };
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (blockedByUser) return;
    onChange?.(event);
    toggle.onToggle(event.currentTarget.checked, event);
    if (toggle.register) composite.events.onChange();
    // A click cleared the native indeterminate property; render again so it is written back if the state is still indeterminate.
    if (toggle.indeterminate) rerender();
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (flags.readOnly && event.key === ' ') event.preventDefault();
    onKeyDown?.(event);
  };
  const handleKeyUp = (event: KeyboardEvent<HTMLInputElement>) => {
    if (flags.readOnly && event.key === ' ') event.preventDefault();
    onKeyUp?.(event);
  };
  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    onBlur?.(event);
    if (toggle.register) composite.events.onBlur();
  };

  const field = composite.field;
  const attributes = {
    ...toggle.stateProps,
    type: toggle.type,
    role: toggle.role,
    id: toggle.id,
    name: toggle.name,
    value: toggle.value,
    checked: toggle.checked,
    disabled: flags.disabled,
    required: toggle.nativeRequired,
    'aria-invalid': toggle.register && flags.invalid ? true : undefined,
    'aria-readonly': toggle.type === 'checkbox' && flags.readOnly ? true : undefined,
    'aria-busy': toggle.busy ? true : undefined,
    'aria-describedby': toggle.register
      ? joinIds(describedByProp, composite.describedBy)
      : describedByProp,
    'aria-labelledby': toggle.register
      ? joinIds(labelledByProp, field?.labelledBy && field.ids.label)
      : labelledByProp,
  };

  const Comp = asChild ? Slot : 'input';
  return (
    <Comp
      ref={merged as Ref<HTMLInputElement>}
      {...(rest as ComponentPropsWithoutRef<'input'>)}
      {...(attributes as ComponentPropsWithoutRef<'input'>)}
      onChange={handleChange}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onBlur={handleBlur}
    />
  );
});
