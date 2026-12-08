import { act, fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import { StrictMode, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { NumberInputFixture } from './numberInputTestUtils';
import { NumberInputInput, NumberInputRoot, useNumberInputContext } from './NumberInput';

/*
 * CP-F3 fix pass for the number input: TE-3 (tie rounding), TE-4 (blocked draft
 * path), SEC-2 (value normalisation), SEC-5 (invalid format options), CR-6
 * (aria-valuetext follows the committed value), CR-11 (no needless rerender) and
 * S-2 (post-hydration write). warnOnce keeps one process-wide set per file, so
 * each warning key is asserted in exactly one test below.
 */

const input = () => screen.getByTestId('input') as HTMLInputElement;
const hiddenOf = (container: HTMLElement) =>
  container.querySelector('input[type="hidden"]') as HTMLInputElement;

let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});
const messages = () => warn.mock.calls.map((call) => String(call[0]));

function commit(text: string) {
  if (document.activeElement !== input()) act(() => input().focus());
  fireEvent.change(input(), { target: { value: text } });
  act(() => input().blur());
}

describe('TE-3: a typed tie rounds as written', () => {
  it('"1.005" with step 0.01 is 1.01, as snapToStep and the Slider give', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture step={0.01} onValueChange={onValueChange} />);
    commit('1.005');
    expect(onValueChange).toHaveBeenLastCalledWith(1.01);
    expect(input().value).toBe('1.01');
  });

  it('other ties and non-ties', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture step={0.01} onValueChange={onValueChange} />);
    commit('2.675');
    expect(onValueChange).toHaveBeenLastCalledWith(2.68);
    commit('1.004');
    expect(onValueChange).toHaveBeenLastCalledWith(1);
    commit('8.345');
    expect(onValueChange).toHaveBeenLastCalledWith(8.35);
  });

  it('a whole-number step rounds a typed half up and keeps -0 out', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture onValueChange={onValueChange} />);
    commit('2.5');
    expect(onValueChange).toHaveBeenLastCalledWith(3);
    commit('-0.4');
    expect(onValueChange).toHaveBeenLastCalledWith(0);
    expect(Object.is(Number(input().getAttribute('aria-valuenow')), -0)).toBe(false);
  });
});

describe('TE-4: a change event never starts a draft that can commit while blocked', () => {
  it('read-only: a change event then a blur changes nothing and shows the value', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture readOnly defaultValue={5} onValueChange={onValueChange} />);
    act(() => input().focus());
    fireEvent.change(input(), { target: { value: '77' } });
    expect(input().value).toBe('5');
    act(() => input().blur());
    expect(onValueChange).not.toHaveBeenCalled();
    expect(input().value).toBe('5');
  });

  it('read-only: a change event then Enter changes nothing', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture readOnly defaultValue={5} onValueChange={onValueChange} />);
    fireEvent.change(input(), { target: { value: '77' } });
    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(onValueChange).not.toHaveBeenCalled();
    expect(input().value).toBe('5');
  });

  it('disabled: a change event then a blur changes nothing', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture disabled defaultValue={5} onValueChange={onValueChange} />);
    fireEvent.change(input(), { target: { value: '77' } });
    fireEvent.blur(input());
    expect(onValueChange).not.toHaveBeenCalled();
    expect(input().value).toBe('5');
  });

  it('a draft typed before read-only became true is dropped, not committed', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<NumberInputFixture defaultValue={5} onValueChange={onValueChange} />);
    act(() => input().focus());
    fireEvent.change(input(), { target: { value: '88' } });
    expect(input().value).toBe('88');
    rerender(<NumberInputFixture defaultValue={5} readOnly onValueChange={onValueChange} />);
    expect(input().value).toBe('5');
    fireEvent.blur(input());
    expect(onValueChange).not.toHaveBeenCalled();
    expect(input().value).toBe('5');
  });

  it('the consumer onChange still sees the event while blocked', () => {
    const onChange = vi.fn();
    render(<NumberInputFixture readOnly defaultValue={5} inputProps={{ onChange }} />);
    fireEvent.change(input(), { target: { value: '9' } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('not blocked: typing and blur still commit', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture defaultValue={5} onValueChange={onValueChange} />);
    commit('12');
    expect(onValueChange).toHaveBeenCalledWith(12);
  });
});

describe('SEC-2: value and defaultValue are normalised', () => {
  it('a controlled NaN, Infinity or -Infinity is an empty field, with one development warning', () => {
    for (const value of [Number.NaN, Infinity, -Infinity]) {
      const { container, unmount } = render(
        <NumberInputFixture name="n" value={value} onValueChange={() => {}} />,
      );
      expect(input().value).toBe('');
      expect(input()).not.toHaveAttribute('aria-valuenow');
      expect(hiddenOf(container).value).toBe('');
      unmount();
    }
    expect(messages().filter((m) => m.includes('NumberInput `value` is not a finite number'))).toHaveLength(1);
  });

  it('a non-finite defaultValue is an empty field and a form reset returns to it', () => {
    const { container } = render(
      <form>
        <NumberInputFixture name="n" defaultValue={Infinity} />
      </form>,
    );
    expect(input().value).toBe('');
    expect(hiddenOf(container).value).toBe('');
    act(() => input().focus());
    fireEvent.change(input(), { target: { value: '4' } });
    act(() => input().blur());
    expect(hiddenOf(container).value).toBe('4');
    act(() => (container.querySelector('form') as HTMLFormElement).reset());
    expect(hiddenOf(container).value).toBe('');
  });

  it('a controlled value above max shows and submits max; the parent is not called', () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <NumberInputFixture name="n" value={150} max={100} onValueChange={onValueChange} />,
    );
    expect(input().value).toBe('100');
    expect(input()).toHaveAttribute('aria-valuenow', '100');
    expect(hiddenOf(container).value).toBe('100');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(messages().filter((m) => m.includes('NumberInput `value` is outside `min` and `max`'))).toHaveLength(1);
  });

  it('a controlled value below min shows min; min above max lets max win', () => {
    const { container, rerender } = render(
      <NumberInputFixture name="n" value={-5} min={0} onValueChange={() => {}} />,
    );
    expect(input().value).toBe('0');
    expect(hiddenOf(container).value).toBe('0');
    rerender(<NumberInputFixture name="n" value={7} min={10} max={5} onValueChange={() => {}} />);
    expect(input().value).toBe('5');
  });

  it('a defaultValue outside the range is clamped, and a form reset returns to the clamped value', () => {
    const { container } = render(
      <form>
        <NumberInputFixture name="n" defaultValue={500} max={100} />
      </form>,
    );
    expect(input().value).toBe('100');
    expect(hiddenOf(container).value).toBe('100');
    commit('7');
    expect(hiddenOf(container).value).toBe('7');
    act(() => (container.querySelector('form') as HTMLFormElement).reset());
    expect(hiddenOf(container).value).toBe('100');
    expect(input().value).toBe('100');
  });

  it('a value inside the range is left alone, fraction digits included', () => {
    render(<NumberInputFixture value={1.23456} step={0.01} onValueChange={() => {}} />);
    expect(input()).toHaveAttribute('aria-valuenow', '1.23456');
  });

  it('a clamped controlled value is not reported as a change when the user commits it unchanged', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture value={150} max={100} onValueChange={onValueChange} />);
    commit('100');
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('SEC-5: invalid format options fall back and warn', () => {
  it('a currency that is not a code does not crash render: plain decimal text, one warning', () => {
    render(
      <NumberInputFixture
        defaultValue={1234.5}
        step={0.1}
        formatOptions={{ style: 'currency', currency: 'zz' }}
      />,
    );
    expect(input().value).toBe('1,234.5');
    expect(messages().filter((m) => m.includes('`formatOptions` are not valid'))).toHaveLength(1);
  });

  it('typing still commits with the fallback options', () => {
    const onValueChange = vi.fn();
    render(
      <NumberInputFixture
        step={0.1}
        onValueChange={onValueChange}
        formatOptions={{ minimumFractionDigits: 99 }}
      />,
    );
    commit('12.5');
    expect(onValueChange).toHaveBeenLastCalledWith(12.5);
  });
});

describe('CR-6: aria-valuetext is the formatted committed value', () => {
  it('stays on the committed value while the user types, and follows the commit', () => {
    render(<NumberInputFixture defaultValue={1234.5} step={0.5} />);
    expect(input()).toHaveAttribute('aria-valuetext', '1,234.5');
    act(() => input().focus());
    fireEvent.change(input(), { target: { value: '99' } });
    expect(input().value).toBe('99');
    expect(input()).toHaveAttribute('aria-valuetext', '1,234.5');
    expect(input()).toHaveAttribute('aria-valuenow', '1234.5');
    act(() => input().blur());
    expect(input()).toHaveAttribute('aria-valuetext', '99');
  });

  it('is absent while the field is empty, even with a draft', () => {
    render(<NumberInputFixture />);
    act(() => input().focus());
    fireEvent.change(input(), { target: { value: '5' } });
    expect(input()).not.toHaveAttribute('aria-valuetext');
  });
});

describe('CR-11: no needless rerender', () => {
  function Counter({ counts }: { counts: { n: number } }) {
    useNumberInputContext('Counter');
    counts.n += 1;
    return null;
  }

  it('an uncontrolled step that changes nothing (at max) renders nothing more', () => {
    const counts = { n: 0 };
    render(
      <NumberInputRoot defaultValue={5} max={5}>
        <NumberInputInput data-testid="input" aria-label="Q" />
        <Counter counts={counts} />
      </NumberInputRoot>,
    );
    const before = counts.n;
    fireEvent.keyDown(input(), { key: 'ArrowUp' });
    fireEvent.keyDown(input(), { key: 'End' });
    expect(counts.n).toBe(before);
  });

  it('a step that changes the value renders once', () => {
    const counts = { n: 0 };
    render(
      <NumberInputRoot defaultValue={5}>
        <NumberInputInput data-testid="input" aria-label="Q" />
        <Counter counts={counts} />
      </NumberInputRoot>,
    );
    const before = counts.n;
    fireEvent.keyDown(input(), { key: 'ArrowUp' });
    expect(input().value).toBe('6');
    expect(counts.n - before).toBe(1);
  });

  it('a controlled parent that refuses the change still snaps the text back', () => {
    const counts = { n: 0 };
    render(
      <NumberInputRoot value={5} onValueChange={() => {}}>
        <NumberInputInput data-testid="input" aria-label="Q" />
        <Counter counts={counts} />
      </NumberInputRoot>,
    );
    act(() => input().focus());
    fireEvent.change(input(), { target: { value: '9' } });
    const before = counts.n;
    act(() => input().blur());
    expect(input().value).toBe('5');
    expect(counts.n).toBeGreaterThan(before);
  });

  it('a controlled parent that accepts the change follows', () => {
    function Parent() {
      const [value, setValue] = useState<number | null>(5);
      return (
        <NumberInputRoot value={value} onValueChange={setValue}>
          <NumberInputInput data-testid="input" aria-label="Q" />
        </NumberInputRoot>
      );
    }
    render(
      <StrictMode>
        <Parent />
      </StrictMode>,
    );
    fireEvent.keyDown(input(), { key: 'ArrowUp' });
    expect(input().value).toBe('6');
  });
});

describe('S-2: the post-hydration write never overwrites a value typed before hydration', () => {
  it('keeps what the user typed while the page was still hydrating', async () => {
    const app = <NumberInputFixture defaultValue={1234.5} step={0.1} />;
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(app);
    const element = container.querySelector('input[role="spinbutton"]') as HTMLInputElement;
    element.value = '999';
    await act(async () => {
      hydrateRoot(container, app);
    });
    expect(element.value).toBe('999');
    container.remove();
  });
});
