import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { CheckboxGroup, CheckboxInput, CheckboxRoot, useCheckboxGroupContext } from './Checkbox';
import { CheckboxGroupFixture, tick } from './toggleTestUtils';

const item = (name: string) => screen.getByTestId(`input-${name}`) as HTMLInputElement;
const checked = () => ['a', 'b', 'c'].filter((name) => item(name).checked);

describe('Checkbox.Group', () => {
  it('renders role=group with data-orientation vertical by default and horizontal on request', () => {
    const { rerender } = render(<CheckboxGroupFixture aria-label="g" />);
    expect(screen.getByRole('group')).toHaveAttribute('data-orientation', 'vertical');
    rerender(<CheckboxGroupFixture aria-label="g" orientation="horizontal" />);
    expect(screen.getByRole('group')).toHaveAttribute('data-orientation', 'horizontal');
  });

  it('uncontrolled: defaultValue checks the items, clicks add and remove, and onValueChange gets the array', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <CheckboxGroupFixture aria-label="g" defaultValue={['b']} onValueChange={onValueChange} />,
    );
    expect(checked()).toEqual(['b']);
    await user.click(item('a'));
    await user.click(item('c'));
    await user.click(item('b'));
    expect(checked()).toEqual(['a', 'c']);
    expect(onValueChange.mock.calls).toEqual([[['b', 'a']], [['b', 'a', 'c']], [['a', 'c']]]);
  });

  it('controlled: the items follow the value prop and a consumer that ignores the change keeps it', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(
      <CheckboxGroupFixture aria-label="g" value={['a']} onValueChange={onValueChange} />,
    );
    await user.click(item('b'));
    expect(onValueChange).toHaveBeenCalledWith(['a', 'b']);
    expect(checked()).toEqual(['a']);
    rerender(
      <CheckboxGroupFixture aria-label="g" value={['a', 'b']} onValueChange={onValueChange} />,
    );
    expect(checked()).toEqual(['a', 'b']);
    expect(screen.getByTestId('root-b')).toHaveAttribute('data-checked', '');
  });

  it('an item onCheckedChange runs with a boolean inside a group', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(
      <CheckboxGroup aria-label="g">
        <CheckboxRoot value="a" onCheckedChange={onCheckedChange}>
          <CheckboxInput data-testid="input-a" />
        </CheckboxRoot>
      </CheckboxGroup>,
    );
    await user.click(item('a'));
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it('an item checked prop is ignored: the group owns the state', () => {
    render(
      <CheckboxGroup aria-label="g" defaultValue={['a']}>
        <CheckboxRoot value="a" checked={false} onCheckedChange={() => {}}>
          <CheckboxInput data-testid="input-a" />
        </CheckboxRoot>
        <CheckboxRoot value="b" checked onCheckedChange={() => {}}>
          <CheckboxInput data-testid="input-b" />
        </CheckboxRoot>
      </CheckboxGroup>,
    );
    expect(item('a').checked).toBe(true);
    expect(item('b').checked).toBe(false);
  });

  it('every item input carries the group name and its own value, and the FormData has one entry per checked item', () => {
    render(
      <form data-testid="form">
        <CheckboxGroupFixture aria-label="g" name="toppings" defaultValue={['a', 'c']} />
      </form>,
    );
    expect(item('a').name).toBe('toppings');
    expect(item('b').value).toBe('b');
    expect(new FormData(screen.getByTestId('form') as HTMLFormElement).getAll('toppings')).toEqual([
      'a',
      'c',
    ]);
  });

  it('the group name wins over an item name', () => {
    render(
      <CheckboxGroup aria-label="g" name="group">
        <CheckboxRoot value="a" name="own">
          <CheckboxInput data-testid="input-a" />
        </CheckboxRoot>
      </CheckboxGroup>,
    );
    expect(item('a').name).toBe('group');
  });

  it('a group without a name leaves the items unnamed (they submit nothing)', () => {
    render(
      <form data-testid="form">
        <CheckboxGroupFixture aria-label="g" defaultValue={['a']} />
      </form>,
    );
    expect(item('a').name).toBe('');
    expect([...new FormData(screen.getByTestId('form') as HTMLFormElement).keys()]).toEqual([]);
  });

  it('disabled disables every item and data-disabled reaches the group and the items; an item can be disabled alone', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(
      <CheckboxGroupFixture aria-label="g" disabled onValueChange={onValueChange} />,
    );
    for (const name of ['a', 'b', 'c']) expect(item(name)).toBeDisabled();
    expect(screen.getByTestId('group')).toHaveAttribute('data-disabled', '');
    expect(screen.getByTestId('control-a')).toHaveAttribute('data-disabled', '');
    await user.click(item('a'));
    expect(onValueChange).not.toHaveBeenCalled();
    rerender(
      <CheckboxGroupFixture aria-label="g" disabledItems={['b']} onValueChange={onValueChange} />,
    );
    expect(item('a')).toBeEnabled();
    expect(item('b')).toBeDisabled();
    expect(screen.getByTestId('group')).not.toHaveAttribute('data-disabled');
  });

  it('read-only blocks every item and the group has no aria-readonly (a group role does not support it)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <CheckboxGroupFixture
        aria-label="g"
        readOnly
        defaultValue={['a']}
        onValueChange={onValueChange}
      />,
    );
    await user.click(item('b'));
    await user.click(screen.getByTestId('label-b'));
    await tick();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(checked()).toEqual(['a']);
    expect(screen.getByTestId('group')).toHaveAttribute('data-readonly', '');
    expect(screen.getByTestId('group')).not.toHaveAttribute('aria-readonly');
    expect(item('b')).toHaveAttribute('aria-readonly', 'true');
  });

  it('every item is its own tab stop (no roving focus) and Space toggles the focused one', async () => {
    const user = userEvent.setup();
    render(<CheckboxGroupFixture aria-label="g" />);
    await user.tab();
    expect(item('a')).toHaveFocus();
    await user.tab();
    expect(item('b')).toHaveFocus();
    await user.keyboard(' ');
    expect(checked()).toEqual(['b']);
  });

  it('a reset button returns an uncontrolled group to defaultValue without calling onValueChange', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <form data-testid="form">
        <CheckboxGroupFixture
          aria-label="g"
          name="t"
          defaultValue={['b']}
          onValueChange={onValueChange}
        />
        <button type="reset">Reset</button>
      </form>,
    );
    await user.click(item('a'));
    await user.click(item('b'));
    expect(checked()).toEqual(['a']);
    onValueChange.mockClear();
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    await tick();
    expect(checked()).toEqual(['b']);
    expect(screen.getByTestId('root-b')).toHaveAttribute('data-checked', '');
    expect(screen.getByTestId('root-a')).not.toHaveAttribute('data-checked');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('form.reset() returns an empty default to nothing checked', async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="form">
        <CheckboxGroupFixture aria-label="g" name="t" />
      </form>,
    );
    await user.click(item('a'));
    act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
    await tick();
    expect(checked()).toEqual([]);
  });

  it('a controlled group follows its state after a reset (the DOM is written back)', async () => {
    const user = userEvent.setup();
    function Host() {
      const [value, setValue] = useState<string[]>(['a']);
      return (
        <form>
          <CheckboxGroupFixture aria-label="g" value={value} onValueChange={setValue} />
          <button type="reset">Reset</button>
        </form>
      );
    }
    render(<Host />);
    await user.click(item('b'));
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    await tick();
    expect(checked()).toEqual(['a', 'b']);
  });

  it('exposes the group through useCheckboxGroupContext, and null outside one', () => {
    function Probe() {
      const group = useCheckboxGroupContext();
      return (
        <output data-testid="probe">
          {group ? `${group.value.join(',')}|${group.name}|${group.orientation}` : 'none'}
        </output>
      );
    }
    const { unmount } = render(<Probe />);
    expect(screen.getByTestId('probe')).toHaveTextContent('none');
    unmount();
    render(
      <CheckboxGroup aria-label="g" name="n" defaultValue={['x']} orientation="horizontal">
        <Probe />
      </CheckboxGroup>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('x|n|horizontal');
  });

  it('asChild renders the child with role=group and forwards the ref', () => {
    const ref = createRef<HTMLElement>();
    render(
      <CheckboxGroup asChild ref={ref as never} aria-label="g" data-testid="group">
        <section />
      </CheckboxGroup>,
    );
    const group = screen.getByTestId('group');
    expect(group.tagName).toBe('SECTION');
    expect(group).toHaveAttribute('role', 'group');
    expect(ref.current).toBe(group);
  });

  it('spreads DOM props, keeps a consumer id and merges the consumer aria-labelledby', () => {
    const onClick = vi.fn();
    render(
      <CheckboxGroup
        id="mine"
        className="x"
        title="t"
        aria-labelledby="outside"
        onClick={onClick}
        data-testid="group"
      >
        text
      </CheckboxGroup>,
    );
    const group = screen.getByTestId('group');
    expect(group).toHaveAttribute('id', 'mine');
    expect(group).toHaveClass('x');
    expect(group).toHaveAttribute('aria-labelledby', 'outside');
    group.click();
    expect(onClick).toHaveBeenCalled();
  });

  it('an item outside a group still works as a single checkbox', async () => {
    const user = userEvent.setup();
    render(
      <CheckboxRoot value="solo">
        <CheckboxInput data-testid="input-solo" aria-label="solo" />
      </CheckboxRoot>,
    );
    await user.click(screen.getByTestId('input-solo'));
    expect(screen.getByTestId('input-solo')).toBeChecked();
  });
});
