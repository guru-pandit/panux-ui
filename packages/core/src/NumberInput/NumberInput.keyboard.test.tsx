import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { NumberInputFixture } from './numberInputTestUtils';

const input = () => screen.getByTestId('input') as HTMLInputElement;

/** Fires a keydown and returns whether the page kept the default (false when `preventDefault` ran). */
function key(name: string, init: KeyboardEventInit = {}): boolean {
  if (document.activeElement !== input()) act(() => input().focus());
  return fireEvent.keyDown(input(), { key: name, ...init });
}

// One block per @keyboard tag on NumberInput.Input, in the order of the tags.
describe('NumberInput.Input keyboard (APG spinbutton)', () => {
  it('ArrowUp increases the value by step', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture defaultValue={5} step={2} onValueChange={onValueChange} />);
    expect(key('ArrowUp')).toBe(false);
    expect(input().value).toBe('7');
    expect(onValueChange).toHaveBeenLastCalledWith(7);
  });

  it('ArrowDown decreases the value by step', () => {
    render(<NumberInputFixture defaultValue={5} step={2} />);
    expect(key('ArrowDown')).toBe(false);
    expect(input().value).toBe('3');
  });

  it('PageUp increases the value by largeStep (default 10 * step)', () => {
    render(<NumberInputFixture defaultValue={5} step={2} />);
    expect(key('PageUp')).toBe(false);
    expect(input().value).toBe('25');
  });

  it('PageDown decreases the value by largeStep, and a given largeStep wins', () => {
    render(<NumberInputFixture defaultValue={50} largeStep={7} />);
    expect(key('PageDown')).toBe(false);
    expect(input().value).toBe('43');
  });

  it('Home sets the value to min, only when min is set', () => {
    render(<NumberInputFixture defaultValue={5} min={2} />);
    expect(key('Home')).toBe(false);
    expect(input().value).toBe('2');
  });

  it('Home without a min does nothing and keeps the default action (the caret moves)', () => {
    render(<NumberInputFixture defaultValue={9} max={20} />);
    expect(key('Home')).toBe(true);
    expect(input().value).toBe('9');
  });

  it('End sets the value to max, only when max is set', () => {
    render(<NumberInputFixture defaultValue={5} max={30} />);
    expect(key('End')).toBe(false);
    expect(input().value).toBe('30');
  });

  it('End without a max does nothing and keeps the default action', () => {
    render(<NumberInputFixture defaultValue={9} min={0} />);
    expect(key('End')).toBe(true);
    expect(input().value).toBe('9');
  });

  it('Enter commits the typed text and does not cancel the browser default (implicit submission)', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture onValueChange={onValueChange} />);
    act(() => input().focus());
    fireEvent.change(input(), { target: { value: '15' } });
    expect(key('Enter')).toBe(true);
    expect(onValueChange).toHaveBeenCalledWith(15);
    expect(input().value).toBe('15');
  });

  it('Enter submits the form with the committed canonical value (not the stale one)', async () => {
    const user = userEvent.setup();
    const submitted: Array<string | null> = [];
    render(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submitted.push(new FormData(event.currentTarget).get('qty') as string | null);
        }}
      >
        <NumberInputFixture name="qty" defaultValue={1} />
        <button type="submit">Go</button>
      </form>,
    );
    await user.click(input());
    await user.keyboard('{Control>}a{/Control}');
    await user.keyboard('42{Enter}');
    expect(submitted).toEqual(['42']);
  });

  it('Tab commits the typed text on blur and moves focus on (native)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <>
        <NumberInputFixture onValueChange={onValueChange} withSteppers={false} />
        <button>Next</button>
      </>,
    );
    await user.click(input());
    await user.keyboard('8');
    await user.tab();
    expect(onValueChange).toHaveBeenCalledWith(8);
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
  });

  it('Tab does not stop on the steppers (tabIndex -1)', async () => {
    const user = userEvent.setup();
    render(
      <>
        <NumberInputFixture />
        <button>Next</button>
      </>,
    );
    await user.click(input());
    await user.tab();
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
  });
});

describe('NumberInput.Input keyboard: details', () => {
  it('steps from the typed text, not the stale value', () => {
    render(<NumberInputFixture defaultValue={5} />);
    act(() => input().focus());
    fireEvent.change(input(), { target: { value: '20' } });
    key('ArrowUp');
    expect(input().value).toBe('21');
  });

  it('steps from an unparseable draft as if it were the last value', () => {
    render(<NumberInputFixture defaultValue={5} />);
    act(() => input().focus());
    fireEvent.change(input(), { target: { value: '1-2' } });
    key('ArrowUp');
    expect(input().value).toBe('6');
  });

  it('steps from an empty field: from 0, clamped to the range', () => {
    const { rerender } = render(<NumberInputFixture />);
    key('ArrowUp');
    expect(input().value).toBe('1');
    rerender(<NumberInputFixture key="b" min={5} />);
    key('ArrowDown');
    expect(input().value).toBe('5');
  });

  it('clamps at the bounds and does not call onValueChange when nothing changes', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture defaultValue={10} max={10} onValueChange={onValueChange} />);
    key('ArrowUp');
    key('PageUp');
    key('End');
    expect(input().value).toBe('10');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('a step does not accumulate float noise (0.1 + 0.2)', () => {
    render(<NumberInputFixture defaultValue={0.1} step={0.1} />);
    key('ArrowUp');
    key('ArrowUp');
    expect(input()).toHaveAttribute('aria-valuenow', '0.3');
    expect(input().value).toBe('0.3');
  });

  it('arrows are identical in RTL: ArrowUp adds and ArrowDown subtracts, and Left and Right do nothing', () => {
    render(
      <div dir="rtl">
        <NumberInputFixture defaultValue={5} />
      </div>,
    );
    key('ArrowUp');
    expect(input().value).toBe('6');
    key('ArrowDown');
    key('ArrowDown');
    expect(input().value).toBe('4');
    expect(key('ArrowLeft')).toBe(true);
    expect(key('ArrowRight')).toBe(true);
    expect(input().value).toBe('4');
  });

  it('there is no mouse wheel handling: a wheel event changes nothing and is not cancelled', () => {
    render(<NumberInputFixture defaultValue={5} />);
    act(() => input().focus());
    const proceeded = fireEvent.wheel(input(), { deltaY: -100 });
    expect(proceeded).toBe(true);
    expect(input().value).toBe('5');
  });

  it('a key with a modifier is left to the browser (Control+ArrowUp, Shift+Home, Alt+ArrowDown)', () => {
    render(<NumberInputFixture defaultValue={5} min={0} />);
    expect(key('ArrowUp', { ctrlKey: true })).toBe(true);
    expect(key('Home', { shiftKey: true })).toBe(true);
    expect(key('ArrowDown', { altKey: true })).toBe(true);
    expect(key('ArrowDown', { metaKey: true })).toBe(true);
    expect(input().value).toBe('5');
  });

  it('Enter with a modifier still commits (Shift+Enter submits natively)', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture onValueChange={onValueChange} />);
    act(() => input().focus());
    fireEvent.change(input(), { target: { value: '3' } });
    key('Enter', { shiftKey: true });
    expect(onValueChange).toHaveBeenCalledWith(3);
  });

  it('other keys are not touched', () => {
    render(<NumberInputFixture defaultValue={5} />);
    expect(key('a')).toBe(true);
    expect(key('Escape')).toBe(true);
    expect(input().value).toBe('5');
  });

  it('a consumer onKeyDown runs first and can cancel the component handling', () => {
    render(
      <NumberInputFixture
        defaultValue={5}
        inputProps={{ onKeyDown: (event) => event.preventDefault() }}
      />,
    );
    key('ArrowUp');
    expect(input().value).toBe('5');
  });

  it('keys do nothing while read-only or disabled', () => {
    const { rerender } = render(<NumberInputFixture defaultValue={5} min={0} max={9} readOnly />);
    for (const name of ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End']) key(name);
    expect(input().value).toBe('5');
    rerender(<NumberInputFixture defaultValue={5} min={0} max={9} disabled />);
    fireEvent.keyDown(input(), { key: 'ArrowUp' });
    expect(input().value).toBe('5');
  });

  it('Home and End keep the default action while read-only (the caret still moves)', () => {
    render(<NumberInputFixture defaultValue={5} min={0} max={9} readOnly />);
    expect(key('Home')).toBe(true);
    expect(key('End')).toBe(true);
  });
});

describe('NumberInput.Input: IME composition', () => {
  const start = () => fireEvent.compositionStart(input());
  const end = () => fireEvent.compositionEnd(input());

  it('Enter during a composition parses nothing; after compositionend it commits', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture onValueChange={onValueChange} />);
    act(() => input().focus());
    start();
    fireEvent.change(input(), { target: { value: '12' } });
    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(onValueChange).not.toHaveBeenCalled();
    end();
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(onValueChange).toHaveBeenCalledWith(12);
  });

  it('a keydown flagged isComposing or with keyCode 229 parses nothing even without compositionstart', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture onValueChange={onValueChange} />);
    act(() => input().focus());
    fireEvent.change(input(), { target: { value: '12' } });
    fireEvent.keyDown(input(), { key: 'Enter', isComposing: true });
    fireEvent.keyDown(input(), { key: 'Enter', keyCode: 229 });
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('arrows do not step during a composition', () => {
    render(<NumberInputFixture defaultValue={5} />);
    act(() => input().focus());
    start();
    fireEvent.keyDown(input(), { key: 'ArrowUp' });
    expect(input().value).toBe('5');
    end();
    fireEvent.keyDown(input(), { key: 'ArrowUp' });
    expect(input().value).toBe('6');
  });

  it('a blur during a composition is held until compositionend, then commits', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture onValueChange={onValueChange} />);
    act(() => input().focus());
    start();
    fireEvent.change(input(), { target: { value: '31' } });
    act(() => input().blur());
    expect(onValueChange).not.toHaveBeenCalled();
    end();
    expect(onValueChange).toHaveBeenCalledWith(31);
    expect(input().value).toBe('31');
  });

  it('the consumer composition handlers still run', () => {
    const onCompositionStart = vi.fn();
    const onCompositionEnd = vi.fn();
    render(<NumberInputFixture inputProps={{ onCompositionStart, onCompositionEnd }} />);
    start();
    end();
    expect(onCompositionStart).toHaveBeenCalledTimes(1);
    expect(onCompositionEnd).toHaveBeenCalledTimes(1);
  });
});
