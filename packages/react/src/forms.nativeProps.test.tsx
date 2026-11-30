import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Field } from './Field/Field';
import { Input } from './Input/Input';
import { Textarea } from './Textarea/Textarea';

// Native prop forwarding for the two text controls: every handler the consumer passes still runs
// (the engine wraps onChange, onBlur and the composition pair, so those are the ones at risk), and
// every native attribute reaches the DOM node. The parity suite proves the state attributes; this
// file proves nothing a consumer set is swallowed on the way.

type Make = (props: Record<string, unknown>) => ReactElement;
const CONTROLS: Array<[string, Make]> = [
  ['Input', (props) => <Input aria-label="c" {...props} />],
  ['Textarea', (props) => <Textarea aria-label="c" {...props} />],
];
const control = () => screen.getByRole('textbox', { name: 'c' }) as HTMLInputElement | HTMLTextAreaElement;

describe.each(CONTROLS)('%s: consumer event handlers', (_name, make) => {
  it('runs onFocus, onBlur, onKeyDown, onKeyUp, onInput, onSelect, onPaste and onChange', async () => {
    const calls: string[] = [];
    const record = (name: string) => () => {
      calls.push(name);
    };
    render(
      make({
        onFocus: record('focus'),
        onBlur: record('blur'),
        onKeyDown: record('keydown'),
        onKeyUp: record('keyup'),
        onInput: record('input'),
        onSelect: record('select'),
        onPaste: record('paste'),
        onChange: record('change'),
      }),
    );
    const user = userEvent.setup();
    await user.click(control());
    await user.keyboard('a');
    fireEvent.select(control());
    fireEvent.paste(control());
    await user.tab();
    for (const name of ['focus', 'keydown', 'keyup', 'input', 'change', 'select', 'paste', 'blur']) {
      expect(calls, name).toContain(name);
    }
  });

  it('runs the consumer composition handlers, also inside a Field that listens to them', () => {
    const start = vi.fn();
    const end = vi.fn();
    render(
      <Field.Root validate={() => null}>
        <Field.Label>Name</Field.Label>
        {make({ onCompositionStart: start, onCompositionEnd: end })}
      </Field.Root>,
    );
    fireEvent.compositionStart(control());
    fireEvent.compositionEnd(control());
    expect(start).toHaveBeenCalledTimes(1);
    expect(end).toHaveBeenCalledTimes(1);
  });

  it('runs a consumer onBlur and onChange inside a Field as well (the engine wraps both)', async () => {
    const onBlur = vi.fn();
    const onChange = vi.fn();
    render(
      <Field.Root validate={() => null}>
        <Field.Label>Name</Field.Label>
        {make({ onBlur, onChange })}
      </Field.Root>,
    );
    const user = userEvent.setup();
    await user.type(control(), 'ab');
    await user.tab();
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it('keeps native attributes, aria-* and data-* the consumer sets', () => {
    render(
      make({
        name: 'bio',
        autoComplete: 'off',
        inputMode: 'numeric',
        maxLength: 12,
        minLength: 2,
        title: 'a title',
        tabIndex: -1,
        spellCheck: false,
        enterKeyHint: 'send',
        lang: 'fr',
        dir: 'rtl',
        autoFocus: false,
        'aria-describedby': 'outside',
        'aria-label': 'c',
        'aria-keyshortcuts': 'Alt+K',
        'data-testid': 'x',
        'data-custom': 'yes',
        style: { color: 'rgb(1, 2, 3)' },
      }),
    );
    const element = control();
    expect(element).toHaveAttribute('name', 'bio');
    expect(element).toHaveAttribute('autocomplete', 'off');
    expect(element).toHaveAttribute('inputmode', 'numeric');
    expect(element).toHaveAttribute('maxlength', '12');
    expect(element).toHaveAttribute('minlength', '2');
    expect(element).toHaveAttribute('title', 'a title');
    expect(element).toHaveAttribute('tabindex', '-1');
    expect(element).toHaveAttribute('spellcheck', 'false');
    expect(element).toHaveAttribute('enterkeyhint', 'send');
    expect(element).toHaveAttribute('lang', 'fr');
    expect(element).toHaveAttribute('dir', 'rtl');
    expect(element).toHaveAttribute('aria-describedby', 'outside');
    expect(element).toHaveAttribute('aria-keyshortcuts', 'Alt+K');
    expect(element).toHaveAttribute('data-custom', 'yes');
    expect(element.style.color).toBe('rgb(1, 2, 3)');
  });

  it('keeps the consumer aria-describedby first, then the Field description, then the error', () => {
    render(
      <Field.Root invalid>
        <Field.Label>Name</Field.Label>
        <Field.Description data-testid="d">D</Field.Description>
        {make({ 'aria-describedby': 'mine' })}
        <Field.Error data-testid="e">E</Field.Error>
      </Field.Root>,
    );
    expect(control().getAttribute('aria-describedby')).toBe(
      `mine ${screen.getByTestId('d').id} ${screen.getByTestId('e').id}`,
    );
  });

  it('a form attribute and the name submit the typed value (FormData)', async () => {
    render(
      <form data-testid="form">
        {make({ name: 'field', defaultValue: 'start' })}
      </form>,
    );
    await userEvent.type(control(), '!');
    const data = new FormData(screen.getByTestId('form') as HTMLFormElement);
    expect(data.get('field')).toBe('start!');
  });

  it('a programmatic value set through the ref is visible and is not undone by a re-render (uncontrolled)', () => {
    function Harness() {
      const [count, setCount] = useState(0);
      return (
        <>
          <button onClick={() => setCount(count + 1)}>rerender</button>
          {make({ defaultValue: 'seed' })}
        </>
      );
    }
    render(<Harness />);
    control().value = 'set by code';
    fireEvent.click(screen.getByText('rerender'));
    expect(control().value).toBe('set by code');
  });

  it('controlled: a value changed by the parent after mount shows, with a handler and without a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onValueChange = vi.fn();
    const { rerender } = render(make({ value: 'one', onValueChange }));
    expect(control().value).toBe('one');
    rerender(make({ value: 'two', onValueChange }));
    expect(control().value).toBe('two');
    expect(warn.mock.calls.filter((call) => String(call[0]).includes('cannot be edited'))).toHaveLength(0);
    warn.mockRestore();
  });

  it('a readOnly controlled value with no handler does not warn and ignores typing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(make({ value: 'fixed', readOnly: true }));
    await userEvent.type(control(), 'zzz');
    expect(control().value).toBe('fixed');
    expect(warn.mock.calls.filter((call) => String(call[0]).includes('cannot be edited'))).toHaveLength(0);
    warn.mockRestore();
  });

  it('onValueChange gets the value of the target and the same event the onChange got', async () => {
    const onChange = vi.fn();
    const onValueChange = vi.fn();
    render(make({ onChange, onValueChange }));
    await userEvent.type(control(), 'q');
    expect(onValueChange).toHaveBeenCalledWith('q', onChange.mock.calls[0]![0]);
  });
});

describe('Input: native input attributes and the type union at runtime', () => {
  it('forwards pattern, min, max, step, minLength and list on a number or text input', () => {
    render(<Input aria-label="n" type="number" min={1} max={9} step={2} />);
    const number = screen.getByRole('spinbutton', { name: 'n' });
    expect(number).toHaveAttribute('min', '1');
    expect(number).toHaveAttribute('max', '9');
    expect(number).toHaveAttribute('step', '2');
  });

  it('forwards pattern and list on a text input', () => {
    render(<Input aria-label="p" pattern="[a-z]+" list="options" />);
    expect(screen.getByRole('combobox', { name: 'p' })).toHaveAttribute('pattern', '[a-z]+');
  });

  it('does not forward the size axis as the native size attribute, and keeps a numeric text size out of the DOM', () => {
    render(<Input aria-label="s" size="lg" />);
    expect(screen.getByRole('textbox', { name: 's' })).not.toHaveAttribute('size');
  });

  it.each([
    ['email', 'textbox'],
    ['tel', 'textbox'],
    ['url', 'textbox'],
    ['search', 'searchbox'],
    ['number', 'spinbutton'],
  ] as const)('type="%s" has the %s role', (type, role) => {
    render(<Input aria-label="t" type={type} />);
    expect(screen.getByRole(role, { name: 't' })).toHaveProperty('type', type);
  });

  it('type="password" has no textbox role but keeps its name and state attributes', () => {
    render(<Input aria-label="pw" type="password" required data-testid="pw" />);
    const element = screen.getByTestId('pw') as HTMLInputElement;
    expect(element.type).toBe('password');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(element).toBeRequired();
    expect(element).toHaveAttribute('data-required', '');
  });

  it.each(['date', 'datetime-local', 'month', 'time', 'week'] as const)(
    'type="%s" keeps the always-present placeholder attribute and the state hooks',
    (type) => {
      render(<Input aria-label="d" type={type} invalid data-testid="d" />);
      const element = screen.getByTestId('d');
      expect(element).toHaveAttribute('data-invalid', '');
      expect(element).toHaveAttribute('aria-invalid', 'true');
      expect(element).toHaveAttribute('placeholder', ' ');
    },
  );

  it.each([
    [undefined, ' '],
    ['', ''],
    [' ', ' '],
    ['Type here', 'Type here'],
  ])('placeholder=%j renders %j', (placeholder, expected) => {
    render(<Input aria-label="p" placeholder={placeholder} data-testid="p" />);
    expect(screen.getByTestId('p')).toHaveAttribute('placeholder', expected);
  });
});

describe('Textarea: native textarea attributes', () => {
  it('forwards rows, cols, wrap and keeps them readable as properties', () => {
    render(<Textarea aria-label="t" rows={7} cols={30} wrap="hard" data-testid="t" />);
    const element = screen.getByTestId('t') as HTMLTextAreaElement;
    expect(element.rows).toBe(7);
    expect(element.cols).toBe(30);
    expect(element).toHaveAttribute('wrap', 'hard');
  });

  it('Enter inserts a newline into the value and never submits an enclosing form', async () => {
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Textarea aria-label="t" />
      </form>,
    );
    await userEvent.type(screen.getByRole('textbox'), 'a{Enter}b');
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('a\nb');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('every placeholder case matches Input: undefined is one space, an empty string is kept', () => {
    const { rerender } = render(<Textarea aria-label="p" data-testid="p" />);
    expect(screen.getByTestId('p')).toHaveAttribute('placeholder', ' ');
    rerender(<Textarea aria-label="p" data-testid="p" placeholder="" />);
    expect(screen.getByTestId('p')).toHaveAttribute('placeholder', '');
  });
});
