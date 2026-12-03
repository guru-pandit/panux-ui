import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useActionState, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FormRoot, type ActionState } from './Form';
import { deferred, NamedField, removeAnnouncer, settleTask } from './formTestUtils';

beforeEach(() => {
  removeAnnouncer();
});

const form = () => screen.getByTestId('form') as HTMLFormElement;
const input = (name: string) => screen.getByLabelText(name) as HTMLInputElement;
const submitButton = () => screen.getByRole('button', { name: 'Send' });

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Form action arm (%s)', (_name, wrap) => {
  describe('React 19 form action dispatch', () => {
    it('is stopped by our preventDefault: an invalid form never runs the action', async () => {
      const user = userEvent.setup();
      const action = vi.fn();
      render(
        wrap(
          <FormRoot data-testid="form" action={action}>
            <NamedField name="email" required />
            <button type="submit">Send</button>
          </FormRoot>,
        ),
      );
      await user.click(submitButton());
      await settleTask();
      expect(action).not.toHaveBeenCalled();
      expect(input('email')).toHaveFocus();
      expect(input('email')).toHaveAttribute('aria-invalid', 'true');
    });

    it('a valid submit runs the action ONCE, with one FormData argument, after validation', async () => {
      const user = userEvent.setup();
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
      await user.type(input('email'), 'a@b.co');
      await user.click(screen.getByRole('button', { name: 'Send' }));
      await settleTask();
      expect(action).toHaveBeenCalledTimes(1);
      expect(action.mock.calls[0]).toHaveLength(1);
      const data = action.mock.calls[0]![0] as FormData;
      expect(data.get('email')).toBe('a@b.co');
      expect(data.get('intent')).toBe('go');
    });

    it('does not run the action synchronously: it waits for the validators (async validator)', async () => {
      const user = userEvent.setup();
      const gate = deferred<string | undefined>();
      const action = vi.fn();
      render(
        wrap(
          <FormRoot data-testid="form" action={action}>
            <NamedField name="email" validate={() => gate.promise} />
            <button type="submit">Send</button>
          </FormRoot>,
        ),
      );
      await user.click(submitButton());
      await settleTask();
      expect(action).not.toHaveBeenCalled();
      await act(async () => gate.resolve(undefined));
      await settleTask();
      expect(action).toHaveBeenCalledTimes(1);
    });

    it('runs the consumer onSubmit once (not again on the internal second dispatch)', async () => {
      const user = userEvent.setup();
      const onSubmit = vi.fn();
      const action = vi.fn();
      render(
        wrap(
          <FormRoot data-testid="form" action={action} onSubmit={onSubmit}>
            <NamedField name="email" />
            <button type="submit">Send</button>
          </FormRoot>,
        ),
      );
      await user.click(submitButton());
      await settleTask();
      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(action).toHaveBeenCalledTimes(1);
    });

    it('a consumer preventDefault in onSubmit stops the action', async () => {
      const user = userEvent.setup();
      const action = vi.fn();
      render(
        wrap(
          <FormRoot
            data-testid="form"
            action={action}
            onSubmit={(event) => event.preventDefault()}
          >
            <NamedField name="email" />
            <button type="submit">Send</button>
          </FormRoot>,
        ),
      );
      await user.click(submitButton());
      await settleTask();
      expect(action).not.toHaveBeenCalled();
    });

    it('a formNoValidate submitter skips validation and runs the action', async () => {
      const user = userEvent.setup();
      const action = vi.fn();
      render(
        wrap(
          <FormRoot data-testid="form" action={action}>
            <NamedField name="email" required />
            <button type="submit" formNoValidate>
              Send
            </button>
          </FormRoot>,
        ),
      );
      await user.click(submitButton());
      await settleTask();
      expect(action).toHaveBeenCalledTimes(1);
    });

    it('requestSubmit() takes the same path (validation first)', async () => {
      const action = vi.fn();
      render(
        wrap(
          <FormRoot data-testid="form" action={action}>
            <NamedField name="email" required />
            <button type="submit">Send</button>
          </FormRoot>,
        ),
      );
      act(() => form().requestSubmit());
      await settleTask();
      expect(action).not.toHaveBeenCalled();
      expect(input('email')).toHaveAttribute('aria-invalid', 'true');
    });
  });

  describe('arm differences', () => {
    it('sets noValidate after mount, renders no method default and keeps the action attribute free of values', () => {
      render(
        wrap(
          <FormRoot data-testid="form" action={() => {}}>
            <button type="submit">Send</button>
          </FormRoot>,
        ),
      );
      expect(form().noValidate).toBe(true);
      expect(form()).not.toHaveAttribute('method');
      expect(form()).toHaveAttribute('data-state', 'idle');
    });

    it('a string action is passed through unchanged', () => {
      render(
        wrap(
          <FormRoot data-testid="form" action="/subscribe">
            <button type="submit">Send</button>
          </FormRoot>,
        ),
      );
      expect(form()).toHaveAttribute('action', '/subscribe');
    });
  });

  describe('pending and controlled state', () => {
    it('shows pending while the action runs (useFormStatus) and returns to idle', async () => {
      const user = userEvent.setup();
      const gate = deferred();
      const states: ActionState[] = [];
      render(
        wrap(
          <FormRoot
            data-testid="form"
            action={() => gate.promise}
            onStateChange={(s) => states.push(s)}
            pendingLabel="Sending"
          >
            <NamedField name="email" />
            <button type="submit">Send</button>
          </FormRoot>,
        ),
      );
      await user.click(submitButton());
      await waitFor(() => expect(form()).toHaveAttribute('data-state', 'pending'));
      expect(form()).toHaveAttribute('aria-busy', 'true');
      // A second submit while pending is ignored.
      fireEvent.submit(form());
      await act(async () => gate.resolve());
      await waitFor(() => expect(form()).toHaveAttribute('data-state', 'idle'));
      expect(states).toEqual(['pending', 'idle']);
    });

    it('success and error come only through the controlled state (a useActionState recipe)', async () => {
      const user = userEvent.setup();
      function Recipe() {
        const [result, formAction] = useActionState(
          async (_previous: 'idle' | 'success', data: FormData) => {
            await Promise.resolve();
            return data.get('email') ? ('success' as const) : ('idle' as const);
          },
          'idle' as 'idle' | 'success',
        );
        return (
          <FormRoot data-testid="form" action={formAction} state={result}>
            <NamedField name="email" />
            <button type="submit">Send</button>
          </FormRoot>
        );
      }
      render(wrap(<Recipe />));
      await user.type(input('email'), 'a@b.co');
      await user.click(submitButton());
      await waitFor(() => expect(form()).toHaveAttribute('data-state', 'success'));
    });
  });

  describe('errors after an action', () => {
    it('the errors prop shows after the action settles even though React resets the form', async () => {
      const user = userEvent.setup();
      function Recipe() {
        const [errors, formAction] = useActionState(
          async (_previous: Record<string, string>) => {
            await Promise.resolve();
            return { email: 'Taken' };
          },
          {} as Record<string, string>,
        );
        return (
          <FormRoot data-testid="form" action={formAction} errors={errors}>
            <NamedField name="email" />
            <button type="submit">Send</button>
          </FormRoot>
        );
      }
      render(wrap(<Recipe />));
      await user.type(input('email'), 'a@b.co');
      await user.click(submitButton());
      await waitFor(() => expect(screen.getByTestId('error-email')).toHaveTextContent('Taken'));
    });

    it('an unchanged errors prop is hidden while the action is pending and shown again when it settles (only the settle effect reveals it on this arm)', async () => {
      const user = userEvent.setup();
      const gate = deferred();
      render(
        wrap(
          <FormRoot data-testid="form" action={() => gate.promise} errors={{ email: 'Taken' }}>
            <NamedField name="email" />
            <button type="submit">Send</button>
          </FormRoot>,
        ),
      );
      await settleTask();
      expect(input('email')).toHaveAttribute('aria-invalid', 'true');
      await user.click(submitButton());
      await waitFor(() => expect(form()).toHaveAttribute('data-state', 'pending'));
      expect(input('email')).not.toHaveAttribute('aria-invalid');
      await act(async () => gate.resolve());
      await waitFor(() => expect(form()).toHaveAttribute('data-state', 'idle'));
      await waitFor(() => expect(input('email')).toHaveAttribute('aria-invalid', 'true'));
      expect(screen.getByTestId('error-email')).toHaveTextContent('Taken');
    });
  });
});
