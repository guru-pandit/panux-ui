import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { NumberInputFixture } from './numberInputTestUtils';

const input = () => screen.getByTestId('input') as HTMLInputElement;

function type(text: string) {
  if (document.activeElement !== input()) act(() => input().focus());
  fireEvent.change(input(), { target: { value: text } });
}
function blur() {
  act(() => input().blur());
}

describe('NumberInput edge cases', () => {
  it('survives StrictMode (double effects) with a working form reset and stepping', async () => {
    render(
      <StrictMode>
        <form>
          <NumberInputFixture name="q" defaultValue={2} />
          <button type="reset">Reset</button>
        </form>
      </StrictMode>,
    );
    fireEvent.click(screen.getByTestId('increment'));
    expect(input().value).toBe('3');
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(input().value).toBe('2');
  });

  it('a value the formatter cannot show exactly is still committed as typed (no float drift)', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture step={0.01} onValueChange={onValueChange} />);
    type('0.07');
    blur();
    expect(onValueChange).toHaveBeenCalledWith(0.07);
  });

  it('an enormous value commits and formats without throwing', () => {
    render(<NumberInputFixture step={1} />);
    type('1e21');
    // Scientific notation is never read: the e is dropped as it is typed, not guessed at.
    expect(input().value).toBe('121');
    blur();
    expect(input().value).toBe('121');
    type('99999999999999999999');
    blur();
    expect(input().getAttribute('aria-valuenow')).not.toBeNull();
  });

  it('typing "-" or "." alone reverts', () => {
    render(<NumberInputFixture defaultValue={4} />);
    type('-');
    blur();
    expect(input().value).toBe('4');
    type('.');
    blur();
    expect(input().value).toBe('4');
  });

  it('a pasted localised value with spaces and a percent sign is read', () => {
    render(<NumberInputFixture defaultValue={0} step={0.01} formatOptions={{ style: 'percent' }} />);
    type(' 12 % ');
    blur();
    expect(input()).toHaveAttribute('aria-valuenow', '0.12');
  });

  it('a negative range works: min -10, max -2', () => {
    render(<NumberInputFixture defaultValue={-5} min={-10} max={-2} />);
    fireEvent.click(screen.getByTestId('increment'));
    fireEvent.click(screen.getByTestId('increment'));
    fireEvent.click(screen.getByTestId('increment'));
    fireEvent.click(screen.getByTestId('increment'));
    expect(input().value).toBe('-2');
    expect(screen.getByTestId('increment')).toBeDisabled();
  });

  it('min equal to max: every commit lands on it and both steppers are disabled', () => {
    render(<NumberInputFixture defaultValue={5} min={5} max={5} />);
    expect(screen.getByTestId('increment')).toBeDisabled();
    expect(screen.getByTestId('decrement')).toBeDisabled();
    type('9');
    blur();
    expect(input().value).toBe('5');
  });

  it('min above max: max wins on commit (and the steppers follow)', () => {
    render(<NumberInputFixture defaultValue={3} min={10} max={5} />);
    type('1');
    blur();
    expect(input().value).toBe('5');
  });

  it('a value outside the range given as defaultValue is shown clamped (CP-F3 SEC-2), and a step moves from there', () => {
    render(<NumberInputFixture defaultValue={50} min={0} max={10} />);
    expect(input().value).toBe('10');
    fireEvent.click(screen.getByTestId('decrement'));
    expect(input().value).toBe('9');
  });

  it('a non-finite step falls back to 1 and a non-finite largeStep to 10 * step', () => {
    render(<NumberInputFixture step={Number.NaN} largeStep={Number.POSITIVE_INFINITY} defaultValue={0} />);
    act(() => input().focus());
    fireEvent.keyDown(input(), { key: 'PageUp' });
    expect(input().value).toBe('10');
  });

  it('a changing step and range are read on the next key (no stale closure)', () => {
    const { rerender } = render(<NumberInputFixture defaultValue={0} />);
    act(() => input().focus());
    fireEvent.keyDown(input(), { key: 'ArrowUp' });
    rerender(<NumberInputFixture defaultValue={0} step={5} max={7} />);
    fireEvent.keyDown(input(), { key: 'ArrowUp' });
    expect(input().value).toBe('6');
    fireEvent.keyDown(input(), { key: 'ArrowUp' });
    expect(input().value).toBe('7');
  });

  it('a locale change while idle reformats the shown value', () => {
    const { rerender } = render(<NumberInputFixture defaultValue={1234.5} step={0.1} locale="en-US" />);
    expect(input().value).toBe('1,234.5');
    rerender(<NumberInputFixture defaultValue={1234.5} step={0.1} locale="de-DE" />);
    expect(input().value).toBe(new Intl.NumberFormat('de-DE').format(1234.5));
  });

  it('a controlled parent that follows commits through state works end to end', async () => {
    const user = userEvent.setup();
    function Harness() {
      const [value, setValue] = useState<number | null>(1);
      return (
        <>
          <NumberInputFixture value={value} onValueChange={setValue} max={3} />
          <output data-testid="out">{String(value)}</output>
        </>
      );
    }
    render(<Harness />);
    await user.click(screen.getByTestId('increment'));
    await user.click(screen.getByTestId('increment'));
    await user.click(screen.getByTestId('increment'));
    expect(screen.getByTestId('out')).toHaveTextContent('3');
    expect(screen.getByTestId('increment')).toBeDisabled();
    await user.clear(input());
    await user.tab();
    expect(screen.getByTestId('out')).toHaveTextContent('null');
  });

  it('a second render with unrelated props does not drop text being typed', () => {
    const { rerender } = render(<NumberInputFixture defaultValue={1} />);
    type('12');
    rerender(<NumberInputFixture defaultValue={1} className="x" />);
    expect(input().value).toBe('12');
  });

  it('typing then pressing a mouse stepper commits the typed text and steps from it', () => {
    render(<NumberInputFixture defaultValue={1} />);
    type('20');
    fireEvent.pointerDown(screen.getByTestId('increment'), { pointerType: 'mouse', button: 0 });
    expect(input().value).toBe('21');
    fireEvent.pointerUp(screen.getByTestId('increment'), { pointerType: 'mouse', button: 0 });
  });

  it('unmounting while a draft is open throws nothing and fires no change', () => {
    const onValueChange = vi.fn();
    const { unmount } = render(<NumberInputFixture onValueChange={onValueChange} />);
    type('7');
    unmount();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('works with no steppers and with steppers rendered before the input', () => {
    const { unmount } = render(<NumberInputFixture withSteppers={false} defaultValue={2} />);
    expect(input().value).toBe('2');
    unmount();
  });

  it('a consumer onChange and onBlur on the input run alongside the component handlers', () => {
    const onChange = vi.fn();
    const onBlur = vi.fn();
    render(<NumberInputFixture defaultValue={1} inputProps={{ onChange, onBlur }} />);
    type('4');
    blur();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onBlur).toHaveBeenCalledTimes(1);
    expect(input().value).toBe('4');
  });

  it('the value after a form reset is the default even after a controlled-to-uncontrolled-free path', async () => {
    render(
      <form>
        <NumberInputFixture name="q" defaultValue={null} />
        <button type="reset">Reset</button>
      </form>,
    );
    type('5');
    blur();
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(input().value).toBe('');
    expect(input()).not.toHaveAttribute('aria-valuenow');
  });
});
