import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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
import { Field } from '../Field/Field';
import { Textarea, type TextareaProps } from './Textarea';
import * as TextareaModule from './Textarea';
import { TEXTAREA_DEFAULTS, textareaRecipe } from './Textarea.css';

const VARIANTS = ['outline', 'subtle'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const RESIZES = ['none', 'vertical', 'horizontal', 'both'] as const;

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

describe('Textarea development warnings', () => {
  it('a value with no onValueChange, onChange or readOnly warns once in development', () => {
    render(<Textarea aria-label="Name" value="fixed" />);
    expect(warnings().filter((message) => message.includes('`value` but no'))).toHaveLength(1);
  });

  it('a value with onValueChange, with onChange, or with readOnly adds no further warning', () => {
    render(
      <>
        <Textarea aria-label="a" value="a" onValueChange={() => {}} />
        <Textarea aria-label="b" value="b" onChange={() => {}} />
        <Textarea aria-label="c" value="c" readOnly />
      </>,
    );
    expect(warnings().filter((message) => message.includes('`value` but no'))).toHaveLength(0);
  });
});

describe('Textarea role and name', () => {
  it('is a textbox named by its aria-label', () => {
    render(<Textarea aria-label="Email address" />);
    expect(screen.getByRole('textbox', { name: 'Email address' })).toBeInstanceOf(HTMLTextAreaElement);
  });

  it('is named by a Field.Label inside a Field, wired by id', () => {
    render(
      <FieldRoot>
        <FieldLabel>Full name</FieldLabel>
        <Textarea />
      </FieldRoot>,
    );
    const textarea = screen.getByRole('textbox', { name: 'Full name' });
    expect(screen.getByText('Full name')).toHaveAttribute('for', textarea.id);
    expect(textarea.id).not.toBe('');
  });

  it('is a native textarea element with no type attribute', () => {
    render(<Textarea aria-label="x" data-testid="i" />);
    expect(screen.getByTestId('i').tagName).toBe('TEXTAREA');
    expect(screen.getByTestId('i')).not.toHaveAttribute('type');
  });

  it('exports exactly Textarea (the props type is erased)', () => {
    expect(Object.keys(TextareaModule).sort()).toEqual(['Textarea']);
  });
});

describe('Textarea recipe classes', () => {
  it('applies the default recipe (outline, md, md) when no axis is set', () => {
    render(<Textarea aria-label="x" data-testid="i" />);
    const classes = screen.getByTestId('i').className.split(' ');
    for (const name of textareaRecipe().split(' ')) expect(classes).toContain(name);
    expect(textareaRecipe()).toBe(textareaRecipe({ variant: 'outline', size: 'md', radius: 'md' }));
  });

  it.each(
    VARIANTS.flatMap((variant) =>
      SIZES.flatMap((size) => RADII.map((radius) => [variant, size, radius] as const)),
    ),
  )(
    'variant="%s" size="%s" radius="%s" renders and carries exactly its recipe classes',
    (variant, size, radius) => {
      render(
        <Textarea aria-label="x" data-testid="i" variant={variant} size={size} radius={radius} />,
      );
      const element = screen.getByTestId('i');
      expect(element.className).toBe(textareaRecipe({ variant, size, radius }));
    },
  );

  it.each(SCHEMES)('colorScheme="%s" carries exactly its recipe classes', (colorScheme) => {
    render(<Textarea aria-label="x" data-testid="i" colorScheme={colorScheme} />);
    expect(screen.getByTestId('i').className).toBe(textareaRecipe({ colorScheme }));
    render(<Textarea aria-label="y" data-testid="s" variant="subtle" colorScheme={colorScheme} />);
    expect(screen.getByTestId('s').className).toBe(textareaRecipe({ variant: 'subtle', colorScheme }));
  });

  it('each non-default scheme adds a class the default scheme does not have', () => {
    const base = new Set(textareaRecipe().split(' '));
    for (const colorScheme of SCHEMES.filter((scheme) => scheme !== 'accent')) {
      const extra = textareaRecipe({ colorScheme }).split(' ').filter((name) => !base.has(name));
      expect(extra, colorScheme).toHaveLength(1);
    }
  });

  it('merges a consumer className after the recipe classes and keeps the recipe', () => {
    render(<Textarea aria-label="x" data-testid="i" className="mine" size="lg" />);
    const element = screen.getByTestId('i');
    expect(element.className).toBe(`${textareaRecipe({ size: 'lg' })} mine`);
  });

  it('does not forward its own axes to the DOM (size is not the native size attribute)', () => {
    render(
      <Textarea
        aria-label="x"
        data-testid="i"
        variant="subtle"
        size="sm"
        radius="full"
        resize="both"
        colorScheme="danger"
        autoGrow
        invalid
      />,
    );
    const element = screen.getByTestId('i');
    for (const name of [
      'variant',
      'size',
      'radius',
      'resize',
      'colorscheme',
      'autogrow',
      'invalid',
      'asChild',
      'onValueChange',
    ]) {
      expect(element).not.toHaveAttribute(name);
    }
  });
});

describe('Textarea resize and autoGrow axes', () => {
  it('defaults to resize vertical, which is the recipe default and adds no class of its own', () => {
    expect(TEXTAREA_DEFAULTS.resize).toBe('vertical');
    expect(textareaRecipe()).toBe(textareaRecipe({ resize: 'vertical' }));
    render(<Textarea aria-label="x" data-testid="i" />);
    expect(screen.getByTestId('i').className).toBe(textareaRecipe());
  });

  it.each(RESIZES)('resize="%s" carries exactly its recipe classes', (resize) => {
    render(<Textarea aria-label="x" data-testid="i" resize={resize} />);
    expect(screen.getByTestId('i').className).toBe(textareaRecipe({ resize }));
    expect(textareaRecipe({ resize }).split(' ')).toContain(
      textareaRecipe.classNames.variants.resize[resize],
    );
  });

  it('each non-default resize differs from the default and from every other', () => {
    const all = RESIZES.map((resize) => textareaRecipe({ resize }));
    expect(new Set(all).size).toBe(RESIZES.length);
  });

  it('autoGrow adds exactly one class, autoGrow={false} adds none, and it works on every resize step', () => {
    render(
      <>
        <Textarea aria-label="a" data-testid="on" autoGrow />
        <Textarea aria-label="b" data-testid="off" autoGrow={false} />
      </>,
    );
    expect(screen.getByTestId('on').className).toBe(textareaRecipe({ autoGrow: true }));
    expect(screen.getByTestId('off').className).toBe(textareaRecipe());
    const base = new Set(textareaRecipe().split(' '));
    expect(textareaRecipe({ autoGrow: true }).split(' ').filter((name) => !base.has(name))).toHaveLength(1);
    for (const resize of RESIZES) {
      expect(textareaRecipe({ resize, autoGrow: true })).not.toBe(textareaRecipe({ resize }));
    }
  });

  it('autoGrow keeps the native rows (the fallback where field-sizing is unsupported) and sets no inline style', () => {
    render(<Textarea aria-label="x" data-testid="i" autoGrow rows={3} />);
    const element = screen.getByTestId('i') as HTMLTextAreaElement;
    expect(element.rows).toBe(3);
    expect(element).not.toHaveAttribute('style');
  });

  it('passes the native rows, cols, wrap, maxLength and spellCheck through', () => {
    render(
      <Textarea aria-label="x" data-testid="i" rows={5} cols={30} wrap="hard" maxLength={200} spellCheck={false} />,
    );
    const element = screen.getByTestId('i') as HTMLTextAreaElement;
    expect([element.rows, element.cols, element.wrap, element.maxLength]).toEqual([5, 30, 'hard', 200]);
    expect(element).toHaveAttribute('spellcheck', 'false');
  });
});

describe('Textarea internal hook (data-panux-control)', () => {
  it('names the kind and the defaults when no axis is set', () => {
    render(<Textarea aria-label="x" data-testid="i" />);
    expect(screen.getByTestId('i')).toHaveAttribute(
      'data-panux-control',
      `textarea ${TEXTAREA_DEFAULTS.variant} ${TEXTAREA_DEFAULTS.size} ${TEXTAREA_DEFAULTS.colorScheme} radius-${TEXTAREA_DEFAULTS.radius}`,
    );
    expect(screen.getByTestId('i')).toHaveAttribute(
      'data-panux-control',
      'textarea outline md accent radius-md',
    );
  });

  it.each(
    VARIANTS.flatMap((variant) =>
      SIZES.flatMap((size) => SCHEMES.map((scheme) => [variant, size, scheme] as const)),
    ),
  )('variant="%s" size="%s" colorScheme="%s" is named in the hook', (variant, size, scheme) => {
    render(
      <Textarea aria-label="x" data-testid="i" variant={variant} size={size} colorScheme={scheme} radius="lg" />,
    );
    expect(screen.getByTestId('i')).toHaveAttribute(
      'data-panux-control',
      `textarea ${variant} ${size} ${scheme} radius-lg`,
    );
  });

  it('builds the hook from known axis values only: a loose value falls back to the default and adds no token', () => {
    const loose = {
      variant: 'a b',
      size: 'md lg',
      colorScheme: 'danger accent',
      radius: 'sm lg',
    } as unknown as Record<string, never>;
    render(<Textarea aria-label="x" data-testid="i" {...loose} />);
    expect(screen.getByTestId('i')).toHaveAttribute(
      'data-panux-control',
      'textarea outline md accent radius-md',
    );
    const own = { size: 'constructor', radius: 'toString' } as unknown as Record<string, never>;
    render(<Textarea aria-label="y" data-testid="j" {...own} />);
    expect(screen.getByTestId('j')).toHaveAttribute(
      'data-panux-control',
      'textarea outline md accent radius-md',
    );
  });

  it.each(RADII)('radius="%s" is the last token of the hook, as radius-%s, so a Field can round its label band', (radius) => {
    render(<Textarea aria-label="x" data-testid="i" radius={radius} />);
    const tokens = (screen.getByTestId('i').getAttribute('data-panux-control') ?? '').split(' ');
    expect(tokens[0]).toBe('textarea');
    expect(tokens.at(-1)).toBe(`radius-${radius}`);
    // The size steps (sm, md, lg) are matched as whole tokens by a Field, so a radius token never equals one.
    expect(tokens.filter((token) => ['sm', 'md', 'lg'].includes(token))).toHaveLength(1);
  });

  it('resize and autoGrow are not named in the hook (they are recipe classes only)', () => {
    render(<Textarea aria-label="x" data-testid="i" resize="both" autoGrow />);
    expect(screen.getByTestId('i').getAttribute('data-panux-control')).toBe(
      'textarea outline md accent radius-md',
    );
  });

  it('is the Textarea\'s own: a consumer value does not replace it', () => {
    render(<Textarea aria-label="x" data-testid="i" {...{ 'data-panux-control': 'mine' }} />);
    expect(screen.getByTestId('i')).toHaveAttribute('data-panux-control', 'textarea outline md accent radius-md');
  });

  it('also lands on an asChild child', () => {
    render(
      <Textarea asChild aria-label="x" size="lg" colorScheme="warning">
        <textarea data-testid="child" />
      </Textarea>,
    );
    expect(screen.getByTestId('child')).toHaveAttribute('data-panux-control', 'textarea outline lg warning radius-md');
  });
});

describe('Textarea placeholder fallback', () => {
  it('renders a single space when no placeholder is passed (Field filled detection)', () => {
    render(<Textarea aria-label="x" data-testid="i" />);
    expect(screen.getByTestId('i')).toHaveAttribute('placeholder', ' ');
  });

  it('keeps a consumer placeholder', () => {
    render(<Textarea aria-label="x" data-testid="i" placeholder="you@example.com" />);
    expect(screen.getByTestId('i')).toHaveAttribute('placeholder', 'you@example.com');
  });

  it('keeps an explicit empty placeholder (the empty string is a defined value)', () => {
    render(<Textarea aria-label="x" data-testid="i" placeholder="" />);
    expect(screen.getByTestId('i')).toHaveAttribute('placeholder', '');
  });

  it('an asChild child\'s own placeholder wins over the fallback, and its empty one too', () => {
    render(
      <>
        <Textarea asChild aria-label="a">
          <textarea data-testid="own" placeholder="child text" />
        </Textarea>
        <Textarea asChild aria-label="b">
          <textarea data-testid="empty" placeholder="" />
        </Textarea>
        <Textarea asChild aria-label="c">
          <textarea data-testid="none" />
        </Textarea>
      </>,
    );
    expect(screen.getByTestId('own')).toHaveAttribute('placeholder', 'child text');
    expect(screen.getByTestId('empty')).toHaveAttribute('placeholder', '');
    expect(screen.getByTestId('none')).toHaveAttribute('placeholder', ' ');
  });
});

describe('Textarea colorScheme state', () => {
  it.each(SCHEMES)('an invalid textarea with colorScheme="%s" is still invalid (attributes and recipe)', (colorScheme) => {
    render(<Textarea aria-label="x" data-testid="i" invalid colorScheme={colorScheme} />);
    const element = screen.getByTestId('i');
    expect(element).toHaveAttribute('data-invalid', '');
    expect(element).toHaveAttribute('aria-invalid', 'true');
    expect(element.className).toBe(textareaRecipe({ colorScheme }));
  });

  it.each(SCHEMES)('colorScheme="%s" works with asChild: class, ref and state on the child', (colorScheme) => {
    const ref = createRef<HTMLTextAreaElement>();
    render(
      <Textarea asChild ref={ref} aria-label="x" colorScheme={colorScheme} disabled>
        <textarea data-testid="child" />
      </Textarea>,
    );
    const child = screen.getByTestId('child');
    expect(ref.current).toBe(child);
    expect(child.className.split(' ')).toEqual(expect.arrayContaining(textareaRecipe({ colorScheme }).split(' ')));
    expect(child).toHaveAttribute('data-disabled', '');
  });

  it('does not forward colorScheme to the DOM', () => {
    render(<Textarea aria-label="x" data-testid="i" colorScheme="danger" />);
    expect(screen.getByTestId('i')).not.toHaveAttribute('colorscheme');
    expect(screen.getByTestId('i')).not.toHaveAttribute('colorScheme');
  });
});

describe('Textarea typing and onValueChange', () => {
  it('calls onChange first, then onValueChange(value, event), once per keystroke', async () => {
    const calls: string[] = [];
    const onChange = vi.fn(() => calls.push('onChange'));
    const onValueChange = vi.fn((value: string) => calls.push(`onValueChange:${value}`));
    render(<Textarea aria-label="x" onChange={onChange} onValueChange={onValueChange} />);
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
    render(<Textarea aria-label="x" />);
    await userEvent.type(screen.getByRole('textbox'), 'hello');
    expect(screen.getByRole('textbox')).toHaveValue('hello');
  });
});

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Textarea value modes (%s)', (_name, wrap) => {
  it('uncontrolled: defaultValue is the initial value and typing changes it', async () => {
    render(wrap(<Textarea aria-label="x" defaultValue="start" />));
    const textarea = screen.getByRole('textbox');
    expect(textarea).toHaveValue('start');
    await userEvent.type(textarea, '!');
    expect(textarea).toHaveValue('start!');
  });

  it('controlled: the value follows the parent and is what the handler last set', async () => {
    function Controlled() {
      const [value, setValue] = useState('a');
      return (
        <>
          <Textarea aria-label="x" value={value} onValueChange={setValue} />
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
    render(wrap(<Textarea aria-label="x" value="locked" onValueChange={() => {}} />));
    await userEvent.type(screen.getByRole('textbox'), 'zz');
    expect(screen.getByRole('textbox')).toHaveValue('locked');
  });

  it('form.reset() restores defaultValue, and a parent re-render afterwards does not bring the edit back (no stale state)', async () => {
    const onValueChange = vi.fn();
    function Harness() {
      const [count, setCount] = useState(0);
      return (
        <form data-testid="form">
          <Textarea aria-label="x" defaultValue="initial" onValueChange={onValueChange} />
          <button type="button" onClick={() => setCount(count + 1)}>
            rerender {count}
          </button>
        </form>
      );
    }
    render(wrap(<Harness />));
    const textarea = screen.getByRole('textbox') as HTMLTextAreaElement;
    await userEvent.clear(textarea);
    await userEvent.type(textarea, 'edited');
    expect(textarea.value).toBe('edited');
    act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
    expect(textarea.value).toBe('initial');
    await userEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button')).toHaveTextContent('rerender 1');
    expect(textarea.value).toBe('initial');
    fireEvent.change(textarea, { target: { value: 'again' } });
    expect(onValueChange).toHaveBeenLastCalledWith('again', expect.anything());
  });
});

describe('Textarea keyboard', () => {
  it('Tab moves focus into the textarea and on to the next control', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">before</button>
        <Textarea aria-label="x" />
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
        <Textarea aria-label="x" />
      </>,
    );
    await user.click(screen.getByRole('textbox'));
    expect(screen.getByRole('textbox')).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByText('before')).toHaveFocus();
  });

  it('Enter inserts a line break and never submits the enclosing form', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: FormEvent<HTMLFormElement>) => event.preventDefault());
    const onValueChange = vi.fn();
    render(
      <form onSubmit={onSubmit}>
        <Textarea aria-label="Message" name="m" onValueChange={onValueChange} />
        <button type="submit">Send</button>
      </form>,
    );
    const textarea = screen.getByRole('textbox') as HTMLTextAreaElement;
    await user.type(textarea, 'one{Enter}two{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(textarea.value).toBe('one\ntwo\n');
    expect(onValueChange).toHaveBeenLastCalledWith('one\ntwo\n', expect.anything());
    // Only the submit control submits, so the form is wired and the Enter result is not a dead form.
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('a disabled textarea is not in the tab order', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Textarea aria-label="x" disabled />
        <button type="button">after</button>
      </>,
    );
    await user.tab();
    expect(screen.getByText('after')).toHaveFocus();
  });
});

describe('Textarea state', () => {
  it('has no state attributes by default', () => {
    render(<Textarea aria-label="x" data-testid="i" />);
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
    render(<Textarea aria-label="x" data-testid="i" invalid />);
    const element = screen.getByTestId('i');
    expect(element).toHaveAttribute('data-invalid', '');
    expect(element).toHaveAttribute('aria-invalid', 'true');
  });

  it('required sets the native attribute, data-required and the aria-required semantics', () => {
    render(<Textarea aria-label="x" data-testid="i" required />);
    const element = screen.getByTestId('i') as HTMLTextAreaElement;
    expect(element.required).toBe(true);
    expect(element).toHaveAttribute('data-required', '');
    expect(element).toBeRequired();
  });

  it('readOnly sets the native attribute and data-readonly, and is not editable', async () => {
    render(<Textarea aria-label="x" data-testid="i" readOnly defaultValue="fixed" />);
    const element = screen.getByTestId('i') as HTMLTextAreaElement;
    expect(element.readOnly).toBe(true);
    expect(element).toHaveAttribute('data-readonly', '');
    await userEvent.type(element, 'zz');
    expect(element.value).toBe('fixed');
  });

  it('disabled sets the native attribute and data-disabled', () => {
    render(<Textarea aria-label="x" data-testid="i" disabled />);
    const element = screen.getByTestId('i') as HTMLTextAreaElement;
    expect(element.disabled).toBe(true);
    expect(element).toHaveAttribute('data-disabled', '');
  });

  it('a consumer aria-invalid passes through only while the textarea is not invalid', () => {
    const { rerender } = render(<Textarea aria-label="x" data-testid="i" aria-invalid="grammar" />);
    expect(screen.getByTestId('i')).toHaveAttribute('aria-invalid', 'grammar');
    rerender(<Textarea aria-label="x" data-testid="i" aria-invalid="grammar" invalid />);
    expect(screen.getByTestId('i')).toHaveAttribute('aria-invalid', 'true');
  });

  it('a consumer cannot set a state data attribute by hand', () => {
    render(<Textarea aria-label="x" data-testid="i" {...{ 'data-invalid': '' }} />);
    expect(screen.getByTestId('i')).not.toHaveAttribute('data-invalid');
  });

  it('inside a disabled Fieldset the textarea is disabled', () => {
    render(
      <FieldsetRoot disabled>
        <FieldsetLegend>Group</FieldsetLegend>
        <Textarea aria-label="x" data-testid="i" />
      </FieldsetRoot>,
    );
    expect(screen.getByTestId('i')).toBeDisabled();
    expect(screen.getByTestId('i')).toHaveAttribute('data-disabled', '');
  });
});

describe('Textarea inside a Field', () => {
  it('lists the description then the error in aria-describedby', async () => {
    render(
      <FieldRoot invalid>
        <FieldLabel>Email</FieldLabel>
        <FieldDescription data-testid="help">We never share it</FieldDescription>
        <FieldError data-testid="err">Enter a valid email</FieldError>
        <Textarea />
      </FieldRoot>,
    );
    const textarea = screen.getByRole('textbox', { name: 'Email' });
    const ids = (textarea.getAttribute('aria-describedby') ?? '').split(/\s+/);
    expect(ids).toEqual([screen.getByTestId('help').id, screen.getByTestId('err').id]);
    expect(textarea).toHaveAccessibleDescription('We never share it Enter a valid email');
    expect(textarea).toHaveAttribute('aria-invalid', 'true');
    expect(textarea).toHaveAttribute('data-invalid', '');
  });

  it('takes required, read-only and disabled from the Field', () => {
    render(
      <FieldRoot required readOnly disabled>
        <FieldLabel>Name</FieldLabel>
        <Textarea data-testid="i" />
      </FieldRoot>,
    );
    const textarea = screen.getByTestId('i') as HTMLTextAreaElement;
    expect([textarea.required, textarea.readOnly, textarea.disabled]).toEqual([true, true, true]);
    for (const name of ['data-required', 'data-readonly', 'data-disabled']) {
      expect(textarea).toHaveAttribute(name, '');
    }
  });

  it('runs the validator on blur, shows the error, and clears it once the value is valid', async () => {
    const user = userEvent.setup();
    const validate = vi.fn((value: string) => (value.includes('@') ? null : 'Needs an @'));
    render(
      <FieldRoot validate={validate}>
        <FieldLabel>Email</FieldLabel>
        <Textarea />
        <FieldError data-testid="err" />
      </FieldRoot>,
    );
    const textarea = screen.getByRole('textbox', { name: 'Email' });
    await user.type(textarea, 'nope');
    expect(validate).not.toHaveBeenCalled();
    await user.tab();
    await settle();
    expect(validate).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('err')).toHaveTextContent('Needs an @');
    expect(textarea).toHaveAttribute('aria-invalid', 'true');
    expect(textarea).toHaveAttribute('data-invalid', '');
    expect((textarea as HTMLTextAreaElement).validationMessage).toBe('Needs an @');
    await user.type(textarea, '@x');
    await user.tab();
    await settle();
    expect(textarea).not.toHaveAttribute('aria-invalid');
    expect(textarea).not.toHaveAttribute('data-invalid');
  });

  it('shows data-validating while an asynchronous validator is pending', async () => {
    let finish: (value: string | null) => void = () => {};
    const pending = new Promise<string | null>((resolve) => {
      finish = resolve;
    });
    render(
      <FieldRoot validate={() => pending} validateOn="change">
        <FieldLabel>Name</FieldLabel>
        <Textarea data-testid="i" />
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
        <Textarea onValueChange={onValueChange} />
        <FieldError data-testid="err" />
      </FieldRoot>,
    );
    const textarea = screen.getByRole('textbox');
    fireEvent.compositionStart(textarea);
    fireEvent.change(textarea, { target: { value: 'k' } });
    fireEvent.change(textarea, { target: { value: 'ka' } });
    expect(validate).not.toHaveBeenCalled();
    expect(onValueChange).toHaveBeenCalledTimes(2);
    expect(textarea).not.toHaveAttribute('data-invalid');
    fireEvent.compositionEnd(textarea);
    await settle();
    expect(validate).toHaveBeenCalledTimes(1);
    expect(validate).toHaveBeenLastCalledWith('ka', expect.anything());
  });
});

describe('Textarea multi-line values', () => {
  it('keeps line breaks in the typed value, the controlled value and defaultValue', async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [value, setValue] = useState('a\nb');
      return (
        <>
          <Textarea aria-label="x" value={value} onValueChange={setValue} />
          <output data-testid="out">{JSON.stringify(value)}</output>
        </>
      );
    }
    render(<Controlled />);
    const textarea = screen.getByRole('textbox');
    expect(textarea).toHaveValue('a\nb');
    await user.type(textarea, '{Enter}c');
    expect(screen.getByTestId('out')).toHaveTextContent('"a\\nb\\nc"');
  });

  it('a multi-line defaultValue is restored by form.reset()', async () => {
    render(
      <form data-testid="form">
        <Textarea aria-label="x" defaultValue={'one\ntwo'} />
      </form>,
    );
    const textarea = screen.getByRole('textbox') as HTMLTextAreaElement;
    await userEvent.type(textarea, '{Enter}three');
    expect(textarea.value).toBe('one\ntwo\nthree');
    act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
    expect(textarea.value).toBe('one\ntwo');
  });
});

describe.each(['stacked', 'floating', 'inline', 'inside'] as const)(
  'Textarea inside a Field with labelPlacement="%s"',
  (labelPlacement) => {
    it('is named by the label, wired to the description and the error, and carries the hook the band reads', async () => {
      const user = userEvent.setup();
      render(
        <Field.Root labelPlacement={labelPlacement} validate={(value) => (value.length >= 5 ? null : 'Too short')}>
          <Field.Label>Message</Field.Label>
          <Field.Description data-testid="help">At least five characters</Field.Description>
          <Textarea size="lg" radius="full" />
          <Field.Error data-testid="err" />
        </Field.Root>,
      );
      const textarea = screen.getByRole('textbox', { name: 'Message' });
      expect(textarea.getAttribute('data-panux-control')).toBe('textarea outline lg accent radius-full');
      expect(textarea).toHaveAttribute('aria-describedby', screen.getByTestId('help').id);
      await user.type(textarea, 'abc');
      await user.tab();
      await settle();
      expect(screen.getByTestId('err')).toHaveTextContent('Too short');
      expect(textarea).toHaveAttribute('aria-invalid', 'true');
      expect(textarea).toHaveAttribute('data-invalid', '');
      expect(textarea.getAttribute('aria-describedby')?.split(' ')).toEqual([
        screen.getByTestId('help').id,
        screen.getByTestId('err').id,
      ]);
      await user.type(textarea, 'defg');
      await user.tab();
      await settle();
      expect(textarea).not.toHaveAttribute('aria-invalid');
    });
  },
);

describe('Textarea ref and DOM props', () => {
  it('forwards a ref that is the HTMLTextAreaElement', () => {
    const ref = createRef<HTMLTextAreaElement>();
    render(<Textarea aria-label="x" ref={ref} />);
    expect(ref.current).toBeInstanceOf(HTMLTextAreaElement);
    expect(ref.current).toBe(screen.getByRole('textbox'));
  });

  it('forwards a callback ref', () => {
    let node: HTMLTextAreaElement | null = null;
    render(
      <Textarea
        aria-label="x"
        ref={(element) => {
          node = element;
        }}
      />,
    );
    expect(node).toBe(screen.getByRole('textbox'));
  });

  it('keeps a Field registering the same node the ref points at', () => {
    const ref = createRef<HTMLTextAreaElement>();
    render(
      <FieldRoot>
        <FieldLabel>Name</FieldLabel>
        <Textarea ref={ref} />
      </FieldRoot>,
    );
    expect(ref.current).toBe(screen.getByRole('textbox', { name: 'Name' }));
  });

  it('spreads native DOM props (name, placeholder, maxLength, autoComplete, data-*, id, event handlers)', async () => {
    const onFocus = vi.fn();
    render(
      <Textarea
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
    const element = screen.getByTestId('i') as HTMLTextAreaElement;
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
        <Textarea id="mine" />
      </FieldRoot>,
    );
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute('id', 'mine');
  });
});

describe('Textarea asChild', () => {
  it('renders the single child in place of the textarea and merges props, recipe class and ref', () => {
    const ref = createRef<HTMLTextAreaElement>();
    render(
      <Textarea asChild ref={ref} aria-label="x" variant="subtle" className="mine" invalid>
        <textarea data-testid="child" className="theirs" />
      </Textarea>,
    );
    const child = screen.getByTestId('child');
    expect(screen.getAllByRole('textbox')).toHaveLength(1);
    expect(ref.current).toBe(child);
    expect(child.className.split(' ')).toEqual(
      expect.arrayContaining(['theirs', 'mine', ...textareaRecipe({ variant: 'subtle' }).split(' ')]),
    );
    expect(child).toHaveAttribute('data-invalid', '');
    expect(child).toHaveAttribute('aria-invalid', 'true');
  });

  it('works with a third-party textarea-like child that forwards its ref and props', () => {
    // A stand-in for another library's textarea component: it renders a native textarea and spreads its props.
    const Third = ({ ref, ...props }: ComponentPropsWithRef<'textarea'>) => (
      <textarea ref={ref} data-third="" {...props} />
    );
    const ref = createRef<HTMLTextAreaElement>();
    render(
      <Textarea asChild ref={ref} aria-label="x" required>
        <Third data-testid="third" />
      </Textarea>,
    );
    const element = screen.getByTestId('third') as HTMLTextAreaElement;
    expect(ref.current).toBe(element);
    expect(element).toHaveAttribute('data-third', '');
    expect(element.required).toBe(true);
    expect(element).toHaveAttribute('data-required', '');
    expect(element.className).toContain(textareaRecipe().split(' ')[0]);
  });

  it('honors the id the child declares, and the Field label points at it', () => {
    render(
      <FieldRoot>
        <FieldLabel>Name</FieldLabel>
        <Textarea asChild>
          <textarea id="child-id" />
        </Textarea>
      </FieldRoot>,
    );
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute('id', 'child-id');
  });
});

describe('Textarea prop types (compile-time)', () => {
  it('keeps the native textarea attributes and rejects values outside its unions', () => {
    const native: TextareaProps = { rows: 4, cols: 20, wrap: 'hard', maxLength: 10, spellCheck: false };
    // @ts-expect-error colorScheme is accent | neutral | danger | success | warning only
    const scheme: TextareaProps = { colorScheme: 'info' };
    // @ts-expect-error variant is outline | subtle only
    const variant: TextareaProps = { variant: 'solid' };
    // @ts-expect-error resize is none | vertical | horizontal | both only
    const resize: TextareaProps = { resize: 'block' };
    // @ts-expect-error autoGrow is a boolean
    const autoGrow: TextareaProps = { autoGrow: 'yes' };
    // @ts-expect-error size is sm | md | lg (a textarea has no native size attribute)
    const size: TextareaProps = { size: 20 };
    expect([native, scheme, variant, resize, autoGrow, size]).toHaveLength(6);
  });
});

describe('Textarea in StrictMode', () => {
  it('renders, types and validates under StrictMode double effects', async () => {
    const user = userEvent.setup();
    render(
      <StrictMode>
        <FieldRoot validate={(value) => (value ? null : 'Required')}>
          <FieldLabel>Name</FieldLabel>
          <Textarea />
          <FieldError data-testid="err" />
        </FieldRoot>
      </StrictMode>,
    );
    const textarea = screen.getByRole('textbox', { name: 'Name' });
    await user.click(textarea);
    await user.tab();
    await settle();
    expect(screen.getByTestId('err')).toHaveTextContent('Required');
    await user.type(textarea, 'a');
    await user.tab();
    await settle();
    expect(textarea).not.toHaveAttribute('data-invalid');
  });
});

describe('Textarea documentation tags (the source JSDoc the docs spec reads)', () => {
  const source = readFileSync(resolve(__dirname, 'Textarea.tsx'), 'utf8');

  it('tags exactly the five core data attributes, each with a description', () => {
    const tags = Array.from(source.matchAll(/^ \* @dataAttribute (data-[a-z-]+) (\S.*)$/gm)).map((m) => m[1]);
    expect(tags).toEqual(['data-invalid', 'data-validating', 'data-required', 'data-disabled', 'data-readonly']);
  });

  it('tags the keyboard keys, Enter inserting a line break and never submitting', () => {
    const keys = Array.from(source.matchAll(/^ \* @keyboard ([^=]+?) => (.+)$/gm)).map((m) => [m[1], m[2]]);
    expect(keys.map(([key]) => key)).toEqual(['Enter', 'Tab', 'Shift+Tab']);
    expect(keys[0]?.[1]).toMatch(/line break/);
    expect(keys[0]?.[1]).toMatch(/never submits/);
  });
});
