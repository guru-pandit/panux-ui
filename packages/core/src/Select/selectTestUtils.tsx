import { act, screen } from '@testing-library/react';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import {
  SelectContent,
  SelectIcon,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectRoot,
  SelectTrigger,
  SelectValue,
  SelectViewport,
  type SelectContentProps,
  type SelectRootProps,
} from './Select';

/*
 * Test-only fixtures for the select entry. Not exported from the package.
 */

export interface FruitItem {
  value: string;
  label: string;
  disabled?: boolean;
}

export const FRUITS: FruitItem[] = [
  { value: 'apple', label: 'Apple' },
  { value: 'apricot', label: 'Apricot' },
  { value: 'banana', label: 'Banana' },
  { value: 'cherry', label: 'Cherry', disabled: true },
  { value: 'date', label: 'Date' },
  { value: 'elderberry', label: 'Elderberry' },
];

export interface SelectFixtureProps extends SelectRootProps {
  items?: FruitItem[];
  /** Replaces the default items inside the Viewport. */
  itemsNode?: ReactNode;
  placeholder?: ReactNode;
  /** Names the trigger with an `aria-label` (default true). Turn it off when a Field label names it. */
  withName?: boolean;
  triggerProps?: ComponentPropsWithoutRef<'button'>;
  contentProps?: SelectContentProps;
  /** Children of `Select.Value` (the server-correct path). */
  valueChildren?: ReactNode;
}

/** A full select: Root, Trigger (Value, Icon), Content, Viewport and one Item per fruit, each with a test id. */
export function SelectFixture({
  items = FRUITS,
  itemsNode,
  placeholder = 'Pick a fruit',
  withName = true,
  triggerProps,
  contentProps,
  valueChildren,
  ...rest
}: SelectFixtureProps) {
  return (
    <SelectRoot {...rest}>
      <SelectTrigger
        data-testid="trigger"
        {...(withName ? { 'aria-label': 'Fruit' } : {})}
        {...triggerProps}
      >
        <SelectValue data-testid="value" placeholder={placeholder}>
          {valueChildren}
        </SelectValue>
        <SelectIcon data-testid="icon">v</SelectIcon>
      </SelectTrigger>
      <SelectContent data-testid="content" {...contentProps}>
        <SelectViewport data-testid="viewport">
          {itemsNode !== undefined
            ? itemsNode
            : items.map((item) => (
              <SelectItem
                key={item.value}
                value={item.value}
                disabled={item.disabled}
                data-testid={`item-${item.value}`}
              >
                <SelectItemText>{item.label}</SelectItemText>
                <SelectItemIndicator data-testid={`check-${item.value}`}>x</SelectItemIndicator>
              </SelectItem>
            ))}
        </SelectViewport>
      </SelectContent>
    </SelectRoot>
  );
}

export const trigger = () => screen.getByTestId('trigger') as HTMLButtonElement;
export const content = () => screen.getByTestId('content') as HTMLElement;
export const viewport = () => screen.getByTestId('viewport') as HTMLElement;
export const item = (value: string) => screen.getByTestId(`item-${value}`) as HTMLElement;
export const native = () => document.querySelector('select[data-panux-select-native]') as HTMLSelectElement;
export const highlightedValue = () =>
  document.querySelector('[role="option"][data-highlighted]')?.getAttribute('data-testid')?.replace('item-', '') ?? null;
export const isOpen = () => trigger().getAttribute('aria-expanded') === 'true';

/** Lets resolved promises, timers and the positioning chain settle inside act. */
export async function flush(): Promise<void> {
  await act(async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function mockBox(element: Element, box: Box): void {
  const rect = {
    x: box.left,
    y: box.top,
    left: box.left,
    top: box.top,
    width: box.width,
    height: box.height,
    right: box.left + box.width,
    bottom: box.top + box.height,
    toJSON: () => ({}),
  } as DOMRect;
  element.getBoundingClientRect = () => rect;
  Object.defineProperty(element, 'offsetWidth', { configurable: true, value: box.width });
  Object.defineProperty(element, 'offsetHeight', { configurable: true, value: box.height });
}

export function setViewport(width: number, height: number): void {
  const html = document.documentElement;
  Object.defineProperty(html, 'clientWidth', { configurable: true, value: width });
  Object.defineProperty(html, 'clientHeight', { configurable: true, value: height });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
}

export function offsetOf(element: HTMLElement): { x: number; y: number } {
  const match = /translate3d\((-?\d+)px, (-?\d+)px/.exec(element.style.transform);
  if (!match) throw new Error(`no transform written: "${element.style.transform}"`);
  return { x: Number(match[1]), y: Number(match[2]) };
}
