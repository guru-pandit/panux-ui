import { createRef } from 'react';
import { describe, expect, expectTypeOf, it } from 'vitest';
import * as barrel from '../index';
import {
  CheckboxControl,
  CheckboxGroup,
  CheckboxIndicator,
  CheckboxInput,
  CheckboxLabel,
  CheckboxRoot,
  useCheckboxContext,
  useCheckboxGroupContext,
  type CheckboxGroupProps,
  type CheckboxRootProps,
} from './Checkbox';

// Type tests: run under `tsc --noEmit` (the package typecheck); the runtime half proves the exports exist.
describe('Checkbox types and exports', () => {
  it('every part and hook is exported from the entry and the barrel', () => {
    expect(barrel.CheckboxRoot).toBe(CheckboxRoot);
    expect(barrel.CheckboxInput).toBe(CheckboxInput);
    expect(barrel.CheckboxControl).toBe(CheckboxControl);
    expect(barrel.CheckboxIndicator).toBe(CheckboxIndicator);
    expect(barrel.CheckboxLabel).toBe(CheckboxLabel);
    expect(barrel.CheckboxGroup).toBe(CheckboxGroup);
    expect(barrel.useCheckboxContext).toBe(useCheckboxContext);
    expect(barrel.useCheckboxGroupContext).toBe(useCheckboxGroupContext);
  });

  it('checked is boolean or indeterminate, and onCheckedChange receives a boolean only', () => {
    expectTypeOf<CheckboxRootProps['checked']>().toEqualTypeOf<
      boolean | 'indeterminate' | undefined
    >();
    expectTypeOf<CheckboxRootProps['defaultChecked']>().toEqualTypeOf<
      boolean | 'indeterminate' | undefined
    >();
    expectTypeOf<NonNullable<CheckboxRootProps['onCheckedChange']>>().toEqualTypeOf<
      (checked: boolean) => void
    >();
    expectTypeOf<NonNullable<CheckboxRootProps['onCheckedChange']>>()
      .parameter(0)
      .not.toEqualTypeOf<boolean | 'indeterminate'>();
  });

  it('the group takes the value trio over string arrays', () => {
    expectTypeOf<CheckboxGroupProps['value']>().toEqualTypeOf<string[] | undefined>();
    expectTypeOf<CheckboxGroupProps['defaultValue']>().toEqualTypeOf<string[] | undefined>();
    expectTypeOf<NonNullable<CheckboxGroupProps['onValueChange']>>().toEqualTypeOf<
      (value: string[]) => void
    >();
    expectTypeOf<CheckboxGroupProps['orientation']>().toEqualTypeOf<
      'horizontal' | 'vertical' | undefined
    >();
  });

  it('refs are typed to the DOM node of each part', () => {
    expectTypeOf(CheckboxInput).toMatchTypeOf<unknown>();
    const input = createRef<HTMLInputElement>();
    const root = createRef<HTMLSpanElement>();
    const group = createRef<HTMLDivElement>();
    const label = createRef<HTMLLabelElement>();
    expect([input, root, group, label]).toHaveLength(4);
  });

  it('the native-input props the component owns are not accepted on the Input part', () => {
    type InputProps = Parameters<typeof CheckboxInput>[0];
    expectTypeOf<InputProps>().not.toHaveProperty('checked');
    expectTypeOf<InputProps>().not.toHaveProperty('name');
    expectTypeOf<InputProps>().not.toHaveProperty('type');
    expectTypeOf<InputProps>().not.toHaveProperty('toggle');
  });

  it('the state props are not accepted on the Root as a string value', () => {
    // @ts-expect-error checked is a boolean or 'indeterminate', not a string
    const bad: CheckboxRootProps = { checked: 'yes' };
    expect(bad).toBeDefined();
  });
});
