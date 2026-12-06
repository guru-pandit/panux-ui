import { describe, expect, expectTypeOf, it } from 'vitest';
import * as barrel from '../index';
import {
  RadioControl,
  RadioGroup,
  RadioIndicator,
  RadioInput,
  RadioItem,
  RadioLabel,
  useRadioGroupContext,
  useRadioItemContext,
  type RadioGroupProps,
  type RadioItemProps,
} from './RadioGroup';

// Type tests: run under `tsc --noEmit` (the package typecheck); the runtime half proves the exports exist.
describe('RadioGroup types and exports', () => {
  it('every part and hook is exported from the entry and the barrel', () => {
    expect(barrel.RadioGroup).toBe(RadioGroup);
    expect(barrel.RadioItem).toBe(RadioItem);
    expect(barrel.RadioInput).toBe(RadioInput);
    expect(barrel.RadioControl).toBe(RadioControl);
    expect(barrel.RadioIndicator).toBe(RadioIndicator);
    expect(barrel.RadioLabel).toBe(RadioLabel);
    expect(barrel.useRadioGroupContext).toBe(useRadioGroupContext);
    expect(barrel.useRadioItemContext).toBe(useRadioItemContext);
  });

  it('the group takes the value trio over a string', () => {
    expectTypeOf<RadioGroupProps['value']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<RadioGroupProps['defaultValue']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<NonNullable<RadioGroupProps['onValueChange']>>().toEqualTypeOf<
      (value: string) => void
    >();
    expectTypeOf<RadioGroupProps['name']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<RadioGroupProps['orientation']>().toEqualTypeOf<
      'horizontal' | 'vertical' | undefined
    >();
  });

  it('an item requires its value', () => {
    expectTypeOf<RadioItemProps['value']>().toEqualTypeOf<string>();
    // @ts-expect-error value is required
    const missing: RadioItemProps = {};
    expect(missing).toBeDefined();
  });

  it('the native-input props the component owns are not accepted on the Input part', () => {
    type InputProps = Parameters<typeof RadioInput>[0];
    expectTypeOf<InputProps>().not.toHaveProperty('checked');
    expectTypeOf<InputProps>().not.toHaveProperty('name');
    expectTypeOf<InputProps>().not.toHaveProperty('value');
    expectTypeOf<InputProps>().not.toHaveProperty('type');
  });
});
