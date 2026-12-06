import { createRef } from 'react';
import { describe, expect, expectTypeOf, it } from 'vitest';
import * as barrel from '../index';
import {
  useFieldCompositeControl,
  type FieldCompositeControl,
  type FieldCompositeControlOptions,
  type FieldValidator,
  type FieldValidatorContext,
} from './Field';

// Type tests: run under `tsc --noEmit` (the package typecheck); the runtime half proves the exports exist.
describe('useFieldCompositeControl types and exports', () => {
  it('is exported from the field entry and the barrel', () => {
    expect(typeof useFieldCompositeControl).toBe('function');
    expect(barrel.useFieldCompositeControl).toBe(useFieldCompositeControl);
  });

  it('takes the documented options and returns the documented result', () => {
    expectTypeOf(useFieldCompositeControl)
      .parameter(0)
      .toEqualTypeOf<FieldCompositeControlOptions>();
    expectTypeOf(useFieldCompositeControl).returns.toEqualTypeOf<FieldCompositeControl>();
    expectTypeOf<FieldCompositeControlOptions['value']>().toEqualTypeOf<() => string>();
    expectTypeOf<FieldCompositeControlOptions['values']>().toEqualTypeOf<
      (() => readonly string[]) | undefined
    >();
    expectTypeOf<FieldCompositeControlOptions['validityTarget']>().toEqualTypeOf<
      () => HTMLElement | null
    >();
    expectTypeOf<FieldCompositeControlOptions['focus']>().toEqualTypeOf<() => void>();
    expectTypeOf<FieldCompositeControlOptions['name']>().toEqualTypeOf<() => string | undefined>();
    expectTypeOf<FieldCompositeControlOptions['labelMode']>().toEqualTypeOf<
      'for' | 'labelledby' | undefined
    >();
    expectTypeOf<FieldCompositeControl['id']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<FieldCompositeControl['labelledBy']>().toEqualTypeOf<string | undefined>();
  });

  it('the labelMode is exactly for | labelledby', () => {
    const ok: FieldCompositeControlOptions = {
      elementRef: createRef<HTMLDivElement>(),
      value: () => '',
      validityTarget: () => null,
      focus: () => {},
      name: () => undefined,
      labelMode: 'for',
    };
    // @ts-expect-error only for | labelledby
    const bad: FieldCompositeControlOptions = { ...ok, labelMode: 'aria' };
    expect([ok, bad]).toHaveLength(2);
  });

  it('FieldValidatorContext gains an optional readonly values (additive)', () => {
    expectTypeOf<FieldValidatorContext['values']>().toEqualTypeOf<readonly string[] | undefined>();
    // An existing validator that ignores the context still type-checks.
    const old: FieldValidator = (value) => (value ? null : 'Required');
    const readsValues: FieldValidator = (_value, { values }) =>
      values?.length ? null : 'Pick one';
    expect([old, readsValues]).toHaveLength(2);
    // The existing members are unchanged.
    expectTypeOf<FieldValidatorContext['signal']>().toEqualTypeOf<AbortSignal>();
    expectTypeOf<FieldValidatorContext['validity']>().toEqualTypeOf<ValidityState>();
    expectTypeOf<FieldValidatorContext['element']>().toEqualTypeOf<HTMLElement>();
  });
});
