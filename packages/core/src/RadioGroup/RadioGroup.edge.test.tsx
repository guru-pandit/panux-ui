import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  FieldError,
  FieldFormContext,
  FieldLabel,
  FieldRoot,
  FieldsetRoot,
  type FieldFormSeam,
  type FieldHandle,
  type FieldValidator,
} from '../Field/Field';
import { FormRoot } from '../Form/Form';
import { RadioFixture, removeAnnouncer, settle, tick } from '../Checkbox/toggleTestUtils';

const item = (name: string) => screen.getByTestId(`input-${name}`) as HTMLInputElement;
const selected = () =>
  Array.from(document.querySelectorAll<HTMLInputElement>('input[type="radio"]'))
    .filter((input) => input.checked)
    .map((input) => input.value);

function createSeam() {
  const live = new Set<FieldHandle>();
  const seam: FieldFormSeam = {
    announcementsSuppressed: false,
    formElement: () => document.querySelector('form'),
    notify() {},
    register(handle) {
      live.add(handle);
      return () => {
        live.delete(handle);
      };
    },
  };
  return { seam, only: () => [...live][0] as FieldHandle, live };
}

function InField({
  validate,
  required,
  groupProps,
}: {
  validate?: FieldValidator;
  required?: boolean;
  groupProps?: object;
}) {
  return (
    <FieldRoot validate={validate} required={required} data-testid="field">
      <FieldLabel>Size</FieldLabel>
      <FieldError data-testid="error" />
      <RadioFixture name="size" {...groupProps} />
    </FieldRoot>
  );
}

describe('RadioGroup edge: value and items', () => {
  it('a value that matches no item selects nothing and the validator sees the empty string', async () => {
    const { seam, only } = createSeam();
    const validate = vi.fn<FieldValidator>(() => null);
    render(
      <FieldFormContext.Provider value={seam}>
        <form>
          <InField validate={validate} groupProps={{ value: 'zzz' }} />
        </form>
      </FieldFormContext.Provider>,
    );
    expect(selected()).toEqual([]);
    await act(async () => {
      await only().validate('submit');
    });
    expect(validate.mock.calls[0]![0]).toBe('');
  });

  it('a required group whose value matches no item is natively invalid and blocks a submit', async () => {
    removeAnnouncer();
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <FormRoot onAction={onAction} resetAfter={0}>
        <InField required groupProps={{ value: 'zzz', onValueChange: () => {} }} />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await user.click(screen.getByText('Send'));
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(item('a')).toHaveFocus();
  });

  it('a controlled value change while an item has focus moves the selection and keeps the focus where it was', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<RadioFixture name="size" value="a" onValueChange={() => {}} />);
    await user.click(item('a'));
    expect(item('a')).toHaveFocus();
    rerender(<RadioFixture name="size" value="c" onValueChange={() => {}} />);
    expect(selected()).toEqual(['c']);
    expect(item('a')).toHaveFocus();
    expect(screen.getByTestId('item-c')).toHaveAttribute('data-checked');
    expect(screen.getByTestId('item-a')).not.toHaveAttribute('data-checked');
  });

  it('a disabled selected item stays selected and marked, and is left out of the FormData', () => {
    render(
      <form data-testid="form">
        <RadioFixture name="size" defaultValue="b" disabledItems={['b']} />
      </form>,
    );
    expect(item('b').checked).toBe(true);
    expect(screen.getByTestId('item-b')).toHaveAttribute('data-checked');
    expect(screen.getByTestId('item-b')).toHaveAttribute('data-disabled');
    expect(new FormData(screen.getByTestId('form') as HTMLFormElement).has('size')).toBe(false);
  });

  it('a disabled selected item is not the focus target: the first enabled radio is', () => {
    const { seam, only } = createSeam();
    render(
      <FieldFormContext.Provider value={seam}>
        <form>
          <InField groupProps={{ defaultValue: 'a', disabledItems: ['a'] }} />
        </form>
      </FieldFormContext.Provider>,
    );
    expect(only().element()).toBe(item('b'));
    only().focus();
    expect(item('b')).toHaveFocus();
  });

  it('a group of disabled items has no validity target and a focus call does nothing', () => {
    const { seam, only } = createSeam();
    render(
      <FieldFormContext.Provider value={seam}>
        <form>
          <InField groupProps={{ disabledItems: ['a', 'b', 'c'] }} />
        </form>
      </FieldFormContext.Provider>,
    );
    expect(only().element()).toBeNull();
    expect(() => only().focus()).not.toThrow();
    expect(document.body).toHaveFocus();
  });

  it('a group with zero items renders an empty radiogroup and submits nothing', async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <FormRoot onAction={onAction}>
        <RadioFixture name="size" items={[]} />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    expect(screen.getByRole('radiogroup')).toBeEmptyDOMElement();
    await user.click(screen.getByText('Send'));
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('items added after mount join the group: a controlled value finds the new item', () => {
    const { rerender } = render(<RadioFixture name="size" value="d" onValueChange={() => {}} />);
    expect(selected()).toEqual([]);
    rerender(
      <RadioFixture name="size" value="d" items={['a', 'b', 'c', 'd']} onValueChange={() => {}} />,
    );
    expect(selected()).toEqual(['d']);
  });

  it('removing the selected item leaves nothing selected and the group value unchanged', async () => {
    const onValueChange = vi.fn();
    const { rerender } = render(
      <RadioFixture name="size" defaultValue="b" onValueChange={onValueChange} />,
    );
    rerender(
      <RadioFixture
        name="size"
        defaultValue="b"
        items={['a', 'c']}
        onValueChange={onValueChange}
      />,
    );
    expect(selected()).toEqual([]);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('quick selections report each value once, in order', async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(<RadioFixture name="size" onValueChange={onValueChange} />);
    await user.click(item('c'));
    await user.click(item('a'));
    await user.click(item('b'));
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual(['c', 'a', 'b']);
  });

  it('read-only: a click selects nothing and calls nothing, even after a task', async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(<RadioFixture name="size" readOnly defaultValue="a" onValueChange={onValueChange} />);
    await user.click(item('b'));
    await tick();
    expect(selected()).toEqual(['a']);
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('RadioGroup edge: attributes', () => {
  it('no radio input carries aria-checked, aria-readonly or aria-invalid, whatever the group state', () => {
    render(<RadioFixture name="size" readOnly invalid defaultValue="a" />);
    const group = screen.getByRole('radiogroup');
    expect(group).toHaveAttribute('aria-readonly', 'true');
    expect(group).toHaveAttribute('aria-invalid', 'true');
    for (const name of ['a', 'b', 'c']) {
      expect(item(name)).not.toHaveAttribute('aria-checked');
      expect(item(name)).not.toHaveAttribute('aria-readonly');
      expect(item(name)).not.toHaveAttribute('aria-invalid');
      expect(item(name)).not.toHaveAttribute('role');
    }
  });
});

describe('RadioGroup edge: Fieldset', () => {
  it('a disabled inner Fieldset disables every radio and an enabled outer one does not', () => {
    render(
      <FieldsetRoot>
        <FieldsetRoot disabled>
          <RadioFixture name="size" />
        </FieldsetRoot>
      </FieldsetRoot>,
    );
    for (const name of ['a', 'b', 'c']) expect(item(name)).toBeDisabled();
    expect(screen.getByTestId('group')).toHaveAttribute('data-disabled');
  });

  it('a required group under a disabled Fieldset does not block a submit', async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <FormRoot onAction={onAction} resetAfter={0}>
        <FieldsetRoot disabled>
          <InField required />
        </FieldsetRoot>
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await user.click(screen.getByText('Send'));
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
