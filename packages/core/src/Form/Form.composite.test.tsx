import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { FieldError, FieldLabel, FieldRoot, type FieldValidator } from '../Field/Field';
import { TestGroup, type TestGroupProps } from '../Field/compositeTestUtils';
import { FormRoot } from './Form';
import { NamedField, removeAnnouncer, settle } from './formTestUtils';

function CompositeField({
  label = 'Choices',
  validate,
  groupProps,
  required,
  disabled,
}: {
  label?: string;
  validate?: FieldValidator;
  groupProps?: TestGroupProps;
  required?: boolean;
  disabled?: boolean;
}): ReactNode {
  return (
    <FieldRoot
      validate={validate}
      required={required}
      disabled={disabled}
      data-testid="composite-root"
    >
      <FieldLabel>{label}</FieldLabel>
      <FieldError data-testid="composite-error" />
      <TestGroup {...groupProps} />
    </FieldRoot>
  );
}

function CompositeForm({
  onAction = () => {},
  errors,
  children,
}: {
  onAction?: (formData: FormData) => void | Promise<void>;
  errors?: Record<string, string>;
  children: ReactNode;
}) {
  return (
    <FormRoot data-testid="form" onAction={onAction} resetAfter={0} errors={errors}>
      {children}
      <button type="submit">Send</button>
      <button type="reset">Reset</button>
    </FormRoot>
  );
}

const error = () => screen.getByTestId('composite-error');
const target = () => screen.getByTestId('target') as HTMLInputElement;

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Form with a composite control (%s)', (_label, wrap) => {
  it('a blocked submit focuses the first invalid composite control through adapter.focus', async () => {
    removeAnnouncer();
    const onAction = vi.fn();
    const focusOverride = vi.fn();
    const user = userEvent.setup();
    render(
      wrap(
        <CompositeForm onAction={onAction}>
          <CompositeField required groupProps={{ focusOverride }} />
        </CompositeForm>,
      ),
    );
    await user.click(screen.getByText('Send'));
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(focusOverride).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('composite-root')).toHaveAttribute('data-invalid');
    expect(screen.getByTestId('form')).toHaveAttribute('data-invalid');
  });

  it('the first invalid field in document order is focused, a plain one before a composite one', async () => {
    const focusOverride = vi.fn();
    const user = userEvent.setup();
    render(
      wrap(
        <CompositeForm>
          <NamedField name="plain" required />
          <CompositeField required groupProps={{ focusOverride }} />
        </CompositeForm>,
      ),
    );
    await user.click(screen.getByText('Send'));
    await settle();
    expect(screen.getByLabelText('plain')).toHaveFocus();
    expect(focusOverride).not.toHaveBeenCalled();
  });

  it('a composite field after a valid plain one is the one focused', async () => {
    const focusOverride = vi.fn();
    const user = userEvent.setup();
    render(
      wrap(
        <CompositeForm>
          <NamedField name="plain" />
          <CompositeField required groupProps={{ focusOverride }} />
        </CompositeForm>,
      ),
    );
    await user.click(screen.getByText('Send'));
    await settle();
    expect(focusOverride).toHaveBeenCalledTimes(1);
  });

  it('the errors map shows on the composite Field by the adapter name, not by the item name', async () => {
    render(
      wrap(
        <CompositeForm errors={{ viaAdapter: 'Taken' }}>
          <CompositeField groupProps={{ name: 'item-name', nameOverride: () => 'viaAdapter' }} />
        </CompositeForm>,
      ),
    );
    await settle();
    expect(error()).toHaveTextContent('Taken');
    expect(screen.getByTestId('composite-root')).toHaveAttribute('data-invalid');
    expect(target().validationMessage).toBe('Taken');
  });

  it('an errors entry named after the items but not after the adapter shows nowhere', async () => {
    render(
      wrap(
        <CompositeForm errors={{ 'item-name': 'Taken' }}>
          <CompositeField groupProps={{ name: 'item-name', nameOverride: () => 'viaAdapter' }} />
        </CompositeForm>,
      ),
    );
    await settle();
    expect(screen.queryByTestId('composite-error')).toBeNull();
  });

  it('a disabled composite control cannot show the message (the predicate is evaluated on the validity target)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      wrap(
        <CompositeForm errors={{ choices: 'Taken' }}>
          <CompositeField disabled />
        </CompositeForm>,
      ),
    );
    await settle();
    expect(screen.queryByTestId('composite-error')).toBeNull();
    expect(screen.getByTestId('composite-root')).not.toHaveAttribute('data-invalid');
    warn.mockRestore();
  });

  it('a user change dismisses the shown message', async () => {
    const user = userEvent.setup();
    render(
      wrap(
        <CompositeForm errors={{ choices: 'Taken' }}>
          <CompositeField />
        </CompositeForm>,
      ),
    );
    await settle();
    expect(error()).toHaveTextContent('Taken');
    await user.click(screen.getByLabelText('a'));
    await settle();
    expect(screen.queryByTestId('composite-error')).toBeNull();
  });

  it('submit validates through the adapter: the validator sees the group value and values, once', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      wrap(
        <CompositeForm onAction={onAction}>
          <CompositeField validate={validate} groupProps={{ defaultChecked: ['b', 'c'] }} />
        </CompositeForm>,
      ),
    );
    await user.click(screen.getByText('Send'));
    await settle();
    expect(validate).toHaveBeenCalledTimes(1);
    expect(validate.mock.calls[0]![0]).toBe('b,c');
    expect(validate.mock.calls[0]![1].values).toEqual(['b', 'c']);
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('a validator message blocks the submit and shows on the composite field', async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      wrap(
        <CompositeForm onAction={onAction}>
          <CompositeField validate={(value) => (value === '' ? 'Pick one' : null)} />
        </CompositeForm>,
      ),
    );
    await user.click(screen.getByText('Send'));
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(error()).toHaveTextContent('Pick one');
  });

  it('reset clears the composite field message and the custom validity', async () => {
    const user = userEvent.setup();
    render(
      wrap(
        <CompositeForm>
          <CompositeField validate={() => 'bad'} />
        </CompositeForm>,
      ),
    );
    await user.click(screen.getByText('Send'));
    await settle();
    expect(screen.getByTestId('composite-root')).toHaveAttribute('data-invalid');
    await user.click(screen.getByText('Reset'));
    await settle();
    expect(screen.getByTestId('composite-root')).not.toHaveAttribute('data-invalid');
    expect(target().validationMessage).toBe('');
  });

  it('unmounting the composite field unregisters it (no stale handle blocks the next submit)', async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(
      wrap(
        <CompositeForm onAction={onAction}>
          <CompositeField required />
        </CompositeForm>,
      ),
    );
    rerender(wrap(<CompositeForm onAction={onAction}>{null}</CompositeForm>));
    await user.click(screen.getByText('Send'));
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});

describe('Form with a composite control: act-level smoke', () => {
  it('a native submit event with an invalid composite target does not reach onAction', async () => {
    const onAction = vi.fn();
    render(
      <CompositeForm onAction={onAction}>
        <CompositeField required />
      </CompositeForm>,
    );
    await act(async () => {
      fireEvent.submit(screen.getByTestId('form'));
    });
    await settle();
    expect(onAction).not.toHaveBeenCalled();
  });
});
