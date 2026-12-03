import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FormRoot } from './Form';
import { NamedField, removeAnnouncer, settleTask } from './formTestUtils';

// ISSUE-F1B-1: in a real browser `form.requestSubmit()` returns without firing a submit event while the browser's
// "firing submission events" flag is set, and that flag is still set during the microtasks that follow the first
// submit listener. jsdom dispatches with a plain function call, so the first suites never saw it. This file models
// the constraint: a submit event counts as "firing" until the next timer task, and `requestSubmit` is a no-op while
// it fires. The real-browser proof is `apps/docs/scripts/e2e-form-action-arm.mjs` (manual, three engines).

const nativeRequestSubmit = HTMLFormElement.prototype.requestSubmit;
let firing = false;
let swallowed = 0;
let removeListener: (() => void) | undefined;

beforeEach(() => {
  removeAnnouncer();
  firing = false;
  swallowed = 0;
  HTMLFormElement.prototype.requestSubmit = function (this: HTMLFormElement, submitter?: HTMLElement | null) {
    if (firing) {
      swallowed += 1;
      return;
    }
    nativeRequestSubmit.call(this, submitter);
  };
  const onSubmitCapture = () => {
    firing = true;
    // The flag is cleared by the first timer task after the event: the microtasks in between still see it set.
    window.setTimeout(() => {
      firing = false;
    }, 0);
  };
  document.addEventListener('submit', onSubmitCapture, true);
  removeListener = () => document.removeEventListener('submit', onSubmitCapture, true);
});

afterEach(() => {
  vi.restoreAllMocks();
  HTMLFormElement.prototype.requestSubmit = nativeRequestSubmit;
  removeListener?.();
});

/** Drains microtasks only, outside `act` (which lets timers run), so no timer task passes. */
async function microtasks(): Promise<void> {
  for (let index = 0; index < 40; index += 1) await Promise.resolve();
}

const form = () => screen.getByTestId('form') as HTMLFormElement;
const submitButton = () => screen.getByRole('button', { name: 'Send' });

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Form action arm re-submit while the browser is still firing the first submit event (%s)', (_name, wrap) => {
  it('runs the action once with synchronous validation (the re-submit is not swallowed by the firing flag)', async () => {
    const action = vi.fn();
    render(
      wrap(
        <FormRoot data-testid="form" action={action}>
          <NamedField name="email" />
          <button type="submit">Send</button>
        </FormRoot>,
      ),
    );
    fireEvent.click(submitButton());
    await settleTask();
    expect(swallowed).toBe(0);
    expect(action).toHaveBeenCalledTimes(1);
  });

  it('does not re-submit in the microtasks of the first submit event', async () => {
    const action = vi.fn();
    render(
      wrap(
        <FormRoot data-testid="form" action={action}>
          <NamedField name="email" />
          <button type="submit">Send</button>
        </FormRoot>,
      ),
    );
    fireEvent.click(submitButton());
    await microtasks();
    expect(action).not.toHaveBeenCalled();
    await settleTask();
    expect(action).toHaveBeenCalledTimes(1);
  });

  it('keeps the submitter (name and value reach the action) on the deferred re-submit', async () => {
    const action = vi.fn();
    render(
      wrap(
        <FormRoot data-testid="form" action={action}>
          <NamedField name="email" />
          <button type="submit" name="intent" value="go">
            Send
          </button>
        </FormRoot>,
      ),
    );
    fireEvent.click(submitButton());
    await settleTask();
    expect(action).toHaveBeenCalledTimes(1);
    expect((action.mock.calls[0]![0] as FormData).get('intent')).toBe('go');
  });

  it('a reset before the deferred re-submit fires cancels it', async () => {
    const action = vi.fn();
    render(
      wrap(
        <FormRoot data-testid="form" action={action}>
          <NamedField name="email" />
          <button type="submit">Send</button>
        </FormRoot>,
      ),
    );
    const timers = vi.spyOn(window, 'setTimeout');
    fireEvent.click(submitButton());
    await microtasks();
    // The flag timer of this file and the Form's deferred re-submit: the re-submit is pending, not yet run.
    expect(timers).toHaveBeenCalledTimes(2);
    expect(action).not.toHaveBeenCalled();
    act(() => form().reset());
    await settleTask();
    expect(action).not.toHaveBeenCalled();
  });

  it('an unmount before the deferred re-submit fires cancels it', async () => {
    const action = vi.fn();
    const { unmount } = render(
      wrap(
        <FormRoot data-testid="form" action={action}>
          <NamedField name="email" />
          <button type="submit">Send</button>
        </FormRoot>,
      ),
    );
    const timers = vi.spyOn(window, 'setTimeout');
    fireEvent.click(submitButton());
    await microtasks();
    expect(timers).toHaveBeenCalledTimes(2);
    expect(action).not.toHaveBeenCalled();
    unmount();
    await settleTask();
    expect(action).not.toHaveBeenCalled();
  });

  it('two quick submits run the action once', async () => {
    const action = vi.fn();
    render(
      wrap(
        <FormRoot data-testid="form" action={action}>
          <NamedField name="email" />
          <button type="submit">Send</button>
        </FormRoot>,
      ),
    );
    fireEvent.click(submitButton());
    fireEvent.click(submitButton());
    await settleTask();
    await settleTask();
    expect(action).toHaveBeenCalledTimes(1);
  });
});
