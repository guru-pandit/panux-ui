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
import {
  CheckboxFixture,
  CheckboxGroupFixture,
  politeRegion,
  removeAnnouncer,
  settle,
  tick,
} from './toggleTestUtils';

const input = () => screen.getByTestId('input') as HTMLInputElement;
const item = (name: string) => screen.getByTestId(`input-${name}`) as HTMLInputElement;

function SingleField({
  validate,
  validateOn,
  required,
  fieldProps,
  checkboxProps,
}: {
  validate?: FieldValidator;
  validateOn?: 'blur' | 'change' | 'submit';
  required?: boolean;
  fieldProps?: object;
  checkboxProps?: object;
}) {
  return (
    <FieldRoot
      validate={validate}
      validateOn={validateOn}
      required={required}
      data-testid="field"
      {...fieldProps}
    >
      <FieldLabel data-testid="field-label">Terms</FieldLabel>
      <FieldDescription data-testid="description">Read them</FieldDescription>
      <FieldError data-testid="error" />
      <CheckboxFixture withLabel={false} name="terms" {...checkboxProps} />
    </FieldRoot>
  );
}

function GroupField({
  validate,
  validateOn,
  groupProps,
  fieldProps,
}: {
  validate?: FieldValidator;
  validateOn?: 'blur' | 'change' | 'submit';
  groupProps?: object;
  fieldProps?: object;
}) {
  return (
    <FieldRoot validate={validate} validateOn={validateOn} data-testid="field" {...fieldProps}>
      <FieldLabel data-testid="field-label">Toppings</FieldLabel>
      <FieldDescription data-testid="description">Pick some</FieldDescription>
      <FieldError data-testid="error" />
      <CheckboxGroupFixture name="toppings" {...groupProps} />
    </FieldRoot>
  );
}

function FormShell({
  children,
  errors,
  onAction = () => {},
  invalidLabel,
}: {
  children: ReactNode;
  errors?: Record<string, string>;
  onAction?: (data: FormData) => void | Promise<void>;
  invalidLabel?: string;
}) {
  return (
    <FormRoot
      data-testid="form"
      onAction={onAction}
      errors={errors}
      invalidLabel={invalidLabel}
      resetAfter={0}
    >
      {children}
      <button type="submit">Send</button>
    </FormRoot>
  );
}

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

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Checkbox in a Field (%s)', (_label, wrap) => {
  it('Field.Label names the input through for, the description and error describe it', async () => {
    render(wrap(<SingleField validate={() => 'Required'} />));
    expect(screen.getByLabelText('Terms')).toBe(input());
    expect(screen.getByTestId('field-label')).toHaveAttribute('for', input().id);
    await settle();
    expect(input().getAttribute('aria-describedby')).toBe(screen.getByTestId('description').id);
    await userEvent.setup().click(input());
    await settle();
    expect(input().getAttribute('aria-describedby')).toBe(
      `${screen.getByTestId('description').id} ${screen.getByTestId('error').id}`,
    );
    expect(input()).toHaveAttribute('aria-invalid', 'true');
  });

  it('a Field.Label that is not a native label names the input through aria-labelledby (the Field.Label asChild case)', async () => {
    render(
      wrap(
        <FieldRoot>
          <FieldLabel asChild>
            <span data-testid="span-label">Terms</span>
          </FieldLabel>
          <CheckboxFixture withLabel={false} />
        </FieldRoot>,
      ),
    );
    await settle();
    expect(input().getAttribute('aria-labelledby')).toBe(screen.getByTestId('span-label').id);
    expect(screen.getByRole('checkbox', { name: 'Terms' })).toBe(input());
  });

  it('the Field state reaches the input: required, disabled and read-only', () => {
    render(wrap(<SingleField fieldProps={{ required: true, disabled: true, readOnly: true }} />));
    expect(input()).toBeDisabled();
    expect(screen.getByTestId('root')).toHaveAttribute('data-required', '');
    expect(screen.getByTestId('root')).toHaveAttribute('data-disabled', '');
    expect(screen.getByTestId('control')).toHaveAttribute('data-readonly', '');
  });

  it('a Field required makes the native input required', () => {
    render(wrap(<SingleField required />));
    expect(input()).toBeRequired();
  });

  it('the validator value is "on" when checked and the empty string when not', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    const user = userEvent.setup();
    render(wrap(<SingleField validate={validate} validateOn="change" />));
    await user.click(input());
    await settle();
    expect(validate.mock.calls.at(-1)![0]).toBe('on');
    await user.click(input());
    await settle();
    expect(validate.mock.calls.at(-1)![0]).toBe('');
    expect(validate.mock.calls.at(-1)![1].element).toBe(input());
  });

  it('the validator value is the value prop when checked', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    const user = userEvent.setup();
    render(
      wrap(
        <SingleField validate={validate} validateOn="change" checkboxProps={{ value: 'yes' }} />,
      ),
    );
    await user.click(input());
    await settle();
    expect(validate.mock.calls.at(-1)![0]).toBe('yes');
  });

  it('a change commits validation even under validateOn="blur" (no blur happened)', async () => {
    const validate = vi.fn<FieldValidator>(() => 'Must accept');
    const user = userEvent.setup();
    render(wrap(<SingleField validate={validate} validateOn="blur" />));
    expect(validate).not.toHaveBeenCalled();
    await user.click(input());
    await settle();
    expect(validate).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('error')).toHaveTextContent('Must accept');
    expect(screen.getByTestId('field')).toHaveAttribute('data-invalid');
    expect(input().validationMessage).toBe('Must accept');
  });

  it('a required checkbox shows the native message once validated and clears it when checked', async () => {
    const user = userEvent.setup();
    render(wrap(<SingleField required />));
    fireEvent.blur(input());
    await settle();
    expect(screen.getByTestId('field')).toHaveAttribute('data-invalid');
    await user.click(input());
    await settle();
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid');
  });

  it('registers once with a Form seam, under the input name, and unregisters on unmount', () => {
    const { seam, live } = createSeam();
    const { unmount } = render(
      wrap(
        <FieldFormContext.Provider value={seam}>
          <form>
            <SingleField />
          </form>
        </FieldFormContext.Provider>,
      ),
    );
    expect(live.size).toBe(1);
    const handle = [...live][0]!;
    expect(handle.name).toBe('terms');
    expect(handle.element()).toBe(input());
    unmount();
    expect(live.size).toBe(0);
  });
});

describe('Checkbox in a Form', () => {
  it('an invalid submit blocks onAction, focuses the input through the Field and announces the label once', async () => {
    removeAnnouncer();
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <FormShell onAction={onAction} invalidLabel="Fix the form">
        <SingleField validate={(value) => (value === '' ? 'Accept the terms' : null)} />
      </FormShell>,
    );
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(input()).toHaveFocus();
    expect(screen.getByTestId('error')).toHaveTextContent('Accept the terms');
    await tick(120);
    expect(politeRegion()?.textContent?.match(/Fix the form/g) ?? []).toHaveLength(1);
  });

  it('a valid submit carries the value in the FormData', async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <FormShell onAction={onAction}>
        <SingleField checkboxProps={{ value: 'yes', defaultChecked: true }} />
      </FormShell>,
    );
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
    expect((onAction.mock.calls[0]![0] as FormData).get('terms')).toBe('yes');
  });

  it('the errors map shows its message on the checkbox by name', async () => {
    render(
      <FormShell errors={{ terms: 'Must accept' }}>
        <SingleField />
      </FormShell>,
    );
    await settle();
    expect(screen.getByTestId('error')).toHaveTextContent('Must accept');
    expect(screen.getByTestId('field')).toHaveAttribute('data-invalid');
  });

  it('an unregistered required checkbox (no Field) blocks the submit through the Form scan and is focused', async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <FormShell onAction={onAction}>
        <CheckboxFixture
          required
          name="plain"
          inputProps={{ 'aria-label': 'plain' }}
          withLabel={false}
        />
      </FormShell>,
    );
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(input()).toHaveFocus();
  });

  it('an unregistered required checkbox that is checked lets the submit through', async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <FormShell onAction={onAction}>
        <CheckboxFixture
          required
          name="plain"
          defaultChecked
          inputProps={{ 'aria-label': 'plain' }}
          withLabel={false}
        />
      </FormShell>,
    );
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Checkbox.Group in a Field (%s)', (_label, wrap) => {
  it('the group is the Field control: named by aria-labelledby, with no for on the label, and described', async () => {
    render(wrap(<GroupField validate={() => 'Pick two'} />));
    await settle();
    const group = screen.getByRole('group', { name: 'Toppings' });
    expect(group).toBe(screen.getByTestId('group'));
    expect(group.getAttribute('aria-labelledby')).toBe(screen.getByTestId('field-label').id);
    expect(screen.getByTestId('field-label')).not.toHaveAttribute('for');
    expect(group.getAttribute('aria-describedby')).toBe(screen.getByTestId('description').id);
    await userEvent.setup().click(item('a'));
    await settle();
    expect(group.getAttribute('aria-describedby')).toBe(
      `${screen.getByTestId('description').id} ${screen.getByTestId('error').id}`,
    );
    expect(screen.getByTestId('field')).toHaveAttribute('data-invalid');
    expect(group).toHaveAttribute('data-invalid', '');
  });

  it('the items do not register with the Field: one registration with a Form seam, under the group name', () => {
    const { seam, live } = createSeam();
    render(
      wrap(
        <FieldFormContext.Provider value={seam}>
          <form>
            <GroupField />
          </form>
        </FieldFormContext.Provider>,
      ),
    );
    expect(live.size).toBe(1);
    const handle = [...live][0]!;
    expect(handle.name).toBe('toppings');
    expect(handle.element()).toBe(item('a'));
  });

  it('the items carry the Field state attributes but no aria-describedby of their own', async () => {
    render(wrap(<GroupField validate={() => 'Pick two'} fieldProps={{ required: true }} />));
    await userEvent.setup().click(item('a'));
    await settle();
    expect(screen.getByTestId('root-a')).toHaveAttribute('data-invalid', '');
    expect(screen.getByTestId('root-a')).toHaveAttribute('data-required', '');
    expect(item('a')).not.toHaveAttribute('aria-describedby');
    expect(item('a')).not.toBeRequired();
  });

  it('the validator receives the first checked value as value and every checked value as values, on the validity target', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    const user = userEvent.setup();
    render(wrap(<GroupField validate={validate} />));
    await user.click(item('b'));
    await user.click(item('c'));
    await settle();
    const [value, context] = validate.mock.calls.at(-1)!;
    expect(value).toBe('b');
    expect(context.values).toEqual(['b', 'c']);
    expect(context.element).toBe(item('a'));
  });

  it('a change commits validation under validateOn="blur", and unchecking everything reports an empty value', async () => {
    const validate = vi.fn<FieldValidator>((value) => (value === '' ? 'Pick one' : null));
    const user = userEvent.setup();
    render(wrap(<GroupField validate={validate} validateOn="blur" />));
    await user.click(item('a'));
    await settle();
    expect(validate).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid');
    await user.click(item('a'));
    await settle();
    expect(validate.mock.calls.at(-1)![0]).toBe('');
    expect(validate.mock.calls.at(-1)![1].values).toEqual([]);
    expect(screen.getByTestId('error')).toHaveTextContent('Pick one');
  });

  it('a custom validity message lands on the first enabled item and moves with it when the first is disabled', async () => {
    render(wrap(<GroupField validate={() => 'Nope'} groupProps={{ disabledItems: ['a'] }} />));
    await userEvent.setup().click(item('b'));
    await settle();
    expect(item('b').validationMessage).toBe('Nope');
  });

  it('the custom validity leaves the old validity target when the target moves (the first item becomes disabled)', async () => {
    const validate = () => 'Nope';
    const view = render(wrap(<GroupField validate={validate} />));
    await userEvent.setup().click(item('a'));
    await settle();
    expect(item('a').validity.customError).toBe(true);
    view.rerender(wrap(<GroupField validate={validate} groupProps={{ disabledItems: ['a'] }} />));
    await settle();
    expect(item('a').validity.customError).toBe(false);
    expect(item('b').validity.customError).toBe(true);
    expect(item('b').validationMessage).toBe('Nope');
  });

  it('leaving the group (not moving between its items) is the blur that validates', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    const user = userEvent.setup();
    render(
      wrap(
        <>
          <GroupField validate={validate} validateOn="blur" />
          <button type="button">after</button>
        </>,
      ),
    );
    await user.tab();
    expect(item('a')).toHaveFocus();
    await user.tab();
    expect(item('b')).toHaveFocus();
    await settle();
    expect(validate).not.toHaveBeenCalled();
    await user.tab();
    await user.tab();
    await user.tab();
    await settle();
    expect(validate).toHaveBeenCalledTimes(1);
  });
});

describe('Checkbox.Group in a Form', () => {
  it('an invalid submit focuses the first enabled item through the adapter and announces once', async () => {
    removeAnnouncer();
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <FormShell onAction={onAction} invalidLabel="Fix the form">
        <GroupField
          validate={(_value, context) => ((context.values?.length ?? 0) === 0 ? 'Pick one' : null)}
          groupProps={{ disabledItems: ['a'] }}
        />
      </FormShell>,
    );
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(item('b')).toHaveFocus();
    expect(screen.getByTestId('error')).toHaveTextContent('Pick one');
    await tick(120);
    expect(politeRegion()?.textContent?.match(/Fix the form/g) ?? []).toHaveLength(1);
  });

  it('focus goes to the checked item when one is checked and the group is invalid for another reason', async () => {
    const user = userEvent.setup();
    render(
      <FormShell>
        <GroupField validate={() => 'Always wrong'} groupProps={{ defaultValue: ['c'] }} />
      </FormShell>,
    );
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(item('c')).toHaveFocus();
  });

  it('a valid submit posts every checked value under the group name', async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <FormShell onAction={onAction}>
        <GroupField groupProps={{ defaultValue: ['a', 'c'] }} />
      </FormShell>,
    );
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect((onAction.mock.calls[0]![0] as FormData).getAll('toppings')).toEqual(['a', 'c']);
  });

  it('the errors map shows its message on the group by the group name, not by an item value', async () => {
    const { unmount } = render(
      <FormShell errors={{ toppings: 'Too many' }}>
        <GroupField />
      </FormShell>,
    );
    await settle();
    expect(screen.getByTestId('error')).toHaveTextContent('Too many');
    expect(item('a').validationMessage).toBe('Too many');
    unmount();
    render(
      <FormShell errors={{ a: 'Nope' }}>
        <GroupField />
      </FormShell>,
    );
    await settle();
    expect(screen.queryByTestId('error')).toBeNull();
  });

  it('a user change dismisses the shown errors-map message', async () => {
    const user = userEvent.setup();
    render(
      <FormShell errors={{ toppings: 'Too many' }}>
        <GroupField />
      </FormShell>,
    );
    await settle();
    await user.click(item('a'));
    await settle();
    expect(screen.queryByTestId('error')).toBeNull();
  });
});

describe('Checkbox.Group named without a Field', () => {
  it('has no aria-labelledby and keeps the consumer aria-label', () => {
    render(<CheckboxGroupFixture aria-label="Toppings" />);
    const group = screen.getByRole('group', { name: 'Toppings' });
    expect(group).not.toHaveAttribute('aria-labelledby');
  });

  it('the validity target and the DOM stay quiet with no Field around: act-free render', () => {
    act(() => {
      render(<CheckboxGroupFixture aria-label="x" />);
    });
    expect(screen.getByTestId('group')).toHaveAttribute('data-orientation', 'vertical');
  });
});
