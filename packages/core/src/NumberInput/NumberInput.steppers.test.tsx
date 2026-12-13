import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NumberInputDecrement, NumberInputIncrement, NumberInputInput, NumberInputRoot } from './NumberInput';
import { NumberInputFixture } from './numberInputTestUtils';

const input = () => screen.getByTestId('input') as HTMLInputElement;
const inc = () => screen.getByTestId('increment') as HTMLButtonElement;
const dec = () => screen.getByTestId('decrement') as HTMLButtonElement;

afterEach(() => {
  vi.useRealTimers();
});

function press(element: Element, pointerType: 'mouse' | 'pen' | 'touch' = 'mouse') {
  fireEvent.pointerDown(element, { pointerType, button: 0 });
}
function release(element: Element, pointerType: 'mouse' | 'pen' | 'touch' = 'mouse') {
  fireEvent.pointerUp(element, { pointerType, button: 0 });
}

describe('NumberInput steppers: attributes', () => {
  it('are buttons out of the tab order that point at the input', () => {
    render(<NumberInputFixture />);
    for (const button of [inc(), dec()]) {
      expect(button.tagName).toBe('BUTTON');
      expect(button).toHaveAttribute('type', 'button');
      expect(button).toHaveAttribute('tabindex', '-1');
      expect(button).toHaveAttribute('aria-controls', input().id);
    }
    expect(input().id).not.toBe('');
  });

  it('are never aria-hidden and are named Decrease and Increase by default', () => {
    render(<NumberInputFixture />);
    expect(inc()).not.toHaveAttribute('aria-hidden');
    expect(dec()).not.toHaveAttribute('aria-hidden');
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Decrease' })).toBe(dec());
    expect(screen.getByRole('button', { name: 'Increase' })).toBe(inc());
    expect(inc()).toHaveAttribute('tabindex', '-1');
  });

  it('an aria-label replaces the default name', () => {
    render(<NumberInputFixture labelSteppers />);
    expect(inc()).toHaveAttribute('aria-label', 'Increase quantity');
    expect(screen.getByRole('button', { name: 'Decrease quantity' })).toBe(dec());
  });

  it('aria-labelledby replaces the default name and no default aria-label is added', () => {
    render(
      <NumberInputRoot>
        <NumberInputInput aria-label="Q" />
        <span id="plus-name">Add one</span>
        <NumberInputIncrement data-testid="increment" aria-labelledby="plus-name" />
      </NumberInputRoot>,
    );
    expect(screen.getByTestId('increment')).not.toHaveAttribute('aria-label');
    expect(screen.getByRole('button', { name: 'Add one' })).toBe(screen.getByTestId('increment'));
  });

  it('with asChild the child own aria-label and aria-labelledby win over the default', () => {
    render(
      <NumberInputRoot>
        <NumberInputInput aria-label="Q" />
        <span id="minus-name">Take one</span>
        <NumberInputIncrement asChild data-testid="increment">
          <button aria-label="Plus one">+</button>
        </NumberInputIncrement>
        <NumberInputDecrement asChild data-testid="decrement">
          <button aria-labelledby="minus-name">-</button>
        </NumberInputDecrement>
      </NumberInputRoot>,
    );
    expect(screen.getByRole('button', { name: 'Plus one' })).toBe(screen.getByTestId('increment'));
    expect(screen.getByRole('button', { name: 'Take one' })).toBe(screen.getByTestId('decrement'));
  });

  it('aria-controls follows a consumer id on the input', () => {
    render(
      <NumberInputRoot>
        <NumberInputInput aria-label="Q" id="mine" />
        <NumberInputIncrement data-testid="increment" />
      </NumberInputRoot>,
    );
    expect(inc()).toHaveAttribute('aria-controls', 'mine');
  });

  it('forward the ref, spread DOM props, support asChild and keep the component type', () => {
    render(
      <NumberInputRoot>
        <NumberInputInput data-testid="input" aria-label="Q" />
        <NumberInputIncrement data-testid="increment" className="up" title="up" type="submit" />
        <NumberInputDecrement asChild>
          <span data-testid="decrement" role="button" />
        </NumberInputDecrement>
      </NumberInputRoot>,
    );
    expect(inc()).toHaveClass('up');
    expect(inc()).toHaveAttribute('title', 'up');
    expect(inc()).toHaveAttribute('type', 'button');
    expect(screen.getByTestId('decrement').tagName).toBe('SPAN');
    expect(screen.getByTestId('decrement')).toHaveAttribute('aria-controls', input().id);
  });

  it('are natively disabled at the bound and carry data-disabled', () => {
    const { rerender } = render(<NumberInputFixture defaultValue={10} min={0} max={10} />);
    expect(inc()).toBeDisabled();
    expect(inc()).toHaveAttribute('data-disabled', '');
    expect(dec()).not.toBeDisabled();
    expect(dec()).not.toHaveAttribute('data-disabled');
    rerender(<NumberInputFixture key="b" defaultValue={0} min={0} max={10} />);
    expect(dec()).toBeDisabled();
    expect(inc()).not.toBeDisabled();
  });

  it('are not disabled at a bound while the field is empty', () => {
    render(<NumberInputFixture min={0} max={10} />);
    expect(inc()).not.toBeDisabled();
    expect(dec()).not.toBeDisabled();
  });

  it('are disabled when the input is disabled or read-only', () => {
    const { rerender } = render(<NumberInputFixture disabled />);
    expect(inc()).toBeDisabled();
    rerender(<NumberInputFixture readOnly />);
    expect(dec()).toBeDisabled();
    expect(dec()).toHaveAttribute('data-disabled', '');
  });

  it('a consumer disabled prop disables just that stepper', () => {
    render(
      <NumberInputRoot>
        <NumberInputInput aria-label="Q" />
        <NumberInputIncrement data-testid="increment" disabled />
        <NumberInputDecrement data-testid="decrement" />
      </NumberInputRoot>,
    );
    expect(inc()).toBeDisabled();
    expect(dec()).not.toBeDisabled();
  });
});

describe('NumberInput steppers: pressing', () => {
  it('a mouse press steps once and the click that follows does not step again', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<NumberInputFixture defaultValue={5} onValueChange={onValueChange} />);
    await user.click(inc());
    expect(onValueChange.mock.calls).toEqual([[6]]);
    await user.click(dec());
    await user.click(dec());
    expect(onValueChange.mock.calls).toEqual([[6], [5], [4]]);
    expect(input().value).toBe('4');
  });

  it('a click with no pointer press before it (keyboard or assistive technology) steps once', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture defaultValue={5} onValueChange={onValueChange} />);
    fireEvent.click(inc());
    expect(onValueChange.mock.calls).toEqual([[6]]);
  });

  it('Enter on a focused stepper (assistive technology) steps through its click', async () => {
    const user = userEvent.setup();
    render(<NumberInputFixture defaultValue={5} />);
    act(() => inc().focus());
    await user.keyboard('{Enter}');
    expect(input().value).toBe('6');
  });

  it('steps by step and rounds to its precision', () => {
    render(<NumberInputFixture defaultValue={0.1} step={0.1} />);
    fireEvent.click(inc());
    fireEvent.click(inc());
    expect(input().value).toBe('0.3');
  });

  it('commits typed text first: a step goes from what was typed', () => {
    render(<NumberInputFixture defaultValue={1} />);
    act(() => input().focus());
    fireEvent.change(input(), { target: { value: '40' } });
    fireEvent.click(inc());
    expect(input().value).toBe('41');
  });

  it('clamps to max and min', () => {
    render(<NumberInputFixture defaultValue={9} max={10} min={8} />);
    fireEvent.click(inc());
    expect(input().value).toBe('10');
    fireEvent.click(dec());
    fireEvent.click(dec());
    fireEvent.click(dec());
    expect(input().value).toBe('8');
  });

  it('a mouse press focuses the input and does not move focus to the button', () => {
    render(<NumberInputFixture defaultValue={5} />);
    expect(input()).not.toHaveFocus();
    press(inc(), 'mouse');
    expect(input()).toHaveFocus();
    const mouseDown = fireEvent.mouseDown(inc());
    expect(mouseDown).toBe(false);
  });

  it('a pen press focuses the input', () => {
    render(<NumberInputFixture defaultValue={5} />);
    press(dec(), 'pen');
    expect(input()).toHaveFocus();
    release(dec(), 'pen');
  });

  it('a touch press steps but does not focus the input', () => {
    render(<NumberInputFixture defaultValue={5} />);
    press(inc(), 'touch');
    expect(input().value).toBe('6');
    expect(input()).not.toHaveFocus();
    release(inc(), 'touch');
  });

  it('a non-primary mouse button does not step', () => {
    render(<NumberInputFixture defaultValue={5} />);
    fireEvent.pointerDown(inc(), { pointerType: 'mouse', button: 2 });
    expect(input().value).toBe('5');
  });

  it('the consumer pointer handlers run, and preventDefault on pointerdown stops the step', () => {
    const onPointerDown = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
    render(
      <NumberInputRoot defaultValue={5}>
        <NumberInputInput data-testid="input" aria-label="Q" />
        <NumberInputIncrement data-testid="increment" onPointerDown={onPointerDown} />
      </NumberInputRoot>,
    );
    press(inc());
    expect(onPointerDown).toHaveBeenCalledTimes(1);
    expect(input().value).toBe('5');
  });

  it('a controlled parent that refuses the step keeps getting the same request, never a runaway value', () => {
    vi.useFakeTimers();
    const onValueChange = vi.fn();
    render(<NumberInputFixture value={5} onValueChange={onValueChange} />);
    press(inc());
    // One tick per act, as a browser renders between timer callbacks.
    act(() => void vi.advanceTimersByTime(400));
    for (let index = 0; index < 5; index += 1) act(() => void vi.advanceTimersByTime(60));
    // Every step is asked from what is displayed (5), so each one reports 6 and the text never moves.
    expect(input().value).toBe('5');
    expect(onValueChange.mock.calls.length).toBeGreaterThan(1);
    expect(onValueChange.mock.calls.every((call) => call[0] === 6)).toBe(true);
  });
});

describe('NumberInput steppers: press and hold', () => {
  it('steps at once, repeats after 400 ms and then every 60 ms', () => {
    vi.useFakeTimers();
    const onValueChange = vi.fn();
    render(<NumberInputFixture defaultValue={0} onValueChange={onValueChange} />);
    press(inc());
    expect(onValueChange).toHaveBeenCalledTimes(1);
    act(() => void vi.advanceTimersByTime(399));
    expect(onValueChange).toHaveBeenCalledTimes(1);
    act(() => void vi.advanceTimersByTime(1));
    expect(onValueChange).toHaveBeenCalledTimes(2);
    act(() => void vi.advanceTimersByTime(59));
    expect(onValueChange).toHaveBeenCalledTimes(2);
    act(() => void vi.advanceTimersByTime(1));
    expect(onValueChange).toHaveBeenCalledTimes(3);
    act(() => void vi.advanceTimersByTime(600));
    expect(onValueChange).toHaveBeenCalledTimes(13);
    expect(input().value).toBe('13');
  });

  it('a decrement repeats downward', () => {
    vi.useFakeTimers();
    render(<NumberInputFixture defaultValue={100} />);
    press(dec());
    act(() => void vi.advanceTimersByTime(400 + 60 * 2));
    expect(input().value).toBe('96');
  });

  it('stops on pointerup', () => {
    vi.useFakeTimers();
    const onValueChange = vi.fn();
    render(<NumberInputFixture defaultValue={0} onValueChange={onValueChange} />);
    press(inc());
    act(() => void vi.advanceTimersByTime(520));
    release(inc());
    const count = onValueChange.mock.calls.length;
    act(() => void vi.advanceTimersByTime(2000));
    expect(onValueChange).toHaveBeenCalledTimes(count);
  });

  it('releasing before 400 ms never repeats', () => {
    vi.useFakeTimers();
    const onValueChange = vi.fn();
    render(<NumberInputFixture defaultValue={0} onValueChange={onValueChange} />);
    press(inc());
    act(() => void vi.advanceTimersByTime(200));
    release(inc());
    act(() => void vi.advanceTimersByTime(2000));
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it.each(['pointerCancel', 'pointerLeave', 'blur'] as const)('stops on %s', (name) => {
    vi.useFakeTimers();
    const onValueChange = vi.fn();
    render(<NumberInputFixture defaultValue={0} onValueChange={onValueChange} />);
    press(inc());
    act(() => void vi.advanceTimersByTime(520));
    const count = onValueChange.mock.calls.length;
    fireEvent[name](inc(), { pointerType: 'mouse' });
    act(() => void vi.advanceTimersByTime(2000));
    expect(onValueChange).toHaveBeenCalledTimes(count);
  });

  it('stops by itself at the bound', () => {
    vi.useFakeTimers();
    const onValueChange = vi.fn();
    render(<NumberInputFixture defaultValue={3} max={5} onValueChange={onValueChange} />);
    press(inc());
    act(() => void vi.advanceTimersByTime(3000));
    expect(input().value).toBe('5');
    expect(onValueChange.mock.calls).toEqual([[4], [5]]);
    expect(inc()).toBeDisabled();
  });

  it('stops when the input becomes disabled while held', () => {
    vi.useFakeTimers();
    const onValueChange = vi.fn();
    const { rerender } = render(<NumberInputFixture defaultValue={0} onValueChange={onValueChange} />);
    press(inc());
    act(() => void vi.advanceTimersByTime(520));
    rerender(<NumberInputFixture defaultValue={0} disabled onValueChange={onValueChange} />);
    const count = onValueChange.mock.calls.length;
    act(() => void vi.advanceTimersByTime(2000));
    expect(onValueChange).toHaveBeenCalledTimes(count);
  });

  it('stops on unmount: no timer is left running', () => {
    vi.useFakeTimers();
    const onValueChange = vi.fn();
    const { unmount } = render(<NumberInputFixture defaultValue={0} onValueChange={onValueChange} />);
    press(inc());
    unmount();
    act(() => void vi.advanceTimersByTime(2000));
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it('a new press while one is held does not leave two repeaters running', () => {
    vi.useFakeTimers();
    const onValueChange = vi.fn();
    render(<NumberInputFixture defaultValue={0} onValueChange={onValueChange} />);
    press(inc());
    press(inc());
    act(() => void vi.advanceTimersByTime(400));
    // Two presses (2 steps) plus exactly one repeat at 400 ms.
    expect(onValueChange).toHaveBeenCalledTimes(3);
    release(inc());
    act(() => void vi.advanceTimersByTime(2000));
    expect(onValueChange).toHaveBeenCalledTimes(3);
  });

  it('after a hold, the click of the release does not add a step', () => {
    vi.useFakeTimers();
    render(<NumberInputFixture defaultValue={0} />);
    press(inc());
    act(() => void vi.advanceTimersByTime(1000));
    release(inc());
    const before = input().value;
    fireEvent.click(inc());
    expect(input().value).toBe(before);
  });
});
