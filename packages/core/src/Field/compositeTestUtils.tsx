import { useRef, useState, type ReactNode } from 'react';
import { useFieldCompositeControl } from './Field';
import type { FieldLabelMode } from './FieldContext';

/** Where the group's native validity lives: a hidden text input mirroring the values, the first checkbox, or nowhere. */
export type TestTarget = 'hidden' | 'first' | 'none';

export interface TestGroupProps {
  items?: string[];
  name?: string;
  /** The native input type of the items. */
  type?: 'checkbox' | 'radio';
  labelMode?: FieldLabelMode;
  target?: TestTarget;
  /** A consumer id for the group element. */
  id?: string;
  /** Whether the group offers `values()` to the validator. Default true. */
  withValues?: boolean;
  /** Overrides, to prove the Field reads through the adapter. */
  focusOverride?: () => void;
  nameOverride?: () => string | undefined;
  valueOverride?: () => string;
  /** The required flag of the hidden target (the group owns its own native validity). */
  required?: boolean;
  disabled?: boolean;
  defaultChecked?: string[];
  /** Called with the result of `useFieldCompositeControl` on every render. */
  onResult?: (result: ReturnType<typeof useFieldCompositeControl>) => void;
}

/**
 * Test-only fixture: a tiny composite control (a group of native checkboxes or
 * radios) wired to the Field through `useFieldCompositeControl`. It exists to
 * exercise the seam; it is not a public component.
 */
export function TestGroup({
  items = ['a', 'b', 'c'],
  name = 'choices',
  type = 'checkbox',
  labelMode,
  target = 'hidden',
  id,
  withValues = true,
  focusOverride,
  nameOverride,
  valueOverride,
  required,
  disabled,
  defaultChecked = [],
  onResult,
}: TestGroupProps): ReactNode {
  const groupRef = useRef<HTMLDivElement>(null);
  const hiddenRef = useRef<HTMLInputElement>(null);
  const firstRef = useRef<HTMLInputElement>(null);
  const [checked, setChecked] = useState<string[]>(defaultChecked);

  const result = useFieldCompositeControl({
    elementRef: groupRef,
    id,
    labelMode,
    value: valueOverride ?? (() => checked.join(',')),
    values: withValues ? () => checked : undefined,
    validityTarget: () =>
      target === 'hidden' ? hiddenRef.current : target === 'first' ? firstRef.current : null,
    focus: focusOverride ?? (() => firstRef.current?.focus()),
    name: nameOverride ?? (() => name),
  });
  onResult?.(result);
  const { field } = result;
  const isRequired = Boolean(required ?? field?.required);
  const isDisabled = Boolean(disabled ?? field?.disabled);

  const toggle = (item: string, on: boolean) =>
    setChecked((previous) =>
      type === 'radio'
        ? on
          ? [item]
          : previous
        : on
          ? [...previous, item]
          : previous.filter((entry) => entry !== item),
    );

  return (
    <div
      ref={groupRef}
      role={type === 'radio' ? 'radiogroup' : 'group'}
      data-testid="group"
      id={result.id}
      aria-labelledby={result.labelledBy}
      aria-describedby={result.describedBy}
      onBlur={result.events.onBlur}
      onChange={result.events.onChange}
    >
      {items.map((item, index) => (
        <input
          key={item}
          ref={index === 0 ? firstRef : undefined}
          type={type}
          name={name}
          value={item}
          aria-label={item}
          disabled={isDisabled}
          required={target === 'first' && index === 0 ? isRequired : undefined}
          checked={checked.includes(item)}
          onChange={(event) => toggle(item, event.currentTarget.checked)}
        />
      ))}
      {target === 'hidden' ? (
        <input
          ref={hiddenRef}
          data-testid="target"
          aria-hidden="true"
          tabIndex={-1}
          // Not read-only: a read-only target is barred from validation and from showing a message.
          onChange={() => {}}
          value={checked.join(',')}
          required={isRequired}
          disabled={isDisabled}
          style={{ position: 'absolute', opacity: 0 }}
        />
      ) : null}
    </div>
  );
}
