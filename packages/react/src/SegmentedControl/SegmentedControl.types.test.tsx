import { describe, expect, it } from 'vitest';
import type { SegmentedControlItemProps, SegmentedControlRootProps } from './SegmentedControl';

// api-conventions F4 Family Decisions: the look props live on Root, never on Item; Item takes the
// two naming props of an icon-only segment.
describe('SegmentedControl prop types', () => {
  it('Root accepts the four look axes, the state props and the orientation', () => {
    const props: SegmentedControlRootProps = {
      variant: 'outline',
      size: 'lg',
      radius: 'full',
      colorScheme: 'danger',
      orientation: 'vertical',
      value: 'a',
      defaultValue: '',
      onValueChange: (value: string) => void value,
      name: 'n',
      disabled: true,
      required: true,
      readOnly: true,
      invalid: true,
      asChild: true,
    };
    expect(props.variant).toBe('outline');
  });

  it('Root rejects a value outside an axis', () => {
    // @ts-expect-error variant is solid or outline
    const a: SegmentedControlRootProps = { variant: 'subtle' };
    // @ts-expect-error size is sm, md or lg
    const b: SegmentedControlRootProps = { size: 'xl' };
    // @ts-expect-error orientation is horizontal or vertical
    const c: SegmentedControlRootProps = { orientation: 'diagonal' };
    // @ts-expect-error the value is a string, not an array
    const d: SegmentedControlRootProps = { value: ['a'] };
    expect([a, b, c, d]).toHaveLength(4);
  });

  it('Item takes value, disabled and the two naming props, and rejects the look axes', () => {
    const props: SegmentedControlItemProps = {
      value: 'a',
      disabled: true,
      'aria-label': 'Left',
      'aria-labelledby': 'id',
      asChild: true,
    };
    expect(props.value).toBe('a');
    // @ts-expect-error value is required
    const missing: SegmentedControlItemProps = {};
    // @ts-expect-error variant is a Root prop
    const look: SegmentedControlItemProps = { value: 'a', variant: 'outline' };
    expect([missing, look]).toHaveLength(2);
  });
});
