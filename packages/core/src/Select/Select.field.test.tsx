import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { removeAnnouncer, settle } from '../Checkbox/toggleTestUtils';
import {
  FieldDescription,
  FieldError,
  FieldFormContext,
  FieldLabel,
  FieldRoot,
  type FieldFormSeam,
  type FieldHandle,
  type FieldValidator,
} from '../Field/Field';
import { FormRoot } from '../Form/Form';
import { isOpen, item, native, SelectFixture, trigger } from './selectTestUtils';

function SelectField({
  validate,
  validateOn,
  required,
  disabled,
  readOnly,
  selectProps,
}: {
  validate?: FieldValidator;
  validateOn?: 'blur' | 'change' | 'submit';
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  selectProps?: Parameters<typeof SelectFixture>[0];
}) {
  return (
    <FieldRoot
      validate={validate}
      validateOn={validateOn}
      required={required}
      disabled={disabled}
      readOnly={readOnly}
      data-testid="field"
    >
      <FieldLabel data-testid="field-label">Fruit</FieldLabel>
      <FieldDescription data-testid="description">Pick one</FieldDescription>
      <FieldError data-testid="error" />
      <SelectFixture withName={false} name="fruit" {...selectProps} />
    </FieldRoot>
  );
}

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Select in a Field (%s)', (_label, wrap) => {
  it('Field.Label names the trigger through for (labelMode for), and the id is the Field control id', () => {
    render(wrap(<SelectField />));
    expect(screen.getByRole('combobox', { name: 'Fruit' })).toBe(trigger());
    expect(screen.getByTestId('field-label')).toHaveAttribute('for', trigger().id);
    expect(trigger().id).not.toBe('');
    expect(trigger()).not.toHaveAttribute('aria-labelledby');
  });

  it('a consumer id on the trigger is honoured and the label follows it', () => {
    render(wrap(<SelectField selectProps={{ triggerProps: { id: 'my-select' } }} />));
    expect(trigger().id).toBe('my-select');
    expect(screen.getByTestId('field-label')).toHaveAttribute('for', 'my-select');
  });

  it('the listbox is named by the Field label, written after mount', () => {
    render(wrap(<SelectField />));
    const listbox = document.querySelector('[role="listbox"]') as HTMLElement;
    expect(listbox.getAttribute('aria-labelledby')).toBe(screen.getByTestId('field-label').id);
    expect(screen.getByRole('combobox', { name: 'Fruit' })).toBeTruthy();
  });

  it('a Field without a label leaves the listbox unnamed instead of pointing at nothing', () => {
    render(
      wrap(
        <FieldRoot>
          <SelectFixture />
        </FieldRoot>,
      ),
    );
    expect(document.querySelector('[role="listbox"]')).not.toHaveAttribute('aria-labelledby');
  });

  it('a label click focuses the trigger and does not open the list', async () => {
    const user = userEvent.setup();
    render(wrap(<SelectField />));
    await user.click(screen.getByTestId('field-label'));
    expect(trigger()).toHaveFocus();
    expect(isOpen()).toBe(false);
  });

  it('the description and the error describe the trigger', async () => {
    render(wrap(<SelectField validate={() => 'Wrong fruit'} validateOn="change" />));
    await settle();
    expect(trigger().getAttribute('aria-describedby')).toBe(screen.getByTestId('description').id);
    const user = userEvent.setup();
    await user.click(trigger());
    await user.click(item('banana'));
    await settle();
    expect(trigger().getAttribute('aria-describedby')).toBe(
      `${screen.getByTestId('description').id} ${screen.getByTestId('error').id}`,
    );
    expect(trigger()).toHaveAttribute('aria-invalid', 'true');
    expect(trigger()).toHaveAttribute('data-invalid', '');
    expect(screen.getByTestId('error')).toHaveTextContent('Wrong fruit');
  });

  it('the validator receives the value and the hidden select (the validity target) as the element', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    const user = userEvent.setup();
    render(wrap(<SelectField validate={validate} validateOn="change" />));
    await user.click(trigger());
    await user.click(item('date'));
    await settle();
    expect(validate.mock.calls.at(-1)![0]).toBe('date');
    expect(validate.mock.calls.at(-1)![1].element).toBe(native());
  });

  it('validates on blur by default, with the empty value', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    render(wrap(<SelectField validate={validate} />));
    act(() => trigger().focus());
    expect(validate).not.toHaveBeenCalled();
    act(() => trigger().blur());
    await settle();
    expect(validate).toHaveBeenCalledTimes(1);
    expect(validate.mock.calls[0]![0]).toBe('');
  });

  it('a Field required makes the hidden select required, and an empty select invalid (valueMissing)', async () => {
    const user = userEvent.setup();
    render(wrap(<SelectField required />));
    expect(native()).toBeRequired();
    expect(trigger()).toHaveAttribute('data-required', '');
    act(() => trigger().focus());
    act(() => trigger().blur());
    await settle();
    expect(native().validity.valueMissing).toBe(true);
    expect(screen.getByTestId('field')).toHaveAttribute('data-invalid');
    await user.click(trigger());
    await user.click(item('apple'));
    await user.tab();
    await settle();
    expect(native().validity.valueMissing).toBe(false);
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid');
  });

  it('the Field mirrors an error into setCustomValidity on the hidden select', async () => {
    const user = userEvent.setup();
    render(wrap(<SelectField validate={(value) => (value === 'date' ? 'No dates' : null)} validateOn="change" />));
    await user.click(trigger());
    await user.click(item('date'));
    await settle();
    expect(native().validationMessage).toBe('No dates');
    expect(native().validity.customError).toBe(true);
    await user.click(trigger());
    await user.click(item('apple'));
    await settle();
    expect(native().validity.customError).toBe(false);
  });

  it('a Field disabled disables the trigger and the hidden select', () => {
    render(wrap(<SelectField disabled />));
    expect(trigger()).toBeDisabled();
    expect(native()).toBeDisabled();
    expect(trigger()).toHaveAttribute('data-disabled', '');
  });

  it('a Field readOnly makes the select read-only', async () => {
    const user = userEvent.setup();
    render(wrap(<SelectField readOnly />));
    expect(trigger()).toHaveAttribute('aria-readonly', 'true');
    expect(trigger()).toHaveAttribute('data-readonly', '');
    await user.click(trigger());
    expect(isOpen()).toBe(false);
  });

  it('a read-only control is not validated', async () => {
    const validate = vi.fn<FieldValidator>(() => 'no');
    render(wrap(<SelectField validate={validate} readOnly />));
    act(() => trigger().focus());
    act(() => trigger().blur());
    await settle();
    expect(validate).not.toHaveBeenCalled();
  });

  it('carries the Field attributes: invalid, validating', async () => {
    let resolve!: (value: string | null) => void;
    const validate: FieldValidator = () => new Promise<string | null>((r) => (resolve = r));
    render(wrap(<SelectField validate={validate} />));
    act(() => trigger().focus());
    act(() => trigger().blur());
    await settle();
    expect(trigger()).toHaveAttribute('data-validating', '');
    await act(async () => resolve(null));
    await settle();
    expect(trigger()).not.toHaveAttribute('data-validating');
  });
});

describe('Select with a Form seam', () => {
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
    return { seam, live };
  }

  it('registers once under its name with the hidden select as the element, and unregisters on unmount', () => {
    const { seam, live } = createSeam();
    const { unmount } = render(
      <FieldFormContext.Provider value={seam}>
        <form>
          <SelectField />
        </form>
      </FieldFormContext.Provider>,
    );
    expect(live.size).toBe(1);
    const handle = [...live][0]!;
    expect(handle.name).toBe('fruit');
    expect(handle.element()).toBe(native());
    unmount();
    expect(live.size).toBe(0);
  });

  it('a blocked submit focuses the trigger of the first invalid field', async () => {
    removeAnnouncer();
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <FormRoot data-testid="form" onAction={onAction} resetAfter={0}>
        <SelectField required />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await user.click(screen.getByText('Send'));
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(trigger()).toHaveFocus();
    expect(screen.getByTestId('field')).toHaveAttribute('data-invalid');
  });

  it('a native focus on the hidden select (a browser focusing the invalid control) lands on the trigger', () => {
    render(<SelectField required />);
    act(() => native().focus());
    expect(trigger()).toHaveFocus();
  });

  it('submits the value under the name, and a Form error for that name shows on the field', async () => {
    removeAnnouncer();
    const seen: Array<string | null> = [];
    const user = userEvent.setup();
    const { rerender } = render(
      <FormRoot data-testid="form" onAction={(data) => void seen.push(data.get('fruit') as string | null)} resetAfter={0}>
        <SelectField selectProps={{ defaultValue: 'banana' }} />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await user.click(screen.getByText('Send'));
    await settle();
    expect(seen).toEqual(['banana']);
    rerender(
      <FormRoot data-testid="form" errors={{ fruit: 'Server says no' }} onAction={() => {}} resetAfter={0}>
        <SelectField selectProps={{ defaultValue: 'banana' }} />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await settle();
    expect(screen.getByTestId('error')).toHaveTextContent('Server says no');
  });

  it('fires change validation through autofill on the hidden select', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    render(<SelectField validate={validate} validateOn="change" />);
    await act(async () => {
      fireEvent.change(native(), { target: { value: 'apricot' } });
    });
    await settle();
    expect(validate.mock.calls.at(-1)![0]).toBe('apricot');
  });
});
