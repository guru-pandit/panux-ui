import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { announce } from '../announce/announce';
import { FormRoot } from './Form';
import { deferred, NamedField, removeAnnouncer, settle } from './formTestUtils';

// CP-F1b Test Engineer gap tests: races the first suites did not pin (unmount while the ACTION is pending,
// the `errors` prop changing while a submission is pending, the layer precedence between the prop and the
// form-level validator). None of these provokes a `warnOnce` key.

vi.mock('../announce/announce', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../announce/announce')>();
  return { ...actual, announce: vi.fn(actual.announce) };
});
const announceSpy = vi.mocked(announce);

let consoleError: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  removeAnnouncer();
  announceSpy.mockClear();
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  consoleError.mockRestore();
});

const form = () => screen.getByTestId('form') as HTMLFormElement;
const error = (name: string) => screen.getByTestId(`error-${name}`);
const invalidCount = () => announceSpy.mock.calls.filter(([message]) => message === 'Fix it').length;

function Sample({
  onAction,
  errors,
  onStateChange,
}: {
  onAction: (formData: FormData) => unknown;
  errors?: Record<string, string>;
  onStateChange?: (state: string) => void;
}) {
  return (
    <FormRoot
      data-testid="form"
      resetAfter={0}
      invalidLabel="Fix it"
      successLabel="Saved"
      errorLabel="Failed"
      errors={errors}
      onStateChange={onStateChange}
      onAction={onAction as never}
    >
      <NamedField name="email" />
      <button type="submit">Send</button>
    </FormRoot>
  );
}

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Form races (%s)', (_name, wrap) => {
  it('unmounting while the action is pending, then resolving, announces nothing and logs no error', async () => {
    const gate = deferred<void>();
    const onStateChange = vi.fn();
    const view = render(wrap(<Sample onAction={() => gate.promise} onStateChange={onStateChange} />));
    await act(async () => {
      fireEvent.submit(form());
    });
    await settle();
    expect(form().getAttribute('data-state')).toBe('pending');
    view.unmount();
    announceSpy.mockClear();
    await act(async () => gate.resolve());
    await settle();
    expect(announceSpy).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('unmounting while the action is pending, then rejecting, is absorbed (no unhandled rejection, no error log)', async () => {
    const gate = deferred<void>();
    const view = render(wrap(<Sample onAction={() => gate.promise} />));
    await act(async () => {
      fireEvent.submit(form());
    });
    await settle();
    view.unmount();
    await act(async () => gate.reject(new Error('late')));
    await settle();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('unmounting while the action is pending, then resolving an errors map, shows and announces nothing', async () => {
    const gate = deferred<Record<string, string>>();
    const view = render(wrap(<Sample onAction={() => gate.promise} />));
    await act(async () => {
      fireEvent.submit(form());
    });
    await settle();
    view.unmount();
    announceSpy.mockClear();
    await act(async () => gate.resolve({ email: 'Taken' }));
    await settle();
    expect(invalidCount()).toBe(0);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('a new `errors` content while the action is pending applies once to the field and announces invalidLabel once', async () => {
    const gate = deferred<void>();
    const onAction = vi.fn(() => gate.promise);
    const view = render(wrap(<Sample onAction={onAction} />));
    await act(async () => {
      fireEvent.submit(form());
    });
    await settle();
    expect(form().getAttribute('data-state')).toBe('pending');
    view.rerender(wrap(<Sample onAction={onAction} errors={{ email: 'Server says no' }} />));
    await settle();
    expect(error('email').textContent).toBe('Server says no');
    expect(invalidCount()).toBe(1);
    // The pending action is untouched by the prop change, and its settlement does not re-announce.
    expect(onAction).toHaveBeenCalledTimes(1);
    await act(async () => gate.resolve());
    await settle();
    expect(invalidCount()).toBe(1);
    expect(error('email').textContent).toBe('Server says no');
  });

  it('when a settled submission returns a map while the `errors` prop names the same field, the prop message is shown', async () => {
    const gate = deferred<Record<string, string>>();
    const onAction = vi.fn(() => gate.promise);
    render(wrap(<Sample onAction={onAction} errors={{ email: 'From the prop' }} />));
    await settle();
    expect(error('email').textContent).toBe('From the prop');
    await act(async () => {
      fireEvent.submit(form());
    });
    await settle();
    // Pending has rendered: the prop entry is hidden for the duration of the submission.
    expect(form().getAttribute('data-state')).toBe('pending');
    await act(async () => gate.resolve({ email: 'From the action' }));
    await settle(8);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(error('email').textContent).toBe('From the prop');
  });
});
