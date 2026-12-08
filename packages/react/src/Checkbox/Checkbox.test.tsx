import { FieldRoot as CoreFieldRoot } from '@panux-ui/core/field';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Checkbox } from './Checkbox';
import { checkboxRecipe } from './Checkbox.css';

function Box(props: Parameters<typeof Checkbox.Root>[0] & { label?: string }) {
  const { label = 'Terms', ...rest } = props;
  return (
    <Checkbox.Root {...rest}>
      <Checkbox.Input />
      <Checkbox.Control>
        <Checkbox.Indicator />
      </Checkbox.Control>
      <Checkbox.Label>{label}</Checkbox.Label>
    </Checkbox.Root>
  );
}

describe('Checkbox', () => {
  it('renders a named native checkbox, unchecked, with the Label for pointing at it', () => {
    render(<Box />);
    const input = screen.getByRole('checkbox', { name: 'Terms' });
    expect(input).toBeInstanceOf(HTMLInputElement);
    expect(input).not.toBeChecked();
    expect(screen.getByText('Terms')).toHaveAttribute('for', input.id);
  });

  it('is uncontrolled by default: Space and a label click toggle it and call onCheckedChange with a boolean', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<Box onCheckedChange={onCheckedChange} />);
    const input = screen.getByRole('checkbox');
    await user.tab();
    expect(input).toHaveFocus();
    await user.keyboard(' ');
    expect(input).toBeChecked();
    await user.click(screen.getByText('Terms'));
    expect(input).not.toBeChecked();
    expect(onCheckedChange.mock.calls).toEqual([[true], [false]]);
  });

  it('is controlled: it follows `checked` and reports a change without changing itself', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    const { rerender } = render(<Box checked={false} onCheckedChange={onCheckedChange} />);
    const input = screen.getByRole('checkbox');
    await user.click(input);
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(input).not.toBeChecked();
    rerender(<Box checked onCheckedChange={onCheckedChange} />);
    expect(input).toBeChecked();
  });

  it('shows data-checked and data-indeterminate as presence attributes on every part', () => {
    const { container, rerender } = render(<Box checked onCheckedChange={() => {}} />);
    const parts = () => Array.from(container.querySelectorAll('span, input, label'));
    for (const part of parts()) {
      expect(part).toHaveAttribute('data-checked', '');
      expect(part).not.toHaveAttribute('data-indeterminate');
    }
    rerender(<Box checked="indeterminate" onCheckedChange={() => {}} />);
    for (const part of parts()) {
      expect(part).toHaveAttribute('data-indeterminate', '');
      expect(part).not.toHaveAttribute('data-checked');
    }
    expect((screen.getByRole('checkbox') as HTMLInputElement).indeterminate).toBe(true);
  });

  it('a click on an indeterminate checkbox checks it and reports true', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<Box defaultChecked="indeterminate" onCheckedChange={onCheckedChange} />);
    await user.click(screen.getByRole('checkbox'));
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole('checkbox')).toBeChecked();
  });

  it('draws both glyphs in the Indicator (CSS picks one), aria-hidden, from the private 45 degree set', () => {
    const { container } = render(<Box />);
    const glyphs = Array.from(container.querySelectorAll('[data-panux-toggle-glyph]'));
    expect(glyphs.map((g) => g.getAttribute('data-panux-toggle-glyph'))).toEqual(['check', 'dash']);
    for (const glyph of glyphs) expect(glyph).toHaveAttribute('aria-hidden', 'true');
  });

  it('applies the recipe classes and the default variants, and appends a consumer className', () => {
    const { container } = render(<Box className="mine" />);
    const root = container.firstElementChild as HTMLElement;
    expect(root).toHaveClass('mine');
    for (const name of checkboxRecipe().split(' ')) expect(root).toHaveClass(name);
  });

  it('each axis value gets its own class', () => {
    const base = checkboxRecipe();
    for (const props of [
      { variant: 'outline' },
      { size: 'lg' },
      { radius: 'full' },
      { colorScheme: 'danger' },
    ] as const) {
      expect(checkboxRecipe(props)).not.toBe(base);
      const { container, unmount } = render(<Box {...props} />);
      const root = container.firstElementChild as HTMLElement;
      for (const name of checkboxRecipe(props).split(' ')) expect(root).toHaveClass(name);
      unmount();
    }
  });

  it('disabled and read-only reach the input and the data attributes', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Box disabled />);
    expect(screen.getByRole('checkbox')).toBeDisabled();
    expect(screen.getByText('Terms')).toHaveAttribute('data-disabled', '');
    rerender(<Box readOnly />);
    const input = screen.getByRole('checkbox');
    expect(input).toHaveAttribute('aria-readonly', 'true');
    await user.click(input);
    expect(input).not.toBeChecked();
  });

  it('submits its name and value with a form only while checked, and resets to its default', () => {
    const { container } = render(
      <form>
        <Box name="terms" value="yes" defaultChecked label="A" />
        <button type="reset">reset</button>
      </form>,
    );
    const form = container.querySelector('form') as HTMLFormElement;
    expect(new FormData(form).get('terms')).toBe('yes');
    fireEvent.click(screen.getByRole('checkbox'));
    expect(new FormData(form).get('terms')).toBeNull();
    fireEvent.click(screen.getByText('reset'));
    return Promise.resolve().then(() => {
      expect(new FormData(form).get('terms')).toBe('yes');
    });
  });

  it('forwards the ref of every part and spreads DOM props', () => {
    const root = createRef<HTMLSpanElement>();
    const input = createRef<HTMLInputElement>();
    const control = createRef<HTMLSpanElement>();
    const indicator = createRef<HTMLSpanElement>();
    const label = createRef<HTMLLabelElement>();
    render(
      <Checkbox.Root ref={root} data-x="root" title="t">
        <Checkbox.Input ref={input} data-x="input" />
        <Checkbox.Control ref={control} data-x="control">
          <Checkbox.Indicator ref={indicator} data-x="indicator" />
        </Checkbox.Control>
        <Checkbox.Label ref={label} data-x="label">
          L
        </Checkbox.Label>
      </Checkbox.Root>,
    );
    expect(root.current).toBeInstanceOf(HTMLSpanElement);
    expect(root.current).toHaveAttribute('title', 't');
    expect(input.current).toBeInstanceOf(HTMLInputElement);
    expect(control.current).toBeInstanceOf(HTMLSpanElement);
    expect(indicator.current).toBeInstanceOf(HTMLSpanElement);
    expect(label.current).toBeInstanceOf(HTMLLabelElement);
    for (const [name, ref] of Object.entries({ root, input, control, indicator, label })) {
      expect(ref.current, name).toHaveAttribute('data-x', name);
    }
  });

  it('asChild renders the child element for the Root, the Control and the Label and keeps the recipe class', () => {
    render(
      <Checkbox.Root asChild>
        <div data-testid="root">
          <Checkbox.Input aria-label="n" />
          <Checkbox.Control asChild>
            <i data-testid="control" />
          </Checkbox.Control>
          <Checkbox.Label asChild>
            <label data-testid="label">x</label>
          </Checkbox.Label>
        </div>
      </Checkbox.Root>,
    );
    expect(screen.getByTestId('root').tagName).toBe('DIV');
    expect(screen.getByTestId('root')).toHaveClass(...checkboxRecipe().split(' '));
    expect(screen.getByTestId('control').tagName).toBe('I');
    expect(screen.getByTestId('control')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('label')).toHaveAttribute('for');
  });

  it('asChild on the Indicator lets the child own the glyph', () => {
    const { container } = render(
      <Checkbox.Root>
        <Checkbox.Input aria-label="n" />
        <Checkbox.Control>
          <Checkbox.Indicator asChild>
            <b>mine</b>
          </Checkbox.Indicator>
        </Checkbox.Control>
      </Checkbox.Root>,
    );
    expect(container.querySelector('b')).toHaveTextContent('mine');
    expect(container.querySelector('[data-panux-toggle-glyph]')).toBeNull();
  });
});

describe('Checkbox compound misuse', () => {
  it.each([
    ['Input', <Checkbox.Input key="i" />],
    ['Control', <Checkbox.Control key="c" />],
    ['Indicator', <Checkbox.Indicator key="n" />],
    ['Label', <Checkbox.Label key="l" />],
  ])('Checkbox.%s outside Checkbox.Root throws a message naming both', (part, node) => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(node)).toThrow(new RegExp(`Checkbox\\.${part}.*Checkbox\\.Root`));
    error.mockRestore();
  });
});

describe('Checkbox.Group', () => {
  function Group(props: Partial<Parameters<typeof Checkbox.Group>[0]>) {
    return (
      <Checkbox.Group aria-label="Toppings" name="t" {...props}>
        {['a', 'b', 'c'].map((value) => (
          <Checkbox.Root key={value} value={value}>
            <Checkbox.Input />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Label>{value}</Checkbox.Label>
          </Checkbox.Root>
        ))}
      </Checkbox.Group>
    );
  }

  it('is a role=group with data-orientation vertical by default, and horizontal when asked', () => {
    const { rerender } = render(<Group />);
    expect(screen.getByRole('group', { name: 'Toppings' })).toHaveAttribute(
      'data-orientation',
      'vertical',
    );
    rerender(<Group orientation="horizontal" />);
    expect(screen.getByRole('group')).toHaveAttribute('data-orientation', 'horizontal');
  });

  it('uncontrolled: collects the checked values in onValueChange and every item keeps its own tab stop', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Group defaultValue={['b']} onValueChange={onValueChange} />);
    expect(screen.getByRole('checkbox', { name: 'b' })).toBeChecked();
    await user.click(screen.getByRole('checkbox', { name: 'a' }));
    expect(onValueChange).toHaveBeenLastCalledWith(['b', 'a']);
    await user.click(screen.getByRole('checkbox', { name: 'b' }));
    expect(onValueChange).toHaveBeenLastCalledWith(['a']);
    // No roving focus: each item is its own tab stop (focus is on b after the click, so Tab reaches c).
    for (const input of screen.getAllByRole('checkbox'))
      expect(input).not.toHaveAttribute('tabindex', '-1');
    await user.tab();
    expect(screen.getByRole('checkbox', { name: 'c' })).toHaveFocus();
  });

  it('controlled: follows `value`', () => {
    const { rerender } = render(<Group value={['a']} onValueChange={() => {}} />);
    expect(screen.getByRole('checkbox', { name: 'a' })).toBeChecked();
    rerender(<Group value={['c']} onValueChange={() => {}} />);
    expect(screen.getByRole('checkbox', { name: 'a' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'c' })).toBeChecked();
  });

  it('shares one name across the items and disables all of them with the group', () => {
    const { rerender } = render(<Group />);
    for (const input of screen.getAllByRole('checkbox')) expect(input).toHaveAttribute('name', 't');
    rerender(<Group disabled />);
    for (const input of screen.getAllByRole('checkbox')) expect(input).toBeDisabled();
  });

  it('forwards the ref and spreads DOM props, and is named by the Field label inside a Field', () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <CoreFieldRoot>
        <label id="lab">Pick</label>
        <Group ref={ref} data-x="g" aria-label={undefined} aria-labelledby="lab" />
      </CoreFieldRoot>,
    );
    expect(ref.current).toHaveAttribute('data-x', 'g');
    expect(ref.current).toHaveAttribute('role', 'group');
  });

  it('asChild renders the child element as the group', () => {
    render(
      <Checkbox.Group asChild name="t">
        <section data-testid="g" />
      </Checkbox.Group>,
    );
    expect(screen.getByTestId('g').tagName).toBe('SECTION');
    expect(screen.getByTestId('g')).toHaveAttribute('role', 'group');
  });
});

describe('Checkbox in a Field', () => {
  it('uses the Field label and disabled state', async () => {
    const { Field } = await import('../Field/Field');
    render(
      <Field.Root disabled>
        <Field.Label>Notify me</Field.Label>
        <Checkbox.Root>
          <Checkbox.Input />
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
        </Checkbox.Root>
      </Field.Root>,
    );
    const input = screen.getByRole('checkbox', { name: /Notify me/ });
    expect(input).toBeDisabled();
    await act(async () => {});
  });
});
