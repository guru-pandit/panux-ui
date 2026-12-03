import { createElement } from 'react';
import { describe, expect, expectTypeOf, it } from 'vitest';
import type { FormRootProps as CoreFormRootProps } from '@panux-ui/core/form';
import type { ButtonProps } from '../Button/Button';
import { FormRoot, FormSubmit, type FormRootProps, type FormSubmitProps } from './Form';

// Type tests: run under `tsc --noEmit` (the package typecheck); the runtime half proves the values are
// usable.
describe('Form types', () => {
  it('a Server Action shaped function is a valid onAction and a valid action', () => {
    async function serverAction(formData: FormData): Promise<void> {
      void formData.get('x');
    }
    const asOnAction: FormRootProps = { onAction: serverAction };
    const asAction: FormRootProps = { action: serverAction };
    expect([asOnAction, asAction]).toHaveLength(2);
  });

  it('onAction may resolve a map of messages by field name', () => {
    const props: FormRootProps = {
      onAction: async (): Promise<Record<string, string> | void> => ({ email: 'Taken' }),
    };
    expect(props).toBeDefined();
  });

  it('the arms are exclusive, noValidate and defaultState do not exist, and an arm is required', () => {
    // @ts-expect-error both arms at once
    const both: FormRootProps = { onAction: () => {}, action: () => {} };
    // @ts-expect-error validate belongs to the onAction arm only
    const validateOnAction: FormRootProps = { action: '/x', validate: () => null };
    // @ts-expect-error neither arm
    const neither: FormRootProps = {};
    // @ts-expect-error noValidate is owned by the Form
    const noValidate: FormRootProps = { onAction: () => {}, noValidate: true };
    // @ts-expect-error there is no defaultState
    const defaultState: FormRootProps = { onAction: () => {}, defaultState: 'idle' };
    expect([both, validateOnAction, neither, noValidate, defaultState]).toHaveLength(5);
  });

  it('the labels, errors, state and resetAfter props are typed', () => {
    const props: FormRootProps = {
      onAction: () => {},
      state: 'pending',
      onStateChange: (state) => {
        expectTypeOf(state).toEqualTypeOf<'idle' | 'pending' | 'success' | 'error'>();
      },
      resetAfter: 500,
      pendingLabel: 'a',
      successLabel: 'b',
      errorLabel: 'c',
      invalidLabel: 'd',
      errors: { email: 'x' },
      asChild: false,
    };
    // @ts-expect-error a label is a string
    const badLabel: FormRootProps = { onAction: () => {}, pendingLabel: 1 };
    // @ts-expect-error an unknown lifecycle state
    const badState: FormRootProps = { onAction: () => {}, state: 'done' };
    expect([props, badLabel, badState]).toHaveLength(3);
  });

  it('FormSubmitProps is ButtonProps without the props the Form owns', () => {
    type Removed =
      | 'type'
      | 'state'
      | 'onStateChange'
      | 'onAction'
      | 'resetAfter'
      | 'pendingLabel'
      | 'successLabel'
      | 'errorLabel';
    expectTypeOf<FormSubmitProps>().toEqualTypeOf<Omit<ButtonProps, Removed>>();
    expectTypeOf<keyof FormSubmitProps>().not.toMatchTypeOf<Removed>();
    const kept: FormSubmitProps = {
      variant: 'outline',
      size: 'lg',
      colorScheme: 'danger',
      radius: 'full',
      asChild: false,
      disabled: true,
      name: 'intent',
      value: 'save',
      formNoValidate: true,
    };
    // @ts-expect-error type is always submit
    const type: FormSubmitProps = { type: 'button' };
    // @ts-expect-error the lifecycle belongs to the Root
    const state: FormSubmitProps = { state: 'idle' };
    // @ts-expect-error the labels belong to the Root
    const label: FormSubmitProps = { pendingLabel: 'x' };
    expect([kept, type, state, label]).toHaveLength(4);
  });

  it('the react FormRootProps has exactly the keys of the core FormRoot props, so a new core prop cannot go missing silently', () => {
    // `keyof` of a union is only its common keys: distribute it to get every key of every arm.
    type KeysOfEvery<T> = T extends unknown ? keyof T : never;
    expectTypeOf<KeysOfEvery<FormRootProps>>().toEqualTypeOf<KeysOfEvery<CoreFormRootProps>>();
    // A real mismatch is a type error: an extra key on one side is not equal.
    // @ts-expect-error the key sets differ once one side has an extra key
    expectTypeOf<KeysOfEvery<FormRootProps> | 'extra'>().toEqualTypeOf<KeysOfEvery<CoreFormRootProps>>();
    expect(true).toBe(true);
  });

  it('FormRoot and FormSubmit are usable as element types', () => {
    expect(createElement(FormRoot, { onAction: () => {} })).toBeDefined();
    expect(createElement(FormSubmit, {})).toBeDefined();
  });
});
