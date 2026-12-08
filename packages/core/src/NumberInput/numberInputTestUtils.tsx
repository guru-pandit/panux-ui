import type { ComponentPropsWithoutRef } from 'react';
import {
  NumberInputDecrement,
  NumberInputIncrement,
  NumberInputInput,
  NumberInputRoot,
  type NumberInputRootProps,
} from './NumberInput';

/*
 * Test-only fixtures for the number input entry. Not exported from the
 * package.
 */

export interface NumberInputFixtureProps extends NumberInputRootProps {
  inputProps?: ComponentPropsWithoutRef<'input'>;
  /** Renders the Increment and Decrement buttons (default true). */
  withSteppers?: boolean;
  /** Gives the steppers an `aria-label`, so they are not `aria-hidden`. */
  labelSteppers?: boolean;
  /** Names the input with an `aria-label` (default true). Turn it off when a Field label names it. */
  withName?: boolean;
}

/** A full number input: Root, Input, Increment and Decrement, each with a test id. */
export function NumberInputFixture({
  inputProps,
  withSteppers = true,
  labelSteppers = false,
  withName = true,
  ...rest
}: NumberInputFixtureProps) {
  return (
    <NumberInputRoot data-testid="root" {...rest}>
      <NumberInputInput
        data-testid="input"
        {...(withName ? { 'aria-label': 'Quantity' } : {})}
        {...inputProps}
      />
      {withSteppers ? (
        <>
          <NumberInputIncrement
            data-testid="increment"
            {...(labelSteppers ? { 'aria-label': 'Increase quantity' } : {})}
          />
          <NumberInputDecrement
            data-testid="decrement"
            {...(labelSteppers ? { 'aria-label': 'Decrease quantity' } : {})}
          />
        </>
      ) : null}
    </NumberInputRoot>
  );
}
