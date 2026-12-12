import { act, render, screen } from '@testing-library/react';
import { Suspense, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FieldControl, FieldLabel, FieldRoot } from '../Field/Field';
import { SegmentedControlItem, SegmentedControlRoot } from '../SegmentedControl/SegmentedControl';
import {
  SelectContent,
  SelectItem,
  SelectItemText,
  SelectRoot,
  SelectTrigger,
  SelectValue,
  SelectViewport,
} from '../Select/Select';
import { SliderRoot, SliderThumb } from '../Slider/Slider';
import { streamed } from './streamedTestUtils';

/**
 * A component that looks inside its `asChild` child (`isValidElement`,
 * `cloneElement`, `Children.only`) must wait for a child that a Server
 * Component is still streaming in (ISSUE-F4-1). Read as "not an element", the
 * child of SegmentedControl.Root went into a Fragment that took the radiogroup
 * role and the ref, and the page crashed in `useFormReset`.
 */

let errors: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  errors = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

function suspended(ui: ReactNode) {
  return act(async () => {
    render(<Suspense fallback={<span>loading</span>}>{ui}</Suspense>);
  });
}

describe('asChild with a streamed child: SegmentedControl', () => {
  it('Root: the arriving element becomes the radiogroup, with the indicator inside and the ref on it', async () => {
    const { node, arrive } = streamed();
    await suspended(
      <SegmentedControlRoot asChild aria-label="View" defaultValue="a">
        {node}
      </SegmentedControlRoot>,
    );
    expect(screen.getByText('loading')).toBeInTheDocument();
    await arrive(
      <ul data-testid="root">
        <SegmentedControlItem value="a">A</SegmentedControlItem>
      </ul>,
    );
    const root = await screen.findByTestId('root');
    expect(root.tagName).toBe('UL');
    expect(root).toHaveAttribute('role', 'radiogroup');
    expect(root.querySelector('[data-panux-segmented-control-indicator]')).not.toBeNull();
    expect(errors).not.toHaveBeenCalled();
  });

  it('Item: the arriving element becomes the segment, with the radio and label inside', async () => {
    const { node, arrive } = streamed();
    await suspended(
      <SegmentedControlRoot aria-label="View" defaultValue="a">
        <SegmentedControlItem asChild value="a">
          {node}
        </SegmentedControlItem>
      </SegmentedControlRoot>,
    );
    await arrive(<li data-testid="item">Alpha</li>);
    const item = await screen.findByTestId('item');
    expect(item.tagName).toBe('LI');
    expect(screen.getByRole('radio', { name: 'Alpha' })).toBeChecked();
    expect(item).toHaveAttribute('data-checked', '');
  });
});

describe('asChild with a streamed child: the other parts that read their child', () => {
  it('Slider.Thumb: the hidden range input is rendered inside the arriving element', async () => {
    const { node, arrive } = streamed();
    await suspended(
      <SliderRoot defaultValue={[10]}>
        <SliderThumb asChild aria-label="v">
          {node}
        </SliderThumb>
      </SliderRoot>,
    );
    await arrive(<span data-testid="thumb" />);
    const thumb = await screen.findByTestId('thumb');
    expect(thumb.querySelector('input[type="range"]')).not.toBeNull();
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('Select.Value: the selected text goes inside the arriving element (Children.only does not throw)', async () => {
    const { node, arrive } = streamed();
    await suspended(
      <SelectRoot value="a">
        <SelectTrigger aria-label="x">
          <SelectValue asChild>{node}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectViewport>
            <SelectItem value="a">
              <SelectItemText>Alpha</SelectItemText>
            </SelectItem>
          </SelectViewport>
        </SelectContent>
      </SelectRoot>,
    );
    await arrive(<em data-testid="em" />);
    expect(await screen.findByTestId('em')).toHaveTextContent('Alpha');
  });

  it('Field.Control: the arriving input keeps its id and the label points at it', async () => {
    const { node, arrive } = streamed();
    await suspended(
      <FieldRoot>
        <FieldLabel>Name</FieldLabel>
        <FieldControl asChild>{node}</FieldControl>
      </FieldRoot>,
    );
    await arrive(<input id="child-id" />);
    const input = await screen.findByRole('textbox', { name: 'Name' });
    expect(input.id).toBe('child-id');
  });
});
