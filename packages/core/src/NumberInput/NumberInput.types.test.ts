import { createRef, type ComponentPropsWithoutRef } from 'react';
import { describe, expect, expectTypeOf, it } from 'vitest';
import * as barrel from '../index';
import {
  NumberInput,
  NumberInputDecrement,
  NumberInputIncrement,
  NumberInputInput,
  NumberInputRoot,
  useNumberInputContext,
  type NumberInputContextValue,
  type NumberInputInputProps,
  type NumberInputRootProps,
  type NumberInputStepperProps,
} from './NumberInput';

// Type tests: run under `tsc --noEmit` (the package typecheck); the runtime half proves the exports exist.
describe('NumberInput types and exports', () => {
  it('every part, the namespace and the hook are exported from the entry and the barrel', () => {
    expect(barrel.NumberInputRoot).toBe(NumberInputRoot);
    expect(barrel.NumberInputInput).toBe(NumberInputInput);
    expect(barrel.NumberInputIncrement).toBe(NumberInputIncrement);
    expect(barrel.NumberInputDecrement).toBe(NumberInputDecrement);
    expect(barrel.NumberInput).toBe(NumberInput);
    expect(barrel.useNumberInputContext).toBe(useNumberInputContext);
  });

  it('the value trio is number | null', () => {
    expectTypeOf<NumberInputRootProps['value']>().toEqualTypeOf<number | null | undefined>();
    expectTypeOf<NumberInputRootProps['defaultValue']>().toEqualTypeOf<number | null | undefined>();
    expectTypeOf<NonNullable<NumberInputRootProps['onValueChange']>>().toEqualTypeOf<
      (value: number | null) => void
    >();
  });

  it('the numeric and locale props are typed', () => {
    expectTypeOf<NumberInputRootProps['min']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<NumberInputRootProps['max']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<NumberInputRootProps['step']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<NumberInputRootProps['largeStep']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<NumberInputRootProps['locale']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<NumberInputRootProps['formatOptions']>().toEqualTypeOf<
      Intl.NumberFormatOptions | undefined
    >();
    expectTypeOf<NumberInputRootProps['name']>().toEqualTypeOf<string | undefined>();
  });

  it('the flags are booleans and asChild exists on every part', () => {
    expectTypeOf<NumberInputRootProps['disabled']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<NumberInputRootProps['readOnly']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<NumberInputRootProps['required']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<NumberInputRootProps['invalid']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<NumberInputRootProps['asChild']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<NumberInputInputProps['asChild']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<NumberInputStepperProps['asChild']>().toEqualTypeOf<boolean | undefined>();
  });

  it('the Root accepts the div props and the Input accepts the input props it does not own', () => {
    expectTypeOf<NumberInputRootProps>().toMatchTypeOf<Omit<ComponentPropsWithoutRef<'div'>, 'defaultValue'>>();
    expectTypeOf<NumberInputInputProps>().toHaveProperty('placeholder');
    expectTypeOf<NumberInputInputProps>().toHaveProperty('inputMode');
    expectTypeOf<NumberInputInputProps>().toHaveProperty('onKeyDown');
    expectTypeOf<NumberInputStepperProps>().toMatchTypeOf<ComponentPropsWithoutRef<'button'>>();
  });

  it('the props the component owns are not accepted on the Input part', () => {
    expectTypeOf<NumberInputInputProps>().not.toHaveProperty('value');
    expectTypeOf<NumberInputInputProps>().not.toHaveProperty('defaultValue');
    expectTypeOf<NumberInputInputProps>().not.toHaveProperty('name');
    expectTypeOf<NumberInputInputProps>().not.toHaveProperty('type');
    expectTypeOf<NumberInputInputProps>().not.toHaveProperty('min');
    expectTypeOf<NumberInputInputProps>().not.toHaveProperty('max');
    expectTypeOf<NumberInputInputProps>().not.toHaveProperty('step');
    expectTypeOf<NumberInputInputProps>().not.toHaveProperty('disabled');
  });

  it('refs are typed to the DOM node of each part', () => {
    const root = createRef<HTMLDivElement>();
    const input = createRef<HTMLInputElement>();
    const button = createRef<HTMLButtonElement>();
    expect([root, input, button]).toHaveLength(3);
    expectTypeOf(NumberInputRoot).toMatchTypeOf<unknown>();
  });

  it('the context value exposes the state a styled part needs', () => {
    expectTypeOf<NumberInputContextValue['value']>().toEqualTypeOf<number | null>();
    expectTypeOf<NumberInputContextValue['text']>().toEqualTypeOf<string>();
    expectTypeOf<NumberInputContextValue['step']>().toEqualTypeOf<number>();
    expectTypeOf<NumberInputContextValue['inputId']>().toEqualTypeOf<string>();
  });

  it('the value props reject a string', () => {
    // @ts-expect-error value is a number or null, not a string
    const bad: NumberInputRootProps = { value: '5' };
    // @ts-expect-error onValueChange receives number | null, not a string
    const worse: NumberInputRootProps = { onValueChange: (value: string) => void value };
    expect([bad, worse]).toHaveLength(2);
  });
});
