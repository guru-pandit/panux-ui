import { describe, expect, expectTypeOf, it } from 'vitest';
import * as barrel from '../index';
import * as entry from './SegmentedControl';
import {
  SegmentedControl,
  SegmentedControlItem,
  SegmentedControlRoot,
  type SegmentedControlItemProps,
  type SegmentedControlRootProps,
} from './SegmentedControl';

// Type tests: run under `tsc --noEmit` (the package typecheck); the runtime half proves the exports exist.
describe('SegmentedControl types and exports', () => {
  it('every part is exported from the entry and the barrel, the indicator is not', () => {
    expect(barrel.SegmentedControl).toBe(SegmentedControl);
    expect(barrel.SegmentedControlRoot).toBe(SegmentedControlRoot);
    expect(barrel.SegmentedControlItem).toBe(SegmentedControlItem);
    expect('SegmentedControlIndicator' in barrel).toBe(false);
  });

  it("the entry's public exports are exactly the documented ones (the internal indicator is not exported)", () => {
    expect(Object.keys(entry).sort()).toEqual(['SegmentedControl', 'SegmentedControlItem', 'SegmentedControlRoot']);
    expect('SegmentedControlIndicator' in entry).toBe(false);
  });

  it('the root takes the value trio over a string and a two-value orientation', () => {
    expectTypeOf<SegmentedControlRootProps['value']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<SegmentedControlRootProps['defaultValue']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<SegmentedControlRootProps['onValueChange']>().toEqualTypeOf<
      ((value: string) => void) | undefined
    >();
    expectTypeOf<SegmentedControlRootProps['orientation']>().toEqualTypeOf<
      'horizontal' | 'vertical' | undefined
    >();
    expectTypeOf<SegmentedControlRootProps['asChild']>().toEqualTypeOf<boolean | undefined>();
  });

  it('the item requires a string value and accepts aria-label and children', () => {
    expectTypeOf<SegmentedControlItemProps['value']>().toEqualTypeOf<string>();
    expectTypeOf<SegmentedControlItemProps['aria-label']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<SegmentedControlItemProps>().toHaveProperty('children');
    expectTypeOf<SegmentedControlItemProps['asChild']>().toEqualTypeOf<boolean | undefined>();
  });
});
