import { describe, expect, it } from 'vitest';
import type {
  SelectContentProps,
  SelectIconProps,
  SelectItemProps,
  SelectRootProps,
  SelectTriggerProps,
  SelectValueProps,
} from './Select';

// api-conventions F4 Family Decisions: the look props live on the Trigger, never on the Root or the
// Content; the Root has no element, so it takes no ref and no DOM props; an Item needs a value.
describe('Select prop types', () => {
  it('Trigger accepts the four look axes and the button props', () => {
    const props: SelectTriggerProps = {
      variant: 'subtle',
      size: 'lg',
      radius: 'full',
      colorScheme: 'danger',
      asChild: true,
      id: 'x',
      'aria-label': 'Fruit',
      onClick: () => {},
    };
    expect(props.variant).toBe('subtle');
  });

  it('Trigger rejects a value outside an axis and the owned attributes', () => {
    // @ts-expect-error variant is outline or subtle
    const a: SelectTriggerProps = { variant: 'solid' };
    // @ts-expect-error size is sm, md or lg
    const b: SelectTriggerProps = { size: 'xl' };
    // @ts-expect-error the role is owned by the component
    const c: SelectTriggerProps = { role: 'button' };
    // @ts-expect-error the type is owned by the component
    const d: SelectTriggerProps = { type: 'submit' };
    expect([a, b, c, d]).toHaveLength(4);
  });

  it('Root takes the state props and no ref, className or look axes', () => {
    const props: SelectRootProps = {
      value: 'a',
      defaultValue: '',
      onValueChange: (value: string) => void value,
      open: true,
      defaultOpen: false,
      onOpenChange: (open: boolean) => void open,
      name: 'n',
      form: 'f',
      autoComplete: 'country',
      disabled: true,
      required: true,
      readOnly: true,
      invalid: true,
    };
    expect(props.name).toBe('n');
    // @ts-expect-error the value is a string, not an array
    const a: SelectRootProps = { value: ['a'] };
    // @ts-expect-error the Root renders no element, so it has no className
    const b: SelectRootProps = { className: 'x' };
    // @ts-expect-error the look axes live on the Trigger
    const c: SelectRootProps = { variant: 'subtle' };
    expect([a, b, c]).toHaveLength(3);
  });

  it('Item requires a value; Content takes the position props and rejects the look axes', () => {
    const item: SelectItemProps = { value: 'a', disabled: true, textValue: 'A', asChild: true };
    // @ts-expect-error value is required
    const missing: SelectItemProps = {};
    const content: SelectContentProps = {
      side: 'top',
      align: 'end',
      sideOffset: 8,
      collisionPadding: 4,
      avoidCollisions: false,
      matchTriggerWidth: true,
      maxHeight: '14rem',
      container: null,
    };
    // @ts-expect-error side is bottom or top
    const badSide: SelectContentProps = { side: 'left' };
    // @ts-expect-error the look axes live on the Trigger
    const look: SelectContentProps = { size: 'lg' };
    expect([item, missing, content, badSide, look]).toHaveLength(5);
  });

  it('Value takes a placeholder node; Icon takes children', () => {
    const value: SelectValueProps = { placeholder: 'Pick', asChild: false };
    const icon: SelectIconProps = { children: 'v' };
    expect([value, icon]).toHaveLength(2);
  });
});
