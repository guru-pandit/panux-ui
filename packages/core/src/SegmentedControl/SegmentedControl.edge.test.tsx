import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axeViolations, settle } from '../Checkbox/toggleTestUtils';
import { FieldDescription, FieldError, FieldLabel, FieldRoot } from '../Field/Field';
import { inputOf, rect, SegmentedFixture } from './segmentedControlTestUtils';
import { SegmentedControlItem, SegmentedControlRoot } from './SegmentedControl';

/*
 * Gap tests: StrictMode double effects on the indicator, items that come and
 * go, a control inside an updating parent, and the axe states the base file
 * does not cover (right-to-left, Field, vertical disabled).
 */

const START = '--panux-segmented-control-indicator-start';

let geometry: Record<string, DOMRect>;
let observers: MockResizeObserver[];

class MockResizeObserver {
  observed = new Set<Element>();
  disconnected = false;
  constructor(public callback: () => void) {
    observers.push(this);
  }
  observe(target: Element) {
    this.observed.add(target);
  }
  unobserve(target: Element) {
    this.observed.delete(target);
  }
  disconnect() {
    this.observed.clear();
    this.disconnected = true;
  }
}

const indicator = () =>
  screen.getByTestId('root').querySelector('[data-panux-segmented-control-indicator]') as HTMLElement;

beforeEach(() => {
  observers = [];
  vi.stubGlobal('ResizeObserver', MockResizeObserver);
  geometry = {
    root: rect(100, 50, 300, 40),
    'item-a': rect(100, 50, 100, 40),
    'item-b': rect(200, 50, 100, 40),
    'item-c': rect(300, 50, 100, 40),
  };
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const id = this.getAttribute('data-testid');
    return (id && geometry[id]) || rect(0, 0, 0, 0);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('SegmentedControl under StrictMode', () => {
  it('measures, follows the selection and calls onValueChange once per click', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <StrictMode>
        <SegmentedFixture aria-label="g" name="n" defaultValue="a" onValueChange={onValueChange} />
      </StrictMode>,
    );
    expect(indicator().style.getPropertyValue(START)).toBe('0px');
    await user.click(screen.getByText('c'));
    expect(onValueChange.mock.calls).toEqual([['c']]);
    expect(indicator().style.getPropertyValue(START)).toBe('200px');
  });

  it('leaves exactly one live ResizeObserver watching the root and the checked item (the first effect pass is cleaned up)', () => {
    render(
      <StrictMode>
        <SegmentedFixture aria-label="g" name="n" defaultValue="b" />
      </StrictMode>,
    );
    const live = observers.filter((observer) => !observer.disconnected);
    expect(live).toHaveLength(1);
    expect([...(live[0] as MockResizeObserver).observed]).toEqual([
      screen.getByTestId('root'),
      screen.getByTestId('item-b'),
    ]);
  });
});

describe('SegmentedControl: items that come and go', () => {
  function Dynamic({ initial }: { initial: string[] }) {
    const [items, setItems] = useState(initial);
    return (
      <>
        <button type="button" data-testid="drop-a" onClick={() => setItems((all) => all.filter((value) => value !== 'a'))}>
          drop
        </button>
        <button type="button" data-testid="add-d" onClick={() => setItems((all) => [...all, 'd'])}>
          add
        </button>
        <SegmentedFixture aria-label="g" name="n" defaultValue="b" items={items} />
      </>
    );
  }

  it('an item added later is selectable and the indicator still tracks the selection', async () => {
    const user = userEvent.setup();
    geometry['item-d'] = rect(400, 50, 100, 40);
    render(<Dynamic initial={['a', 'b', 'c']} />);
    fireEvent.click(screen.getByTestId('add-d'));
    await user.click(screen.getByText('d'));
    expect(inputOf(screen.getByTestId('root'), 'd').checked).toBe(true);
    expect(indicator().style.getPropertyValue(START)).toBe('300px');
  });

  it('removing an item before the checked one re-measures from the new layout', () => {
    render(<Dynamic initial={['a', 'b', 'c']} />);
    expect(indicator().style.getPropertyValue(START)).toBe('100px');
    geometry['item-b'] = rect(100, 50, 100, 40);
    geometry['item-c'] = rect(200, 50, 100, 40);
    fireEvent.click(screen.getByTestId('drop-a'));
    expect(indicator().style.getPropertyValue(START)).toBe('0px');
  });
});

describe('SegmentedControl: more documented states (axe)', () => {
  it.each([
    ['right-to-left', <div key="r" dir="rtl" style={{ direction: 'rtl' }}><SegmentedFixture aria-label="View" name="v" defaultValue="b" /></div>],
    ['vertical and disabled', <SegmentedFixture key="vd" aria-label="View" name="v" orientation="vertical" disabled defaultValue="a" />],
    ['invalid and required with a selection', <SegmentedFixture key="ir" aria-label="View" name="v" invalid required defaultValue="a" />],
    [
      'a disabled item that is checked',
      <SegmentedFixture key="dc" aria-label="View" name="v" defaultValue="b" disabledItems={['b']} />,
    ],
  ])('%s', async (_name, element) => {
    const { container } = render(element);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('in a Field with a label, a description and an error', async () => {
    const { container } = render(
      <FieldRoot required validate={() => 'Pick another'} validateOn="change">
        <FieldLabel>View</FieldLabel>
        <FieldDescription>Pick one</FieldDescription>
        <FieldError />
        <SegmentedFixture name="view" />
      </FieldRoot>,
    );
    await settle();
    expect(await axeViolations(container)).toEqual([]);
    await userEvent.setup().click(screen.getByText('a'));
    await settle();
    expect(container.querySelector('[data-invalid]')).not.toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('icon-only items named by aria-labelledby', async () => {
    const { container } = render(
      <>
        <span id="name-l">Left</span>
        <SegmentedControlRoot aria-label="Align" name="align" defaultValue="l">
          <SegmentedControlItem value="l" aria-labelledby="name-l">
            <svg aria-hidden="true" width="16" height="16" />
          </SegmentedControlItem>
          <SegmentedControlItem value="r" aria-label="Right">
            <svg aria-hidden="true" width="16" height="16" />
          </SegmentedControlItem>
        </SegmentedControlRoot>
      </>,
    );
    expect(screen.getByRole('radio', { name: 'Left' })).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });
});
