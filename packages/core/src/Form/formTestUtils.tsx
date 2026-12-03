import { act } from '@testing-library/react';
import { useContext, type ReactNode } from 'react';
import { FieldControl, FieldError, FieldFormContext, FieldLabel, FieldRoot } from '../Field/Field';
import type { FieldFormSeam } from '../Field/Field';

/** Lets resolved promises settle and React flush the resulting state updates. */
export async function settle(times = 4): Promise<void> {
  for (let index = 0; index < times; index += 1) {
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
  }
}

export function deferred<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

export function removeAnnouncer(): void {
  document.querySelector('[data-panux-announcer]')?.remove();
}

export function politeRegion(): HTMLElement | null {
  return document.querySelector('[data-panux-announcer] [aria-live="polite"]');
}

/** A Field with a label, a message part and a control of the given name. */
export function NamedField({
  name,
  label = name,
  required,
  validate,
  controlProps,
}: {
  name: string;
  label?: string;
  required?: boolean;
  validate?: (value: string) => string | null | undefined | PromiseLike<string | null | undefined>;
  controlProps?: Record<string, unknown>;
}): ReactNode {
  return (
    <FieldRoot validate={validate} required={required} data-testid={`field-${name}`}>
      <FieldLabel>{label}</FieldLabel>
      <FieldError data-testid={`error-${name}`} />
      <FieldControl name={name} required={required} {...controlProps} />
    </FieldRoot>
  );
}

/** Reads the seam a Form provides, so a test can look at its identity and its live flags. */
export function SeamProbe({ onSeam }: { onSeam: (seam: FieldFormSeam | null) => void }): null {
  onSeam(useContext(FieldFormContext));
  return null;
}

/** Like `settle`, and also lets one timer task pass: the action arm re-submits the form from a `setTimeout(0)`. */
export async function settleTask(): Promise<void> {
  await settle(2);
  await act(async () => {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  });
  await settle(2);
}
