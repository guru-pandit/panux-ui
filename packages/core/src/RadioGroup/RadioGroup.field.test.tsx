import { fireEvent, render, screen } from '@testing-library/react';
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
  politeRegion,
  RadioFixture,
  removeAnnouncer,
  settle,
  tick,
} from '../Checkbox/toggleTestUtils';

const item = (name: string) => screen.getByTestId(`input-${name}`) as HTMLInputElement;

function RadioField({
  validate,
  validateOn,
  required,
  groupProps,
  fieldProps,
}: {
  validate?: FieldValidator;
  validateOn?: 'blur' | 'change' | 'submit';
  required?: boolean;
  groupProps?: object;
  fieldProps?: object;
}) {
  return (
    <FieldRoot
      validate={validate}
      validateOn={validateOn}
      required={required}
      data-testid="field"
      {...fieldProps}
    >
      <FieldLabel data-testid="field-label">Size</FieldLabel>
      <FieldDescription data-testid="description">Pick one</FieldDescription>
      <FieldError data-testid="error" />
      <RadioFixture name="size" {...groupProps} />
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
])('RadioGroup in a Field (%s)', (_label, wrap) => {
  it('the group is the Field control: named by aria-labelledby, no for on the label, described and invalid', async () => {
    render(wrap(<RadioField validate={() => 'Pick another'} />));
    await settle();
    const group = screen.getByRole('radiogroup', { name: 'Size' });
    expect(group.getAttribute('aria-labelledby')).toBe(screen.getByTestId('field-label').id);
    expect(screen.getByTestId('field-label')).not.toHaveAttribute('for');
    expect(group.getAttribute('aria-describedby')).toBe(screen.getByTestId('description').id);
    await userEvent.setup().click(item('a'));
    await settle();
    expect(group.getAttribute('aria-describedby')).toBe(
      `${screen.getByTestId('description').id} ${screen.getByTestId('error').id}`,
    );
    expect(group).toHaveAttribute('aria-invalid', 'true');
    expect(group).toHaveAttribute('data-invalid', '');
    expect(screen.getByTestId('field')).toHaveAttribute('data-invalid');
  });

  it('the items do not register: one registration with a Form seam under the group name, element = the first radio', () => {
    const { seam, live } = createSeam();
    render(
      wrap(
        <FieldFormContext.Provider value={seam}>
          <form>
            <RadioField />
          </form>
        </FieldFormContext.Provider>,
      ),
    );
    expect(live.size).toBe(1);
    const handle = [...live][0]!;
    expect(handle.name).toBe('size');
    expect(handle.element()).toBe(item('a'));
  });

  it('a group without a name registers under no name (the generated name is not a key)', () => {
    const { seam, live } = createSeam();
    render(
      wrap(
        <FieldFormContext.Provider value={seam}>
          <form>
            <RadioField groupProps={{ name: undefined }} />
          </form>
        </FieldFormContext.Provider>,
      ),
    );
    expect([...live][0]!.name).toBeUndefined();
  });

  it('the validator receives the selected value, no values, and the first radio as element', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    const user = userEvent.setup();
    render(wrap(<RadioField validate={validate} />));
    await user.click(item('b'));
    await settle();
    const [value, context] = validate.mock.calls.at(-1)!;
    expect(value).toBe('b');
    expect('values' in context).toBe(false);
    expect(context.element).toBe(item('a'));
  });

  it('a change commits validation even under validateOn="blur"', async () => {
    const validate = vi.fn<FieldValidator>(() => 'Nope');
    const user = userEvent.setup();
    render(wrap(<RadioField validate={validate} validateOn="blur" />));
    expect(validate).not.toHaveBeenCalled();
    await user.click(item('c'));
    await settle();
    expect(validate).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('error')).toHaveTextContent('Nope');
    expect(item('a').validationMessage).toBe('Nope');
  });

  it('a Field required makes every radio natively required and validates natively (nothing selected is invalid)', async () => {
    render(wrap(<RadioField required />));
    for (const name of ['a', 'b', 'c']) expect(item(name)).toBeRequired();
    fireEvent.blur(item('a'));
    await settle();
    expect(screen.getByTestId('field')).toHaveAttribute('data-invalid');
    await userEvent.setup().click(item('b'));
    await settle();
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid');
  });

  it('the group focus target is the first enabled radio when none is selected', () => {
    const { seam, live } = createSeam();
    render(
      wrap(
        <FieldFormContext.Provider value={seam}>
          <form>
            <RadioField groupProps={{ disabledItems: ['a'] }} />
          </form>
        </FieldFormContext.Provider>,
      ),
    );
    [...live][0]!.focus();
    expect(item('b')).toHaveFocus();
  });

  it('the group focus target is the selected radio, not the first, when one is selected', () => {
    const { seam, live } = createSeam();
    render(
      wrap(
        <FieldFormContext.Provider value={seam}>
          <form>
            <RadioField groupProps={{ defaultValue: 'c' }} />
          </form>
        </FieldFormContext.Provider>,
      ),
    );
    [...live][0]!.focus();
    expect(item('c')).toHaveFocus();
  });
});

describe('RadioGroup in a Form', () => {
  it('an invalid required submit blocks onAction, focuses the first radio through the Field and announces once', async () => {
    removeAnnouncer();
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <FormShell onAction={onAction} invalidLabel="Fix the form">
        <RadioField required />
      </FormShell>,
    );
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(item('a')).toHaveFocus();
    expect(screen.getByTestId('field')).toHaveAttribute('data-invalid');
    await tick(120);
    expect(politeRegion()?.textContent?.match(/Fix the form/g) ?? []).toHaveLength(1);
  });

  it('a blocked submit focuses the SELECTED radio when the group is invalid for another reason', async () => {
    const user = userEvent.setup();
    render(
      <FormShell>
        <RadioField validate={() => 'Always wrong'} groupProps={{ defaultValue: 'c' }} />
      </FormShell>,
    );
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(item('c')).toHaveFocus();
    expect(screen.getByTestId('error')).toHaveTextContent('Always wrong');
  });

  it('a validator message blocks the submit and shows on the group', async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <FormShell onAction={onAction}>
        <RadioField
          validate={(value) => (value === 'a' ? 'Not a' : null)}
          groupProps={{ defaultValue: 'a' }}
        />
      </FormShell>,
    );
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(screen.getByTestId('error')).toHaveTextContent('Not a');
  });

  it('a valid submit posts the selected value under the group name', async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <FormShell onAction={onAction}>
        <RadioField groupProps={{ defaultValue: 'b' }} />
      </FormShell>,
    );
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect((onAction.mock.calls[0]![0] as FormData).get('size')).toBe('b');
  });

  it('the errors map shows its message on the group by the group name, and a user change dismisses it', async () => {
    const user = userEvent.setup();
    render(
      <FormShell errors={{ size: 'Sold out' }}>
        <RadioField />
      </FormShell>,
    );
    await settle();
    expect(screen.getByTestId('error')).toHaveTextContent('Sold out');
    expect(item('a').validationMessage).toBe('Sold out');
    await user.click(item('b'));
    await settle();
    expect(screen.queryByTestId('error')).toBeNull();
  });

  it('an errors entry named after a radio value shows nowhere', async () => {
    render(
      <FormShell errors={{ a: 'Nope' }}>
        <RadioField />
      </FormShell>,
    );
    await settle();
    expect(screen.queryByTestId('error')).toBeNull();
  });

  it('the Form bare-control scan and the group agree: a required group in a Field blocks once, items are not left unowned', async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <FormShell onAction={onAction}>
        <RadioField required />
      </FormShell>,
    );
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    // After choosing a radio the group is valid for every radio, so the bare-control scan finds nothing.
    await user.click(item('c'));
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('a required group with no Field around it blocks the submit through the bare-control scan and focuses the first radio', async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <FormShell onAction={onAction}>
        <RadioFixture aria-label="Size" name="size" required />
      </FormShell>,
    );
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(item('a')).toHaveFocus();
    await user.click(item('b'));
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
