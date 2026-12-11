import {
  SegmentedControlItem,
  SegmentedControlRoot,
  type SegmentedControlRootProps,
} from './SegmentedControl';

/*
 * Test-only fixture for the Segmented Control entry. Not exported from the
 * package.
 */

export interface SegmentedFixtureProps extends SegmentedControlRootProps {
  items?: string[];
  disabledItems?: string[];
}

/** A Segmented Control of items `a`, `b`, `c` (test ids `item-<v>`, `input-<v>`, `label-<v>`). */
export function SegmentedFixture({
  items = ['a', 'b', 'c'],
  disabledItems = [],
  ...rest
}: SegmentedFixtureProps) {
  return (
    <SegmentedControlRoot data-testid="root" {...rest}>
      {items.map((item) => (
        <SegmentedControlItem
          key={item}
          value={item}
          disabled={disabledItems.includes(item) || undefined}
          data-testid={`item-${item}`}
        >
          {item}
        </SegmentedControlItem>
      ))}
    </SegmentedControlRoot>
  );
}

/** The native radio of item `value`. */
export const inputOf = (root: ParentNode, value: string): HTMLInputElement =>
  root.querySelector(`input[value="${value}"]`) as HTMLInputElement;

export const rect = (left: number, top: number, width: number, height: number): DOMRect =>
  ({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON() {},
  }) as DOMRect;
