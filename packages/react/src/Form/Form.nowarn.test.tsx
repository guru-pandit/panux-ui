import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Field } from '../Field/Field';
import { Input } from '../Input/Input';
import { Form } from './Form';

// The clean paths, in a file of their own: `warnOnce` state is process-wide, so a warning provoked in
// another file must not hide a regression here.
let warn: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  document.querySelector('[data-panux-announcer]')?.remove();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  error = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
  error.mockRestore();
});

function Fields() {
  return (
    <>
      <Field.Root required>
        <Field.Label>Email</Field.Label>
        <Field.Error />
        <Input name="email" type="email" />
      </Field.Root>
      <Form.Submit>Send</Form.Submit>
    </>
  );
}

describe('Form logs nothing on the happy paths', () => {
  it('an invalid then a valid submit, the errors prop, a returned map and Form.Submit are silent (also in StrictMode)', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <StrictMode>
        <Form.Root
          onAction={async (data) => (data.get('email') === 'taken@example.com' ? { email: 'Taken' } : undefined)}
          validate={(data) => (data.get('email') === 'bad@example.com' ? { email: 'Bad' } : null)}
          errors={{}}
          resetAfter={0}
          invalidLabel="Fix"
          pendingLabel="Sending"
        >
          <Fields />
        </Form.Root>
      </StrictMode>,
    );
    const send = screen.getByRole('button', { name: 'Send' });
    const email = screen.getByLabelText(/^Email/);
    await user.click(send);
    await user.type(email, 'bad@example.com');
    await user.click(send);
    await user.clear(email);
    await user.type(email, 'taken@example.com');
    await user.click(send);
    await waitFor(() => expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true'));
    rerender(
      <StrictMode>
        <Form.Root onAction={() => {}} errors={{ email: 'From the server' }} resetAfter={0}>
          <Fields />
        </Form.Root>
      </StrictMode>,
    );
    await waitFor(() => expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true'));
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    // ~60 simulated keystrokes under StrictMode: ~1.7 s alone, over the 5 s default on a loaded runner.
  }, 20000);

  it('asChild onto a real form is silent', () => {
    render(
      <Form.Root asChild onAction={() => {}}>
        <form>
          <Fields />
        </form>
      </Form.Root>,
    );
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });
});
