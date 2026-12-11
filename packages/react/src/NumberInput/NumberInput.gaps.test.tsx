import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  NumberInputDecrement,
  NumberInputIncrement,
  NumberInputInput,
  NumberInputRoot,
} from './NumberInput';

afterEach(() => {
  vi.useRealTimers();
});

function Spinner(props: React.ComponentProps<typeof NumberInputRoot>) {
  return (
    <NumberInputRoot {...props}>
      <NumberInputInput data-testid="input" aria-label="Quantity" />
      <NumberInputDecrement data-testid="dec" />
      <NumberInputIncrement data-testid="inc" />
    </NumberInputRoot>
  );
}

describe('NumberInput gaps', () => {
  it('holding a stepper repeats after the delay, and releasing stops it', () => {
    vi.useFakeTimers();
    render(<Spinner defaultValue={0} />);
    const inc = screen.getByTestId('inc');
    fireEvent.pointerDown(inc, { button: 0, pointerType: 'mouse' });
    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('1');
    act(() => void vi.advanceTimersByTime(400 + 60 * 3));
    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('5');
    fireEvent.pointerUp(inc);
    act(() => void vi.advanceTimersByTime(1000));
    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('5');
  });

  it('a read-only or disabled Root never steps from a stepper press', () => {
    const { rerender } = render(<Spinner defaultValue={2} readOnly />);
    fireEvent.pointerDown(screen.getByTestId('inc'), { button: 0, pointerType: 'mouse' });
    fireEvent.click(screen.getByTestId('inc'));
    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('2');
    rerender(<Spinner defaultValue={2} disabled />);
    fireEvent.click(screen.getByTestId('dec'));
    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('2');
  });

  it('a mouse press on a stepper leaves focus on the input, a touch press does not move it', () => {
    render(<Spinner defaultValue={2} />);
    const field = screen.getByTestId('input');
    fireEvent.pointerDown(screen.getByTestId('inc'), { button: 0, pointerType: 'mouse' });
    expect(document.activeElement).toBe(field);
    (field as HTMLInputElement).blur();
    fireEvent.pointerDown(screen.getByTestId('dec'), { button: 0, pointerType: 'touch' });
    expect(document.activeElement).not.toBe(field);
  });

  it('a consumer inputMode wins over the computed one', () => {
    render(
      <NumberInputRoot min={0}>
        <NumberInputInput data-testid="input" aria-label="Q" inputMode="text" />
      </NumberInputRoot>,
    );
    expect(screen.getByTestId('input').getAttribute('inputmode')).toBe('text');
  });
});

describe('NumberInput gaps (CP-F3 phase 1)', () => {
  it('a disabled Root submits nothing under its name', () => {
    render(
      <form data-testid="form">
        <Spinner name="qty" defaultValue={4} disabled />
      </form>,
    );
    expect(new FormData(screen.getByTestId('form') as HTMLFormElement).has('qty')).toBe(false);
  });

  it('a read-only Root still submits its value', () => {
    render(
      <form data-testid="form">
        <Spinner name="qty" defaultValue={4} readOnly />
      </form>,
    );
    expect(new FormData(screen.getByTestId('form') as HTMLFormElement).get('qty')).toBe('4');
  });

  it('a controlled Root keeps its value through form.reset() (the parent owns it)', async () => {
    render(
      <form data-testid="form">
        <Spinner name="qty" value={7} onValueChange={() => {}} />
      </form>,
    );
    act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
    await Promise.resolve();
    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('7');
    expect(new FormData(screen.getByTestId('form') as HTMLFormElement).get('qty')).toBe('7');
  });

  it('a controlled Root never changes on its own, and a new prop value replaces the text', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<Spinner value={2} onValueChange={onValueChange} />);
    fireEvent.click(screen.getByTestId('inc'));
    expect(onValueChange).toHaveBeenLastCalledWith(3);
    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('2');
    rerender(<Spinner value={3} onValueChange={onValueChange} />);
    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('3');
  });

  it('every value of every axis renders without throwing (variant x colorScheme, then size x radius)', () => {
    const combos: Array<Record<string, string>> = [];
    for (const variant of ['outline', 'subtle'])
      for (const colorScheme of ['accent', 'neutral', 'danger', 'success', 'warning'])
        combos.push({ variant, colorScheme });
    for (const size of ['sm', 'md', 'lg'])
      for (const radius of ['none', 'sm', 'md', 'lg', 'full']) combos.push({ size, radius });
    for (const combo of combos) {
      const { unmount } = render(
        <NumberInputRoot defaultValue={1}>
          <NumberInputInput aria-label="Q" {...combo} />
        </NumberInputRoot>,
      );
      expect(screen.getByRole('spinbutton')).toBeInTheDocument();
      unmount();
    }
  });
});
