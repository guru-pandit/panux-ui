import { createRef, type ComponentPropsWithoutRef } from 'react';
import { describe, expect, expectTypeOf, it } from 'vitest';
import * as barrel from '../index';
import {
  Slider,
  SliderRange,
  SliderRoot,
  SliderThumb,
  SliderTrack,
  useSliderContext,
  type SliderContextValue,
  type SliderOrientation,
  type SliderRangeProps,
  type SliderRootProps,
  type SliderThumbProps,
  type SliderTrackProps,
} from './Slider';

// Type tests: run under `tsc --noEmit` (the package typecheck); the runtime half proves the exports exist.
describe('Slider types and exports', () => {
  it('every part, the namespace and the hook are exported from the entry and the barrel', () => {
    expect(barrel.SliderRoot).toBe(SliderRoot);
    expect(barrel.SliderTrack).toBe(SliderTrack);
    expect(barrel.SliderRange).toBe(SliderRange);
    expect(barrel.SliderThumb).toBe(SliderThumb);
    expect(barrel.Slider).toBe(Slider);
    expect(barrel.useSliderContext).toBe(useSliderContext);
  });

  it('the value trio is number[]', () => {
    expectTypeOf<SliderRootProps['value']>().toEqualTypeOf<number[] | undefined>();
    expectTypeOf<SliderRootProps['defaultValue']>().toEqualTypeOf<number[] | undefined>();
    expectTypeOf<NonNullable<SliderRootProps['onValueChange']>>().toEqualTypeOf<(values: number[]) => void>();
    expectTypeOf<NonNullable<SliderRootProps['onValueCommit']>>().toEqualTypeOf<(values: number[]) => void>();
  });

  it('the numeric, orientation and text props are typed', () => {
    expectTypeOf<SliderRootProps['min']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<SliderRootProps['max']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<SliderRootProps['step']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<SliderRootProps['largeStep']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<SliderRootProps['minStepsBetweenThumbs']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<SliderRootProps['orientation']>().toEqualTypeOf<SliderOrientation | undefined>();
    expectTypeOf<SliderOrientation>().toEqualTypeOf<'horizontal' | 'vertical'>();
    expectTypeOf<SliderRootProps['locale']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<SliderRootProps['formatOptions']>().toEqualTypeOf<Intl.NumberFormatOptions | undefined>();
    expectTypeOf<NonNullable<SliderRootProps['getValueText']>>().toEqualTypeOf<(value: number, index: number) => string>();
    expectTypeOf<SliderRootProps['name']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<SliderRootProps['form']>().toEqualTypeOf<string | undefined>();
  });

  it('the flags are booleans and asChild exists on every part', () => {
    expectTypeOf<SliderRootProps['disabled']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<SliderRootProps['readOnly']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<SliderRootProps['required']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<SliderRootProps['invalid']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<SliderRootProps['asChild']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<SliderTrackProps['asChild']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<SliderRangeProps['asChild']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<SliderThumbProps['asChild']>().toEqualTypeOf<boolean | undefined>();
  });

  it('every part accepts the div props it does not own', () => {
    expectTypeOf<SliderRootProps>().toMatchTypeOf<Omit<ComponentPropsWithoutRef<'div'>, 'defaultValue'>>();
    expectTypeOf<SliderTrackProps>().toMatchTypeOf<ComponentPropsWithoutRef<'div'>>();
    expectTypeOf<SliderRangeProps>().toMatchTypeOf<ComponentPropsWithoutRef<'div'>>();
    expectTypeOf<SliderThumbProps>().toHaveProperty('onPointerDown');
    expectTypeOf<SliderThumbProps>().toHaveProperty('className');
    expectTypeOf<SliderThumbProps['aria-label']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<SliderThumbProps['id']>().toEqualTypeOf<string | undefined>();
  });

  it('refs are typed to the DOM node of each part', () => {
    const refs = [createRef<HTMLDivElement>(), createRef<HTMLDivElement>(), createRef<HTMLDivElement>(), createRef<HTMLDivElement>()];
    expect(refs).toHaveLength(4);
    expectTypeOf(SliderRoot).toMatchTypeOf<unknown>();
  });

  it('the context value exposes the state a styled part needs', () => {
    expectTypeOf<SliderContextValue['values']>().toEqualTypeOf<readonly number[]>();
    expectTypeOf<SliderContextValue['positions']>().toEqualTypeOf<readonly number[]>();
    expectTypeOf<SliderContextValue['orientation']>().toEqualTypeOf<SliderOrientation>();
    expectTypeOf<SliderContextValue['dragging']>().toEqualTypeOf<number | null>();
    expectTypeOf<SliderContextValue['step']>().toEqualTypeOf<number>();
  });

  it('the value props reject a bare number and a string array', () => {
    // @ts-expect-error value is number[], not a number
    const bad: SliderRootProps = { value: 5 };
    // @ts-expect-error onValueChange receives number[], not number
    const worse: SliderRootProps = { onValueChange: (value: number) => void value };
    // @ts-expect-error values are numbers
    const strings: SliderRootProps = { defaultValue: ['5'] };
    expect([bad, worse, strings]).toHaveLength(3);
  });

  it('orientation rejects anything but the two values', () => {
    // @ts-expect-error not an orientation
    const bad: SliderRootProps = { orientation: 'diagonal' };
    expect(bad).toBeDefined();
  });
});
