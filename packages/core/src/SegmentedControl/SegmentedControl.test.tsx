import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { silenceConsoleError } from '../Checkbox/toggleTestUtils';
import { inputOf, SegmentedFixture } from './segmentedControlTestUtils';
import { SegmentedControl, SegmentedControlItem, SegmentedControlRoot } from './SegmentedControl';

const root = () => screen.getByTestId('root');
const selected = () => ['a', 'b', 'c'].filter((name) => inputOf(root(), name)?.checked);

describe('SegmentedControl: structure and state', () => {
  it('renders a radiogroup of native radios, each named by its item text', () => {
    render(<SegmentedFixture aria-label="View" />);
    expect(screen.getByRole('radiogroup', { name: 'View' })).toBe(root());
    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('value'))).toEqual(['a', 'b', 'c']);
    expect(screen.getByRole('radio', { name: 'b' })).toBeInTheDocument();
    for (const name of ['a', 'b', 'c']) expect(inputOf(root(), name).type).toBe('radio');
  });

  it('is horizontal by default and vertical on request (data-orientation on the root)', () => {
    const { rerender } = render(<SegmentedFixture aria-label="g" />);
    expect(root()).toHaveAttribute('data-orientation', 'horizontal');
    rerender(<SegmentedFixture aria-label="g" orientation="vertical" />);
    expect(root()).toHaveAttribute('data-orientation', 'vertical');
  });

  it('selects nothing by default and defaultValue selects one; data-checked marks the selected item only', () => {
    const { rerender } = render(<SegmentedFixture aria-label="g" name="n" />);
    expect(selected()).toEqual([]);
    rerender(<SegmentedFixture aria-label="g" name="n" key="d" defaultValue="b" />);
    expect(selected()).toEqual(['b']);
    expect(screen.getByTestId('item-b')).toHaveAttribute('data-checked', '');
    expect(screen.getByTestId('item-a')).not.toHaveAttribute('data-checked');
  });

  it('is uncontrolled: a click selects and calls onValueChange', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<SegmentedFixture aria-label="g" name="n" onValueChange={onValueChange} />);
    await user.click(screen.getByText('c'));
    expect(selected()).toEqual(['c']);
    expect(onValueChange).toHaveBeenCalledWith('c');
  });

  it('is controlled: the value prop decides, and a click only reports', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(
      <SegmentedFixture aria-label="g" name="n" value="a" onValueChange={onValueChange} />,
    );
    await user.click(screen.getByText('b'));
    expect(onValueChange).toHaveBeenCalledWith('b');
    expect(selected()).toEqual(['a']);
    rerender(<SegmentedFixture aria-label="g" name="n" value="b" onValueChange={onValueChange} />);
    expect(selected()).toEqual(['b']);
  });

  it('a disabled item cannot be selected and carries data-disabled', async () => {
    const user = userEvent.setup();
    render(<SegmentedFixture aria-label="g" name="n" disabledItems={['b']} />);
    expect(screen.getByTestId('item-b')).toHaveAttribute('data-disabled', '');
    expect(inputOf(root(), 'b')).toBeDisabled();
    await user.click(screen.getByText('b'));
    expect(selected()).toEqual([]);
  });

  it('a disabled root disables every item and marks data-disabled', () => {
    render(<SegmentedFixture aria-label="g" name="n" disabled />);
    expect(root()).toHaveAttribute('data-disabled', '');
    for (const name of ['a', 'b', 'c']) expect(inputOf(root(), name)).toBeDisabled();
  });

  it('a read-only root keeps the value and sets aria-readonly and data-readonly', async () => {
    const user = userEvent.setup();
    render(<SegmentedFixture aria-label="g" name="n" readOnly defaultValue="a" />);
    expect(root()).toHaveAttribute('aria-readonly', 'true');
    expect(root()).toHaveAttribute('data-readonly', '');
    await user.click(screen.getByText('b'));
    expect(selected()).toEqual(['a']);
  });

  it('invalid sets aria-invalid and data-invalid on the root; required sets native required on the radios', () => {
    render(<SegmentedFixture aria-label="g" name="n" invalid required />);
    expect(root()).toHaveAttribute('aria-invalid', 'true');
    expect(root()).toHaveAttribute('data-invalid', '');
    expect(root()).toHaveAttribute('data-required', '');
    for (const name of ['a', 'b', 'c']) expect(inputOf(root(), name)).toBeRequired();
  });

  it('forwards aria-label of an item to its native radio and keeps the other DOM props and ref', () => {
    const ref = createRef<HTMLDivElement>();
    const itemRef = createRef<HTMLSpanElement>();
    render(
      <SegmentedControlRoot ref={ref} aria-label="g" name="n" data-testid="root" className="x" id="seg">
        <SegmentedControlItem ref={itemRef} value="i" aria-label="Icon only" data-extra="1">
          <svg aria-hidden="true" />
        </SegmentedControlItem>
      </SegmentedControlRoot>,
    );
    expect(ref.current).toBe(root());
    expect(root()).toHaveClass('x');
    expect(itemRef.current).toHaveAttribute('data-extra', '1');
    expect(itemRef.current).not.toHaveAttribute('aria-label');
    expect(screen.getByRole('radio', { name: 'Icon only' })).toBe(inputOf(root(), 'i'));
  });

  it('renders one aria-hidden indicator inside the root, and the namespace has Root and Item', () => {
    render(<SegmentedFixture aria-label="g" />);
    const indicator = root().querySelector('[data-panux-segmented-control-indicator]');
    expect(indicator).toHaveAttribute('aria-hidden', 'true');
    expect(indicator?.parentElement).toBe(root());
    expect(Object.keys(SegmentedControl)).toEqual(['Root', 'Item']);
  });

  it('an item outside the root throws a clear error', () => {
    silenceConsoleError(() => {
      expect(() =>
        render(
          <SegmentedControlItem value="a">a</SegmentedControlItem>,
        ),
      ).toThrow(/RadioItem.*RadioGroup/s);
    });
  });
});

describe('SegmentedControl: keyboard (native radio behaviour)', () => {
  function Keyboard({ children }: { children?: ReactNode }) {
    return (
      <>
        <button type="button">before</button>
        {children}
        <button type="button">after</button>
      </>
    );
  }

  it('is one tab stop; arrows move focus and select, and wrap', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <Keyboard>
        <SegmentedFixture aria-label="g" name="n" defaultValue="a" onValueChange={onValueChange} />
      </Keyboard>,
    );
    await user.tab();
    await user.tab();
    expect(inputOf(root(), 'a')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(inputOf(root(), 'b')).toHaveFocus();
    expect(selected()).toEqual(['b']);
    await user.keyboard('{ArrowDown}');
    expect(selected()).toEqual(['c']);
    await user.keyboard('{ArrowRight}');
    expect(selected()).toEqual(['a']);
    await user.keyboard('{ArrowLeft}');
    expect(selected()).toEqual(['c']);
    expect(onValueChange.mock.calls).toEqual([['b'], ['c'], ['a'], ['c']]);
    await user.tab();
    expect(screen.getByRole('button', { name: 'after' })).toHaveFocus();
  });

  it('skips a disabled item', async () => {
    const user = userEvent.setup();
    render(<SegmentedFixture aria-label="g" name="n" defaultValue="a" disabledItems={['b']} />);
    inputOf(root(), 'a').focus();
    await user.keyboard('{ArrowRight}');
    expect(selected()).toEqual(['c']);
    await user.keyboard('{ArrowLeft}');
    expect(selected()).toEqual(['a']);
  });

  it('Home and End do nothing (no script-driven roving focus)', () => {
    render(<SegmentedFixture aria-label="g" name="n" defaultValue="b" />);
    inputOf(root(), 'b').focus();
    // fireEvent, not user-event: user-event's Home on a radio reaches an unimplemented jsdom selection call.
    for (const key of ['Home', 'End']) {
      const notPrevented = fireEvent.keyDown(inputOf(root(), 'b'), { key });
      expect(notPrevented).toBe(true);
      expect(selected()).toEqual(['b']);
      expect(inputOf(root(), 'b')).toHaveFocus();
    }
  });
});

describe('SegmentedControl: the form', () => {
  const data = () => new FormData(screen.getByTestId('form') as HTMLFormElement);

  it('submits the selected value under the name, and nothing while none is selected', async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="form">
        <SegmentedFixture aria-label="g" name="view" />
      </form>,
    );
    expect(data().has('view')).toBe(false);
    await user.click(screen.getByText('b'));
    expect(data().get('view')).toBe('b');
  });

  it('a form reset returns an uncontrolled control to its default without calling onValueChange', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <form data-testid="form">
        <SegmentedFixture aria-label="g" name="view" defaultValue="a" onValueChange={onValueChange} />
        <button type="reset">Reset</button>
      </form>,
    );
    await user.click(screen.getByText('c'));
    expect(data().get('view')).toBe('c');
    onValueChange.mockClear();
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(selected()).toEqual(['a']);
    expect(data().get('view')).toBe('a');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('item-a')).toHaveAttribute('data-checked', '');
  });

  it('a required control blocks a native submit until one is selected', async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="form">
        <SegmentedFixture aria-label="g" name="view" required />
      </form>,
    );
    const form = screen.getByTestId('form') as HTMLFormElement;
    expect(form.checkValidity()).toBe(false);
    expect(inputOf(root(), 'a').validity.valueMissing).toBe(true);
    await user.click(screen.getByText('a'));
    expect(form.checkValidity()).toBe(true);
  });
});
