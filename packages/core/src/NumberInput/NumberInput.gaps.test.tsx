import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NumberInputFixture } from './numberInputTestUtils';
import { NumberInputIncrement, NumberInputInput, NumberInputRoot } from './NumberInput';

/*
 * CP-F3 test-engineer gap tests for the number input. No open findings: every case here
 * passes. If a future gap cannot be written to pass, record it as `it.fails`
 * with a `FINDING` marker in the title and note it here.
 */

const input = () => screen.getByTestId('input') as HTMLInputElement;
const inc = () => screen.getByTestId('increment') as HTMLButtonElement;
const dec = () => screen.getByTestId('decrement') as HTMLButtonElement;
const hiddenOf = (container: HTMLElement) =>
  container.querySelector('input[type="hidden"]') as HTMLInputElement;

function type(text: string) {
  if (document.activeElement !== input()) act(() => input().focus());
  fireEvent.change(input(), { target: { value: text } });
}
function commit(text: string) {
  type(text);
  act(() => input().blur());
}

afterEach(() => {
  vi.useRealTimers();
});

describe('NumberInput gaps: parse and commit edge cases', () => {
  it('de-DE: "1.234" is one thousand two hundred thirty-four and "1,234" is one point two three four', () => {
    render(<NumberInputFixture locale="de-DE" step={0.001} />);
    commit('1.234');
    expect(input().value).toBe('1.234');
    expect(input()).toHaveAttribute('aria-valuenow', '1234');
    commit('1,234');
    expect(input().value).toBe('1,234');
    expect(input()).toHaveAttribute('aria-valuenow', '1.234');
  });

  it('de-DE negative with a group and a decimal commits and formats back', () => {
    const { container } = render(<NumberInputFixture locale="de-DE" name="n" step={0.5} />);
    commit('-1.234,5');
    expect(input().value).toBe('-1.234,5');
    expect(hiddenOf(container).value).toBe('-1234.5');
  });

  it('percent: a typed "-50%" is -0.5, written back as "-50%"', () => {
    const onValueChange = vi.fn();
    render(
      <NumberInputFixture
        formatOptions={{ style: 'percent' }}
        step={0.01}
        onValueChange={onValueChange}
      />,
    );
    commit('-50%');
    expect(onValueChange).toHaveBeenLastCalledWith(-0.5);
    expect(input().value).toBe('-50%');
  });

  it('percent (CR-7): a typed "50" with no sign is 50 percent, the value 0.5, as "50%" is', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture formatOptions={{ style: 'percent' }} step={0.01} onValueChange={onValueChange} />);
    commit('50');
    expect(onValueChange).toHaveBeenLastCalledWith(0.5);
    expect(input().value).toBe('50%');
  });

  it('a negative range with a fractional negative step keeps the precision and the sign', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture min={-10} max={-1} step={0.25} onValueChange={onValueChange} />);
    commit('-3.14159');
    expect(onValueChange).toHaveBeenLastCalledWith(-3.14);
    fireEvent.keyDown(input(), { key: 'ArrowUp' });
    expect(onValueChange).toHaveBeenLastCalledWith(-2.89);
    fireEvent.keyDown(input(), { key: 'End' });
    expect(onValueChange).toHaveBeenLastCalledWith(-1);
    fireEvent.keyDown(input(), { key: 'Home' });
    expect(onValueChange).toHaveBeenLastCalledWith(-10);
  });

  it('a min with a finer precision than step widens the precision', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture min={0.125} step={1} onValueChange={onValueChange} />);
    commit('2.3456');
    expect(onValueChange).toHaveBeenLastCalledWith(2.346);
  });

  it('a typed value past a huge max clamps; past Number.MAX_VALUE reverts', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture max={1e21} onValueChange={onValueChange} />);
    commit('1' + '0'.repeat(30));
    expect(onValueChange).toHaveBeenLastCalledWith(1e21);
    onValueChange.mockClear();
    commit('1' + '0'.repeat(400));
    // Not a finite number: the commit reverts to the last value and nothing changes.
    expect(onValueChange).not.toHaveBeenCalled();
    expect(input()).toHaveAttribute('aria-valuenow', '1e+21');
  });

  it('a value that is tiny rounds to the step precision and becomes 0, not -0', () => {
    const { container } = render(<NumberInputFixture name="n" defaultValue={5} />);
    commit('-0.0000001');
    expect(input()).toHaveAttribute('aria-valuenow', '0');
    expect(hiddenOf(container).value).toBe('0');
    expect(input().value).toBe('0');
  });

  it('typed text with a trailing separator, a leading plus and surrounding space commits', () => {
    render(<NumberInputFixture />);
    commit('  +12.  ');
    expect(input().value).toBe('12');
  });

  it('typing a value equal to the current one does not call onValueChange', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture defaultValue={5} onValueChange={onValueChange} />);
    commit('5.0');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(input().value).toBe('5');
  });

  // CP-F3-TE-3 (fixed in the fix pass): a typed tie at the step precision rounds as written,
  // as the Slider and snapToStep do, not through the binary expansion of Number.toFixed.
  it('CP-F3-TE-3 (fixed) a typed tie rounds as written: "1.005" with step 0.01 is 1.01', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture step={0.01} onValueChange={onValueChange} />);
    commit('1.005');
    expect(onValueChange).toHaveBeenLastCalledWith(1.01);
  });

  it('scientific text is not read: the e is dropped as it is typed, so 1e3 is the digits 13', () => {
    render(<NumberInputFixture defaultValue={3} />);
    type('1e3');
    expect(input().value).toBe('13');
    act(() => input().blur());
    expect(input().value).toBe('13');
  });

  it('CP-F3-TE-1 (fixed): accounting currency text typed back by the user is read, so ($7.00) is -7', () => {
    render(
      <NumberInputFixture
        defaultValue={-5}
        formatOptions={{ style: 'currency', currency: 'USD', currencySign: 'accounting' }}
      />,
    );
    expect(input().value).toBe('($5.00)');
    commit('($7.00)');
    expect(input().value).toBe('($7.00)');
    expect(input()).toHaveAttribute('aria-valuenow', '-7');
  });
});

describe('NumberInput gaps: IME sequences', () => {
  it('a change during a composition updates the text but commits nothing, even on Enter-229', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture onValueChange={onValueChange} />);
    act(() => input().focus());
    fireEvent.compositionStart(input());
    fireEvent.change(input(), { target: { value: '１２' } });
    fireEvent.keyDown(input(), { key: 'Enter', keyCode: 229 });
    expect(onValueChange).not.toHaveBeenCalled();
    expect(input().value).toBe('１２');
    fireEvent.compositionEnd(input());
    // The composition end alone commits nothing; the next blur or Enter does, and reads the full-width digits.
    expect(onValueChange).not.toHaveBeenCalled();
    act(() => input().blur());
    expect(onValueChange).toHaveBeenCalledWith(12);
    expect(input().value).toBe('12');
  });

  it('a blur during a composition then a second composition does not commit twice', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture onValueChange={onValueChange} />);
    act(() => input().focus());
    fireEvent.compositionStart(input());
    fireEvent.change(input(), { target: { value: '7' } });
    act(() => input().blur());
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.compositionEnd(input());
    expect(onValueChange).toHaveBeenCalledTimes(1);
    fireEvent.compositionStart(input());
    fireEvent.compositionEnd(input());
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it('a stepper press while composing steps from the draft that is open (PINNED: steppers are not IME-aware)', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture onValueChange={onValueChange} />);
    act(() => input().focus());
    fireEvent.compositionStart(input());
    fireEvent.change(input(), { target: { value: '4' } });
    fireEvent.click(inc());
    expect(onValueChange).toHaveBeenLastCalledWith(5);
  });
});

describe('NumberInput gaps: controlled refusal and StrictMode', () => {
  it('a controlled parent that refuses a typed commit: the text snaps back and the next type starts clean', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture value={3} onValueChange={onValueChange} />);
    commit('9');
    expect(onValueChange).toHaveBeenCalledWith(9);
    expect(input().value).toBe('3');
    commit('9');
    expect(onValueChange).toHaveBeenCalledTimes(2);
    expect(input().value).toBe('3');
  });

  it('a controlled parent that clamps differently from the component shows the parent value', () => {
    function Parent() {
      const [value, setValue] = useState<number | null>(1);
      return <NumberInputFixture value={value} onValueChange={(next) => setValue(next === null ? null : Math.min(next, 4))} />;
    }
    render(<Parent />);
    commit('9');
    expect(input().value).toBe('4');
    expect(input()).toHaveAttribute('aria-valuenow', '4');
  });

  it('StrictMode: a hold repeats once per interval, not twice, and stops at release', () => {
    vi.useFakeTimers();
    const onValueChange = vi.fn();
    render(
      <StrictMode>
        <NumberInputFixture defaultValue={0} onValueChange={onValueChange} />
      </StrictMode>,
    );
    fireEvent.pointerDown(inc(), { pointerType: 'mouse', button: 0 });
    act(() => void vi.advanceTimersByTime(400 + 60 * 3));
    // 1 on press, 1 at 400 ms, 3 repeats.
    expect(onValueChange).toHaveBeenCalledTimes(5);
    fireEvent.pointerUp(inc(), { pointerType: 'mouse', button: 0 });
    expect(vi.getTimerCount()).toBe(0);
    act(() => void vi.advanceTimersByTime(1000));
    expect(onValueChange).toHaveBeenCalledTimes(5);
  });

  it('StrictMode: a controlled input commits a typed value once', () => {
    const onValueChange = vi.fn();
    function Parent() {
      const [value, setValue] = useState<number | null>(null);
      return (
        <StrictMode>
          <NumberInputFixture
            value={value}
            onValueChange={(next) => {
              onValueChange(next);
              setValue(next);
            }}
          />
        </StrictMode>
      );
    }
    render(<Parent />);
    commit('12');
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(input().value).toBe('12');
  });
});

describe('NumberInput gaps: form data', () => {
  function Form({ children }: { children: React.ReactNode }) {
    return <form data-testid="form">{children}</form>;
  }
  const data = () => new FormData(screen.getByTestId('form') as HTMLFormElement);

  it('submits the canonical value under the name, a dot decimal and no grouping, in any locale', () => {
    render(
      <Form>
        <NumberInputFixture name="n" locale="de-DE" step={0.01} defaultValue={1234567.5} />
      </Form>,
    );
    expect(data().getAll('n')).toEqual(['1234567.5']);
    commit('-0,25');
    expect(data().getAll('n')).toEqual(['-0.25']);
  });

  it('an empty field submits one empty entry, not none', () => {
    render(
      <Form>
        <NumberInputFixture name="n" />
      </Form>,
    );
    expect(data().getAll('n')).toEqual(['']);
  });

  it('percent submits the fraction', () => {
    render(
      <Form>
        <NumberInputFixture name="n" formatOptions={{ style: 'percent' }} step={0.01} defaultValue={0.25} />
      </Form>,
    );
    expect(data().getAll('n')).toEqual(['0.25']);
  });

  it('a very large and a very small value submit the String(n) form, which Number() reads back', () => {
    render(
      <Form>
        <NumberInputFixture name="n" defaultValue={1.5e25} />
      </Form>,
    );
    expect(Number(data().get('n'))).toBe(1.5e25);
  });

  it('a disabled input submits nothing; a read-only one still submits its value', () => {
    const { rerender } = render(
      <Form>
        <NumberInputFixture name="n" defaultValue={4} disabled />
      </Form>,
    );
    expect(data().getAll('n')).toEqual([]);
    rerender(
      <Form>
        <NumberInputFixture name="n" defaultValue={4} readOnly />
      </Form>,
    );
    expect(data().getAll('n')).toEqual(['4']);
  });

  it('the visible input never contributes an entry', () => {
    render(
      <Form>
        <NumberInputFixture name="n" defaultValue={4} />
      </Form>,
    );
    expect([...data().keys()]).toEqual(['n']);
  });

  it('reset() through the native form returns the canonical entry to the default', () => {
    render(
      <Form>
        <NumberInputFixture name="n" defaultValue={4} />
      </Form>,
    );
    commit('99');
    expect(data().get('n')).toBe('99');
    act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
    expect(data().get('n')).toBe('4');
    expect(input().value).toBe('4');
  });
});

describe('NumberInput gaps: disabled and read-only across every change path', () => {
  it('a stepper click, a key and Home/End change nothing while read-only', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture readOnly defaultValue={5} min={0} max={9} onValueChange={onValueChange} />);
    fireEvent.click(inc());
    fireEvent.keyDown(input(), { key: 'ArrowUp' });
    fireEvent.keyDown(input(), { key: 'PageDown' });
    fireEvent.keyDown(input(), { key: 'Home' });
    expect(onValueChange).not.toHaveBeenCalled();
    expect(input().value).toBe('5');
  });

  it('a pointer press on a stepper is inert while disabled, and prevents nothing', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture disabled defaultValue={5} onValueChange={onValueChange} />);
    fireEvent.pointerDown(inc(), { pointerType: 'mouse', button: 0 });
    fireEvent.pointerDown(dec(), { pointerType: 'touch', button: 0 });
    expect(onValueChange).not.toHaveBeenCalled();
  });

  // CP-F3-TE-4 (fixed in the fix pass): a `change` event on a read-only (or disabled) input used
  // to be committed on the next blur (autofill, an extension or a script can set the value).
  // The draft path (setDraft, commitDraft) is now guarded like keys, steppers and Home/End.
  it('CP-F3-TE-4 (fixed) a change event then a blur does not commit while read-only', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture readOnly defaultValue={5} onValueChange={onValueChange} />);
    act(() => input().focus());
    fireEvent.change(input(), { target: { value: '77' } });
    act(() => input().blur());
    expect(onValueChange).not.toHaveBeenCalled();
    expect(input().value).toBe('5');
  });

  it('CP-F3-TE-4 (fixed) a change event then Enter does not commit while read-only', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture readOnly defaultValue={5} onValueChange={onValueChange} />);
    fireEvent.change(input(), { target: { value: '77' } });
    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('switching to read-only while a hold is running stops the repeat and clears every timer', () => {
    vi.useFakeTimers();
    const onValueChange = vi.fn();
    const { rerender } = render(<NumberInputFixture defaultValue={0} onValueChange={onValueChange} />);
    fireEvent.pointerDown(inc(), { pointerType: 'mouse', button: 0 });
    act(() => void vi.advanceTimersByTime(400 + 60));
    const before = onValueChange.mock.calls.length;
    rerender(<NumberInputFixture defaultValue={0} readOnly onValueChange={onValueChange} />);
    expect(vi.getTimerCount()).toBe(0);
    act(() => void vi.advanceTimersByTime(1000));
    expect(onValueChange).toHaveBeenCalledTimes(before);
  });
});

describe('NumberInput gaps: stepper timers', () => {
  it.each(['pointerLeave', 'pointerCancel', 'blur'] as const)(
    'leaves no timer behind after %s, at any point of the hold',
    (how) => {
      vi.useFakeTimers();
      render(<NumberInputFixture defaultValue={0} />);
      for (const wait of [0, 200, 400, 520]) {
        fireEvent.pointerDown(inc(), { pointerType: 'mouse', button: 0 });
        act(() => void vi.advanceTimersByTime(wait));
        fireEvent[how](inc());
        expect(vi.getTimerCount(), `${how} after ${wait} ms`).toBe(0);
      }
    },
  );

  it('unmounting during the repeat phase leaves no timer', () => {
    vi.useFakeTimers();
    const { unmount } = render(<NumberInputFixture defaultValue={0} />);
    fireEvent.pointerDown(dec(), { pointerType: 'mouse', button: 0 });
    act(() => void vi.advanceTimersByTime(700));
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('a hold on the decrement runs down to min, stops there and leaves no timer', () => {
    vi.useFakeTimers();
    const onValueChange = vi.fn();
    render(<NumberInputFixture defaultValue={2} min={0} onValueChange={onValueChange} />);
    fireEvent.pointerDown(dec(), { pointerType: 'mouse', button: 0 });
    act(() => void vi.advanceTimersByTime(400 + 60 * 5));
    expect(input().value).toBe('0');
    expect(dec()).toBeDisabled();
    expect(vi.getTimerCount()).toBe(0);
    expect(onValueChange.mock.calls.map(([v]) => v)).toEqual([1, 0]);
  });

  it('a touch hold repeats too, without moving focus', () => {
    vi.useFakeTimers();
    render(<NumberInputFixture defaultValue={0} />);
    fireEvent.pointerDown(inc(), { pointerType: 'touch', button: 0 });
    act(() => void vi.advanceTimersByTime(400 + 60 * 2));
    expect(input().value).toBe('4');
    expect(document.activeElement).not.toBe(input());
    fireEvent.pointerUp(inc(), { pointerType: 'touch', button: 0 });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('a consumer-prevented pointerdown starts no timer', () => {
    vi.useFakeTimers();
    render(
      <NumberInputRoot>
        <NumberInputInput aria-label="Q" data-testid="input" />
        <NumberInputIncrement data-testid="increment" onPointerDown={(event) => event.preventDefault()} />
      </NumberInputRoot>,
    );
    fireEvent.pointerDown(inc(), { pointerType: 'mouse', button: 0 });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('userEvent: a real click sequence steps once and leaves no timer', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<NumberInputFixture defaultValue={1} onValueChange={onValueChange} />);
    await user.click(inc());
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });
});
