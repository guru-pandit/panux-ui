import { act } from '@testing-library/react';
import type { ReactNode } from 'react';
import { configureAxe } from 'jest-axe';
import { vi } from 'vitest';
import {
  RadioControl,
  RadioGroup,
  RadioIndicator,
  RadioInput,
  RadioItem,
  RadioLabel,
  type RadioGroupProps,
} from '../RadioGroup/RadioGroup';
import {
  SwitchControl,
  SwitchInput,
  SwitchLabel,
  SwitchRoot,
  SwitchThumb,
  type SwitchRootProps,
} from '../Switch/Switch';
import {
  CheckboxControl,
  CheckboxGroup,
  CheckboxIndicator,
  CheckboxInput,
  CheckboxLabel,
  CheckboxRoot,
  type CheckboxGroupProps,
  type CheckboxRootProps,
} from './Checkbox';

/*
 * Test-only fixtures for the three toggle entries. Not exported from the
 * package.
 */

/** Lets resolved promises settle and React flush the resulting state updates. */
export async function settle(times = 3): Promise<void> {
  for (let index = 0; index < times; index += 1) {
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
  }
}

/** Waits one macrotask inside act, so a `setTimeout(0)` in the code under test has run. */
export async function tick(ms = 5): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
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

export function politeRegion(): HTMLElement | null {
  return document.querySelector('[data-panux-announcer] [aria-live="polite"]');
}

export function removeAnnouncer(): void {
  document.querySelector('[data-panux-announcer]')?.remove();
}

/** Runs `callback` while React's expected error logging for a thrown render is silenced. */
export function silenceConsoleError<T>(callback: () => T): T {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    return callback();
  } finally {
    spy.mockRestore();
  }
}

/**
 * Runs axe-core through jest-axe (a test-only devDependency of this package,
 * never shipped) and returns the violation ids with their node counts.
 */
export async function axeViolations(container: Element): Promise<string[]> {
  // color-contrast is not computable in jsdom; every other rule runs.
  const axe = configureAxe({ rules: { 'color-contrast': { enabled: false } } });
  const results = await axe(container);
  return results.violations.map((violation) => `${violation.id} (${violation.nodes.length})`);
}

export interface CheckboxFixtureProps extends CheckboxRootProps {
  label?: ReactNode;
  inputProps?: Record<string, unknown>;
  withLabel?: boolean;
}

/** A full Checkbox: Root, Input, Control with an Indicator, Label. */
export function CheckboxFixture({
  label = 'Accept',
  inputProps,
  withLabel = true,
  ...rest
}: CheckboxFixtureProps) {
  return (
    <CheckboxRoot data-testid="root" {...rest}>
      <CheckboxInput data-testid="input" {...inputProps} />
      <CheckboxControl data-testid="control">
        <CheckboxIndicator data-testid="indicator" />
      </CheckboxControl>
      {withLabel ? <CheckboxLabel data-testid="label">{label}</CheckboxLabel> : null}
    </CheckboxRoot>
  );
}

export interface CheckboxGroupFixtureProps extends CheckboxGroupProps {
  items?: string[];
  disabledItems?: string[];
}

/** A Checkbox.Group of items `a`, `b`, `c` (the value is the label). */
export function CheckboxGroupFixture({
  items = ['a', 'b', 'c'],
  disabledItems = [],
  ...rest
}: CheckboxGroupFixtureProps) {
  return (
    <CheckboxGroup data-testid="group" {...rest}>
      {items.map((item) => (
        <CheckboxRoot
          key={item}
          value={item}
          disabled={disabledItems.includes(item) || undefined}
          data-testid={`root-${item}`}
        >
          <CheckboxInput data-testid={`input-${item}`} />
          <CheckboxControl data-testid={`control-${item}`}>
            <CheckboxIndicator />
          </CheckboxControl>
          <CheckboxLabel data-testid={`label-${item}`}>{item}</CheckboxLabel>
        </CheckboxRoot>
      ))}
    </CheckboxGroup>
  );
}

export interface RadioFixtureProps extends RadioGroupProps {
  items?: string[];
  disabledItems?: string[];
}

/** A RadioGroup of items `a`, `b`, `c`. */
export function RadioFixture({
  items = ['a', 'b', 'c'],
  disabledItems = [],
  ...rest
}: RadioFixtureProps) {
  return (
    <RadioGroup data-testid="group" {...rest}>
      {items.map((item) => (
        <RadioItem
          key={item}
          value={item}
          disabled={disabledItems.includes(item) || undefined}
          data-testid={`item-${item}`}
        >
          <RadioInput data-testid={`input-${item}`} />
          <RadioControl data-testid={`control-${item}`}>
            <RadioIndicator data-testid={`indicator-${item}`} />
          </RadioControl>
          <RadioLabel data-testid={`label-${item}`}>{item}</RadioLabel>
        </RadioItem>
      ))}
    </RadioGroup>
  );
}

export interface SwitchFixtureProps extends SwitchRootProps {
  label?: ReactNode;
  inputProps?: Record<string, unknown>;
  withLabel?: boolean;
}

/** A full Switch: Root, Input, Control with a Thumb, Label. */
export function SwitchFixture({
  label = 'Wi-Fi',
  inputProps,
  withLabel = true,
  ...rest
}: SwitchFixtureProps) {
  return (
    <SwitchRoot data-testid="root" {...rest}>
      <SwitchInput data-testid="input" {...inputProps} />
      <SwitchControl data-testid="control">
        <SwitchThumb data-testid="thumb" />
      </SwitchControl>
      {withLabel ? <SwitchLabel data-testid="label">{label}</SwitchLabel> : null}
    </SwitchRoot>
  );
}
