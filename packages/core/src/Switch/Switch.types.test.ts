import { describe, expect, expectTypeOf, it } from 'vitest';
import type { ChangeEvent } from 'react';
import * as barrel from '../index';
import {
  SwitchControl,
  SwitchInput,
  SwitchLabel,
  SwitchRoot,
  SwitchThumb,
  useSwitchContext,
  type ActionState,
  type SwitchRootProps,
} from './Switch';

// Type tests: run under `tsc --noEmit` (the package typecheck); the runtime half proves the exports exist.
describe('Switch types and exports', () => {
  it('every part and hook is exported from the entry and the barrel', () => {
    expect(barrel.SwitchRoot).toBe(SwitchRoot);
    expect(barrel.SwitchInput).toBe(SwitchInput);
    expect(barrel.SwitchControl).toBe(SwitchControl);
    expect(barrel.SwitchThumb).toBe(SwitchThumb);
    expect(barrel.SwitchLabel).toBe(SwitchLabel);
    expect(barrel.useSwitchContext).toBe(useSwitchContext);
  });

  it('checked is a boolean and onCheckedChange receives a boolean', () => {
    expectTypeOf<SwitchRootProps['checked']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<SwitchRootProps['defaultChecked']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<NonNullable<SwitchRootProps['onCheckedChange']>>().toEqualTypeOf<
      (checked: boolean) => void
    >();
  });

  it('onAction receives the new state and the change event and may return a promise', () => {
    expectTypeOf<NonNullable<SwitchRootProps['onAction']>>().toEqualTypeOf<
      (checked: boolean, event: ChangeEvent<HTMLInputElement>) => void | PromiseLike<unknown>
    >();
  });

  it('state takes the four lifecycle values, onStateChange reports them, and there is no defaultState', () => {
    expectTypeOf<SwitchRootProps['state']>().toEqualTypeOf<ActionState | undefined>();
    expectTypeOf<NonNullable<SwitchRootProps['onStateChange']>>().toEqualTypeOf<
      (state: ActionState) => void
    >();
    expectTypeOf<SwitchRootProps>().not.toHaveProperty('defaultState');
    expectTypeOf<ActionState>().toEqualTypeOf<'idle' | 'pending' | 'success' | 'error'>();
  });

  it('the labels are optional strings with no required announcement text', () => {
    expectTypeOf<SwitchRootProps['pendingLabel']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<SwitchRootProps['successLabel']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<SwitchRootProps['errorLabel']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<SwitchRootProps['resetAfter']>().toEqualTypeOf<number | undefined>();
  });

  it('the Input part does not accept the props the component owns', () => {
    type InputProps = Parameters<typeof SwitchInput>[0];
    expectTypeOf<InputProps>().not.toHaveProperty('checked');
    expectTypeOf<InputProps>().not.toHaveProperty('type');
    expectTypeOf<InputProps>().not.toHaveProperty('name');
  });
});
