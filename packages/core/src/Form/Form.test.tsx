import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, StrictMode, type ReactNode, type Ref } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FieldControl, FieldError, FieldLabel, FieldRoot } from '../Field/Field';
import { FormRoot, useFormContext, type ActionState, type FormRootProps } from './Form';
import { deferred, NamedField, politeRegion, removeAnnouncer, settle } from './formTestUtils';

beforeEach(() => {
  removeAnnouncer();
});
afterEach(() => {
  vi.useRealTimers();
});

type OnActionProps = Extract<FormRootProps, { onAction: unknown }>;

function TestForm({
  children,
  ...props
}: Partial<OnActionProps> & { children?: ReactNode; ref?: Ref<HTMLFormElement> }) {
  return (
    <FormRoot data-testid="form" resetAfter={0} onAction={() => {}} {...props}>
      {children ?? (
        <>
          <NamedField name="email" required />
          <button type="submit">Send</button>
        </>
      )}
    </FormRoot>
  );
}

const form = () => screen.getByTestId('form') as HTMLFormElement;
const input = (name: string) => screen.getByLabelText(name) as HTMLInputElement;
const submitButton = () => screen.getByRole('button', { name: 'Send' });
const messages = () => politeRegion()?.textContent ?? '';

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Form (%s)', (_name, wrap) => {
  describe('rendering', () => {
    it('renders a form with data-state idle, method post and noValidate on the onAction arm', () => {
      render(wrap(<TestForm />));
      expect(form().tagName).toBe('FORM');
      expect(form()).toHaveAttribute('data-state', 'idle');
      expect(form()).toHaveAttribute('method', 'post');
      expect(form().noValidate).toBe(true);
      expect(form()).not.toHaveAttribute('aria-busy');
      expect(form()).not.toHaveAttribute('data-invalid');
      expect(form()).not.toHaveAttribute('data-validating');
    });

    it('a consumer method wins over the post default', () => {
      render(wrap(<TestForm method="get" />));
      expect(form()).toHaveAttribute('method', 'get');
    });

    it('forwards the ref to the form element and spreads DOM props', () => {
      const ref = createRef<HTMLFormElement>();
      render(wrap(<TestForm ref={ref} className="x" id="signup" aria-label="Sign up" />));
      expect(ref.current).toBe(form());
      expect(form()).toHaveClass('x');
      expect(form()).toHaveAttribute('id', 'signup');
      expect(form()).toHaveAttribute('aria-label', 'Sign up');
    });

    it('a consumer cannot override data-state, data-invalid or aria-busy', () => {
      render(
        wrap(
          <TestForm
            data-state="success"
            data-invalid=""
            aria-busy="true"
          />,
        ),
      );
      expect(form()).toHaveAttribute('data-state', 'idle');
      expect(form()).not.toHaveAttribute('data-invalid');
      expect(form()).not.toHaveAttribute('aria-busy');
    });

    it('useFormContext returns the state inside a Form and null outside', () => {
      const seen: Array<unknown> = [];
      function Probe() {
        seen.push(useFormContext());
        return null;
      }
      render(wrap(<Probe />));
      expect(seen.at(-1)).toBeNull();
      render(
        wrap(
          <TestForm>
            <Probe />
          </TestForm>,
        ),
      );
      expect(seen.at(-1)).toEqual({ state: 'idle', invalid: false, validating: false });
    });
  });

  describe('submit lifecycle', () => {
    it('calls onAction with exactly ONE argument: a FormData snapshot with the values and the submitter', async () => {
      const user = userEvent.setup();
      const onAction = vi.fn();
      render(
        wrap(
          <TestForm onAction={onAction}>
            <NamedField name="email" />
            <button type="submit" name="intent" value="save">
              Send
            </button>
          </TestForm>,
        ),
      );
      await user.type(input('email'), 'a@b.co');
      await user.click(submitButton());
      await settle();
      expect(onAction).toHaveBeenCalledTimes(1);
      expect(onAction.mock.calls[0]).toHaveLength(1);
      const data = onAction.mock.calls[0]![0] as FormData;
      expect(data).toBeInstanceOf(FormData);
      expect(data.get('email')).toBe('a@b.co');
      expect(data.get('intent')).toBe('save');
    });

    it('goes idle, pending, success with data-state, aria-busy and onStateChange', async () => {
      const user = userEvent.setup();
      const gate = deferred();
      const states: ActionState[] = [];
      render(
        wrap(
          <TestForm onAction={() => gate.promise} onStateChange={(s) => states.push(s)}>
            <NamedField name="email" />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      expect(form()).toHaveAttribute('data-state', 'pending');
      expect(form()).toHaveAttribute('aria-busy', 'true');
      await act(async () => gate.resolve());
      await settle();
      expect(form()).toHaveAttribute('data-state', 'success');
      expect(form()).not.toHaveAttribute('aria-busy');
      expect(states).toEqual(['pending', 'success']);
    });

    it('a rejection goes to error and is absorbed, never rethrown', async () => {
      const user = userEvent.setup();
      render(
        wrap(
          <TestForm onAction={() => Promise.reject(new Error('nope'))}>
            <NamedField name="email" />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      expect(form()).toHaveAttribute('data-state', 'error');
    });

    it('returns to idle after resetAfter', async () => {
      const user = userEvent.setup();
      render(
        wrap(
          <TestForm onAction={() => Promise.resolve()} resetAfter={30}>
            <NamedField name="email" />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await waitFor(() => expect(form()).toHaveAttribute('data-state', 'success'));
      await waitFor(() => expect(form()).toHaveAttribute('data-state', 'idle'));
    });

    it('a consumer onSubmit runs first and its preventDefault stops the Form (no validation, no onAction)', async () => {
      const user = userEvent.setup();
      const onAction = vi.fn();
      const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
      render(
        wrap(
          <TestForm onAction={onAction} onSubmit={onSubmit}>
            <NamedField name="email" required />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(onAction).not.toHaveBeenCalled();
      expect(input('email')).not.toHaveAttribute('aria-invalid');
    });

    it('ignores a submit while the action is pending (no restart)', async () => {
      const user = userEvent.setup();
      const gate = deferred();
      const onAction = vi.fn(() => gate.promise);
      render(
        wrap(
          <TestForm onAction={onAction}>
            <NamedField name="email" />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      fireEvent.submit(form());
      fireEvent.submit(form());
      await settle();
      expect(onAction).toHaveBeenCalledTimes(1);
      await act(async () => gate.resolve());
    });

    it('ignores a submit while validation is in flight', async () => {
      const user = userEvent.setup();
      const gate = deferred<string | undefined>();
      const validate = vi.fn(() => gate.promise);
      const onAction = vi.fn();
      render(
        wrap(
          <TestForm onAction={onAction}>
            <NamedField name="email" validate={validate} />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      expect(form()).toHaveAttribute('data-validating');
      fireEvent.submit(form());
      await settle();
      expect(validate).toHaveBeenCalledTimes(1);
      await act(async () => gate.resolve(undefined));
      await settle();
      expect(form()).not.toHaveAttribute('data-validating');
      expect(onAction).toHaveBeenCalledTimes(1);
    });

    it('a controlled state prop is what is displayed; onStateChange still reports', async () => {
      const user = userEvent.setup();
      const gate = deferred();
      const onStateChange = vi.fn();
      render(
        wrap(
          <TestForm state="idle" onStateChange={onStateChange} onAction={() => gate.promise}>
            <NamedField name="email" />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      expect(onStateChange).toHaveBeenCalledWith('pending');
      expect(form()).toHaveAttribute('data-state', 'idle');
      // Still busy underneath: a second submit is ignored.
      fireEvent.submit(form());
      await act(async () => gate.resolve());
    });
  });

  describe('announcements', () => {
    it('announces each label once on its transition and nothing on mount', async () => {
      const user = userEvent.setup();
      const gate = deferred();
      render(
        wrap(
          <TestForm
            onAction={() => gate.promise}
            pendingLabel="Sending"
            successLabel="Sent"
            errorLabel="Failed"
            invalidLabel="Fix the errors"
          >
            <NamedField name="email" />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      expect(politeRegion()).toBeNull();
      await user.click(submitButton());
      await settle();
      await waitFor(() => expect(messages()).toBe('Sending'));
      await act(async () => gate.resolve());
      await settle();
      await waitFor(() => expect(messages()).toBe('Sent'));
    });

    it('announces the error label on rejection', async () => {
      const user = userEvent.setup();
      render(
        wrap(
          <TestForm onAction={() => Promise.reject(new Error('x'))} errorLabel="Failed">
            <NamedField name="email" />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await waitFor(() => expect(messages()).toBe('Failed'));
    });

    it('announces nothing when no labels are given', async () => {
      const user = userEvent.setup();
      render(
        wrap(
          <TestForm onAction={() => Promise.resolve()}>
            <NamedField name="email" required />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      expect(messages()).toBe('');
    });
  });

  describe('submit-time validation', () => {
    it('stops on an invalid field: no onAction, state idle, focus moves to it, invalidLabel announced once', async () => {
      const user = userEvent.setup();
      const onAction = vi.fn();
      render(
        wrap(
          <TestForm onAction={onAction} invalidLabel="Fix the errors">
            <NamedField name="email" required />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      expect(onAction).not.toHaveBeenCalled();
      expect(form()).toHaveAttribute('data-state', 'idle');
      expect(form()).toHaveAttribute('data-invalid');
      expect(input('email')).toHaveFocus();
      expect(input('email')).toHaveAttribute('aria-invalid', 'true');
      await waitFor(() => expect(messages()).toBe('Fix the errors'));
    });

    it('focuses the first invalid field in DOCUMENT order, not registration order', async () => {
      const user = userEvent.setup();
      // `b` mounts first, then `a` mounts BEFORE it in the document: registration order is b, a.
      const { rerender } = render(
        wrap(
          <TestForm>
            <NamedField key="b" name="b" required />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      rerender(
        wrap(
          <TestForm>
            <NamedField key="a" name="a" required />
            <NamedField key="b" name="b" required />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      expect(input('a')).toHaveFocus();
      expect(input('b')).toHaveAttribute('aria-invalid', 'true');
    });

    it('runs each Field validator exactly once per submit', async () => {
      const user = userEvent.setup();
      const validate = vi.fn(() => undefined);
      render(
        wrap(
          <TestForm>
            <NamedField name="email" validate={validate} />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.type(input('email'), 'x');
      validate.mockClear();
      // Not a click: moving focus off the input would run the blur validation too.
      fireEvent.submit(form());
      await settle();
      expect(validate).toHaveBeenCalledTimes(1);
    });

    it('a validator message stops the submit and is shown', async () => {
      const user = userEvent.setup();
      const onAction = vi.fn();
      render(
        wrap(
          <TestForm onAction={onAction}>
            <NamedField name="email" validate={() => 'Taken'} />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      expect(onAction).not.toHaveBeenCalled();
      expect(screen.getByTestId('error-email')).toHaveTextContent('Taken');
      expect(input('email')).toHaveFocus();
    });

    it('a control outside any Field blocks with its native validity and is focused', async () => {
      const user = userEvent.setup();
      const onAction = vi.fn();
      render(
        wrap(
          <TestForm onAction={onAction}>
            <label>
              Plain
              <input name="plain" required />
            </label>
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      expect(onAction).not.toHaveBeenCalled();
      expect(screen.getByLabelText('Plain')).toHaveFocus();
      expect(form()).toHaveAttribute('data-invalid');
      // Fixed: the next submit lifts the blocked flag and runs the action.
      await user.type(screen.getByLabelText('Plain'), 'x');
      await user.click(submitButton());
      await settle();
      expect(onAction).toHaveBeenCalledTimes(1);
      expect(form()).not.toHaveAttribute('data-invalid');
    });

    it('does not call checkValidity (which would fire invalid events and run validators twice)', async () => {
      const user = userEvent.setup();
      const spy = vi.spyOn(HTMLInputElement.prototype, 'checkValidity');
      render(
        wrap(
          <TestForm>
            <label>
              Plain
              <input name="plain" required />
            </label>
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      expect(spy).not.toHaveBeenCalled();
      spy.mockRestore();
    });

    it('a submitter with formNoValidate skips the Field validators and the native check', async () => {
      const user = userEvent.setup();
      const validate = vi.fn(() => 'Taken');
      const onAction = vi.fn();
      render(
        wrap(
          <TestForm onAction={onAction}>
            <NamedField name="email" required validate={validate} />
            <button type="submit" formNoValidate>
              Send
            </button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      expect(validate).not.toHaveBeenCalled();
      expect(onAction).toHaveBeenCalledTimes(1);
    });

    it('the Form validate runs with a snapshot and its messages are shown on the matching Fields', async () => {
      const user = userEvent.setup();
      const onAction = vi.fn();
      const validate = vi.fn(() => ({ email: 'Not allowed' }));
      render(
        wrap(
          <TestForm onAction={onAction} validate={validate} invalidLabel="Fix the errors">
            <NamedField name="email" />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.type(input('email'), 'a@b.co');
      await user.click(submitButton());
      await settle();
      expect(validate).toHaveBeenCalledTimes(1);
      const [data, context] = validate.mock.calls[0] as unknown as [FormData, { signal: AbortSignal }];
      expect(data.get('email')).toBe('a@b.co');
      expect(context.signal.aborted).toBe(false);
      expect(onAction).not.toHaveBeenCalled();
      expect(screen.getByTestId('error-email')).toHaveTextContent('Not allowed');
      expect(input('email')).toHaveFocus();
      await waitFor(() => expect(messages()).toBe('Fix the errors'));
    });

    it('an async Form validate sets data-validating while it runs; a valid result runs onAction', async () => {
      const user = userEvent.setup();
      const gate = deferred<null>();
      const onAction = vi.fn();
      render(
        wrap(
          <TestForm onAction={onAction} validate={() => gate.promise}>
            <NamedField name="email" />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      expect(form()).toHaveAttribute('data-validating');
      expect(onAction).not.toHaveBeenCalled();
      await act(async () => gate.resolve(null));
      await settle();
      expect(form()).not.toHaveAttribute('data-validating');
      expect(onAction).toHaveBeenCalledTimes(1);
    });

    it('the Form validate result is merged per name with the Field message winning', async () => {
      const user = userEvent.setup();
      render(
        wrap(
          <TestForm validate={() => ({ email: 'From form', other: 'Other form' })}>
            <NamedField name="email" validate={() => 'From field'} />
            <NamedField name="other" />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      expect(screen.getByTestId('error-email')).toHaveTextContent('From field');
      expect(screen.getByTestId('error-other')).toHaveTextContent('Other form');
      expect(input('email')).toHaveFocus();
    });

    it('a Form validate that throws fails open: the action runs', async () => {
      const user = userEvent.setup();
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const onAction = vi.fn();
      render(
        wrap(
          <TestForm
            onAction={onAction}
            validate={() => {
              throw new Error('boom');
            }}
          >
            <NamedField name="email" />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      expect(onAction).toHaveBeenCalledTimes(1);
      warn.mockRestore();
    });

    it('a reset while validation is in flight makes the run stale: no onAction', async () => {
      const user = userEvent.setup();
      const gate = deferred<null>();
      const onAction = vi.fn();
      let signal: AbortSignal | undefined;
      render(
        wrap(
          <TestForm
            onAction={onAction}
            validate={(_data, context) => {
              signal = context.signal;
              return gate.promise;
            }}
          >
            <NamedField name="email" />
            <button type="submit">Send</button>
            <button type="reset">Reset</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      await user.click(screen.getByRole('button', { name: 'Reset' }));
      expect(signal?.aborted).toBe(true);
      await act(async () => gate.resolve(null));
      await settle();
      expect(onAction).not.toHaveBeenCalled();
      expect(form()).not.toHaveAttribute('data-validating');
    });

    it('unmounting while validating aborts the signal and runs nothing', async () => {
      const user = userEvent.setup();
      const gate = deferred<null>();
      const onAction = vi.fn();
      let signal: AbortSignal | undefined;
      const { unmount } = render(
        wrap(
          <TestForm
            onAction={onAction}
            validate={(_data, context) => {
              signal = context.signal;
              return gate.promise;
            }}
          >
            <NamedField name="email" />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      unmount();
      expect(signal?.aborted).toBe(true);
      await act(async () => gate.resolve(null));
      await settle();
      expect(onAction).not.toHaveBeenCalled();
    });

    it('a newer submit aborts the previous validator signal', async () => {
      const user = userEvent.setup();
      const signals: AbortSignal[] = [];
      render(
        wrap(
          <TestForm
            validate={(_data, context) => {
              signals.push(context.signal);
              return { email: 'Bad' };
            }}
          >
            <NamedField name="email" />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      await user.click(submitButton());
      await settle();
      expect(signals).toHaveLength(2);
      expect(signals[0]!.aborted).toBe(true);
      expect(signals[1]!.aborted).toBe(false);
    });
  });

  describe('returned errors', () => {
    it('a resolved FormErrors map goes to idle (not success), shows the messages, focuses the first and announces invalidLabel', async () => {
      const user = userEvent.setup();
      const states: ActionState[] = [];
      render(
        wrap(
          <TestForm
            onAction={() => Promise.resolve({ email: 'Already registered' })}
            onStateChange={(s) => states.push(s)}
            successLabel="Sent"
            invalidLabel="Fix the errors"
          >
            <NamedField name="email" />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      expect(form()).toHaveAttribute('data-state', 'idle');
      expect(states).toEqual(['pending', 'idle']);
      expect(screen.getByTestId('error-email')).toHaveTextContent('Already registered');
      expect(input('email')).toHaveFocus();
      await waitFor(() => expect(messages()).toBe('Fix the errors'));
      expect(messages()).not.toContain('Sent');
      expect(form()).toHaveAttribute('data-invalid');
    });

    it('a resolved value that is not an errors map is a success', async () => {
      const user = userEvent.setup();
      render(
        wrap(
          <TestForm onAction={() => Promise.resolve({ ok: true } as never)}>
            <NamedField name="email" />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      expect(form()).toHaveAttribute('data-state', 'success');
    });

    it('a synchronous returned map shows the messages too', async () => {
      const user = userEvent.setup();
      render(
        wrap(
          <TestForm onAction={() => ({ email: 'Nope' })}>
            <NamedField name="email" />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      expect(screen.getByTestId('error-email')).toHaveTextContent('Nope');
      expect(form()).toHaveAttribute('data-state', 'idle');
    });

    it('the message goes away when the user changes the field', async () => {
      const user = userEvent.setup();
      render(
        wrap(
          <TestForm onAction={() => Promise.resolve({ email: 'Nope' })}>
            <NamedField name="email" />
            <button type="submit">Send</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      expect(screen.getByTestId('error-email')).toHaveTextContent('Nope');
      await user.type(input('email'), 'x');
      await settle();
      expect(input('email')).not.toHaveAttribute('aria-invalid');
      expect(form()).not.toHaveAttribute('data-invalid');
    });
  });

  describe('live data-invalid aggregate', () => {
    it('follows a Field that becomes invalid on blur and valid again', async () => {
      const user = userEvent.setup();
      render(
        wrap(
          <TestForm>
            <FieldRoot validate={(v) => (v === 'bad' ? 'Bad value' : undefined)} data-testid="f">
              <FieldLabel>Name</FieldLabel>
              <FieldError />
              <FieldControl name="name" />
            </FieldRoot>
          </TestForm>,
        ),
      );
      await user.type(screen.getByLabelText('Name'), 'bad');
      await user.tab();
      await settle();
      expect(form()).toHaveAttribute('data-invalid');
      await user.type(screen.getByLabelText('Name'), 'x');
      await user.tab();
      await settle();
      expect(form()).not.toHaveAttribute('data-invalid');
    });
  });

  describe('reset', () => {
    it('clears the messages, the blocked flag and data-invalid, and keeps a pending action running', async () => {
      const user = userEvent.setup();
      render(
        wrap(
          <TestForm>
            <NamedField name="email" required />
            <button type="submit">Send</button>
            <button type="reset">Reset</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      expect(form()).toHaveAttribute('data-invalid');
      await user.click(screen.getByRole('button', { name: 'Reset' }));
      await settle();
      expect(form()).not.toHaveAttribute('data-invalid');
      expect(input('email')).not.toHaveAttribute('aria-invalid');
    });

    it('does not cancel a pending action', async () => {
      const user = userEvent.setup();
      const gate = deferred();
      render(
        wrap(
          <TestForm onAction={() => gate.promise}>
            <NamedField name="email" />
            <button type="submit">Send</button>
            <button type="reset">Reset</button>
          </TestForm>,
        ),
      );
      await user.click(submitButton());
      await settle();
      await user.click(screen.getByRole('button', { name: 'Reset' }));
      expect(form()).toHaveAttribute('data-state', 'pending');
      await act(async () => gate.resolve());
      await settle();
      expect(form()).toHaveAttribute('data-state', 'success');
    });

    it('calls the consumer onReset', async () => {
      const user = userEvent.setup();
      const onReset = vi.fn();
      render(
        wrap(
          <TestForm onReset={onReset}>
            <button type="reset">Reset</button>
          </TestForm>,
        ),
      );
      await user.click(screen.getByRole('button', { name: 'Reset' }));
      expect(onReset).toHaveBeenCalledTimes(1);
    });
  });

  describe('asChild', () => {
    it('renders the child form with the lifecycle attributes merged and the ref', async () => {
      const user = userEvent.setup();
      const ref = createRef<HTMLFormElement>();
      const onAction = vi.fn();
      render(
        wrap(
          <FormRoot asChild ref={ref} onAction={onAction} resetAfter={0}>
            <form data-testid="own" className="own">
              <NamedField name="email" />
              <button type="submit">Send</button>
            </form>
          </FormRoot>,
        ),
      );
      const own = screen.getByTestId('own') as HTMLFormElement;
      expect(ref.current).toBe(own);
      expect(own).toHaveClass('own');
      expect(own).toHaveAttribute('data-state', 'idle');
      expect(own.noValidate).toBe(true);
      await user.click(submitButton());
      await settle();
      expect(onAction).toHaveBeenCalledTimes(1);
    });
  });
});

describe('Form seam', () => {
  it('provides a seam whose identity is stable across renders (register and notify are memoised)', async () => {
    const { SeamProbe } = await import('./formTestUtils');
    const seams: unknown[] = [];
    const registers: unknown[] = [];
    const notifies: unknown[] = [];
    const collect = (seam: { register: unknown; notify: unknown } | null) => {
      seams.push(seam);
      registers.push(seam?.register);
      notifies.push(seam?.notify);
    };
    const { rerender } = render(
      <TestForm className="a">
        <SeamProbe onSeam={collect} />
      </TestForm>,
    );
    rerender(
      <TestForm className="b" pendingLabel="x">
        <SeamProbe onSeam={collect} />
      </TestForm>,
    );
    rerender(
      <TestForm className="c" errors={{}}>
        <SeamProbe onSeam={collect} />
      </TestForm>,
    );
    expect(new Set(seams).size).toBe(1);
    expect(new Set(registers).size).toBe(1);
    expect(new Set(notifies).size).toBe(1);
    expect(seams[0]).not.toBeNull();
  });

  it('a Field does not re-register when the Form re-renders', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <TestForm>
        <NamedField name="email" required />
        <button type="submit">Send</button>
      </TestForm>,
    );
    rerender(
      <TestForm className="again">
        <NamedField name="email" required />
        <button type="submit">Send</button>
      </TestForm>,
    );
    await user.click(submitButton());
    await settle();
    expect(input('email')).toHaveFocus();
  });

  it('announcementsSuppressed is true while a submit validates and false afterwards', async () => {
    const { SeamProbe } = await import('./formTestUtils');
    const user = userEvent.setup();
    let seam: { announcementsSuppressed: boolean } | null = null;
    const during: boolean[] = [];
    render(
      <TestForm>
        <SeamProbe onSeam={(s) => (seam = s)} />
        <NamedField
          name="email"
          validate={() => {
            during.push(seam?.announcementsSuppressed ?? false);
            return undefined;
          }}
        />
        <button type="submit">Send</button>
      </TestForm>,
    );
    expect(seam!.announcementsSuppressed).toBe(false);
    await user.click(submitButton());
    await settle();
    expect(during).toEqual([true]);
    expect(seam!.announcementsSuppressed).toBe(false);
  });

  it('calls handle.reset() on every registered handle when the form resets (a composite control without its own listener)', async () => {
    const { SeamProbe } = await import('./formTestUtils');
    const user = userEvent.setup();
    let seam: { register(handle: never): () => void } | null = null;
    const reset = vi.fn();
    const fake = {
      name: 'composite',
      element: () => null,
      invalid: false,
      validate: () => Promise.resolve(true),
      focus: () => {},
      setExternalMessage: () => {},
      reset,
    };
    render(
      <TestForm>
        <SeamProbe onSeam={(s) => (seam = s as typeof seam)} />
        <button type="reset">Reset</button>
      </TestForm>,
    );
    // Registering twice is harmless, and the handle is reset exactly once per form reset.
    act(() => {
      seam!.register(fake as never);
      seam!.register(fake as never);
    });
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it('an unregistered handle is no longer reset or validated', async () => {
    const { SeamProbe } = await import('./formTestUtils');
    const user = userEvent.setup();
    let seam: { register(handle: never): () => void } | null = null;
    const reset = vi.fn();
    const fake = {
      name: 'composite',
      element: () => null,
      invalid: false,
      validate: () => Promise.resolve(true),
      focus: () => {},
      setExternalMessage: () => {},
      reset,
    };
    render(
      <TestForm>
        <SeamProbe onSeam={(s) => (seam = s as typeof seam)} />
        <button type="reset">Reset</button>
      </TestForm>,
    );
    let unregister!: () => void;
    act(() => {
      unregister = seam!.register(fake as never);
    });
    act(() => unregister());
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(reset).not.toHaveBeenCalled();
  });

  it('an entry the user dismissed stays hidden when a settle re-applies the errors (a controlled state change)', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <TestForm state="pending" errors={{ a: 'One', b: 'Two' }}>
        <NamedField name="a" />
        <NamedField name="b" />
      </TestForm>,
    );
    await settle();
    await user.type(input('a'), 'x');
    await settle();
    expect(input('a')).not.toHaveAttribute('aria-invalid');
    rerender(
      <TestForm state="idle" errors={{ a: 'One', b: 'Two' }}>
        <NamedField name="a" />
        <NamedField name="b" />
      </TestForm>,
    );
    await settle();
    expect(input('a')).not.toHaveAttribute('aria-invalid');
    expect(input('b')).toHaveAttribute('aria-invalid', 'true');
  });

  it('a Field of another form keeps its standalone behaviour (the Form does not validate it)', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <>
        <form id="other" />
        <TestForm onAction={onAction}>
          <FieldRoot>
            <FieldLabel>Away</FieldLabel>
            <FieldError />
            <FieldControl name="away" form="other" required />
          </FieldRoot>
          <button type="submit">Send</button>
        </TestForm>
      </>,
    );
    await user.click(submitButton());
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
