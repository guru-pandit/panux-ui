import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { announce } from '../announce/announce';
import { FormRoot } from './Form';
import { deferred, NamedField, removeAnnouncer, settle } from './formTestUtils';

// The real announcer still runs; the spy counts the calls.
vi.mock('../announce/announce', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../announce/announce')>();
  return { ...actual, announce: vi.fn(actual.announce) };
});
const announceSpy = vi.mocked(announce);

beforeEach(() => {
  removeAnnouncer();
  announceSpy.mockClear();
});

const messages = () => announceSpy.mock.calls.map(([message]) => message);
const send = () => screen.getByRole('button', { name: 'Send' });

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Form announcements (%s)', (_name, wrap) => {
  it('an invalid submit announces invalidLabel exactly once, politely', async () => {
    const user = userEvent.setup();
    render(
      wrap(
        <FormRoot onAction={() => {}} invalidLabel="Fix the errors" pendingLabel="Sending">
          <NamedField name="a" required />
          <NamedField name="b" required />
          <button type="submit">Send</button>
        </FormRoot>,
      ),
    );
    await user.click(send());
    await settle();
    expect(messages()).toEqual(['Fix the errors']);
    expect(announceSpy.mock.calls[0]![1]).toEqual({ politeness: 'polite' });
  });

  it('a Form validate that fails announces once, with no per-field announcement', async () => {
    const user = userEvent.setup();
    render(
      wrap(
        <FormRoot onAction={() => {}} validate={() => ({ a: 'No', b: 'No' })} invalidLabel="Fix the errors">
          <NamedField name="a" />
          <NamedField name="b" />
          <button type="submit">Send</button>
        </FormRoot>,
      ),
    );
    await user.click(send());
    await settle();
    expect(messages()).toEqual(['Fix the errors']);
    expect(screen.getByTestId('error-a')).toHaveTextContent('No');
  });

  it('a lifecycle announces pending, then success, once each, and invalidLabel never', async () => {
    const user = userEvent.setup();
    // The action is held open by a deferred, not a real timer, so a loaded machine cannot starve the wait.
    const gate = deferred();
    render(
      wrap(
        <FormRoot
          onAction={() => gate.promise}
          resetAfter={0}
          pendingLabel="Sending"
          successLabel="Sent"
          invalidLabel="Fix the errors"
        >
          <NamedField name="a" />
          <button type="submit">Send</button>
        </FormRoot>,
      ),
    );
    await user.click(send());
    await settle();
    expect(messages()).toEqual(['Sending']);
    await act(async () => gate.resolve());
    await settle();
    await waitFor(() => expect(messages()).toEqual(['Sending', 'Sent']));
  });

  it('returned errors announce invalidLabel once and no success label', async () => {
    const user = userEvent.setup();
    // Held open by a deferred, not a real timer: this test lost its 5 s timeout under a full parallel gate run.
    const gate = deferred<Record<string, string>>();
    render(
      wrap(
        <FormRoot
          onAction={() => gate.promise}
          resetAfter={0}
          pendingLabel="Sending"
          successLabel="Sent"
          invalidLabel="Fix the errors"
        >
          <NamedField name="a" />
          <button type="submit">Send</button>
        </FormRoot>,
      ),
    );
    await user.click(send());
    await settle();
    expect(messages()).toEqual(['Sending']);
    await act(async () => gate.resolve({ a: 'Taken' }));
    await settle();
    await waitFor(() => expect(messages()).toEqual(['Sending', 'Fix the errors']));
  });

  it('an empty label announces nothing', async () => {
    const user = userEvent.setup();
    render(
      wrap(
        <FormRoot onAction={() => Promise.resolve()} pendingLabel="" successLabel="" invalidLabel="">
          <NamedField name="a" required />
          <button type="submit">Send</button>
        </FormRoot>,
      ),
    );
    await user.click(send());
    await settle();
    expect(messages()).toEqual([]);
  });
});
