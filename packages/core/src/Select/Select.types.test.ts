import { createElement, createRef, type ComponentPropsWithoutRef, type ComponentPropsWithRef } from 'react';
import { describe, expect, expectTypeOf, it } from 'vitest';
import * as barrel from '../index';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectIcon,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectLabel,
  SelectRoot,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  SelectViewport,
  useSelectContext,
  type SelectContentProps,
  type SelectContextValue,
  type SelectItemProps,
  type SelectRootProps,
  type SelectTriggerProps,
  type SelectValueProps,
} from './Select';

// Type tests: run under `tsc --noEmit` (the package typecheck); the runtime half proves the exports exist.
describe('Select types and exports', () => {
  it('every part, the namespace and the hook are exported from the entry and the barrel', () => {
    expect(barrel.SelectRoot).toBe(SelectRoot);
    expect(barrel.SelectTrigger).toBe(SelectTrigger);
    expect(barrel.SelectValue).toBe(SelectValue);
    expect(barrel.SelectIcon).toBe(SelectIcon);
    expect(barrel.SelectContent).toBe(SelectContent);
    expect(barrel.SelectViewport).toBe(SelectViewport);
    expect(barrel.SelectItem).toBe(SelectItem);
    expect(barrel.SelectItemText).toBe(SelectItemText);
    expect(barrel.SelectItemIndicator).toBe(SelectItemIndicator);
    expect(barrel.SelectGroup).toBe(SelectGroup);
    expect(barrel.SelectLabel).toBe(SelectLabel);
    expect(barrel.SelectSeparator).toBe(SelectSeparator);
    expect(barrel.Select).toBe(Select);
    expect(barrel.useSelectContext).toBe(useSelectContext);
  });

  it('the value trio is string and the open trio is boolean', () => {
    expectTypeOf<SelectRootProps['value']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<SelectRootProps['defaultValue']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<NonNullable<SelectRootProps['onValueChange']>>().toEqualTypeOf<(value: string) => void>();
    expectTypeOf<SelectRootProps['open']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<SelectRootProps['defaultOpen']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<NonNullable<SelectRootProps['onOpenChange']>>().toEqualTypeOf<(open: boolean) => void>();
  });

  it('Root takes the form props and the state flags and nothing of the DOM', () => {
    expectTypeOf<SelectRootProps['name']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<SelectRootProps['form']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<SelectRootProps['autoComplete']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<SelectRootProps['disabled']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<SelectRootProps['required']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<SelectRootProps['readOnly']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<SelectRootProps['invalid']>().toEqualTypeOf<boolean | undefined>();
    // No element, so no DOM props and no ref (the documented exception).
    expectTypeOf<SelectRootProps>().not.toHaveProperty('className');
    expectTypeOf<SelectRootProps>().not.toHaveProperty('ref');
    expectTypeOf<SelectRootProps>().not.toHaveProperty('asChild');
  });

  it('Content positioning props are typed, and maxHeight is a number or a string', () => {
    expectTypeOf<SelectContentProps['side']>().toEqualTypeOf<'bottom' | 'top' | undefined>();
    expectTypeOf<SelectContentProps['align']>().toEqualTypeOf<'start' | 'center' | 'end' | undefined>();
    expectTypeOf<SelectContentProps['sideOffset']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<SelectContentProps['collisionPadding']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<SelectContentProps['avoidCollisions']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<SelectContentProps['matchTriggerWidth']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<SelectContentProps['maxHeight']>().toEqualTypeOf<number | string | undefined>();
    expectTypeOf<SelectContentProps['container']>().toEqualTypeOf<Element | null | undefined>();
    expectTypeOf<SelectContentProps['asChild']>().toEqualTypeOf<boolean | undefined>();
  });

  it('Item requires a string value', () => {
    expectTypeOf<SelectItemProps['value']>().toEqualTypeOf<string>();
    expectTypeOf<SelectItemProps['textValue']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<SelectItemProps['disabled']>().toEqualTypeOf<boolean | undefined>();
    // @ts-expect-error value is required
    const missing: SelectItemProps = {};
    void missing;
  });

  it('Trigger and Value extend their element props; the trigger owns type and role', () => {
    expectTypeOf<SelectTriggerProps>().toMatchTypeOf<Omit<ComponentPropsWithoutRef<'button'>, 'type' | 'role'>>();
    expectTypeOf<SelectTriggerProps>().not.toHaveProperty('type');
    expectTypeOf<SelectTriggerProps>().not.toHaveProperty('role');
    expectTypeOf<SelectValueProps['placeholder']>().toEqualTypeOf<import('react').ReactNode>();
  });

  it('refs are typed per element', () => {
    expectTypeOf<ComponentPropsWithRef<typeof SelectTrigger>['ref']>().toEqualTypeOf<
      import('react').Ref<HTMLButtonElement> | undefined
    >();
    expectTypeOf<ComponentPropsWithRef<typeof SelectItem>['ref']>().toEqualTypeOf<
      import('react').Ref<HTMLDivElement> | undefined
    >();
    createRef<HTMLButtonElement>();
  });

  it('the context hook returns the public state', () => {
    expectTypeOf(useSelectContext).returns.toEqualTypeOf<SelectContextValue>();
    expectTypeOf<SelectContextValue>().toEqualTypeOf<{
      value: string;
      open: boolean;
      disabled: boolean;
      required: boolean;
      readOnly: boolean;
      invalid: boolean;
    }>();
  });

  it('Select.Root has no ref: passing one is a type error', () => {
    // @ts-expect-error Root renders no element, so it takes no ref
    createElement(SelectRoot, { ref: createRef() });
    // @ts-expect-error Root takes no DOM props
    createElement(SelectRoot, { className: 'x' });
    expect(typeof SelectRoot).toBe('function');
  });
});
