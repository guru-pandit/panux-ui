import { describe, expect, expectTypeOf, it } from 'vitest';
import { createElement } from 'react';
import { FormRoot, type FormErrors, type FormRootProps, type FormValidator } from './Form';

// Type tests: run under `tsc --noEmit` (the package typecheck), and the runtime half proves the
// values are usable.
describe('Form types', () => {
  it('a Server Action shaped function is a valid onAction and a valid action', () => {
    // A Server Action: ONE FormData argument, returns void or a promise.
    async function serverAction(formData: FormData): Promise<void> {
      void formData.get('x');
    }
    const asOnAction: FormRootProps = { onAction: serverAction };
    const asAction: FormRootProps = { action: serverAction };
    expect(asOnAction).toBeDefined();
    expect(asAction).toBeDefined();
    expectTypeOf(serverAction).toExtend<(formData: FormData) => Promise<void>>();
  });

  it('onAction may resolve a FormErrors map', () => {
    const props: FormRootProps = {
      onAction: async (): Promise<FormErrors | void> => ({ email: 'Taken' }),
    };
    expect(props).toBeDefined();
  });

  it('the arms are exclusive: onAction with action, and validate on the action arm, do not type-check', () => {
    // @ts-expect-error both arms at once
    const both: FormRootProps = { onAction: () => {}, action: () => {} };
    // @ts-expect-error validate belongs to the onAction arm only
    const validateOnAction: FormRootProps = { action: '/x', validate: () => null };
    // @ts-expect-error neither arm
    const neither: FormRootProps = {};
    // @ts-expect-error noValidate is owned by the Form
    const noValidate: FormRootProps = { onAction: () => {}, noValidate: true };
    expect([both, validateOnAction, neither, noValidate]).toHaveLength(4);
  });

  it('validate is a FormValidator and accepts sync and async results', () => {
    const sync: FormValidator = () => ({ a: 'b' });
    const none: FormValidator = () => null;
    const asyncValidator: FormValidator = async (_data, { signal }) => (signal.aborted ? undefined : {});
    expect([sync, none, asyncValidator]).toHaveLength(3);
  });

  it('FormRoot is usable as an element type', () => {
    expect(createElement(FormRoot, { onAction: () => {} })).toBeDefined();
  });
});
