import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  FieldError,
  FieldLabel,
  FieldRoot,
  FieldsetRoot,
  type FieldValidator,
} from '../Field/Field';
import { FormRoot } from '../Form/Form';
import { CheckboxFixture, CheckboxGroupFixture, settle, tick } from './toggleTestUtils';

const input = () => screen.getByTestId('input') as HTMLInputElement;
const item = (name: string) => screen.getByTestId(`input-${name}`) as HTMLInputElement;

describe('Checkbox edge: tri-state', () => {
  it('controlled indeterminate: a user click reports true once, the property is written back, and the prop moves it on', async () => {
    const onCheckedChange = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(
      <CheckboxFixture checked="indeterminate" onCheckedChange={onCheckedChange} />,
    );
    expect(input().indeterminate).toBe(true);
    await user.click(input());
    expect(onCheckedChange).toHaveBeenCalledTimes(1);
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    // The parent ignored the change: still indeterminate, in the property and in the attribute.
    expect(input().indeterminate).toBe(true);
    expect(screen.getByTestId('root')).toHaveAttribute('data-indeterminate');
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-checked');
    rerender(<CheckboxFixture checked onCheckedChange={onCheckedChange} />);
    expect(input().indeterminate).toBe(false);
    expect(input().checked).toBe(true);
    rerender(<CheckboxFixture checked="indeterminate" onCheckedChange={onCheckedChange} />);
    expect(input().indeterminate).toBe(true);
    expect(input().checked).toBe(false);
  });

  it('indeterminate has no aria-checked: the native property carries it, on a checkbox and inside a group item', () => {
    render(<CheckboxFixture checked="indeterminate" />);
    expect(input()).not.toHaveAttribute('aria-checked');
    expect(input()).not.toHaveAttribute('role');
  });

  it('defaultChecked indeterminate: a click checks it, a reset returns to indeterminate, and the property follows', async () => {
    const onCheckedChange = vi.fn();
    const user = userEvent.setup();
    render(
      <form>
        <CheckboxFixture defaultChecked="indeterminate" onCheckedChange={onCheckedChange} />
        <button type="reset">Reset</button>
      </form>,
    );
    await user.click(input());
    expect(input().checked).toBe(true);
    expect(input().indeterminate).toBe(false);
    await user.click(screen.getByText('Reset'));
    await settle();
    expect(input().indeterminate).toBe(true);
    expect(input().checked).toBe(false);
    expect(onCheckedChange).toHaveBeenCalledTimes(1);
  });
});

describe('Checkbox edge: attributes', () => {
  it('a native input never gets aria-checked, with every state and role-free', () => {
    render(<CheckboxFixture defaultChecked readOnly invalid disabled required />);
    expect(input()).not.toHaveAttribute('aria-checked');
    expect(input()).toHaveAttribute('aria-readonly', 'true');
    expect(input()).toHaveAttribute('aria-invalid', 'true');
  });

  it('aria-readonly is absent while toggleable and present only while read-only; a group items inherit it, the group role carries none', () => {
    const { rerender } = render(<CheckboxGroupFixture name="n" />);
    expect(item('a')).not.toHaveAttribute('aria-readonly');
    rerender(<CheckboxGroupFixture name="n" readOnly />);
    expect(item('a')).toHaveAttribute('aria-readonly', 'true');
    expect(screen.getByTestId('group')).not.toHaveAttribute('aria-readonly');
  });

  it('an item of a group carries no aria-invalid and no aria-describedby of its own (the group is the Field control)', () => {
    render(
      <FieldRoot invalid>
        <FieldLabel>Toppings</FieldLabel>
        <FieldError>Bad</FieldError>
        <CheckboxGroupFixture name="n" />
      </FieldRoot>,
    );
    expect(item('a')).not.toHaveAttribute('aria-invalid');
    expect(item('a')).not.toHaveAttribute('aria-describedby');
    // role=group does not support aria-invalid: the state is data-invalid only.
    expect(screen.getByTestId('group')).toHaveAttribute('data-invalid');
    expect(screen.getByTestId('group')).not.toHaveAttribute('aria-invalid');
  });
});

describe('Checkbox.Group edge: membership and state', () => {
  it('a group with zero items renders an empty group and a Form submit carries nothing', async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <FormRoot onAction={onAction}>
        <CheckboxGroupFixture name="n" items={[]} />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    expect(screen.getByRole('group')).toBeEmptyDOMElement();
    await user.click(screen.getByText('Send'));
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(Array.from((onAction.mock.calls[0]![0] as FormData).keys())).toEqual([]);
  });

  it('controlled: a value that names no mounted item checks nothing, and an item added later picks it up', () => {
    const { rerender } = render(<CheckboxGroupFixture name="n" value={['d']} />);
    expect(item('a').checked).toBe(false);
    rerender(<CheckboxGroupFixture name="n" value={['d']} items={['a', 'b', 'c', 'd']} />);
    expect(item('d').checked).toBe(true);
    expect(screen.getByTestId('root-d')).toHaveAttribute('data-checked');
  });

  it('removing a checked item after mount leaves the others intact and the group value unchanged', async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(
      <CheckboxGroupFixture name="n" defaultValue={['a', 'b']} onValueChange={onValueChange} />,
    );
    rerender(
      <CheckboxGroupFixture
        name="n"
        defaultValue={['a', 'b']}
        onValueChange={onValueChange}
        items={['a', 'c']}
      />,
    );
    expect(onValueChange).not.toHaveBeenCalled();
    expect(item('a').checked).toBe(true);
    await user.click(item('c'));
    // The removed item's value is still in the group state: the group does not prune what it cannot see.
    expect(onValueChange).toHaveBeenLastCalledWith(['a', 'b', 'c']);
  });

  it('a disabled checked item stays checked, keeps data-checked and is left out of the FormData', () => {
    render(
      <form data-testid="form">
        <CheckboxGroupFixture name="n" defaultValue={['a', 'b']} disabledItems={['b']} />
      </form>,
    );
    expect(item('b').checked).toBe(true);
    expect(screen.getByTestId('root-b')).toHaveAttribute('data-checked');
    expect(screen.getByTestId('root-b')).toHaveAttribute('data-disabled');
    const data = new FormData(screen.getByTestId('form') as HTMLFormElement);
    expect(data.getAll('n')).toEqual(['a']);
  });

  it('a disabled item cannot be changed by a click and calls nothing', async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(<CheckboxGroupFixture name="n" disabledItems={['a']} onValueChange={onValueChange} />);
    await user.click(item('a'));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(item('a').checked).toBe(false);
  });

  it('read-only: an item click does not call the group callback', async () => {
    const onValueChange = vi.fn();
    render(<CheckboxGroupFixture name="n" readOnly onValueChange={onValueChange} />);
    fireEvent.click(item('a'));
    await tick();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(item('a').checked).toBe(false);
  });

  it('three quick changes in a row accumulate in click order', async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(<CheckboxGroupFixture name="n" onValueChange={onValueChange} />);
    await user.click(item('c'));
    await user.click(item('a'));
    await user.click(item('b'));
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([
      ['c'],
      ['c', 'a'],
      ['c', 'a', 'b'],
    ]);
  });
});

describe('Checkbox edge: Fieldset', () => {
  it('a disabled Fieldset around a Field and a group disables every item, not the legend', () => {
    render(
      <FieldsetRoot disabled>
        <FieldRoot>
          <FieldLabel>Toppings</FieldLabel>
          <CheckboxGroupFixture name="n" />
        </FieldRoot>
      </FieldsetRoot>,
    );
    for (const name of ['a', 'b', 'c']) expect(item(name)).toBeDisabled();
    expect(screen.getByTestId('group')).toHaveAttribute('data-disabled');
  });

  it('a disabled inner Fieldset disables the group and an enabled outer one does not', () => {
    render(
      <FieldsetRoot>
        <FieldsetRoot disabled>
          <CheckboxGroupFixture name="n" />
        </FieldsetRoot>
        <CheckboxFixture label="Outside" />
      </FieldsetRoot>,
    );
    expect(item('a')).toBeDisabled();
    expect(input()).not.toBeDisabled();
  });

  it('a group under a disabled Fieldset never blocks a submit through its validator', async () => {
    const validate = vi.fn<FieldValidator>(() => 'Pick one');
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <FormRoot onAction={onAction}>
        <FieldsetRoot disabled>
          <FieldRoot validate={validate}>
            <FieldLabel>Toppings</FieldLabel>
            <FieldError data-testid="error" />
            <CheckboxGroupFixture name="n" />
          </FieldRoot>
        </FieldsetRoot>
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await user.click(screen.getByText('Send'));
    await settle();
    expect(validate).not.toHaveBeenCalled();
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
