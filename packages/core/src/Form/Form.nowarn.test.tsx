import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FormRoot } from './Form';
import { NamedField, removeAnnouncer, settle } from './formTestUtils';

// The clean paths, in a file of their own: `warnOnce` state is process-wide, so a warning provoked
// elsewhere must not hide a regression here.
let warn: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  removeAnnouncer();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  error = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
  error.mockRestore();
});

describe('Form logs nothing on the happy paths', () => {
  it('a full invalid then valid submit, the errors prop, a returned map and asChild onto a form are all silent', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <FormRoot
        onAction={async (data) => (data.get('email') === 'taken' ? { email: 'Taken' } : undefined)}
        validate={(data) => (data.get('email') === 'bad' ? { email: 'Bad' } : null)}
        errors={{}}
        resetAfter={0}
      >
        <NamedField name="email" required />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    const send = screen.getByRole('button', { name: 'Send' });
    await user.click(send);
    await settle();
    await user.type(screen.getByLabelText('email'), 'bad');
    await user.click(send);
    await settle();
    await user.clear(screen.getByLabelText('email'));
    await user.type(screen.getByLabelText('email'), 'taken');
    await user.click(send);
    await settle();
    rerender(
      <FormRoot onAction={() => {}} errors={{ email: 'From the server' }} resetAfter={0}>
        <NamedField name="email" required />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await settle();
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it('asChild onto a real form is silent', () => {
    render(
      <FormRoot asChild onAction={() => {}}>
        <form>
          <NamedField name="email" />
        </form>
      </FormRoot>,
    );
    expect(warn).not.toHaveBeenCalled();
  });
});
