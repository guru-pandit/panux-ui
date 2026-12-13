import { FieldLabel, FieldRoot, FieldsetRoot } from '@panux-ui/core/field';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as NumberInputModule from './NumberInput';
import {
  NumberInput,
  NumberInputDecrement,
  NumberInputIncrement,
  NumberInputInput,
  NumberInputRoot,
} from './NumberInput';
import { NUMBER_INPUT_DEFAULTS, numberInputRecipe } from './NumberInput.css';

const VARIANTS = ['outline', 'subtle'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

beforeEach(() => {
  // A throwing render logs through React; keep the output clean.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

function Full({
  root = {},
  input = {},
}: {
  root?: Partial<React.ComponentProps<typeof NumberInputRoot>>;
  input?: Partial<React.ComponentProps<typeof NumberInputInput>>;
}) {
  return (
    <NumberInputRoot data-testid="root" {...root}>
      <NumberInputInput data-testid="input" aria-label="Quantity" {...input} />
      <NumberInputDecrement data-testid="dec" />
      <NumberInputIncrement data-testid="inc" />
    </NumberInputRoot>
  );
}

const input = () => screen.getByTestId('input') as HTMLInputElement;

describe('NumberInput roles, names and exports', () => {
  it('renders a spinbutton named by its aria-label, a div root and two named buttons', () => {
    render(<Full />);
    expect(screen.getByRole('spinbutton', { name: 'Quantity' })).toBe(input());
    expect(screen.getByTestId('root').tagName).toBe('DIV');
    for (const id of ['inc', 'dec']) {
      const button = screen.getByTestId(id);
      expect(button.tagName).toBe('BUTTON');
      expect(button.hasAttribute('aria-hidden')).toBe(false);
      expect(button.getAttribute('tabindex')).toBe('-1');
      expect(button.getAttribute('aria-controls')).toBe(input().id);
    }
  });

  it('the default steppers are found by role and named Decrease and Increase', () => {
    render(<Full />);
    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Decrease' })).toBe(screen.getByTestId('dec'));
    expect(screen.getByRole('button', { name: 'Increase' })).toBe(screen.getByTestId('inc'));
  });

  it('exports the parts and the namespace object, and the namespace holds the same parts', () => {
    expect(Object.keys(NumberInputModule).sort()).toEqual([
      'NumberInput',
      'NumberInputDecrement',
      'NumberInputIncrement',
      'NumberInputInput',
      'NumberInputRoot',
    ]);
    expect(NumberInput).toEqual({
      Root: NumberInputRoot,
      Input: NumberInputInput,
      Increment: NumberInputIncrement,
      Decrement: NumberInputDecrement,
    });
  });

  it('draws the private minus and plus glyphs as default children, aria-hidden', () => {
    render(<Full />);
    const plus = screen.getByTestId('inc').querySelector('svg');
    const minus = screen.getByTestId('dec').querySelector('svg');
    expect(plus?.getAttribute('aria-hidden')).toBe('true');
    expect(plus?.getAttribute('viewBox')).toBe('0 0 16 16');
    expect(plus?.querySelector('path')?.getAttribute('d')).toBe('M4 8H12M8 4V12');
    expect(minus?.querySelector('path')?.getAttribute('d')).toBe('M4 8H12');
  });

  it('shows the consumer children instead of the glyph', () => {
    render(
      <NumberInputRoot>
        <NumberInputInput aria-label="Q" />
        <NumberInputIncrement data-testid="inc">up</NumberInputIncrement>
      </NumberInputRoot>,
    );
    expect(screen.getByTestId('inc').textContent).toBe('up');
    expect(screen.getByTestId('inc').querySelector('svg')).toBeNull();
  });
});

describe('NumberInput placement contract', () => {
  it('emits the internal hook with the resolved axes and defaults', () => {
    const { rerender } = render(<Full />);
    expect(input().getAttribute('data-panux-control')).toBe('number-input outline md accent');
    rerender(<Full input={{ variant: 'subtle', size: 'lg', colorScheme: 'danger' }} />);
    expect(input().getAttribute('data-panux-control')).toBe('number-input subtle lg danger');
  });

  it('never lets a loose axis value inject tokens into the hook', () => {
    render(<Full input={{ size: 'md lg' as 'md', variant: 'x y' as 'outline' }} />);
    expect(input().getAttribute('data-panux-control')).toBe('number-input outline md accent');
  });

  it('always passes a placeholder: a single space by default, the consumer text when given', () => {
    const { rerender } = render(<Full />);
    expect(input().getAttribute('placeholder')).toBe(' ');
    rerender(<Full input={{ placeholder: '0' }} />);
    expect(input().getAttribute('placeholder')).toBe('0');
    rerender(<Full input={{ placeholder: '' }} />);
    expect(input().getAttribute('placeholder')).toBe('');
  });

  it('puts the recipe classes (with the defaults) on the input and the consumer className last', () => {
    render(<Full input={{ className: 'mine' }} />);
    const classes = input().className.split(' ');
    expect(input().className).toContain(numberInputRecipe());
    expect(classes[classes.length - 1]).toBe('mine');
  });

  it('every axis step gives the input a class of its own', () => {
    const seen = new Set<string>();
    for (const variant of VARIANTS)
      for (const size of SIZES)
        for (const colorScheme of SCHEMES)
          seen.add(numberInputRecipe({ variant, size, colorScheme }));
    expect(seen.size).toBe(30);
    expect(NUMBER_INPUT_DEFAULTS.size).toBe('md');
  });
});

describe('NumberInput keyboard', () => {
  it('ArrowUp and ArrowDown step by step, PageUp and PageDown by largeStep', async () => {
    const user = userEvent.setup();
    render(<Full root={{ defaultValue: 5, step: 2, largeStep: 20 }} />);
    input().focus();
    await user.keyboard('{ArrowUp}');
    expect(input().value).toBe('7');
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(input().value).toBe('3');
    await user.keyboard('{PageUp}');
    expect(input().value).toBe('23');
    await user.keyboard('{PageDown}');
    expect(input().value).toBe('3');
  });

  it('Home and End go to min and max, and only when they are set', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Full root={{ defaultValue: 5, min: 0, max: 9 }} />);
    input().focus();
    await user.keyboard('{End}');
    expect(input().value).toBe('9');
    await user.keyboard('{Home}');
    expect(input().value).toBe('0');
    unmount();
    render(<Full root={{ defaultValue: 5 }} />);
    input().focus();
    await user.keyboard('{End}');
    expect(input().value).toBe('5');
  });

  it('Enter commits the typed text and Tab (blur) commits it too', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Full root={{ onValueChange }} />);
    await user.click(input());
    await user.keyboard('12{Enter}');
    expect(onValueChange).toHaveBeenLastCalledWith(12);
    await user.clear(input());
    await user.keyboard('7{Tab}');
    expect(onValueChange).toHaveBeenLastCalledWith(7);
  });

  it('does not step on the mouse wheel', () => {
    render(<Full root={{ defaultValue: 5 }} />);
    input().focus();
    fireEvent.wheel(input(), { deltaY: -100 });
    expect(input().value).toBe('5');
  });

  it('arrows are the same in right to left', async () => {
    const user = userEvent.setup();
    render(
      <div dir="rtl">
        <Full root={{ defaultValue: 5 }} />
      </div>,
    );
    input().focus();
    await user.keyboard('{ArrowUp}');
    expect(input().value).toBe('6');
  });
});

describe('NumberInput steppers', () => {
  it('a click on each stepper steps the value and reaches onValueChange', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Full root={{ defaultValue: 3, onValueChange }} />);
    await user.click(screen.getByTestId('inc'));
    expect(onValueChange).toHaveBeenLastCalledWith(4);
    await user.click(screen.getByTestId('dec'));
    await user.click(screen.getByTestId('dec'));
    expect(onValueChange).toHaveBeenLastCalledWith(2);
    expect(input().value).toBe('2');
  });

  it('a stepper is disabled at its bound, with data-disabled', () => {
    render(<Full root={{ defaultValue: 9, min: 0, max: 9 }} />);
    expect(screen.getByTestId('inc')).toBeDisabled();
    expect(screen.getByTestId('inc').hasAttribute('data-disabled')).toBe(true);
    expect(screen.getByTestId('dec')).not.toBeDisabled();
    expect(screen.getByTestId('dec').hasAttribute('data-disabled')).toBe(false);
  });

  it('an aria-label or aria-labelledby on a stepper, or on its asChild child, replaces the default name', () => {
    render(
      <NumberInputRoot>
        <NumberInputInput aria-label="Q" />
        <span id="n">Fewer</span>
        <NumberInputDecrement aria-labelledby="n" data-testid="d" />
        <NumberInputIncrement aria-label="More" data-testid="i" />
        <NumberInputIncrement asChild>
          <button aria-label="Child more" data-testid="c" />
        </NumberInputIncrement>
      </NumberInputRoot>,
    );
    expect(screen.getByRole('button', { name: 'Fewer' })).toBe(screen.getByTestId('d'));
    expect(screen.getByRole('button', { name: 'More' })).toBe(screen.getByTestId('i'));
    expect(screen.getByRole('button', { name: 'Child more' })).toBe(screen.getByTestId('c'));
    expect(screen.getByTestId('i').hasAttribute('aria-hidden')).toBe(false);
    expect(screen.getByTestId('d').hasAttribute('aria-label')).toBe(false);
  });

  it('puts the stepper classes (shared, plus one placing class) on each stepper', () => {
    render(<Full />);
    const inc = screen.getByTestId('inc').className.split(' ');
    const dec = screen.getByTestId('dec').className.split(' ');
    expect(inc[0]).toBe(dec[0]);
    expect(inc[1]).not.toBe(dec[1]);
  });
});

describe('NumberInput controlled and uncontrolled', () => {
  it('uncontrolled: defaultValue shows, and a step changes it', async () => {
    const user = userEvent.setup();
    render(<Full root={{ defaultValue: 4 }} />);
    expect(input().value).toBe('4');
    await user.click(screen.getByTestId('inc'));
    expect(input().value).toBe('5');
  });

  it('controlled: the value follows the prop, and a step reports without moving it', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(<Full root={{ value: 4, onValueChange }} />);
    await user.click(screen.getByTestId('inc'));
    expect(onValueChange).toHaveBeenLastCalledWith(5);
    expect(input().value).toBe('4');
    rerender(<Full root={{ value: 8, onValueChange }} />);
    expect(input().value).toBe('8');
  });

  it('a stateful parent can drive it', async () => {
    const user = userEvent.setup();
    function Parent() {
      const [value, setValue] = useState<number | null>(1);
      return (
        <>
          <Full root={{ value, onValueChange: setValue }} />
          <output data-testid="out">{String(value)}</output>
        </>
      );
    }
    render(<Parent />);
    await user.click(screen.getByTestId('inc'));
    expect(screen.getByTestId('out').textContent).toBe('2');
    await user.click(input());
    await user.clear(input());
    await user.keyboard('{Tab}');
    expect(screen.getByTestId('out').textContent).toBe('null');
  });
});

describe('NumberInput forwarded props, refs and asChild', () => {
  it('forwards a ref to each of the four parts', () => {
    const root = createRef<HTMLDivElement>();
    const field = createRef<HTMLInputElement>();
    const inc = createRef<HTMLButtonElement>();
    const dec = createRef<HTMLButtonElement>();
    render(
      <NumberInputRoot ref={root}>
        <NumberInputInput ref={field} aria-label="Q" />
        <NumberInputDecrement ref={dec} />
        <NumberInputIncrement ref={inc} />
      </NumberInputRoot>,
    );
    expect(root.current).toBeInstanceOf(HTMLDivElement);
    expect(field.current).toBe(screen.getByRole('spinbutton'));
    expect(inc.current).toBeInstanceOf(HTMLButtonElement);
    expect(dec.current).toBeInstanceOf(HTMLButtonElement);
  });

  it('spreads DOM props on each part and keeps the consumer className', () => {
    render(
      <NumberInputRoot data-x="r" className="r">
        <NumberInputInput aria-label="Q" data-x="i" className="i" />
        <NumberInputIncrement data-x="p" className="p" />
        <NumberInputDecrement data-x="m" className="m" />
      </NumberInputRoot>,
    );
    for (const key of ['r', 'i', 'p', 'm']) {
      const element = document.querySelector(`[data-x="${key}"]`) as HTMLElement;
      expect(element.classList.contains(key)).toBe(true);
    }
  });

  it('forwards readOnly and disabled from the Root to the input and the steppers', () => {
    const { rerender } = render(<Full root={{ readOnly: true, defaultValue: 2 }} />);
    expect(input().readOnly).toBe(true);
    expect(input().getAttribute('aria-readonly')).toBe('true');
    expect(input().hasAttribute('data-readonly')).toBe(true);
    expect(screen.getByTestId('inc')).toBeDisabled();
    rerender(<Full root={{ disabled: true, defaultValue: 2 }} />);
    expect(input().disabled).toBe(true);
    expect(input().hasAttribute('data-disabled')).toBe(true);
    expect(screen.getByTestId('dec')).toBeDisabled();
  });

  it('asChild works on all four parts, keeping props, ref and the recipe classes', async () => {
    const user = userEvent.setup();
    const root = createRef<HTMLElement>();
    const field = createRef<HTMLInputElement>();
    const inc = createRef<HTMLButtonElement>();
    const dec = createRef<HTMLButtonElement>();
    const onValueChange = vi.fn();
    render(
      <NumberInputRoot
        asChild
        ref={root as React.Ref<HTMLDivElement>}
        defaultValue={1}
        onValueChange={onValueChange}
      >
        <section data-testid="root">
          <NumberInputInput asChild ref={field}>
            <input data-testid="input" aria-label="Q" className="custom" />
          </NumberInputInput>
          <NumberInputDecrement asChild ref={dec}>
            <button data-testid="dec" className="custom-d">
              less
            </button>
          </NumberInputDecrement>
          <NumberInputIncrement asChild ref={inc}>
            <button data-testid="inc" className="custom-i">
              more
            </button>
          </NumberInputIncrement>
        </section>
      </NumberInputRoot>,
    );
    expect(screen.getByTestId('root').tagName).toBe('SECTION');
    expect(root.current).toBe(screen.getByTestId('root'));
    expect(field.current).toBe(input());
    expect(input().getAttribute('role')).toBe('spinbutton');
    expect(input().className).toContain('custom');
    expect(input().getAttribute('data-panux-control')).toBe('number-input outline md accent');
    expect(inc.current?.textContent).toBe('more');
    expect(dec.current?.textContent).toBe('less');
    await user.click(screen.getByTestId('inc'));
    expect(onValueChange).toHaveBeenLastCalledWith(2);
    expect(screen.getByTestId('inc').className).toContain('custom-i');
  });
});

describe('NumberInput compound misuse', () => {
  it.each([
    ['Input', <NumberInputInput key="a" aria-label="Q" />, 'NumberInput.Input'],
    ['Increment', <NumberInputIncrement key="b" />, 'NumberInput.Increment'],
    ['Decrement', <NumberInputDecrement key="c" />, 'NumberInput.Decrement'],
  ])('%s outside NumberInput.Root throws a clear error', (_name, node, part) => {
    expect(() => render(node)).toThrow(
      new RegExp(`${part.replace('.', '\\.')}.*NumberInput\\.Root`),
    );
  });
});

describe('NumberInput forms', () => {
  function FormFixture({ children, ...rest }: { children?: ReactNode } & Record<string, unknown>) {
    return (
      <form data-testid="form">
        <Full root={{ name: 'qty', ...rest }} />
        {children}
      </form>
    );
  }

  it('submits the canonical value under the Root name, not the localised text', async () => {
    const user = userEvent.setup();
    render(
      <FormFixture locale="de-DE" formatOptions={{ useGrouping: true }} defaultValue={1234.5} />,
    );
    expect(input().value).toBe('1.234,5');
    expect(input().hasAttribute('name')).toBe(false);
    const data = new FormData(screen.getByTestId('form') as HTMLFormElement);
    expect(data.get('qty')).toBe('1234.5');
    await user.click(screen.getByTestId('inc'));
    expect(new FormData(screen.getByTestId('form') as HTMLFormElement).get('qty')).toBe('1236');
  });

  it('submits an empty string for an empty field', () => {
    render(<FormFixture />);
    expect(new FormData(screen.getByTestId('form') as HTMLFormElement).get('qty')).toBe('');
  });

  it('form.reset() returns an uncontrolled input to its default', async () => {
    const user = userEvent.setup();
    render(<FormFixture defaultValue={3} />);
    await user.click(screen.getByTestId('inc'));
    await user.click(screen.getByTestId('inc'));
    expect(input().value).toBe('5');
    (screen.getByTestId('form') as HTMLFormElement).reset();
    await vi.waitFor(() => expect(input().value).toBe('3'));
    expect(new FormData(screen.getByTestId('form') as HTMLFormElement).get('qty')).toBe('3');
  });
});

describe('NumberInput inside Field and Fieldset', () => {
  it('is named by Field.Label (for points at the input) and reads the Field state', () => {
    render(
      <FieldRoot invalid>
        <FieldLabel>Quantity</FieldLabel>
        <NumberInputRoot>
          <NumberInputInput data-testid="input" />
        </NumberInputRoot>
      </FieldRoot>,
    );
    expect(screen.getByRole('spinbutton', { name: 'Quantity' })).toBe(input());
    expect(input().getAttribute('aria-invalid')).toBe('true');
    expect(input().hasAttribute('data-invalid')).toBe(true);
  });

  it('a disabled Fieldset disables the input and the steppers', () => {
    render(
      <FieldsetRoot disabled>
        <FieldRoot>
          <FieldLabel>Quantity</FieldLabel>
          <NumberInputRoot defaultValue={1}>
            <NumberInputInput data-testid="input" />
            <NumberInputIncrement data-testid="inc" />
          </NumberInputRoot>
        </FieldRoot>
      </FieldsetRoot>,
    );
    expect(input().disabled).toBe(true);
    expect(screen.getByTestId('inc')).toBeDisabled();
  });
});
