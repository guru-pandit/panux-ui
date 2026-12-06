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
  removeAnnouncer,
  settle,
  SwitchFixture,
  tick,
} from '../Checkbox/toggleTestUtils';

const input = () => screen.getByTestId('input') as HTMLInputElement;

function SwitchField({
  validate,
  validateOn,
  required,
  switchProps,
}: {
  validate?: FieldValidator;
  validateOn?: 'blur' | 'change' | 'submit';
  required?: boolean;
  switchProps?: object;
}) {
  return (
    <FieldRoot validate={validate} validateOn={validateOn} required={required} data-testid="field">
      <FieldLabel data-testid="field-label">Notifications</FieldLabel>
      <FieldDescription data-testid="description">Email me</FieldDescription>
      <FieldError data-testid="error" />
      <SwitchFixture withLabel={false} name="notify" {...switchProps} />
    </FieldRoot>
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

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Switch in a Field (%s)', (_label, wrap) => {
  it('Field.Label names the switch through for, and the description and error describe it', async () => {
    render(wrap(<SwitchField validate={() => 'Turn it off'} />));
    expect(screen.getByRole('switch', { name: 'Notifications' })).toBe(input());
    await settle();
    expect(input().getAttribute('aria-describedby')).toBe(screen.getByTestId('description').id);
    await userEvent.setup().click(input());
    await settle();
    expect(input().getAttribute('aria-describedby')).toBe(
      `${screen.getByTestId('description').id} ${screen.getByTestId('error').id}`,
    );
    expect(input()).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('thumb')).toHaveAttribute('data-invalid', '');
  });

  it('the validator value is "on" when on and the empty string when off, and a change commits under validateOn="blur"', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    const user = userEvent.setup();
    render(wrap(<SwitchField validate={validate} validateOn="blur" />));
    expect(validate).not.toHaveBeenCalled();
    await user.click(input());
    await settle();
    expect(validate.mock.calls.at(-1)![0]).toBe('on');
    await user.click(input());
    await settle();
    expect(validate.mock.calls.at(-1)![0]).toBe('');
    expect(validate.mock.calls.at(-1)![1].element).toBe(input());
  });

  it('a Field required makes the switch natively required and validates it', async () => {
    render(wrap(<SwitchField required />));
    expect(input()).toBeRequired();
    fireEvent.blur(input());
    await settle();
    expect(screen.getByTestId('field')).toHaveAttribute('data-invalid');
    await userEvent.setup().click(input());
    await settle();
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid');
  });

  it('registers once with a Form seam under its name', () => {
    const { seam, live } = createSeam();
    render(
      wrap(
        <FieldFormContext.Provider value={seam}>
          <form>
            <SwitchField />
          </form>
        </FieldFormContext.Provider>,
      ),
    );
    expect(live.size).toBe(1);
    expect([...live][0]!.name).toBe('notify');
    expect([...live][0]!.element()).toBe(input());
  });
});

describe('Switch in a Form', () => {
  it('an invalid submit blocks onAction, focuses the switch through the Field and announces once', async () => {
    removeAnnouncer();
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <FormShell onAction={onAction} invalidLabel="Fix the form">
        <SwitchField validate={(value) => (value === '' ? 'Turn it on' : null)} />
      </FormShell>,
    );
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(input()).toHaveFocus();
    expect(screen.getByTestId('error')).toHaveTextContent('Turn it on');
    await tick(120);
    expect(politeRegion()?.textContent?.match(/Fix the form/g) ?? []).toHaveLength(1);
  });

  it('a valid submit carries the value, and the errors map shows its message by name', async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();
    const { unmount } = render(
      <FormShell onAction={onAction}>
        <SwitchField switchProps={{ defaultChecked: true, value: 'yes' }} />
      </FormShell>,
    );
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect((onAction.mock.calls[0]![0] as FormData).get('notify')).toBe('yes');
    unmount();
    render(
      <FormShell errors={{ notify: 'Not allowed' }}>
        <SwitchField />
      </FormShell>,
    );
    await settle();
    expect(screen.getByTestId('error')).toHaveTextContent('Not allowed');
  });

  it('an unregistered required switch (no Field) blocks the submit through the Form scan', async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <FormShell onAction={onAction}>
        <SwitchFixture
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
});
