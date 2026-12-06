import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, startTransition, useState, type ReactNode } from 'react';
import { requestFormReset } from 'react-dom';
import { describe, expect, it, vi } from 'vitest';
import { FieldRoot, FieldsetLegend, FieldsetRoot } from '../Field/Field';
import { RadioFixture, silenceConsoleError, tick } from '../Checkbox/toggleTestUtils';
import {
  RadioControl,
  RadioGroup,
  RadioIndicator,
  RadioInput,
  RadioItem,
  RadioLabel,
  useRadioGroupContext,
  useRadioItemContext,
} from './RadioGroup';

const item = (name: string) => screen.getByTestId(`input-${name}`) as HTMLInputElement;
const selected = () => ['a', 'b', 'c'].filter((name) => item(name).checked);

describe('RadioGroup: state and native behaviour', () => {
  it('renders a radiogroup of native radios, each named by its Label', () => {
    render(<RadioFixture aria-label="Size" />);
    expect(screen.getByRole('radiogroup', { name: 'Size' })).toBe(screen.getByTestId('group'));
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(item('a').type).toBe('radio');
    expect(screen.getByRole('radio', { name: 'b' })).toBe(item('b'));
    expect(screen.getByTestId('label-a')).toHaveAttribute('for', item('a').id);
  });

  it('nothing is selected by default and defaultValue selects one', () => {
    const { unmount } = render(<RadioFixture aria-label="g" />);
    expect(selected()).toEqual([]);
    unmount();
    render(<RadioFixture aria-label="g" defaultValue="b" />);
    expect(selected()).toEqual(['b']);
  });

  it('uncontrolled: a click selects, moves the selection and onValueChange gets the value', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<RadioFixture aria-label="g" onValueChange={onValueChange} />);
    await user.click(item('a'));
    await user.click(screen.getByTestId('label-c'));
    expect(selected()).toEqual(['c']);
    expect(onValueChange.mock.calls).toEqual([['a'], ['c']]);
  });

  it('clicking the selected radio again changes nothing and calls nothing', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<RadioFixture aria-label="g" defaultValue="a" onValueChange={onValueChange} />);
    await user.click(item('a'));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(selected()).toEqual(['a']);
  });

  it('controlled: the selection follows the prop, and a consumer that ignores the change keeps it', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(
      <RadioFixture aria-label="g" value="a" onValueChange={onValueChange} />,
    );
    await user.click(item('b'));
    expect(onValueChange).toHaveBeenCalledWith('b');
    expect(selected()).toEqual(['a']);
    rerender(<RadioFixture aria-label="g" value="b" onValueChange={onValueChange} />);
    expect(selected()).toEqual(['b']);
    expect(screen.getByTestId('item-b')).toHaveAttribute('data-checked', '');
  });

  it('the empty string controlled value means nothing is selected', () => {
    render(<RadioFixture aria-label="g" value="" onValueChange={() => {}} />);
    expect(selected()).toEqual([]);
  });

  it('the arrow keys move the selection and select (the browser-native roving, one tab stop)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <>
        <button type="button">before</button>
        <RadioFixture aria-label="g" name="n" defaultValue="a" onValueChange={onValueChange} />
        <button type="button">after</button>
      </>,
    );
    await user.tab();
    await user.tab();
    expect(item('a')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(item('b')).toHaveFocus();
    expect(selected()).toEqual(['b']);
    await user.keyboard('{ArrowRight}');
    expect(selected()).toEqual(['c']);
    expect(onValueChange.mock.calls).toEqual([['b'], ['c']]);
    await user.tab();
    expect(screen.getByRole('button', { name: 'after' })).toHaveFocus();
  });

  it('exposes data-checked on every part of the selected item only, and the Field attributes', () => {
    render(<RadioFixture aria-label="g" defaultValue="b" />);
    for (const id of ['item-b', 'input-b', 'control-b', 'indicator-b', 'label-b']) {
      expect(screen.getByTestId(id)).toHaveAttribute('data-checked', '');
    }
    for (const id of ['item-a', 'input-a', 'control-a', 'indicator-a', 'label-a']) {
      expect(screen.getByTestId(id)).not.toHaveAttribute('data-checked');
    }
    expect(screen.getByTestId('group')).not.toHaveAttribute('data-checked');
    expect(screen.getByTestId('item-a')).not.toHaveAttribute('data-state');
  });

  it('data-orientation is vertical by default and horizontal on request, on the group only', () => {
    const { rerender } = render(<RadioFixture aria-label="g" />);
    expect(screen.getByTestId('group')).toHaveAttribute('data-orientation', 'vertical');
    rerender(<RadioFixture aria-label="g" orientation="horizontal" />);
    expect(screen.getByTestId('group')).toHaveAttribute('data-orientation', 'horizontal');
    expect(screen.getByTestId('item-a')).not.toHaveAttribute('data-orientation');
    expect(screen.getByTestId('group')).not.toHaveAttribute('aria-orientation');
  });
});

describe('RadioGroup: name and the form', () => {
  const data = () => new FormData(screen.getByTestId('form') as HTMLFormElement);

  it('every radio shares the consumer name and submits the selected value under it', () => {
    render(
      <form data-testid="form">
        <RadioFixture aria-label="g" name="size" defaultValue="b" />
      </form>,
    );
    for (const name of ['a', 'b', 'c']) expect(item(name).name).toBe('size');
    expect(data().get('size')).toBe('b');
  });

  it('nothing submits when nothing is selected', () => {
    render(
      <form data-testid="form">
        <RadioFixture aria-label="g" name="size" />
      </form>,
    );
    expect(data().has('size')).toBe(false);
  });

  it('without a name every radio shares one generated name, so the browser still groups them', () => {
    render(<RadioFixture aria-label="g" />);
    const generated = item('a').name;
    expect(generated).not.toBe('');
    expect(item('b').name).toBe(generated);
    expect(item('c').name).toBe(generated);
  });

  it('two groups without a name get different generated names (selecting in one leaves the other)', async () => {
    const user = userEvent.setup();
    render(
      <>
        <RadioFixture aria-label="one" items={['a', 'b']} defaultValue="a" />
        <div data-testid="second">
          <RadioFixture aria-label="two" items={['x', 'y']} />
        </div>
      </>,
    );
    const second = screen.getByTestId('second').querySelectorAll('input');
    expect(second[0]!.name).not.toBe(item('a').name);
    await user.click(second[0]!);
    expect(item('a').checked).toBe(true);
  });

  it('required applies to every radio of the group, and an unselected required group blocks a native submit', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
    render(
      <form data-testid="form" onSubmit={onSubmit}>
        <RadioFixture aria-label="g" name="size" required />
        <button type="submit">Send</button>
      </form>,
    );
    for (const name of ['a', 'b', 'c']) expect(item(name)).toBeRequired();
    expect((screen.getByTestId('form') as HTMLFormElement).checkValidity()).toBe(false);
    expect(item('a').validity.valueMissing).toBe(true);
    await user.click(item('b'));
    expect((screen.getByTestId('form') as HTMLFormElement).checkValidity()).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('a non-required group sets no required on any radio', () => {
    render(<RadioFixture aria-label="g" />);
    for (const name of ['a', 'b', 'c']) expect(item(name)).not.toBeRequired();
  });

  describe('reset', () => {
    function ResettableForm({ children }: { children: ReactNode }) {
      return (
        <form data-testid="form">
          {children}
          <button type="reset">Reset</button>
        </form>
      );
    }

    it('a reset button returns an uncontrolled group to defaultValue without calling onValueChange', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(
        <ResettableForm>
          <RadioFixture aria-label="g" name="n" defaultValue="b" onValueChange={onValueChange} />
        </ResettableForm>,
      );
      await user.click(item('c'));
      onValueChange.mockClear();
      await user.click(screen.getByRole('button', { name: 'Reset' }));
      await tick();
      expect(selected()).toEqual(['b']);
      expect(screen.getByTestId('item-b')).toHaveAttribute('data-checked', '');
      expect(screen.getByTestId('item-c')).not.toHaveAttribute('data-checked');
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it('form.reset() returns an empty default to nothing selected', async () => {
      const user = userEvent.setup();
      render(
        <ResettableForm>
          <RadioFixture aria-label="g" name="n" />
        </ResettableForm>,
      );
      await user.click(item('a'));
      act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
      await tick();
      expect(selected()).toEqual([]);
      expect(screen.getByTestId('item-a')).not.toHaveAttribute('data-checked');
    });

    it("React 19's requestFormReset resets it too", async () => {
      const user = userEvent.setup();
      render(
        <ResettableForm>
          <RadioFixture aria-label="g" name="n" defaultValue="a" />
        </ResettableForm>,
      );
      await user.click(item('c'));
      await act(async () => {
        startTransition(() => {
          requestFormReset(screen.getByTestId('form') as HTMLFormElement);
        });
      });
      await tick();
      expect(selected()).toEqual(['a']);
    });

    it('a controlled group follows its state after a reset', async () => {
      const user = userEvent.setup();
      function Host() {
        const [value, setValue] = useState('a');
        return (
          <ResettableForm>
            <RadioFixture aria-label="g" name="n" value={value} onValueChange={setValue} />
          </ResettableForm>
        );
      }
      render(<Host />);
      await user.click(item('c'));
      await user.click(screen.getByRole('button', { name: 'Reset' }));
      await tick();
      expect(selected()).toEqual(['c']);
    });
  });
});

describe('RadioGroup: disabled and read-only', () => {
  it('disabled disables every radio and reaches the data attributes; an item can be disabled alone', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(
      <RadioFixture aria-label="g" disabled onValueChange={onValueChange} />,
    );
    for (const name of ['a', 'b', 'c']) expect(item(name)).toBeDisabled();
    expect(screen.getByTestId('group')).toHaveAttribute('data-disabled', '');
    expect(screen.getByTestId('control-b')).toHaveAttribute('data-disabled', '');
    await user.click(item('a'));
    expect(onValueChange).not.toHaveBeenCalled();
    rerender(<RadioFixture aria-label="g" disabledItems={['b']} onValueChange={onValueChange} />);
    expect(item('a')).toBeEnabled();
    expect(item('b')).toBeDisabled();
    expect(screen.getByTestId('item-b')).toHaveAttribute('data-disabled', '');
    expect(screen.getByTestId('group')).not.toHaveAttribute('data-disabled');
  });

  it('a disabled Fieldset disables the group and its legend is exempt', () => {
    render(
      <FieldsetRoot disabled>
        <FieldsetLegend>
          <RadioFixture aria-label="legend group" items={['l']} />
        </FieldsetLegend>
        <RadioFixture aria-label="body group" items={['x']} />
      </FieldsetRoot>,
    );
    expect(screen.getByTestId('input-x')).toBeDisabled();
    expect(screen.getByTestId('input-l')).toBeEnabled();
  });

  it('a Field state reaches the group: required and disabled', () => {
    render(
      <FieldRoot required disabled>
        <RadioFixture aria-label="g" />
      </FieldRoot>,
    );
    expect(item('a')).toBeDisabled();
    expect(screen.getByTestId('group')).toHaveAttribute('data-required', '');
    expect(screen.getByTestId('item-a')).toHaveAttribute('data-required', '');
  });

  it('read-only blocks clicks and the labels, sets aria-readonly on the group and keeps the radios focusable', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <RadioFixture
        aria-label="g"
        name="n"
        readOnly
        defaultValue="a"
        onValueChange={onValueChange}
      />,
    );
    expect(screen.getByTestId('group')).toHaveAttribute('aria-readonly', 'true');
    expect(item('a')).not.toHaveAttribute('aria-readonly');
    await user.click(item('b'));
    await user.click(screen.getByTestId('label-c'));
    await tick();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(selected()).toEqual(['a']);
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    await user.tab();
    expect(item('a')).toHaveFocus();
  });

  it('read-only blocks Space on a radio (the keydown and keyup are default-prevented)', () => {
    render(<RadioFixture aria-label="g" readOnly />);
    expect(fireEvent.keyDown(item('a'), { key: ' ' })).toBe(false);
    expect(fireEvent.keyUp(item('a'), { key: ' ' })).toBe(false);
  });

  it('a read-only group is never natively required, and a not-read-only one has no aria-readonly', () => {
    const { rerender } = render(<RadioFixture aria-label="g" readOnly required />);
    expect(item('a')).not.toBeRequired();
    expect(screen.getByTestId('group')).toHaveAttribute('data-required', '');
    rerender(<RadioFixture aria-label="g" required />);
    expect(item('a')).toBeRequired();
    expect(screen.getByTestId('group')).not.toHaveAttribute('aria-readonly');
  });

  it('invalid sets aria-invalid on the group, not on the radios', () => {
    render(<RadioFixture aria-label="g" invalid />);
    expect(screen.getByTestId('group')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('group')).toHaveAttribute('data-invalid', '');
    expect(item('a')).not.toHaveAttribute('aria-invalid');
    expect(screen.getByTestId('item-a')).toHaveAttribute('data-invalid', '');
  });
});

describe('RadioGroup: asChild, refs and DOM props', () => {
  it('Group asChild renders the child with role=radiogroup and forwards the ref', () => {
    const ref = createRef<HTMLElement>();
    render(
      <RadioGroup asChild ref={ref as never} aria-label="g" data-testid="group">
        <section />
      </RadioGroup>,
    );
    const group = screen.getByTestId('group');
    expect(group.tagName).toBe('SECTION');
    expect(group).toHaveAttribute('role', 'radiogroup');
    expect(ref.current).toBe(group);
  });

  it('every part of an item takes asChild and keeps its attributes', () => {
    render(
      <RadioGroup aria-label="g" defaultValue="a">
        <RadioItem value="a" asChild>
          <li data-testid="item">
            <RadioInput data-testid="input" />
            <RadioControl asChild>
              <i data-testid="control" />
            </RadioControl>
            <RadioIndicator asChild>
              <b data-testid="indicator" />
            </RadioIndicator>
            <RadioLabel asChild>
              <label data-testid="label">A</label>
            </RadioLabel>
          </li>
        </RadioItem>
      </RadioGroup>,
    );
    expect(screen.getByTestId('control').tagName).toBe('I');
    expect(screen.getByTestId('control')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('control')).toHaveAttribute('data-checked', '');
    expect(screen.getByTestId('indicator').tagName).toBe('B');
    expect(screen.getByTestId('label')).toHaveAttribute(
      'for',
      (screen.getByTestId('input') as HTMLInputElement).id,
    );
  });

  it('Input asChild merges the radio attributes onto the child input', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <RadioGroup aria-label="g" name="n" onValueChange={onValueChange}>
        <RadioItem value="a">
          <RadioInput asChild>
            <input data-testid="input" className="child" aria-label="child" />
          </RadioInput>
        </RadioItem>
      </RadioGroup>,
    );
    const input = screen.getByTestId('input') as HTMLInputElement;
    expect(input).toHaveClass('child');
    expect(input.type).toBe('radio');
    expect(input.name).toBe('n');
    expect(input.value).toBe('a');
    await user.click(input);
    expect(onValueChange).toHaveBeenCalledWith('a');
  });

  it('forwards the ref of every part', () => {
    const refs = {
      group: createRef<HTMLDivElement>(),
      item: createRef<HTMLSpanElement>(),
      input: createRef<HTMLInputElement>(),
      control: createRef<HTMLSpanElement>(),
      indicator: createRef<HTMLSpanElement>(),
      label: createRef<HTMLLabelElement>(),
    };
    render(
      <RadioGroup ref={refs.group} aria-label="g">
        <RadioItem ref={refs.item} value="a">
          <RadioInput ref={refs.input} />
          <RadioControl ref={refs.control}>
            <RadioIndicator ref={refs.indicator} />
          </RadioControl>
          <RadioLabel ref={refs.label}>A</RadioLabel>
        </RadioItem>
      </RadioGroup>,
    );
    expect(refs.group.current?.getAttribute('role')).toBe('radiogroup');
    expect(refs.item.current?.tagName).toBe('SPAN');
    expect(refs.input.current?.type).toBe('radio');
    expect(refs.control.current?.tagName).toBe('SPAN');
    expect(refs.indicator.current?.tagName).toBe('SPAN');
    expect(refs.label.current?.tagName).toBe('LABEL');
  });

  it('spreads DOM props on every part and honours a consumer id on the input and the group', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <RadioGroup id="grp" aria-label="g" data-x="group" className="g">
        <RadioItem value="a" data-x="item" className="i">
          <RadioInput id="mine" data-x="input" onClick={onClick} />
          <RadioControl data-x="control" />
          <RadioIndicator data-x="indicator" />
          <RadioLabel data-x="label" data-testid="label">
            A
          </RadioLabel>
        </RadioItem>
      </RadioGroup>,
    );
    for (const key of ['group', 'item', 'input', 'control', 'indicator', 'label']) {
      expect(document.querySelector(`[data-x="${key}"]`)).not.toBeNull();
    }
    expect(screen.getByRole('radiogroup')).toHaveAttribute('id', 'grp');
    expect(screen.getByTestId('label')).toHaveAttribute('for', 'mine');
    await user.click(screen.getByTestId('label'));
    expect(onClick).toHaveBeenCalled();
  });

  it('the type, name, value and checked of the Input come from the component', () => {
    render(
      <RadioGroup aria-label="g" name="real" defaultValue="a">
        <RadioItem value="a">
          <RadioInput
            data-testid="input"
            {...({ type: 'text', name: 'fake', value: 'fake' } as object)}
          />
        </RadioItem>
      </RadioGroup>,
    );
    const input = screen.getByTestId('input') as HTMLInputElement;
    expect(input.type).toBe('radio');
    expect(input.name).toBe('real');
    expect(input.value).toBe('a');
  });
});

describe('RadioGroup: compound misuse', () => {
  it('RadioItem outside RadioGroup throws a clear error', () => {
    silenceConsoleError(() => {
      expect(() =>
        render(
          <RadioItem value="a">
            <RadioInput />
          </RadioItem>,
        ),
      ).toThrow('RadioItem must be rendered inside RadioGroup');
    });
  });

  it.each([
    ['RadioInput', () => <RadioInput />],
    ['RadioControl', () => <RadioControl />],
    ['RadioIndicator', () => <RadioIndicator />],
    ['RadioLabel', () => <RadioLabel>x</RadioLabel>],
  ] as Array<[string, () => ReactNode]>)(
    '%s outside RadioItem throws a clear error',
    (name, element) => {
      silenceConsoleError(() => {
        expect(() => render(<RadioGroup aria-label="g">{element()}</RadioGroup>)).toThrow(
          `${name} must be rendered inside RadioItem`,
        );
      });
    },
  );

  it('the context hooks throw outside their parts and report the state inside', () => {
    function Probe() {
      const group = useRadioGroupContext();
      const item = useRadioItemContext();
      return (
        <output data-testid="probe">
          {group.value}|{group.name}|{String(item.checked)}|{item.value}
        </output>
      );
    }
    silenceConsoleError(() => {
      expect(() => render(<Probe />)).toThrow('must be rendered inside RadioGroup');
    });
    render(
      <RadioGroup aria-label="g" name="n" defaultValue="a">
        <RadioItem value="a">
          <RadioInput />
          <Probe />
        </RadioItem>
      </RadioGroup>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('a|n|true|a');
  });

  it('a RadioItem without an input throws in development', () => {
    silenceConsoleError(() => {
      expect(() =>
        render(
          <RadioGroup aria-label="g">
            <RadioItem value="a">no input</RadioItem>
          </RadioGroup>,
        ),
      ).toThrow('RadioItem must contain a RadioInput');
    });
  });
});
