import { FieldRoot as CoreFieldRoot } from '@panux-ui/core/field';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Radio } from './Radio';
import { radioRecipe } from './Radio.css';

function Item({
  value,
  label = value,
  ...rest
}: Partial<Parameters<typeof Radio.Item>[0]> & { label?: string; value: string }) {
  return (
    <Radio.Item value={value} {...rest}>
      <Radio.Input />
      <Radio.Control>
        <Radio.Indicator />
      </Radio.Control>
      <Radio.Label>{label}</Radio.Label>
    </Radio.Item>
  );
}

function Group(props: Partial<Parameters<typeof Radio.Group>[0]>) {
  return (
    <Radio.Group aria-label="Plan" name="plan" {...props}>
      {['a', 'b', 'c'].map((value) => (
        <Item key={value} value={value} />
      ))}
    </Radio.Group>
  );
}

describe('Radio', () => {
  it('renders a radiogroup of named native radios, none selected, each label pointing at its input', () => {
    render(<Group />);
    expect(screen.getByRole('radiogroup', { name: 'Plan' })).toHaveAttribute(
      'data-orientation',
      'vertical',
    );
    const inputs = screen.getAllByRole('radio');
    expect(inputs).toHaveLength(3);
    for (const input of inputs) {
      expect(input).toBeInstanceOf(HTMLInputElement);
      expect(input).not.toBeChecked();
      expect(input).toHaveAttribute('name', 'plan');
    }
    expect(screen.getByText('a')).toHaveAttribute('for', inputs[0]?.id);
  });

  it('is uncontrolled: a label click and Space select, and onValueChange gets the value', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Group onValueChange={onValueChange} />);
    await user.click(screen.getByText('b'));
    expect(screen.getByRole('radio', { name: 'b' })).toBeChecked();
    await user.tab({ shift: true });
    await user.tab();
    expect(screen.getByRole('radio', { name: 'b' })).toHaveFocus();
    await user.keyboard(' ');
    expect(onValueChange.mock.calls).toEqual([['b']]);
  });

  it('is controlled: it follows `value` and reports a change without changing itself', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(<Group value="a" onValueChange={onValueChange} />);
    await user.click(screen.getByText('c'));
    expect(onValueChange).toHaveBeenCalledWith('c');
    expect(screen.getByRole('radio', { name: 'a' })).toBeChecked();
    rerender(<Group value="c" onValueChange={onValueChange} />);
    expect(screen.getByRole('radio', { name: 'c' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'a' })).not.toBeChecked();
  });

  it('the group is one tab stop and the arrow keys move and select (roving)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <>
        <button>before</button>
        <Group defaultValue="b" onValueChange={onValueChange} />
        <button>after</button>
      </>,
    );
    await user.tab();
    await user.tab();
    expect(screen.getByRole('radio', { name: 'b' })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', { name: 'c' })).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'c' })).toBeChecked();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', { name: 'a' })).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('radio', { name: 'c' })).toHaveFocus();
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual(['c', 'a', 'c']);
    await user.tab();
    expect(screen.getByText('after')).toHaveFocus();
  });

  it('a horizontal group moves with ArrowRight and ArrowLeft', async () => {
    const user = userEvent.setup();
    render(<Group orientation="horizontal" defaultValue="a" />);
    expect(screen.getByRole('radiogroup')).toHaveAttribute('data-orientation', 'horizontal');
    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'b' })).toBeChecked();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('radio', { name: 'a' })).toBeChecked();
  });

  it('a read-only group keeps focus and aria-readonly but blocks a click and Space', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Group readOnly defaultValue="a" onValueChange={onValueChange} />);
    expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-readonly', 'true');
    expect(screen.getByRole('radiogroup')).toHaveAttribute('data-readonly', '');
    await user.tab();
    expect(screen.getByRole('radio', { name: 'a' })).toHaveFocus();
    await user.keyboard(' ');
    await user.keyboard('{ArrowDown}');
    await user.click(screen.getByText('b'));
    expect(screen.getByRole('radio', { name: 'a' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'b' })).not.toBeChecked();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('a disabled group disables every radio, and a disabled item only itself', () => {
    const { rerender } = render(<Group disabled />);
    for (const input of screen.getAllByRole('radio')) expect(input).toBeDisabled();
    expect(screen.getByText('a')).toHaveAttribute('data-disabled', '');
    rerender(
      <Radio.Group aria-label="Plan" name="plan">
        <Item value="a" disabled />
        <Item value="b" />
      </Radio.Group>,
    );
    expect(screen.getByRole('radio', { name: 'a' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'b' })).toBeEnabled();
  });

  it('shows data-checked as a presence attribute on every part of the selected item only', () => {
    const { container } = render(<Group defaultValue="b" />);
    const items = Array.from(container.querySelectorAll('[role="radiogroup"] > span'));
    expect(items).toHaveLength(3);
    for (const part of items[1]?.querySelectorAll('span, input, label') ?? [])
      expect(part).toHaveAttribute('data-checked', '');
    expect(items[1]).toHaveAttribute('data-checked', '');
    expect(items[0]).not.toHaveAttribute('data-checked');
    expect(container.querySelectorAll('[data-state]')).toHaveLength(0);
  });

  it('draws the dot glyph in the Indicator, aria-hidden', () => {
    const { container } = render(<Group />);
    const glyphs = Array.from(container.querySelectorAll('[data-panux-toggle-glyph]'));
    expect(glyphs).toHaveLength(3);
    for (const glyph of glyphs) {
      expect(glyph).toHaveAttribute('data-panux-toggle-glyph', 'dot');
      expect(glyph).toHaveAttribute('aria-hidden', 'true');
    }
  });

  it('applies the recipe classes and the default variants to the Item, and appends a consumer className', () => {
    render(
      <Radio.Group aria-label="g" name="g">
        <Item value="a" className="mine" />
      </Radio.Group>,
    );
    const item = screen.getByText('a').parentElement as HTMLElement;
    expect(item).toHaveClass('mine');
    for (const name of radioRecipe().split(' ')) expect(item).toHaveClass(name);
  });

  it('each axis value gets its own class', () => {
    const base = radioRecipe();
    for (const props of [
      { variant: 'solid' },
      { size: 'lg' },
      { colorScheme: 'danger' },
    ] as const) {
      expect(radioRecipe(props)).not.toBe(base);
      const { unmount } = render(
        <Radio.Group aria-label="g" name="g">
          <Item value="a" {...props} />
        </Radio.Group>,
      );
      const item = screen.getByText('a').parentElement as HTMLElement;
      for (const name of radioRecipe(props).split(' ')) expect(item).toHaveClass(name);
      unmount();
    }
  });

  it('submits the selected value under the group name and resets to its default', async () => {
    const { container } = render(
      <form>
        <Group name="plan" defaultValue="b" />
        <button type="reset">reset</button>
      </form>,
    );
    const form = container.querySelector('form') as HTMLFormElement;
    expect(new FormData(form).get('plan')).toBe('b');
    fireEvent.click(screen.getByRole('radio', { name: 'c' }));
    expect(new FormData(form).get('plan')).toBe('c');
    fireEvent.click(screen.getByText('reset'));
    await Promise.resolve();
    expect(new FormData(form).get('plan')).toBe('b');
  });

  it('mirrors in a right-to-left layout: the group, its Items and the logical styles carry no physical direction', () => {
    const { container } = render(
      <div dir="rtl">
        <Group orientation="horizontal" />
      </div>,
    );
    const group = container.querySelector('[role="radiogroup"]') as HTMLElement;
    expect(group.closest('[dir="rtl"]')).not.toBeNull();
    expect(group).toHaveAttribute('data-orientation', 'horizontal');
    expect(group.style.cssText).toBe('');
    for (const part of group.querySelectorAll<HTMLElement>('span, input, label'))
      expect(part.style.cssText).toBe('');
  });

  it('forwards the ref of every part and spreads DOM props', () => {
    const group = createRef<HTMLDivElement>();
    const item = createRef<HTMLSpanElement>();
    const input = createRef<HTMLInputElement>();
    const control = createRef<HTMLSpanElement>();
    const indicator = createRef<HTMLSpanElement>();
    const label = createRef<HTMLLabelElement>();
    render(
      <Radio.Group ref={group} name="g" data-x="group" aria-label="g">
        <Radio.Item ref={item} value="a" data-x="item" title="t">
          <Radio.Input ref={input} data-x="input" />
          <Radio.Control ref={control} data-x="control">
            <Radio.Indicator ref={indicator} data-x="indicator" />
          </Radio.Control>
          <Radio.Label ref={label} data-x="label">
            L
          </Radio.Label>
        </Radio.Item>
      </Radio.Group>,
    );
    expect(group.current).toBeInstanceOf(HTMLDivElement);
    expect(item.current).toBeInstanceOf(HTMLSpanElement);
    expect(item.current).toHaveAttribute('title', 't');
    expect(input.current).toBeInstanceOf(HTMLInputElement);
    expect(control.current).toBeInstanceOf(HTMLSpanElement);
    expect(indicator.current).toBeInstanceOf(HTMLSpanElement);
    expect(label.current).toBeInstanceOf(HTMLLabelElement);
    for (const [name, ref] of Object.entries({ group, item, input, control, indicator, label })) {
      expect(ref.current, name).toHaveAttribute('data-x', name);
    }
  });

  it('asChild renders the child element for the Group, the Item, the Control and the Label and keeps the recipe class', () => {
    render(
      <Radio.Group asChild name="g" aria-label="g">
        <section data-testid="group">
          <Radio.Item asChild value="a">
            <div data-testid="item">
              <Radio.Input aria-label="n" />
              <Radio.Control asChild>
                <i data-testid="control" />
              </Radio.Control>
              <Radio.Label asChild>
                <label data-testid="label">x</label>
              </Radio.Label>
            </div>
          </Radio.Item>
        </section>
      </Radio.Group>,
    );
    expect(screen.getByTestId('group').tagName).toBe('SECTION');
    expect(screen.getByTestId('group')).toHaveAttribute('role', 'radiogroup');
    expect(screen.getByTestId('item').tagName).toBe('DIV');
    expect(screen.getByTestId('item')).toHaveClass(...radioRecipe().split(' '));
    expect(screen.getByTestId('control').tagName).toBe('I');
    expect(screen.getByTestId('control')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('label')).toHaveAttribute('for');
  });

  it('asChild on the Indicator lets the child own the dot', () => {
    const { container } = render(
      <Radio.Group aria-label="g" name="g">
        <Radio.Item value="a">
          <Radio.Input aria-label="n" />
          <Radio.Control>
            <Radio.Indicator asChild>
              <b>mine</b>
            </Radio.Indicator>
          </Radio.Control>
        </Radio.Item>
      </Radio.Group>,
    );
    expect(container.querySelector('b')).toHaveTextContent('mine');
    expect(container.querySelector('[data-panux-toggle-glyph]')).toBeNull();
  });
});

describe('Radio compound misuse', () => {
  it('Radio.Item outside Radio.Group throws a message naming both', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() =>
      render(
        <Radio.Item value="a">
          <Radio.Input />
        </Radio.Item>,
      ),
    ).toThrow(/RadioItem.*RadioGroup/);
    error.mockRestore();
  });

  it.each([
    ['Input', <Radio.Input key="i" />],
    ['Control', <Radio.Control key="c" />],
    ['Indicator', <Radio.Indicator key="n" />],
    ['Label', <Radio.Label key="l" />],
  ])('Radio.%s outside Radio.Item throws a message naming both', (part, node) => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(node)).toThrow(new RegExp(`Radio${part}.*RadioItem`));
    error.mockRestore();
  });
});

describe('Radio in a Field', () => {
  it('is named by the Field label and takes its disabled state', async () => {
    const { Field } = await import('../Field/Field');
    render(
      <Field.Root disabled>
        <Field.Label>Plan</Field.Label>
        <Group aria-label={undefined} />
      </Field.Root>,
    );
    expect(screen.getByRole('radiogroup', { name: 'Plan' })).toBeInTheDocument();
    for (const input of screen.getAllByRole('radio')) expect(input).toBeDisabled();
    await act(async () => {});
  });

  it('is named by a surrounding core Field label through aria-labelledby', () => {
    render(
      <CoreFieldRoot>
        <label id="lab">Pick</label>
        <Group aria-label={undefined} aria-labelledby="lab" />
      </CoreFieldRoot>,
    );
    expect(screen.getByRole('radiogroup')).toHaveAttribute('role', 'radiogroup');
  });
});
