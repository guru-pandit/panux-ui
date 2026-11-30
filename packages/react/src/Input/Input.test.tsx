import {
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldRoot,
  FieldsetLegend,
  FieldsetRoot,
} from '@panux-ui/core/field';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  createRef,
  StrictMode,
  useState,
  type ComponentPropsWithRef,
  type FormEvent,
  type ReactNode,
} from 'react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { Input, type InputProps } from './Input';
import * as InputModule from './Input';
import { INPUT_DEFAULTS, inputRecipe } from './Input.css';

const VARIANTS = ['outline', 'subtle'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const TYPES = [
  'text',
  'email',
  'password',
  'search',
  'tel',
  'url',
  'number',
  'date',
  'datetime-local',
  'month',
  'time',
  'week',
] as const;

async function settle(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

// warnOnce keeps one process-wide set per test file, so the value-without-handler key is
// asserted exactly once here, in the first test of the 'development warnings' block, and no
// other test in this file renders a value without a handler.
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});
const warnings = () => warn.mock.calls.map((call) => String(call[0]));

describe('Input development warnings', () => {
  it('a value with no onValueChange, onChange or readOnly warns once in development', () => {
    render(<Input aria-label="Name" value="fixed" />);
    expect(warnings().filter((message) => message.includes('`value` but no'))).toHaveLength(1);
  });

  it('a value with onValueChange, with onChange, or with readOnly adds no further warning', () => {
    render(
      <>
        <Input aria-label="a" value="a" onValueChange={() => {}} />
        <Input aria-label="b" value="b" onChange={() => {}} />
        <Input aria-label="c" value="c" readOnly />
      </>,
    );
    expect(warnings().filter((message) => message.includes('`value` but no'))).toHaveLength(0);
  });
});

describe('Input role and name', () => {
  it('is a textbox named by its aria-label', () => {
    render(<Input aria-label="Email address" />);
    expect(screen.getByRole('textbox', { name: 'Email address' })).toBeInstanceOf(HTMLInputElement);
  });

  it('is named by a Field.Label inside a Field, wired by id', () => {
    render(
      <FieldRoot>
        <FieldLabel>Full name</FieldLabel>
        <Input />
      </FieldRoot>,
    );
    const input = screen.getByRole('textbox', { name: 'Full name' });
    expect(screen.getByText('Full name')).toHaveAttribute('for', input.id);
    expect(input.id).not.toBe('');
  });

  it('has type text by default as a native input (no type attribute is forced)', () => {
    render(<Input aria-label="x" />);
    expect((screen.getByRole('textbox') as HTMLInputElement).type).toBe('text');
  });

  it.each(TYPES)('renders type="%s" as that native input type', (type) => {
    render(<Input aria-label="x" type={type} data-testid="i" />);
    expect((screen.getByTestId('i') as HTMLInputElement).type).toBe(type);
  });

  it('exports exactly Input (the props type is erased)', () => {
    expect(Object.keys(InputModule).sort()).toEqual(['Input']);
  });
});

describe('Input recipe classes', () => {
  it('applies the default recipe (outline, md, md) when no axis is set', () => {
    render(<Input aria-label="x" data-testid="i" />);
    const classes = screen.getByTestId('i').className.split(' ');
    for (const name of inputRecipe().split(' ')) expect(classes).toContain(name);
    expect(inputRecipe()).toBe(inputRecipe({ variant: 'outline', size: 'md', radius: 'md' }));
  });

  it.each(
    VARIANTS.flatMap((variant) =>
      SIZES.flatMap((size) => RADII.map((radius) => [variant, size, radius] as const)),
    ),
  )(
    'variant="%s" size="%s" radius="%s" renders and carries exactly its recipe classes',
    (variant, size, radius) => {
      render(
        <Input aria-label="x" data-testid="i" variant={variant} size={size} radius={radius} />,
      );
      const element = screen.getByTestId('i');
      expect(element.className).toBe(inputRecipe({ variant, size, radius }));
    },
  );

  it.each(SCHEMES)('colorScheme="%s" carries exactly its recipe classes', (colorScheme) => {
    render(<Input aria-label="x" data-testid="i" colorScheme={colorScheme} />);
    expect(screen.getByTestId('i').className).toBe(inputRecipe({ colorScheme }));
    render(<Input aria-label="y" data-testid="s" variant="subtle" colorScheme={colorScheme} />);
    expect(screen.getByTestId('s').className).toBe(inputRecipe({ variant: 'subtle', colorScheme }));
  });

  it('each non-default scheme adds a class the default scheme does not have', () => {
    const base = new Set(inputRecipe().split(' '));
    for (const colorScheme of SCHEMES.filter((scheme) => scheme !== 'accent')) {
      const extra = inputRecipe({ colorScheme }).split(' ').filter((name) => !base.has(name));
      expect(extra, colorScheme).toHaveLength(1);
    }
  });

  it('merges a consumer className after the recipe classes and keeps the recipe', () => {
    render(<Input aria-label="x" data-testid="i" className="mine" size="lg" />);
    const element = screen.getByTestId('i');
    expect(element.className).toBe(`${inputRecipe({ size: 'lg' })} mine`);
  });

  it('does not forward its own axes to the DOM (size is not the native size attribute)', () => {
    render(<Input aria-label="x" data-testid="i" variant="subtle" size="sm" radius="full" />);
    const element = screen.getByTestId('i');
    for (const name of ['variant', 'size', 'radius', 'invalid', 'asChild', 'onValueChange']) {
      expect(element).not.toHaveAttribute(name);
    }
  });
});

describe('Input internal hook (data-panux-control)', () => {
  it('names the kind and the defaults when no axis is set', () => {
    render(<Input aria-label="x" data-testid="i" />);
    expect(screen.getByTestId('i')).toHaveAttribute(
      'data-panux-control',
      `input ${INPUT_DEFAULTS.variant} ${INPUT_DEFAULTS.size} ${INPUT_DEFAULTS.colorScheme}`,
    );
    expect(screen.getByTestId('i')).toHaveAttribute('data-panux-control', 'input outline md accent');
  });

  it.each(
    VARIANTS.flatMap((variant) =>
      SIZES.flatMap((size) => SCHEMES.map((scheme) => [variant, size, scheme] as const)),
    ),
  )('variant="%s" size="%s" colorScheme="%s" is named in the hook, radius is not', (variant, size, scheme) => {
    render(
      <Input aria-label="x" data-testid="i" variant={variant} size={size} colorScheme={scheme} radius="full" />,
    );
    expect(screen.getByTestId('i')).toHaveAttribute('data-panux-control', `input ${variant} ${size} ${scheme}`);
  });

  it('is the Input\'s own: a consumer value does not replace it', () => {
    render(<Input aria-label="x" data-testid="i" {...{ 'data-panux-control': 'mine' }} />);
    expect(screen.getByTestId('i')).toHaveAttribute('data-panux-control', 'input outline md accent');
  });

  it('builds the hook from known axis values only: a loose value falls back to the default and adds no token', () => {
    // A JS caller (or a loosened type) can pass anything; the hook is a token list a Field reads.
    const loose = { variant: 'a b', size: 'md lg', colorScheme: 'danger accent' } as unknown as Record<string, never>;
    render(<Input aria-label="x" data-testid="i" {...loose} />);
    expect(screen.getByTestId('i')).toHaveAttribute('data-panux-control', 'input outline md accent');
    const own = { size: 'constructor', variant: '__proto__' } as unknown as Record<string, never>;
    render(<Input aria-label="y" data-testid="j" {...own} />);
    expect(screen.getByTestId('j')).toHaveAttribute('data-panux-control', 'input outline md accent');
  });

  it('also lands on an asChild child', () => {
    render(
      <Input asChild aria-label="x" size="lg" colorScheme="warning">
        <input data-testid="child" />
      </Input>,
    );
    expect(screen.getByTestId('child')).toHaveAttribute('data-panux-control', 'input outline lg warning');
  });
});

describe('Input placeholder fallback', () => {
  it('renders a single space when no placeholder is passed (Field filled detection)', () => {
    render(<Input aria-label="x" data-testid="i" />);
    expect(screen.getByTestId('i')).toHaveAttribute('placeholder', ' ');
  });

  it('keeps a consumer placeholder', () => {
    render(<Input aria-label="x" data-testid="i" placeholder="you@example.com" />);
    expect(screen.getByTestId('i')).toHaveAttribute('placeholder', 'you@example.com');
  });

  it('keeps an explicit empty placeholder (the empty string is a defined value)', () => {
    render(<Input aria-label="x" data-testid="i" placeholder="" />);
    expect(screen.getByTestId('i')).toHaveAttribute('placeholder', '');
  });

  it('an asChild child\'s own placeholder wins over the fallback, and its empty one too', () => {
    render(
      <>
        <Input asChild aria-label="a">
          <input data-testid="own" placeholder="child text" />
        </Input>
        <Input asChild aria-label="b">
          <input data-testid="empty" placeholder="" />
        </Input>
        <Input asChild aria-label="c">
          <input data-testid="none" />
        </Input>
      </>,
    );
    expect(screen.getByTestId('own')).toHaveAttribute('placeholder', 'child text');
    expect(screen.getByTestId('empty')).toHaveAttribute('placeholder', '');
    expect(screen.getByTestId('none')).toHaveAttribute('placeholder', ' ');
  });
});

describe('Input colorScheme state', () => {
  it.each(SCHEMES)('an invalid input with colorScheme="%s" is still invalid (attributes and recipe)', (colorScheme) => {
    render(<Input aria-label="x" data-testid="i" invalid colorScheme={colorScheme} />);
    const element = screen.getByTestId('i');
    expect(element).toHaveAttribute('data-invalid', '');
    expect(element).toHaveAttribute('aria-invalid', 'true');
    expect(element.className).toBe(inputRecipe({ colorScheme }));
  });

  it.each(SCHEMES)('colorScheme="%s" works with asChild: class, ref and state on the child', (colorScheme) => {
    const ref = createRef<HTMLInputElement>();
    render(
      <Input asChild ref={ref} aria-label="x" colorScheme={colorScheme} disabled>
        <input data-testid="child" />
      </Input>,
    );
    const child = screen.getByTestId('child');
    expect(ref.current).toBe(child);
    expect(child.className.split(' ')).toEqual(expect.arrayContaining(inputRecipe({ colorScheme }).split(' ')));
    expect(child).toHaveAttribute('data-disabled', '');
  });

  it('does not forward colorScheme to the DOM', () => {
    render(<Input aria-label="x" data-testid="i" colorScheme="danger" />);
    expect(screen.getByTestId('i')).not.toHaveAttribute('colorscheme');
    expect(screen.getByTestId('i')).not.toHaveAttribute('colorScheme');
  });
});

describe('Input typing and onValueChange', () => {
  it('calls onChange first, then onValueChange(value, event), once per keystroke', async () => {
    const calls: string[] = [];
    const onChange = vi.fn(() => calls.push('onChange'));
    const onValueChange = vi.fn((value: string) => calls.push(`onValueChange:${value}`));
    render(<Input aria-label="x" onChange={onChange} onValueChange={onValueChange} />);
    await userEvent.type(screen.getByRole('textbox'), 'ab');
    expect(calls).toEqual(['onChange', 'onValueChange:a', 'onChange', 'onValueChange:ab']);
    const [value, event] = onValueChange.mock.calls[1] as unknown as [
      string,
      { target: EventTarget; type: string },
    ];
    expect(value).toBe('ab');
    expect(event.type).toBe('change');
    expect(event.target).toBe(screen.getByRole('textbox'));
  });

  it('typed value shows in the field (uncontrolled)', async () => {
    render(<Input aria-label="x" />);
    await userEvent.type(screen.getByRole('textbox'), 'hello');
    expect(screen.getByRole('textbox')).toHaveValue('hello');
  });
});

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Input value modes (%s)', (_name, wrap) => {
  it('uncontrolled: defaultValue is the initial value and typing changes it', async () => {
    render(wrap(<Input aria-label="x" defaultValue="start" />));
    const input = screen.getByRole('textbox');
    expect(input).toHaveValue('start');
    await userEvent.type(input, '!');
    expect(input).toHaveValue('start!');
  });

  it('controlled: the value follows the parent and is what the handler last set', async () => {
    function Controlled() {
      const [value, setValue] = useState('a');
      return (
        <>
          <Input aria-label="x" value={value} onValueChange={setValue} />
          <output data-testid="out">{value}</output>
        </>
      );
    }
    render(wrap(<Controlled />));
    await userEvent.type(screen.getByRole('textbox'), 'bc');
    expect(screen.getByRole('textbox')).toHaveValue('abc');
    expect(screen.getByTestId('out')).toHaveTextContent('abc');
  });

  it('controlled: a parent that refuses the change keeps the old value', async () => {
    render(wrap(<Input aria-label="x" value="locked" onValueChange={() => {}} />));
    await userEvent.type(screen.getByRole('textbox'), 'zz');
    expect(screen.getByRole('textbox')).toHaveValue('locked');
  });

  it('form.reset() restores defaultValue, and a parent re-render afterwards does not bring the edit back (no stale state)', async () => {
    const onValueChange = vi.fn();
    function Harness() {
      const [count, setCount] = useState(0);
      return (
        <form data-testid="form">
          <Input aria-label="x" defaultValue="initial" onValueChange={onValueChange} />
          <button type="button" onClick={() => setCount(count + 1)}>
            rerender {count}
          </button>
        </form>
      );
    }
    render(wrap(<Harness />));
    const input = screen.getByRole('textbox') as HTMLInputElement;
    await userEvent.clear(input);
    await userEvent.type(input, 'edited');
    expect(input.value).toBe('edited');
    act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
    expect(input.value).toBe('initial');
    await userEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button')).toHaveTextContent('rerender 1');
    expect(input.value).toBe('initial');
    fireEvent.change(input, { target: { value: 'again' } });
    expect(onValueChange).toHaveBeenLastCalledWith('again', expect.anything());
  });
});

describe('Input keyboard', () => {
  it('Tab moves focus into the input and on to the next control', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">before</button>
        <Input aria-label="x" />
        <button type="button">after</button>
      </>,
    );
    await user.tab();
    expect(screen.getByText('before')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('textbox')).toHaveFocus();
    await user.tab();
    expect(screen.getByText('after')).toHaveFocus();
  });

  it('Shift+Tab moves focus back to the previous focusable element', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">before</button>
        <Input aria-label="x" />
      </>,
    );
    await user.click(screen.getByRole('textbox'));
    expect(screen.getByRole('textbox')).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByText('before')).toHaveFocus();
  });

  it('Enter submits the enclosing form (native implicit submission), once, with the typed value', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      return new FormData(event.currentTarget).get('q');
    });
    render(
      <form onSubmit={onSubmit}>
        <Input aria-label="Query" name="q" />
        <button type="submit">Go</button>
      </form>,
    );
    await user.type(screen.getByRole('textbox'), 'panux{Enter}');
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.results[0]?.value).toBe('panux');
  });

  it('a disabled input is not in the tab order', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Input aria-label="x" disabled />
        <button type="button">after</button>
      </>,
    );
    await user.tab();
    expect(screen.getByText('after')).toHaveFocus();
  });
});

describe('Input state', () => {
  it('has no state attributes by default', () => {
    render(<Input aria-label="x" data-testid="i" />);
    const element = screen.getByTestId('i');
    const data = Array.from(element.attributes)
      .map((attribute) => attribute.name)
      .filter(
        (name) =>
          name.startsWith('data-') && name !== 'data-testid' && !name.startsWith('data-panux-'),
      );
    expect(data).toEqual([]);
    expect(element).not.toHaveAttribute('aria-invalid');
    expect(element).not.toHaveAttribute('aria-describedby');
  });

  it('invalid sets data-invalid and aria-invalid="true"', () => {
    render(<Input aria-label="x" data-testid="i" invalid />);
    const element = screen.getByTestId('i');
    expect(element).toHaveAttribute('data-invalid', '');
    expect(element).toHaveAttribute('aria-invalid', 'true');
  });

  it('required sets the native attribute, data-required and the aria-required semantics', () => {
    render(<Input aria-label="x" data-testid="i" required />);
    const element = screen.getByTestId('i') as HTMLInputElement;
    expect(element.required).toBe(true);
    expect(element).toHaveAttribute('data-required', '');
    expect(element).toBeRequired();
  });

  it('readOnly sets the native attribute and data-readonly, and is not editable', async () => {
    render(<Input aria-label="x" data-testid="i" readOnly defaultValue="fixed" />);
    const element = screen.getByTestId('i') as HTMLInputElement;
    expect(element.readOnly).toBe(true);
    expect(element).toHaveAttribute('data-readonly', '');
    await userEvent.type(element, 'zz');
    expect(element.value).toBe('fixed');
  });

  it('disabled sets the native attribute and data-disabled', () => {
    render(<Input aria-label="x" data-testid="i" disabled />);
    const element = screen.getByTestId('i') as HTMLInputElement;
    expect(element.disabled).toBe(true);
    expect(element).toHaveAttribute('data-disabled', '');
  });

  it('a consumer aria-invalid passes through only while the input is not invalid', () => {
    const { rerender } = render(<Input aria-label="x" data-testid="i" aria-invalid="grammar" />);
    expect(screen.getByTestId('i')).toHaveAttribute('aria-invalid', 'grammar');
    rerender(<Input aria-label="x" data-testid="i" aria-invalid="grammar" invalid />);
    expect(screen.getByTestId('i')).toHaveAttribute('aria-invalid', 'true');
  });

  it('a consumer cannot set a state data attribute by hand', () => {
    render(<Input aria-label="x" data-testid="i" {...{ 'data-invalid': '' }} />);
    expect(screen.getByTestId('i')).not.toHaveAttribute('data-invalid');
  });

  it('inside a disabled Fieldset the input is disabled', () => {
    render(
      <FieldsetRoot disabled>
        <FieldsetLegend>Group</FieldsetLegend>
        <Input aria-label="x" data-testid="i" />
      </FieldsetRoot>,
    );
    expect(screen.getByTestId('i')).toBeDisabled();
    expect(screen.getByTestId('i')).toHaveAttribute('data-disabled', '');
  });
});

describe('Input inside a Field', () => {
  it('lists the description then the error in aria-describedby', async () => {
    render(
      <FieldRoot invalid>
        <FieldLabel>Email</FieldLabel>
        <FieldDescription data-testid="help">We never share it</FieldDescription>
        <FieldError data-testid="err">Enter a valid email</FieldError>
        <Input />
      </FieldRoot>,
    );
    const input = screen.getByRole('textbox', { name: 'Email' });
    const ids = (input.getAttribute('aria-describedby') ?? '').split(/\s+/);
    expect(ids).toEqual([screen.getByTestId('help').id, screen.getByTestId('err').id]);
    expect(input).toHaveAccessibleDescription('We never share it Enter a valid email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('data-invalid', '');
  });

  it('takes required, read-only and disabled from the Field', () => {
    render(
      <FieldRoot required readOnly disabled>
        <FieldLabel>Name</FieldLabel>
        <Input data-testid="i" />
      </FieldRoot>,
    );
    const input = screen.getByTestId('i') as HTMLInputElement;
    expect([input.required, input.readOnly, input.disabled]).toEqual([true, true, true]);
    for (const name of ['data-required', 'data-readonly', 'data-disabled']) {
      expect(input).toHaveAttribute(name, '');
    }
  });

  it('runs the validator on blur, shows the error, and clears it once the value is valid', async () => {
    const user = userEvent.setup();
    const validate = vi.fn((value: string) => (value.includes('@') ? null : 'Needs an @'));
    render(
      <FieldRoot validate={validate}>
        <FieldLabel>Email</FieldLabel>
        <Input />
        <FieldError data-testid="err" />
      </FieldRoot>,
    );
    const input = screen.getByRole('textbox', { name: 'Email' });
    await user.type(input, 'nope');
    expect(validate).not.toHaveBeenCalled();
    await user.tab();
    await settle();
    expect(validate).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('err')).toHaveTextContent('Needs an @');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('data-invalid', '');
    expect((input as HTMLInputElement).validationMessage).toBe('Needs an @');
    await user.type(input, '@x');
    await user.tab();
    await settle();
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input).not.toHaveAttribute('data-invalid');
  });

  it('shows data-validating while an asynchronous validator is pending', async () => {
    let finish: (value: string | null) => void = () => {};
    const pending = new Promise<string | null>((resolve) => {
      finish = resolve;
    });
    render(
      <FieldRoot validate={() => pending} validateOn="change">
        <FieldLabel>Name</FieldLabel>
        <Input data-testid="i" />
      </FieldRoot>,
    );
    fireEvent.change(screen.getByTestId('i'), { target: { value: 'x' } });
    expect(screen.getByTestId('i')).toHaveAttribute('data-validating', '');
    finish(null);
    await settle();
    expect(screen.getByTestId('i')).not.toHaveAttribute('data-validating');
  });

  it('IME composition does not trigger validation until compositionend (onValueChange still fires)', async () => {
    const validate = vi.fn((value: string) => (value.length < 2 ? 'Short' : null));
    const onValueChange = vi.fn();
    render(
      <FieldRoot validate={validate} validateOn="change">
        <FieldLabel>Name</FieldLabel>
        <Input onValueChange={onValueChange} />
        <FieldError data-testid="err" />
      </FieldRoot>,
    );
    const input = screen.getByRole('textbox');
    fireEvent.compositionStart(input);
    fireEvent.change(input, { target: { value: 'k' } });
    fireEvent.change(input, { target: { value: 'ka' } });
    expect(validate).not.toHaveBeenCalled();
    expect(onValueChange).toHaveBeenCalledTimes(2);
    expect(input).not.toHaveAttribute('data-invalid');
    fireEvent.compositionEnd(input);
    await settle();
    expect(validate).toHaveBeenCalledTimes(1);
    expect(validate).toHaveBeenLastCalledWith('ka', expect.anything());
  });
});

describe('Input ref and DOM props', () => {
  it('forwards a ref that is the HTMLInputElement', () => {
    const ref = createRef<HTMLInputElement>();
    render(<Input aria-label="x" ref={ref} />);
    expect(ref.current).toBeInstanceOf(HTMLInputElement);
    expect(ref.current).toBe(screen.getByRole('textbox'));
  });

  it('forwards a callback ref', () => {
    let node: HTMLInputElement | null = null;
    render(
      <Input
        aria-label="x"
        ref={(element) => {
          node = element;
        }}
      />,
    );
    expect(node).toBe(screen.getByRole('textbox'));
  });

  it('keeps a Field registering the same node the ref points at', () => {
    const ref = createRef<HTMLInputElement>();
    render(
      <FieldRoot>
        <FieldLabel>Name</FieldLabel>
        <Input ref={ref} />
      </FieldRoot>,
    );
    expect(ref.current).toBe(screen.getByRole('textbox', { name: 'Name' }));
  });

  it('spreads native DOM props (name, placeholder, maxLength, autoComplete, data-*, id, event handlers)', async () => {
    const onFocus = vi.fn();
    render(
      <Input
        aria-label="x"
        data-testid="i"
        data-custom="1"
        id="my-id"
        name="field"
        placeholder="Type"
        maxLength={5}
        autoComplete="email"
        onFocus={onFocus}
      />,
    );
    const element = screen.getByTestId('i') as HTMLInputElement;
    expect(element.id).toBe('my-id');
    expect(element.name).toBe('field');
    expect(element.placeholder).toBe('Type');
    expect(element.maxLength).toBe(5);
    expect(element.autocomplete).toBe('email');
    expect(element).toHaveAttribute('data-custom', '1');
    await userEvent.click(element);
    expect(onFocus).toHaveBeenCalledTimes(1);
  });

  it('a consumer id wins over the Field id, and the label follows it', () => {
    render(
      <FieldRoot>
        <FieldLabel>Name</FieldLabel>
        <Input id="mine" />
      </FieldRoot>,
    );
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute('id', 'mine');
  });
});

describe('Input asChild', () => {
  it('renders the single child in place of the input and merges props, recipe class and ref', () => {
    const ref = createRef<HTMLInputElement>();
    render(
      <Input asChild ref={ref} aria-label="x" variant="subtle" className="mine" invalid>
        <input data-testid="child" className="theirs" />
      </Input>,
    );
    const child = screen.getByTestId('child');
    expect(screen.getAllByRole('textbox')).toHaveLength(1);
    expect(ref.current).toBe(child);
    expect(child.className.split(' ')).toEqual(
      expect.arrayContaining(['theirs', 'mine', ...inputRecipe({ variant: 'subtle' }).split(' ')]),
    );
    expect(child).toHaveAttribute('data-invalid', '');
    expect(child).toHaveAttribute('aria-invalid', 'true');
  });

  it('works with a third-party input-like child that forwards its ref and props', () => {
    // A stand-in for another library's input component: it renders a native input and spreads its props.
    const Third = ({ ref, ...props }: ComponentPropsWithRef<'input'>) => (
      <input ref={ref} data-third="" {...props} />
    );
    const ref = createRef<HTMLInputElement>();
    render(
      <Input asChild ref={ref} aria-label="x" required>
        <Third data-testid="third" />
      </Input>,
    );
    const element = screen.getByTestId('third') as HTMLInputElement;
    expect(ref.current).toBe(element);
    expect(element).toHaveAttribute('data-third', '');
    expect(element.required).toBe(true);
    expect(element).toHaveAttribute('data-required', '');
    expect(element.className).toContain(inputRecipe().split(' ')[0]);
  });

  it('honors the id the child declares, and the Field label points at it', () => {
    render(
      <FieldRoot>
        <FieldLabel>Name</FieldLabel>
        <Input asChild>
          <input id="child-id" />
        </Input>
      </FieldRoot>,
    );
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute('id', 'child-id');
  });
});

describe('Input type narrowing (compile-time)', () => {
  it('accepts every text-entry type and rejects the non-text ones', () => {
    const ok: InputProps['type'][] = [...TYPES];
    expect(ok).toHaveLength(12);
    // @ts-expect-error checkbox is not a text-entry type: it has its own component
    const checkbox: InputProps = { type: 'checkbox' };
    // @ts-expect-error file is not a text-entry type
    const file: InputProps = { type: 'file' };
    // @ts-expect-error submit is not a text-entry type
    const submit: InputProps = { type: 'submit' };
    // @ts-expect-error the native character-width size is replaced by the size axis
    const nativeSize: InputProps = { size: 20 };
    // @ts-expect-error colorScheme is accent | neutral | danger | success | warning only
    const scheme: InputProps = { colorScheme: 'info' };
    // @ts-expect-error variant is outline | subtle only
    const variant: InputProps = { variant: 'solid' };
    expect([checkbox, file, submit, nativeSize, scheme, variant]).toHaveLength(6);
  });
});

describe('Input in StrictMode', () => {
  it('renders, types and validates under StrictMode double effects', async () => {
    const user = userEvent.setup();
    render(
      <StrictMode>
        <FieldRoot validate={(value) => (value ? null : 'Required')}>
          <FieldLabel>Name</FieldLabel>
          <Input />
          <FieldError data-testid="err" />
        </FieldRoot>
      </StrictMode>,
    );
    const input = screen.getByRole('textbox', { name: 'Name' });
    await user.click(input);
    await user.tab();
    await settle();
    expect(screen.getByTestId('err')).toHaveTextContent('Required');
    await user.type(input, 'a');
    await user.tab();
    await settle();
    expect(input).not.toHaveAttribute('data-invalid');
  });
});
