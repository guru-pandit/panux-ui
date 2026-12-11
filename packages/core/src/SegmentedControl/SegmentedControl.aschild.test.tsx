import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, type Ref } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axeViolations } from '../Checkbox/toggleTestUtils';
import { inputOf, rect } from './segmentedControlTestUtils';
import { SegmentedControlItem, SegmentedControlRoot } from './SegmentedControl';

function Sample({ rootRef, itemRef }: { rootRef?: Ref<HTMLUListElement>; itemRef?: Ref<HTMLLIElement> }) {
  return (
    <SegmentedControlRoot asChild aria-label="View" name="v" defaultValue="b">
      <ul ref={rootRef} data-testid="root" className="mine">
        <SegmentedControlItem asChild value="a">
          <li role="none" data-testid="item-a">Alpha</li>
        </SegmentedControlItem>
        <SegmentedControlItem asChild value="b">
          <li role="none" ref={itemRef} data-testid="item-b">
            Beta
          </li>
        </SegmentedControlItem>
      </ul>
    </SegmentedControlRoot>
  );
}

describe('SegmentedControl asChild', () => {
  it('the root child becomes the radiogroup and keeps its own props', () => {
    render(<Sample />);
    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('UL');
    expect(root).toHaveAttribute('role', 'radiogroup');
    expect(root).toHaveAttribute('data-orientation', 'horizontal');
    expect(root).toHaveClass('mine');
    expect(screen.getAllByRole('radiogroup')).toHaveLength(1);
  });

  it('the item child becomes the segment; its children stay the label content and the radio is wired', async () => {
    const user = userEvent.setup();
    render(<Sample />);
    const item = screen.getByTestId('item-b');
    expect(item.tagName).toBe('LI');
    expect(item).toHaveAttribute('data-checked', '');
    expect(screen.getByRole('radio', { name: 'Beta' })).toBe(inputOf(screen.getByTestId('root'), 'b'));
    await user.click(screen.getByText('Alpha'));
    expect(inputOf(screen.getByTestId('root'), 'a').checked).toBe(true);
    expect(screen.getByTestId('item-a')).toHaveAttribute('data-checked', '');
  });

  it('forwards refs to the real DOM nodes', () => {
    const rootRef = createRef<HTMLUListElement>();
    const itemRef = createRef<HTMLLIElement>();
    render(<Sample rootRef={rootRef} itemRef={itemRef} />);
    expect(rootRef.current).toBe(screen.getByTestId('root'));
    expect(itemRef.current).toBe(screen.getByTestId('item-b'));
  });

  it('renders the indicator inside the child, as a direct child of the radiogroup element', () => {
    render(<Sample />);
    const indicator = screen
      .getByTestId('root')
      .querySelector('[data-panux-segmented-control-indicator]');
    expect(indicator).toHaveAttribute('aria-hidden', 'true');
    expect(indicator?.parentElement).toBe(screen.getByTestId('root'));
  });

  it('the server HTML has the radiogroup list, the indicator and no data-measured', () => {
    const html = renderToString(<Sample />);
    expect(html).toMatch(/<ul[^>]*role="radiogroup"/);
    expect(html).toContain('data-panux-segmented-control-indicator');
    expect(html).not.toContain('data-measured');
  });

  it('has no axe violations', async () => {
    const { container } = render(<Sample />);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('SegmentedControl asChild: the indicator measures', () => {
  beforeEach(() => {
    const geometry: Record<string, DOMRect> = {
      root: rect(100, 50, 200, 40),
      'item-a': rect(100, 50, 100, 40),
      'item-b': rect(200, 50, 100, 40),
    };
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const id = this.getAttribute('data-testid');
      return (id && geometry[id]) || rect(0, 0, 0, 0);
    });
  });
  afterEach(() => vi.restoreAllMocks());

  it('places the indicator over the checked item of an asChild root', () => {
    render(<Sample />);
    const indicator = screen
      .getByTestId('root')
      .querySelector('[data-panux-segmented-control-indicator]') as HTMLElement;
    expect(indicator).toHaveAttribute('data-measured', '');
    expect(indicator.style.getPropertyValue('--panux-segmented-control-indicator-start')).toBe('100px');
    expect(indicator.style.getPropertyValue('--panux-segmented-control-indicator-size')).toBe('100px');
  });
});
