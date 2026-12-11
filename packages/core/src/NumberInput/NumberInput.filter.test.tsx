import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { filterNumberText, getNumberSymbols } from '../number/number';
import { NumberInputFixture } from './numberInputTestUtils';

const input = () => screen.getByTestId('input') as HTMLInputElement;

/*
 * Typing, pasting and dropping keep only characters a number can hold for the
 * Root's locale and format. Separators are allowed in either style ("." and ","
 * both), because which one is the decimal is for the commit to decide; the
 * filter never changes what a commit does.
 */
describe('NumberInput.Input filters the text to number characters', () => {
  it('drops letters as they are typed, one key at a time', async () => {
    const user = userEvent.setup();
    render(<NumberInputFixture />);
    await user.type(input(), '1a2b.3c');
    expect(input().value).toBe('12.3');
  });

  it('pasting "12abc" gives "12"', async () => {
    const user = userEvent.setup();
    render(<NumberInputFixture />);
    await user.click(input());
    await user.paste('12abc');
    expect(input().value).toBe('12');
  });

  it('a change that filters to the text already shown does not change the field or start a draft', async () => {
    const user = userEvent.setup();
    render(<NumberInputFixture defaultValue={1234.5} />);
    expect(input().value).toBe('1,234.5');
    await user.type(input(), 'x');
    expect(input().value).toBe('1,234.5');
    // No draft: a step still works from the committed value and is formatted.
    await user.keyboard('{ArrowUp}');
    expect(input().value).toBe('1,236');
  });

  it('a dropped character starts no draft: a lossy display (compact "1.2K" for 1234) is not committed back as 1200', async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(
      <NumberInputFixture
        defaultValue={1234}
        formatOptions={{ notation: 'compact', maximumFractionDigits: 1 }}
        onValueChange={onValueChange}
      />,
    );
    expect(input().value).toBe('1.2K');
    await user.type(input(), 'x');
    act(() => input().blur());
    expect(onValueChange).not.toHaveBeenCalled();
    expect(input()).toHaveAttribute('aria-valuenow', '1234');
  });

  it('never keeps e or E: scientific notation is not read', async () => {
    const user = userEvent.setup();
    render(<NumberInputFixture />);
    await user.type(input(), '1E5e');
    expect(input().value).toBe('15');
  });

  it('keeps the minus (ASCII, U+2212) and plus, and whitespace including NBSP', () => {
    render(<NumberInputFixture />);
    for (const text of ['-5', '−5', '+5', '1 2', '1 2', '1 2']) {
      fireEvent.change(input(), { target: { value: text } });
      expect(input().value).toBe(text);
    }
  });

  it('keeps full-width digits, which the parser reads', () => {
    render(<NumberInputFixture />);
    act(() => input().focus());
    fireEvent.change(input(), { target: { value: '１２' } });
    expect(input().value).toBe('１２');
    act(() => input().blur());
    expect(input().value).toBe('12');
  });

  it('de-DE keeps both separators ("1.234,5" and "1,234.5"): the filter allows them and the commit decides', () => {
    render(<NumberInputFixture locale="de-DE" step={0.1} />);
    act(() => input().focus());
    fireEvent.change(input(), { target: { value: '1.234,5' } });
    expect(input().value).toBe('1.234,5');
    fireEvent.change(input(), { target: { value: '1,234.5' } });
    expect(input().value).toBe('1,234.5');
    fireEvent.change(input(), { target: { value: '1.234,5x' } });
    expect(input().value).toBe('1.234,5');
    act(() => input().blur());
    expect(input().value).toBe('1.234,5');
  });

  it('ar-EG keeps Arabic-Indic digits and ASCII digits, and drops Latin letters', () => {
    render(<NumberInputFixture locale="ar-EG" />);
    fireEvent.change(input(), { target: { value: '١٢٣abc4' } });
    expect(input().value).toBe('١1234'.replace('١', '١').replace('1234', '٢٣' + '4'));
  });

  it('percent style keeps "%" and other styles drop it', () => {
    const { unmount } = render(
      <NumberInputFixture formatOptions={{ style: 'percent' }} step={0.01} />,
    );
    fireEvent.change(input(), { target: { value: '50%' } });
    expect(input().value).toBe('50%');
    unmount();
    render(<NumberInputFixture />);
    fireEvent.change(input(), { target: { value: '50%' } });
    expect(input().value).toBe('50');
  });

  it('a currency affix is kept (USD "$5.00") and its letters are not: only the affix characters', () => {
    render(<NumberInputFixture formatOptions={{ style: 'currency', currency: 'USD' }} />);
    fireEvent.change(input(), { target: { value: '$1,234.50xyz' } });
    expect(input().value).toBe('$1,234.50');
  });

  it('a unit affix is kept ("5 km/h" for kilometer-per-hour with a long unit)', () => {
    render(
      <NumberInputFixture formatOptions={{ style: 'unit', unit: 'kilometer-per-hour', unitDisplay: 'short' }} />,
    );
    fireEvent.change(input(), { target: { value: '5 km/h!' } });
    expect(input().value).toBe('5 km/h');
  });

  it('accounting keeps parentheses and other styles drop them', () => {
    const { unmount } = render(
      <NumberInputFixture formatOptions={{ style: 'currency', currency: 'USD', currencySign: 'accounting' }} />,
    );
    fireEvent.change(input(), { target: { value: '($7.00)' } });
    expect(input().value).toBe('($7.00)');
    unmount();
    render(<NumberInputFixture />);
    fireEvent.change(input(), { target: { value: '(7)' } });
    expect(input().value).toBe('7');
  });

  it('a compact suffix is kept ("1.5K") and a letter that is not part of one is not', () => {
    render(<NumberInputFixture formatOptions={{ notation: 'compact' }} />);
    fireEvent.change(input(), { target: { value: '1.5Kz' } });
    expect(input().value).toBe('1.5K');
  });

  it('the filter changes no commit rule: "1-2" is kept while typing and reverts on blur', () => {
    render(<NumberInputFixture defaultValue={4} />);
    act(() => input().focus());
    fireEvent.change(input(), { target: { value: '1-2' } });
    expect(input().value).toBe('1-2');
    act(() => input().blur());
    expect(input().value).toBe('4');
  });

  it('read-only and disabled inputs start no draft', () => {
    const { rerender } = render(<NumberInputFixture readOnly defaultValue={3} />);
    fireEvent.change(input(), { target: { value: '9a' } });
    expect(input().value).toBe('3');
    rerender(<NumberInputFixture disabled defaultValue={3} />);
    fireEvent.change(input(), { target: { value: '9a' } });
    expect(input().value).toBe('3');
  });

  it('keeps an IME composition untouched and filters when it ends', () => {
    render(<NumberInputFixture />);
    act(() => input().focus());
    fireEvent.compositionStart(input());
    fireEvent.change(input(), { target: { value: 'ab1' } });
    expect(input().value).toBe('ab1');
    fireEvent.compositionEnd(input());
    expect(input().value).toBe('1');
    act(() => input().blur());
    expect(input().value).toBe('1');
  });

  it('keeps the caret where the person was typing after characters are dropped', async () => {
    const user = userEvent.setup();
    render(<NumberInputFixture />);
    await user.type(input(), '1234');
    input().setSelectionRange(2, 2);
    await user.keyboard('x');
    expect(input().value).toBe('1234');
    expect(input().selectionStart).toBe(2);
    expect(input().selectionEnd).toBe(2);
    // A paste of mixed text in the middle leaves the caret after the kept characters.
    await user.paste('a9b8');
    expect(input().value).toBe('129834');
    expect(input().selectionStart).toBe(4);
  });

  it('a controlled value filters typed text and reports only the committed number', async () => {
    const onValueChange = vi.fn();
    function Controlled() {
      const [value, setValue] = useState<number | null>(5);
      return (
        <NumberInputFixture
          value={value}
          onValueChange={(next) => {
            onValueChange(next);
            setValue(next);
          }}
        />
      );
    }
    const user = userEvent.setup();
    render(<Controlled />);
    await user.clear(input());
    await user.type(input(), '4a2');
    expect(input().value).toBe('42');
    expect(onValueChange).not.toHaveBeenCalled();
    act(() => input().blur());
    expect(onValueChange).toHaveBeenLastCalledWith(42);
  });

  it('a form reset drops a filtered draft and restores the default', () => {
    render(
      <form data-testid="form">
        <NumberInputFixture name="n" defaultValue={5} />
      </form>,
    );
    fireEvent.change(input(), { target: { value: '9q' } });
    expect(input().value).toBe('9');
    act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
    expect(input().value).toBe('5');
  });

  it('filters the same way in a right-to-left context', async () => {
    const user = userEvent.setup();
    render(
      <div dir="rtl">
        <NumberInputFixture locale="ar-EG" />
      </div>,
    );
    await user.type(input(), '١a٢');
    expect(input().value).toBe('١٢');
  });
});

describe('filterNumberText (the pure function)', () => {
  const en = getNumberSymbols('en-US');
  it('keeps the characters of the symbols and drops the rest, in order', () => {
    expect(filterNumberText('a1,2.3b-', en)).toBe('1,2.3-');
    expect(filterNumberText('', en)).toBe('');
    expect(filterNumberText('abc', en)).toBe('');
  });

  it('is linear in the length of the text', () => {
    const long = 'a1'.repeat(200_000);
    const start = performance.now();
    expect(filterNumberText(long, en)).toHaveLength(200_000);
    expect(performance.now() - start).toBeLessThan(2000);
  });
});
