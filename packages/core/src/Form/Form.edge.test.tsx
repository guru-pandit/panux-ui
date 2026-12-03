import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FormRoot } from './Form';
import { deferred, NamedField, politeRegion, removeAnnouncer, settle } from './formTestUtils';

// Edge cases found by mutation runs (each kills a mutant the first suite let survive). Warnings are
// process-wide (`warnOnce`), so the one test that provokes a warning key is the only one in this file.
let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  removeAnnouncer();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
});

const form = () => screen.getByTestId('form') as HTMLFormElement;
const send = () => screen.getByRole('button', { name: 'Send' });

function Sample({ onAction, validate }: { onAction: () => unknown; validate?: () => undefined }) {
  return (
    <FormRoot data-testid="form" resetAfter={0} onAction={onAction as never}>
      <NamedField name="email" validate={validate} />
      <button type="submit">Send</button>
    </FormRoot>
  );
}

describe('Form resolved values that are not an errors map', () => {
  it('an array of strings is a success, not a map of errors', async () => {
    const user = userEvent.setup();
    render(<Sample onAction={() => Promise.resolve(['email', 'is wrong'])} />);
    await user.click(send());
    await settle();
    expect(form()).toHaveAttribute('data-state', 'success');
    expect(document.querySelector('[aria-invalid]')).toBeNull();
  });

  it('a class instance with string fields is a success, not a map of errors', async () => {
    class Reply {
      email = 'looks like an error';
    }
    const user = userEvent.setup();
    render(<Sample onAction={() => Promise.resolve(new Reply())} />);
    await user.click(send());
    await settle();
    expect(form()).toHaveAttribute('data-state', 'success');
    expect(document.querySelector('[aria-invalid]')).toBeNull();
  });

  it('a plain object without any non-empty string is a success', async () => {
    const user = userEvent.setup();
    render(<Sample onAction={() => Promise.resolve({ email: '', count: 3 })} />);
    await user.click(send());
    await settle();
    expect(form()).toHaveAttribute('data-state', 'success');
  });
});

describe('Form announcements with a controlled state', () => {
  it('a state that is already pending on mount announces nothing (only a change announces)', async () => {
    render(
      <FormRoot data-testid="form" state="pending" onAction={() => {}} pendingLabel="Sending">
        <NamedField name="email" />
      </FormRoot>,
    );
    await settle();
    expect(politeRegion()).toBeNull();
    expect(form()).toHaveAttribute('data-state', 'pending');
  });
});

describe('Form re-entry', () => {
  it('a second submit in the same tick, before React re-rendered the pending state, is ignored', async () => {
    const gate = deferred();
    const onAction = vi.fn(() => gate.promise);
    const validate = vi.fn(() => undefined);
    render(<Sample onAction={onAction} validate={validate} />);
    await act(async () => {
      fireEvent.submit(form());
      // Let the validation settle and onAction start, without leaving the act scope (so no re-render ran).
      for (let index = 0; index < 8; index += 1) await Promise.resolve();
      fireEvent.submit(form());
      for (let index = 0; index < 8; index += 1) await Promise.resolve();
    });
    expect(onAction).toHaveBeenCalledTimes(1);
    // The ignored submit did not even validate again.
    expect(validate).toHaveBeenCalledTimes(1);
    await act(async () => gate.resolve());
  });
});

describe('Form validate results', () => {
  it('an empty message from validate is ignored with a warning: the form stays valid and the action runs', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <FormRoot data-testid="form" resetAfter={0} onAction={onAction} validate={() => ({ email: '' })}>
        <NamedField name="email" />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await user.click(send());
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[aria-invalid]')).toBeNull();
    expect(warn.mock.calls.map((call: unknown[]) => String(call[0])).join('\n')).toContain(
      'empty or non-string message',
    );
  });
});
