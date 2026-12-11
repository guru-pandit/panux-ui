import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';
import { requestFormReset } from 'react-dom';
import { describe, expect, it, vi } from 'vitest';
import { silenceConsoleError, tick } from '../Checkbox/toggleTestUtils';
import {
  NumberInput,
  NumberInputDecrement,
  NumberInputIncrement,
  NumberInputInput,
  NumberInputRoot,
  useNumberInputContext,
} from './NumberInput';
import { NumberInputFixture } from './numberInputTestUtils';

const input = () => screen.getByTestId('input') as HTMLInputElement;
const hidden = (container: HTMLElement) =>
  container.querySelector('input[type="hidden"]') as HTMLInputElement | null;

function type(text: string) {
  // A real user focuses the field first; blur() on an unfocused element does nothing.
  if (document.activeElement !== input()) act(() => input().focus());
  fireEvent.change(input(), { target: { value: text } });
}
function blur() {
  act(() => input().blur());
}

describe('NumberInput: the visible input and its attributes', () => {
  it('renders a text input with role=spinbutton and the documented attributes', () => {
    render(<NumberInputFixture />);
    expect(input().type).toBe('text');
    expect(input()).toHaveAttribute('role', 'spinbutton');
    expect(screen.getByRole('spinbutton', { name: 'Quantity' })).toBe(input());
    expect(input()).toHaveAttribute('autocomplete', 'off');
    expect(input()).toHaveAttribute('autocorrect', 'off');
    expect(input()).toHaveAttribute('spellcheck', 'false');
    expect(input()).not.toHaveAttribute('name');
  });

  it('is empty by default: no aria-valuenow and no aria-valuetext', () => {
    render(<NumberInputFixture />);
    expect(input().value).toBe('');
    expect(input()).not.toHaveAttribute('aria-valuenow');
    expect(input()).not.toHaveAttribute('aria-valuetext');
    expect(input()).not.toHaveAttribute('aria-valuemin');
    expect(input()).not.toHaveAttribute('aria-valuemax');
  });

  it('carries aria-valuenow, aria-valuemin, aria-valuemax and the formatted aria-valuetext', () => {
    render(<NumberInputFixture defaultValue={1234.5} min={0} max={5000} />);
    expect(input().value).toBe('1,234.5');
    expect(input()).toHaveAttribute('aria-valuenow', '1234.5');
    expect(input()).toHaveAttribute('aria-valuemin', '0');
    expect(input()).toHaveAttribute('aria-valuemax', '5000');
    expect(input()).toHaveAttribute('aria-valuetext', '1,234.5');
  });

  it('omits aria-valuemin and aria-valuemax when not set, and writes 0 as a real value', () => {
    render(<NumberInputFixture defaultValue={0} />);
    expect(input()).toHaveAttribute('aria-valuenow', '0');
    expect(input()).not.toHaveAttribute('aria-valuemin');
    expect(input()).not.toHaveAttribute('aria-valuemax');
  });

  it('inputMode is decimal by default and numeric for an integer step with min of zero or more', () => {
    const { rerender } = render(<NumberInputFixture />);
    expect(input()).toHaveAttribute('inputmode', 'decimal');
    rerender(<NumberInputFixture min={0} />);
    expect(input()).toHaveAttribute('inputmode', 'numeric');
    rerender(<NumberInputFixture min={-5} />);
    expect(input()).toHaveAttribute('inputmode', 'decimal');
    rerender(<NumberInputFixture min={0} step={0.5} />);
    expect(input()).toHaveAttribute('inputmode', 'decimal');
    rerender(<NumberInputFixture />);
    expect(input()).toHaveAttribute('inputmode', 'decimal');
  });

  it('a consumer inputMode wins', () => {
    render(<NumberInputFixture min={0} inputProps={{ inputMode: 'tel' }} />);
    expect(input()).toHaveAttribute('inputmode', 'tel');
  });

  it('forwards the ref and spreads DOM props on the root and the input', () => {
    const rootRef = createRef<HTMLDivElement>();
    const inputRef = createRef<HTMLInputElement>();
    render(
      <NumberInputRoot ref={rootRef} data-testid="root" className="r" title="root">
        <NumberInputInput ref={inputRef} aria-label="Q" className="i" data-x="1" placeholder="Qty" />
      </NumberInputRoot>,
    );
    expect(rootRef.current).toBe(screen.getByTestId('root'));
    expect(rootRef.current).toHaveClass('r');
    expect(rootRef.current).toHaveAttribute('title', 'root');
    expect(inputRef.current).toBe(screen.getByRole('spinbutton'));
    expect(inputRef.current).toHaveClass('i');
    expect(inputRef.current).toHaveAttribute('data-x', '1');
    expect(inputRef.current).toHaveAttribute('placeholder', 'Qty');
  });

  it('merges a callback ref on the input with the internal one', () => {
    const seen: Array<HTMLInputElement | null> = [];
    render(
      <NumberInputRoot>
        <NumberInputInput aria-label="Q" ref={(node) => void seen.push(node)} />
      </NumberInputRoot>,
    );
    expect(seen[0]).toBe(screen.getByRole('spinbutton'));
  });

  it('asChild on the root renders the child element', () => {
    render(
      <NumberInputRoot asChild>
        <section data-testid="root">
          <NumberInputInput aria-label="Q" />
        </section>
      </NumberInputRoot>,
    );
    expect(screen.getByTestId('root').tagName).toBe('SECTION');
  });

  it('asChild on the input renders the child input with the component props', () => {
    render(
      <NumberInputRoot defaultValue={4}>
        <NumberInputInput asChild aria-label="Q">
          <input data-testid="custom" className="mine" />
        </NumberInputInput>
      </NumberInputRoot>,
    );
    const custom = screen.getByTestId('custom') as HTMLInputElement;
    expect(custom).toHaveClass('mine');
    expect(custom).toHaveAttribute('role', 'spinbutton');
    expect(custom.value).toBe('4');
  });

  it('exposes the namespace object', () => {
    expect(Object.keys(NumberInput)).toEqual(['Root', 'Input', 'Increment', 'Decrement']);
    expect(NumberInput.Root).toBe(NumberInputRoot);
    expect(NumberInput.Increment).toBe(NumberInputIncrement);
    expect(NumberInput.Decrement).toBe(NumberInputDecrement);
  });
});

describe('NumberInput: parts outside a Root throw the context invariant', () => {
  it.each([
    ['NumberInput.Input', <NumberInputInput key="i" />],
    ['NumberInput.Increment', <NumberInputIncrement key="a" />],
    ['NumberInput.Decrement', <NumberInputDecrement key="d" />],
  ])('%s', (name, element) => {
    silenceConsoleError(() => {
      expect(() => render(element)).toThrow(`${name} must be rendered inside NumberInput.Root`);
    });
  });

  it('useNumberInputContext throws outside a Root and reads the state inside one', () => {
    function Probe() {
      const state = useNumberInputContext('Probe');
      return <output data-testid="probe">{`${state.value}|${state.text}|${state.step}|${state.largeStep}`}</output>;
    }
    silenceConsoleError(() => {
      expect(() => render(<Probe />)).toThrow('Probe must be rendered inside NumberInput.Root');
    });
    render(
      <NumberInputRoot defaultValue={7} step={2}>
        <Probe />
      </NumberInputRoot>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('7|7|2|20');
  });
});

describe('NumberInput: the value (controlled and uncontrolled)', () => {
  it('uncontrolled: starts at defaultValue (default null) and onValueChange gets a number on each commit', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture defaultValue={3} onValueChange={onValueChange} />);
    expect(input().value).toBe('3');
    type('12');
    blur();
    expect(onValueChange).toHaveBeenCalledWith(12);
    expect(input().value).toBe('12');
  });

  it('controlled: the displayed value follows the prop, and a parent that ignores the change keeps it', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<NumberInputFixture value={5} onValueChange={onValueChange} />);
    type('9');
    blur();
    expect(onValueChange).toHaveBeenCalledWith(9);
    expect(input().value).toBe('5');
    rerender(<NumberInputFixture value={8} onValueChange={onValueChange} />);
    expect(input().value).toBe('8');
  });

  it('controlled with null is a controlled empty field', () => {
    function Harness() {
      const [value, setValue] = useState<number | null>(null);
      return <NumberInputFixture value={value} onValueChange={setValue} />;
    }
    render(<Harness />);
    expect(input().value).toBe('');
    type('4');
    blur();
    expect(input().value).toBe('4');
  });

  it('a controlled parent that ignores a change does not make the next step start from the refused value', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<NumberInputFixture value={5} onValueChange={onValueChange} />);
    await user.click(input());
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(onValueChange.mock.calls).toEqual([[6], [6]]);
  });

  it('does not call onValueChange when a commit leaves the value as it was', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture defaultValue={5} onValueChange={onValueChange} />);
    type('5');
    blur();
    type('5-5');
    blur();
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('NumberInput: the commit model', () => {
  it('free typing: nothing is committed or reformatted while typing', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture onValueChange={onValueChange} />);
    type('1');
    type('12');
    type('1234');
    expect(input().value).toBe('1234');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('commits on blur, parsing the locale text and formatting it back', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture step={0.1} onValueChange={onValueChange} />);
    type('1234.5');
    blur();
    expect(onValueChange).toHaveBeenCalledWith(1234.5);
    expect(input().value).toBe('1,234.5');
    expect(input()).toHaveAttribute('aria-valuenow', '1234.5');
  });

  it('unparseable text made of number characters reverts to the last valid value', () => {
    render(<NumberInputFixture defaultValue={7} />);
    type('1-2');
    expect(input().value).toBe('1-2');
    blur();
    expect(input().value).toBe('7');
    expect(input()).toHaveAttribute('aria-valuenow', '7');
  });

  it('letters never reach the field: they are dropped as they are typed, before any commit', () => {
    render(<NumberInputFixture defaultValue={7} />);
    type('7a');
    expect(input().value).toBe('7');
    type('seven');
    expect(input().value).toBe('');
    blur();
    expect(input().value).toBe('');
  });

  it('letters typed on an empty field leave it empty', () => {
    render(<NumberInputFixture />);
    type('abc');
    expect(input().value).toBe('');
    blur();
    expect(input().value).toBe('');
  });

  it('empty text commits null', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture defaultValue={7} onValueChange={onValueChange} />);
    type('');
    blur();
    expect(onValueChange).toHaveBeenCalledWith(null);
    expect(input().value).toBe('');
    expect(input()).not.toHaveAttribute('aria-valuenow');
  });

  it('whitespace-only text commits null', () => {
    render(<NumberInputFixture defaultValue={7} />);
    type('   ');
    blur();
    expect(input().value).toBe('');
  });

  it('clamps to max and to min on commit', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture min={0} max={10} onValueChange={onValueChange} />);
    type('99');
    blur();
    expect(input().value).toBe('10');
    type('-5');
    blur();
    expect(input().value).toBe('0');
    expect(onValueChange.mock.calls).toEqual([[10], [0]]);
  });

  it('rounds to the precision of step on commit', () => {
    render(<NumberInputFixture step={0.01} />);
    type('2.567');
    blur();
    expect(input().value).toBe('2.57');
    expect(input()).toHaveAttribute('aria-valuenow', '2.57');
  });

  it('an integer step rounds a typed decimal to an integer', () => {
    render(<NumberInputFixture />);
    type('2.6');
    blur();
    expect(input().value).toBe('3');
  });

  it('a step of 0.1 shows its precision and a finer typed value is rounded to it', () => {
    render(<NumberInputFixture step={0.1} />);
    type('0.34');
    blur();
    expect(input()).toHaveAttribute('aria-valuenow', '0.3');
  });

  it('a fine step is not hidden by the default three fraction digits of the formatter', () => {
    render(<NumberInputFixture step={0.0001} defaultValue={0.1234} />);
    expect(input().value).toBe('0.1234');
  });

  it('negative zero is zero', () => {
    render(<NumberInputFixture />);
    type('-0.2');
    blur();
    expect(input().value).toBe('0');
    expect(input()).toHaveAttribute('aria-valuenow', '0');
  });

  it('Enter commits the typed text', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture onValueChange={onValueChange} />);
    type('42');
    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(onValueChange).toHaveBeenCalledWith(42);
  });
});

describe('NumberInput: locale, digits and formatOptions', () => {
  it('formats and parses with the locale: German uses a comma decimal and a dot group', () => {
    const onValueChange = vi.fn();
    render(<NumberInputFixture locale="de-DE" step={0.1} defaultValue={1234.5} onValueChange={onValueChange} />);
    const expected = new Intl.NumberFormat('de-DE').format(1234.5);
    expect(input().value).toBe(expected);
    type(expected.replace('1', '2'));
    blur();
    expect(onValueChange).toHaveBeenCalledWith(2234.5);
  });

  it('the default locale is en-US, not the browser language', () => {
    const spy = vi.spyOn(navigator, 'language', 'get').mockReturnValue('de-DE');
    try {
      render(<NumberInputFixture defaultValue={1234.5} />);
      expect(input().value).toBe('1,234.5');
    } finally {
      spy.mockRestore();
    }
  });

  it('an unknown locale falls back instead of throwing', () => {
    render(<NumberInputFixture locale="xx-INVALID-LOCALE-@@" defaultValue={1.5} />);
    expect(input().value).toBe('1.5');
  });

  it('normalises full-width digits and the Unicode minus', () => {
    render(<NumberInputFixture />);
    type('１２３');
    blur();
    expect(input()).toHaveAttribute('aria-valuenow', '123');
    type('−5');
    blur();
    expect(input()).toHaveAttribute('aria-valuenow', '-5');
  });

  it('reads native-script digits of the locale (Arabic-Indic)', () => {
    const digits = new Intl.NumberFormat('ar-EG-u-nu-arab', { useGrouping: false });
    render(<NumberInputFixture locale="ar-EG-u-nu-arab" />);
    type(digits.format(345));
    blur();
    expect(input()).toHaveAttribute('aria-valuenow', '345');
  });

  it('formatOptions: percent writes and reads back a fraction', () => {
    render(<NumberInputFixture formatOptions={{ style: 'percent' }} step={0.01} defaultValue={0.5} />);
    expect(input().value).toBe('50%');
    type('25%');
    blur();
    expect(input()).toHaveAttribute('aria-valuenow', '0.25');
    expect(input().value).toBe('25%');
  });

  it('formatOptions: currency is written with the symbol and read back without it', () => {
    render(
      <NumberInputFixture
        formatOptions={{ style: 'currency', currency: 'USD' }}
        step={0.01}
        defaultValue={9.5}
      />,
    );
    expect(input().value).toBe('$9.50');
    type('$1,200.25');
    blur();
    expect(input()).toHaveAttribute('aria-valuenow', '1200.25');
  });

  it('an inline formatOptions object does not reformat the text on every render', () => {
    const { rerender } = render(<NumberInputFixture formatOptions={{ useGrouping: false }} defaultValue={1234} />);
    expect(input().value).toBe('1234');
    rerender(<NumberInputFixture formatOptions={{ useGrouping: false }} defaultValue={1234} />);
    expect(input().value).toBe('1234');
  });
});

describe('NumberInput: the hidden input and the form', () => {
  it('renders a hidden input with the name and the canonical value, and the visible input has no name', () => {
    const { container } = render(<NumberInputFixture name="qty" defaultValue={1234.5} />);
    expect(hidden(container)).toHaveAttribute('name', 'qty');
    expect(hidden(container)!.value).toBe('1234.5');
    expect(input()).not.toHaveAttribute('name');
  });

  it('the hidden input carries the canonical value, never the formatted text (de-DE, percent)', () => {
    const { container, rerender } = render(
      <NumberInputFixture name="qty" locale="de-DE" defaultValue={1234.5} />,
    );
    expect(input().value).not.toBe('1234.5');
    expect(hidden(container)!.value).toBe('1234.5');
    rerender(<NumberInputFixture name="qty" locale="de-DE" defaultValue={1234.5} />);
    const percent = render(
      <NumberInputFixture name="p" formatOptions={{ style: 'percent' }} step={0.01} defaultValue={0.25} />,
    );
    expect(hidden(percent.container)!.value).toBe('0.25');
  });

  it('is an empty string while the field is empty, and follows a commit', () => {
    const { container } = render(<NumberInputFixture name="qty" />);
    expect(hidden(container)!.value).toBe('');
    type('3');
    expect(hidden(container)!.value).toBe('');
    blur();
    expect(hidden(container)!.value).toBe('3');
  });

  it('is not rendered without a name', () => {
    const { container } = render(<NumberInputFixture defaultValue={3} />);
    expect(hidden(container)).toBeNull();
  });

  it('is disabled with the input, and submits with the form otherwise', () => {
    const { container, rerender } = render(
      <form data-testid="form">
        <NumberInputFixture name="qty" defaultValue={3} />
      </form>,
    );
    const form = screen.getByTestId('form') as HTMLFormElement;
    expect(new FormData(form).get('qty')).toBe('3');
    rerender(
      <form data-testid="form">
        <NumberInputFixture name="qty" defaultValue={3} disabled />
      </form>,
    );
    expect(hidden(container)).toBeDisabled();
    expect(new FormData(form).get('qty')).toBeNull();
  });

  it('the form attribute reaches both inputs', () => {
    const { container } = render(
      <>
        <form id="outside" data-testid="form" />
        <NumberInputFixture name="qty" form="outside" defaultValue={3} />
      </>,
    );
    expect(input()).toHaveAttribute('form', 'outside');
    expect(hidden(container)).toHaveAttribute('form', 'outside');
    expect(new FormData(screen.getByTestId('form') as HTMLFormElement).get('qty')).toBe('3');
  });

  it('uncontrolled: a form reset returns to defaultValue without calling onValueChange', async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <form data-testid="form">
        <NumberInputFixture name="qty" defaultValue={3} onValueChange={onValueChange} />
        <button type="reset">Reset</button>
      </form>,
    );
    type('50');
    blur();
    expect(hidden(container)!.value).toBe('50');
    onValueChange.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    await tick(10);
    expect(input().value).toBe('3');
    expect(hidden(container)!.value).toBe('3');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('uncontrolled: a reset also drops text that was typed but not committed', async () => {
    render(
      <form>
        <NumberInputFixture name="qty" defaultValue={3} />
        <button type="reset">Reset</button>
      </form>,
    );
    type('77');
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    await tick(10);
    expect(input().value).toBe('3');
  });

  it('uncontrolled with no default: a reset empties the field', async () => {
    render(
      <form>
        <NumberInputFixture name="qty" />
        <button type="reset">Reset</button>
      </form>,
    );
    type('8');
    blur();
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    await tick(10);
    expect(input().value).toBe('');
  });

  it('controlled: a form reset does not change the value and the displayed text stays', async () => {
    const onValueChange = vi.fn();
    render(
      <form>
        <NumberInputFixture name="qty" value={6} onValueChange={onValueChange} />
        <button type="reset">Reset</button>
      </form>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    await tick(10);
    expect(input().value).toBe('6');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('a React 19 form reset (requestFormReset) returns an uncontrolled input to its default', async () => {
    render(
      <form data-testid="form">
        <NumberInputFixture name="qty" defaultValue={2} />
      </form>,
    );
    type('9');
    blur();
    await act(async () => {
      requestFormReset(screen.getByTestId('form') as HTMLFormElement);
    });
    await tick(10);
    expect(input().value).toBe('2');
  });

  it('the reset listener is removed on unmount', () => {
    const { unmount } = render(
      <form data-testid="form">
        <NumberInputFixture defaultValue={2} />
      </form>,
    );
    const form = screen.getByTestId('form');
    const spy = vi.spyOn(form, 'removeEventListener');
    unmount();
    expect(spy).toHaveBeenCalledWith('reset', expect.any(Function));
  });
});

describe('NumberInput: state attributes and flags', () => {
  it('disabled disables the input and the steppers and sets data-disabled', () => {
    render(<NumberInputFixture disabled defaultValue={3} />);
    expect(input()).toBeDisabled();
    expect(input()).toHaveAttribute('data-disabled', '');
    expect(screen.getByTestId('root')).toHaveAttribute('data-disabled', '');
    expect(screen.getByTestId('increment')).toBeDisabled();
    expect(screen.getByTestId('decrement')).toBeDisabled();
  });

  it('readOnly sets readonly, aria-readonly and data-readonly, and the steppers are disabled', () => {
    render(<NumberInputFixture readOnly defaultValue={3} />);
    expect(input()).toHaveAttribute('readonly');
    expect(input()).toHaveAttribute('aria-readonly', 'true');
    expect(input()).toHaveAttribute('data-readonly', '');
    expect(screen.getByTestId('increment')).toBeDisabled();
  });

  it('required sets required and data-required; a read-only input is never required', () => {
    const { rerender } = render(<NumberInputFixture required />);
    expect(input()).toBeRequired();
    expect(input()).toHaveAttribute('data-required', '');
    rerender(<NumberInputFixture required readOnly />);
    expect(input()).not.toHaveAttribute('required');
  });

  it('invalid sets aria-invalid and data-invalid', () => {
    render(<NumberInputFixture invalid />);
    expect(input()).toHaveAttribute('aria-invalid', 'true');
    expect(input()).toHaveAttribute('data-invalid', '');
  });

  it('no flag renders no state attribute', () => {
    render(<NumberInputFixture />);
    for (const attr of ['data-invalid', 'data-validating', 'data-required', 'data-disabled', 'data-readonly']) {
      expect(input()).not.toHaveAttribute(attr);
      expect(screen.getByTestId('root')).not.toHaveAttribute(attr);
    }
    expect(input()).not.toHaveAttribute('aria-invalid');
    expect(input()).not.toHaveAttribute('aria-readonly');
  });

  it('the consumer data attributes do not override the component ones', () => {
    render(<NumberInputFixture disabled inputProps={{ 'data-disabled': 'nope' } as never} />);
    expect(input()).toHaveAttribute('data-disabled', '');
  });

  it('typing is blocked while read-only and disabled', async () => {
    const user = userEvent.setup();
    render(<NumberInputFixture readOnly defaultValue={3} />);
    await user.click(input());
    await user.keyboard('9');
    expect(input().value).toBe('3');
  });
});
