import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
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
import { removeAnnouncer, settle } from '../Checkbox/toggleTestUtils';
import { NumberInputFixture } from './numberInputTestUtils';

const input = () => screen.getByTestId('input') as HTMLInputElement;

function NumberField({
  validate,
  validateOn,
  required,
  disabled,
  readOnly,
  numberProps,
}: {
  validate?: FieldValidator;
  validateOn?: 'blur' | 'change' | 'submit';
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  numberProps?: object;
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
      <FieldLabel data-testid="field-label">Quantity</FieldLabel>
      <FieldDescription data-testid="description">How many</FieldDescription>
      <FieldError data-testid="error" />
      <NumberInputFixture withName={false} name="qty" {...numberProps} />
    </FieldRoot>
  );
}

function typeAndBlur(text: string) {
  act(() => input().focus());
  fireEvent.change(input(), { target: { value: text } });
  act(() => input().blur());
}

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('NumberInput in a Field (%s)', (_label, wrap) => {
  it('Field.Label names the visible input through for (labelMode for)', async () => {
    render(wrap(<NumberField />));
    expect(screen.getByRole('spinbutton', { name: 'Quantity' })).toBe(input());
    expect(screen.getByTestId('field-label')).toHaveAttribute('for', input().id);
    // The visible input is the labelled element, never the hidden one and never the root.
    expect(screen.getByTestId('field-label')).not.toHaveAttribute('id', '');
    expect(input()).not.toHaveAttribute('aria-labelledby');
    expect(screen.getByTestId('root')).not.toHaveAttribute('aria-labelledby');
  });

  it('the input id is the Field control id, and the steppers point at it', () => {
    render(wrap(<NumberField />));
    expect(screen.getByTestId('increment')).toHaveAttribute('aria-controls', input().id);
    expect(screen.getByTestId('field-label').getAttribute('for')).toBe(input().id);
  });

  it('a consumer id on the input is honoured and the label follows it', () => {
    render(wrap(<NumberField numberProps={{ inputProps: { id: 'qty-input' } }} />));
    expect(input().id).toBe('qty-input');
    expect(screen.getByTestId('field-label')).toHaveAttribute('for', 'qty-input');
    expect(screen.getByTestId('increment')).toHaveAttribute('aria-controls', 'qty-input');
  });

  it('the description and the error describe the visible input', async () => {
    render(wrap(<NumberField validate={() => 'Too many'} validateOn="change" />));
    await settle();
    expect(input().getAttribute('aria-describedby')).toBe(screen.getByTestId('description').id);
    typeAndBlur('3');
    await settle();
    expect(input().getAttribute('aria-describedby')).toBe(
      `${screen.getByTestId('description').id} ${screen.getByTestId('error').id}`,
    );
    expect(input()).toHaveAttribute('aria-invalid', 'true');
    expect(input()).toHaveAttribute('data-invalid', '');
    expect(screen.getByTestId('error')).toHaveTextContent('Too many');
  });

  it('the validator receives the canonical string, never the localised text', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    render(wrap(<NumberField validate={validate} numberProps={{ locale: 'de-DE', step: 0.1 }} />));
    typeAndBlur(new Intl.NumberFormat('de-DE', { useGrouping: true }).format(1234.5));
    await settle();
    expect(validate.mock.calls.at(-1)![0]).toBe('1234.5');
    expect(validate.mock.calls.at(-1)![1].element).toBe(input());
    typeAndBlur('');
    await settle();
    expect(validate.mock.calls.at(-1)![0]).toBe('');
  });

  it('a stepper or a key step validates under validateOn="change" with the new canonical value', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    render(wrap(<NumberField validate={validate} validateOn="change" numberProps={{ defaultValue: 1 }} />));
    fireEvent.click(screen.getByTestId('increment'));
    await settle();
    expect(validate.mock.calls.at(-1)![0]).toBe('2');
    act(() => input().focus());
    fireEvent.keyDown(input(), { key: 'PageUp' });
    await settle();
    expect(validate.mock.calls.at(-1)![0]).toBe('12');
  });

  it('typing alone does not validate under validateOn="change" until the text is committed', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    render(wrap(<NumberField validate={validate} validateOn="change" />));
    act(() => input().focus());
    fireEvent.change(input(), { target: { value: '5' } });
    await settle();
    expect(validate).not.toHaveBeenCalled();
    act(() => input().blur());
    await settle();
    expect(validate.mock.calls.at(-1)![0]).toBe('5');
  });

  it('validates on blur under the default validateOn', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    render(wrap(<NumberField validate={validate} />));
    act(() => input().focus());
    expect(validate).not.toHaveBeenCalled();
    act(() => input().blur());
    await settle();
    expect(validate).toHaveBeenCalledTimes(1);
    expect(validate.mock.calls[0]![0]).toBe('');
  });

  it('a Field required makes the visible input natively required and an empty field invalid (valueMissing)', async () => {
    render(wrap(<NumberField required />));
    expect(input()).toBeRequired();
    expect(input()).toHaveAttribute('data-required', '');
    act(() => input().focus());
    act(() => input().blur());
    await settle();
    expect(input().validity.valueMissing).toBe(true);
    expect(screen.getByTestId('field')).toHaveAttribute('data-invalid');
    typeAndBlur('4');
    await settle();
    expect(input().validity.valueMissing).toBe(false);
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid');
  });

  it('the Field mirrors an error into setCustomValidity on the visible input', async () => {
    render(wrap(<NumberField validate={(value) => (Number(value) > 10 ? 'Max is 10' : null)} />));
    typeAndBlur('50');
    await settle();
    expect(input().validationMessage).toBe('Max is 10');
    expect(input().validity.customError).toBe(true);
    typeAndBlur('5');
    await settle();
    expect(input().validity.customError).toBe(false);
  });

  it('a Field disabled disables the input, the steppers and the hidden input', () => {
    const { container } = render(wrap(<NumberField disabled />));
    expect(input()).toBeDisabled();
    expect(screen.getByTestId('increment')).toBeDisabled();
    expect((container.querySelector('input[type="hidden"]') as HTMLInputElement).disabled).toBe(true);
    expect(input()).toHaveAttribute('data-disabled', '');
  });

  it('a Field readOnly makes the input read-only', () => {
    render(wrap(<NumberField readOnly />));
    expect(input()).toHaveAttribute('readonly');
    expect(input()).toHaveAttribute('aria-readonly', 'true');
    expect(input()).toHaveAttribute('data-readonly', '');
  });

  it('a read-only control is not validated', async () => {
    const validate = vi.fn<FieldValidator>(() => 'no');
    render(wrap(<NumberField validate={validate} readOnly />));
    act(() => input().focus());
    act(() => input().blur());
    await settle();
    expect(validate).not.toHaveBeenCalled();
  });

  it('carries the five Field attributes on the input and the root, and data-disabled on the steppers', () => {
    render(wrap(<NumberField disabled required />));
    for (const element of [input(), screen.getByTestId('root')]) {
      expect(element).toHaveAttribute('data-disabled', '');
      expect(element).toHaveAttribute('data-required', '');
    }
    expect(screen.getByTestId('increment')).toHaveAttribute('data-disabled', '');
    expect(screen.getByTestId('decrement')).toHaveAttribute('data-disabled', '');
  });

  it('shows data-validating while an async validator runs', async () => {
    let resolve!: (value: string | null) => void;
    const validate: FieldValidator = () => new Promise<string | null>((r) => (resolve = r));
    render(wrap(<NumberField validate={validate} />));
    act(() => input().focus());
    act(() => input().blur());
    await settle();
    expect(input()).toHaveAttribute('data-validating', '');
    expect(screen.getByTestId('root')).toHaveAttribute('data-validating', '');
    await act(async () => resolve(null));
    await settle();
    expect(input()).not.toHaveAttribute('data-validating');
  });
});

describe('NumberInput with a Form seam', () => {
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

  it('registers once under its name, with the visible input as the element', () => {
    const { seam, live } = createSeam();
    render(
      <FieldFormContext.Provider value={seam}>
        <form>
          <NumberField />
        </form>
      </FieldFormContext.Provider>,
    );
    expect(live.size).toBe(1);
    const handle = [...live][0]!;
    expect(handle.name).toBe('qty');
    expect(handle.element()).toBe(input());
  });

  it('unregisters on unmount', () => {
    const { seam, live } = createSeam();
    const { unmount } = render(
      <FieldFormContext.Provider value={seam}>
        <form>
          <NumberField />
        </form>
      </FieldFormContext.Provider>,
    );
    unmount();
    expect(live.size).toBe(0);
  });

  it('a blocked submit focuses the visible input of the first invalid field', async () => {
    removeAnnouncer();
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <FormRoot data-testid="form" onAction={onAction} resetAfter={0}>
        <NumberField required />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await user.click(screen.getByText('Send'));
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(input()).toHaveFocus();
    expect(screen.getByTestId('field')).toHaveAttribute('data-invalid');
  });

  it('submits the canonical value under the name, and a Form error for that name shows on the field', async () => {
    removeAnnouncer();
    const seen: Array<string | null> = [];
    const user = userEvent.setup();
    const { rerender } = render(
      <FormRoot
        data-testid="form"
        onAction={(data) => void seen.push(data.get('qty') as string | null)}
        resetAfter={0}
      >
        <NumberField numberProps={{ locale: 'de-DE', step: 0.1, defaultValue: 1234.5 }} />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await user.click(screen.getByText('Send'));
    await settle();
    expect(seen).toEqual(['1234.5']);
    rerender(
      <FormRoot data-testid="form" errors={{ qty: 'Server says no' }} onAction={() => {}} resetAfter={0}>
        <NumberField numberProps={{ locale: 'de-DE', step: 0.1, defaultValue: 1234.5 }} />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await settle();
    expect(screen.getByTestId('error')).toHaveTextContent('Server says no');
  });
});
