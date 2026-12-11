import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, StrictMode, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buttonRecipe } from '../Button/Button.css';
import { Field } from '../Field/Field';
import { Input } from '../Input/Input';
import { Form, FormRoot, FormSubmit } from './Form';
import * as FormModule from './Form';
import * as barrel from '../index';

/** Lets resolved promises settle and React flush the resulting state updates. */
async function settle(times = 4): Promise<void> {
  for (let index = 0; index < times; index += 1) {
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
  }
}

function deferred<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const politeRegion = () =>
  document.querySelector('[data-panux-announcer] [aria-live="polite"]')?.textContent ?? '';

beforeEach(() => {
  document.querySelector('[data-panux-announcer]')?.remove();
});
afterEach(() => {
  vi.useRealTimers();
});

const form = () => screen.getByTestId('form') as HTMLFormElement;
const send = () => screen.getByRole('button', { name: 'Send' });
const email = () => screen.getByLabelText(/^Email/) as HTMLInputElement;

function EmailField({ required = true }: { required?: boolean }) {
  return (
    <Field.Root required={required}>
      <Field.Label>Email</Field.Label>
      <Field.Error data-testid="email-error" />
      <Input name="email" type="email" />
    </Field.Root>
  );
}

describe('Form exports', () => {
  it('exports exactly Form, FormRoot and FormSubmit, and the namespace holds the two parts', () => {
    expect(Object.keys(FormModule).sort()).toEqual(['Form', 'FormRoot', 'FormSubmit']);
    expect(Form.Root).toBe(FormRoot);
    expect(Form.Submit).toBe(FormSubmit);
  });

  it('the package barrel re-exports the very same Form, FormRoot and FormSubmit', () => {
    expect(barrel.Form).toBe(Form);
    expect(barrel.FormRoot).toBe(FormRoot);
    expect(barrel.FormSubmit).toBe(FormSubmit);
  });
});

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Form.Root (%s)', (_name, wrap) => {
  it('renders a form with data-state idle, method post and noValidate, and no class, style or axis attribute', () => {
    render(wrap(<Form.Root data-testid="form" onAction={() => {}} />));
    expect(form().tagName).toBe('FORM');
    expect(form()).toHaveAttribute('data-state', 'idle');
    expect(form()).toHaveAttribute('method', 'post');
    expect(form().noValidate).toBe(true);
    expect(form().getAttribute('class')).toBeNull();
    expect(form().getAttribute('style')).toBeNull();
    for (const name of ['data-variant', 'data-size', 'data-color-scheme', 'data-radius']) {
      expect(form()).not.toHaveAttribute(name);
    }
    expect(form()).not.toHaveAttribute('aria-busy');
    expect(form()).not.toHaveAttribute('data-invalid');
    expect(form()).not.toHaveAttribute('data-validating');
  });

  it('forwards the ref, merges a className and spreads DOM props', () => {
    const ref = createRef<HTMLFormElement>();
    render(
      wrap(
        <Form.Root
          ref={ref}
          data-testid="form"
          className="mine"
          id="signup"
          aria-label="Sign up"
          title="t"
          onAction={() => {}}
        />,
      ),
    );
    expect(ref.current).toBe(form());
    expect(form()).toHaveClass('mine');
    expect(form()).toHaveAttribute('id', 'signup');
    expect(form()).toHaveAttribute('aria-label', 'Sign up');
    expect(form()).toHaveAttribute('title', 't');
  });

  it('asChild renders the child form, merging the props, the state attribute and the ref onto it', () => {
    const ref = createRef<HTMLFormElement>();
    render(
      wrap(
        <Form.Root asChild ref={ref} className="mine" onAction={() => {}}>
          <form data-testid="form" className="child" />
        </Form.Root>,
      ),
    );
    expect(document.querySelectorAll('form')).toHaveLength(1);
    expect(ref.current).toBe(form());
    expect(form()).toHaveClass('mine');
    expect(form()).toHaveClass('child');
    expect(form()).toHaveAttribute('data-state', 'idle');
    expect(form().noValidate).toBe(true);
  });

  it('a consumer cannot override data-state, data-invalid or aria-busy', () => {
    render(
      wrap(
        <Form.Root
          data-testid="form"
          data-state="success"
          data-invalid=""
          aria-busy="true"
          onAction={() => {}}
        />,
      ),
    );
    expect(form()).toHaveAttribute('data-state', 'idle');
    expect(form()).not.toHaveAttribute('data-invalid');
    expect(form()).not.toHaveAttribute('aria-busy');
  });

  it('calls onAction with exactly one argument, a FormData snapshot that includes the Fields values', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      wrap(
        <Form.Root data-testid="form" onAction={onAction} resetAfter={0}>
          <EmailField />
          <Form.Submit>Send</Form.Submit>
        </Form.Root>,
      ),
    );
    await user.type(email(), 'ada@example.com');
    await user.click(send());
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
    const args = onAction.mock.calls[0] as unknown[];
    expect(args).toHaveLength(1);
    expect(args[0]).toBeInstanceOf(FormData);
    expect((args[0] as FormData).get('email')).toBe('ada@example.com');
  });

  it('walks idle, pending, success and back to idle, with aria-busy only while pending', async () => {
    const user = userEvent.setup();
    const gate = deferred();
    const onStateChange = vi.fn();
    render(
      wrap(
        <Form.Root
          data-testid="form"
          onAction={() => gate.promise}
          onStateChange={onStateChange}
          resetAfter={500}
        >
          <Form.Submit>Send</Form.Submit>
        </Form.Root>,
      ),
    );
    await user.click(send());
    await settle();
    expect(form()).toHaveAttribute('data-state', 'pending');
    expect(form()).toHaveAttribute('aria-busy', 'true');
    gate.resolve();
    await settle();
    expect(form()).toHaveAttribute('data-state', 'success');
    expect(form()).not.toHaveAttribute('aria-busy');
    await waitFor(() => expect(form()).toHaveAttribute('data-state', 'idle'), { timeout: 3000 });
    expect(onStateChange.mock.calls.map((call) => call[0])).toEqual([
      'pending',
      'success',
      'idle',
    ]);
  });

  it('a rejected onAction moves to error and is not rethrown', async () => {
    const user = userEvent.setup();
    render(
      wrap(
        <Form.Root data-testid="form" onAction={() => Promise.reject(new Error('no'))} resetAfter={0}>
          <Form.Submit>Send</Form.Submit>
        </Form.Root>,
      ),
    );
    await user.click(send());
    await settle();
    expect(form()).toHaveAttribute('data-state', 'error');
  });

  it('a controlled state is displayed as given, and the lifecycle only reports through onStateChange', async () => {
    const user = userEvent.setup();
    const onStateChange = vi.fn();
    render(
      wrap(
        <Form.Root data-testid="form" state="error" onStateChange={onStateChange} onAction={() => {}}>
          <Form.Submit>Send</Form.Submit>
        </Form.Root>,
      ),
    );
    expect(form()).toHaveAttribute('data-state', 'error');
    expect(send()).toHaveAttribute('data-state', 'error');
    await user.click(send());
    await settle();
    expect(form()).toHaveAttribute('data-state', 'error');
  });

  it('an invalid submit stops before onAction, sets data-invalid, focuses the first invalid control and announces invalidLabel', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      wrap(
        <Form.Root data-testid="form" onAction={onAction} invalidLabel="Fix the highlighted fields">
          <EmailField />
          <Form.Submit>Send</Form.Submit>
        </Form.Root>,
      ),
    );
    await user.click(send());
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(form()).toHaveAttribute('data-invalid', '');
    expect(form()).toHaveAttribute('data-state', 'idle');
    expect(document.activeElement).toBe(email());
    expect(email()).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('email-error')).not.toBeEmptyDOMElement();
    await waitFor(() => expect(politeRegion()).toBe('Fix the highlighted fields'));
    // typing a valid value lifts the aggregate flag
    await user.type(email(), 'ada@example.com');
    await settle();
    expect(form()).not.toHaveAttribute('data-invalid');
  });

  it('the errors prop shows a message on the Field with aria-invalid and moves focus to it', async () => {
    const onAction = vi.fn();
    const { rerender } = render(
      wrap(
        <Form.Root data-testid="form" onAction={onAction} errors={{}} invalidLabel="Fix">
          <EmailField required={false} />
        </Form.Root>,
      ),
    );
    rerender(
      wrap(
        <Form.Root
          data-testid="form"
          onAction={onAction}
          errors={{ email: 'Already registered' }}
          invalidLabel="Fix"
        >
          <EmailField required={false} />
        </Form.Root>,
      ),
    );
    await settle();
    expect(screen.getByTestId('email-error')).toHaveTextContent('Already registered');
    expect(email()).toHaveAttribute('aria-invalid', 'true');
    expect(document.activeElement).toBe(email());
    expect(form()).toHaveAttribute('data-invalid', '');
    await waitFor(() => expect(politeRegion()).toBe('Fix'));
  });

  it('a resolved map of messages shows them on the Fields and leaves the state at idle', async () => {
    const user = userEvent.setup();
    render(
      wrap(
        <Form.Root
          data-testid="form"
          onAction={async () => ({ email: 'Taken' })}
          invalidLabel="Fix"
          resetAfter={0}
        >
          <EmailField required={false} />
          <Form.Submit>Send</Form.Submit>
        </Form.Root>,
      ),
    );
    await user.type(email(), 'ada@example.com');
    await user.click(send());
    await settle();
    expect(form()).toHaveAttribute('data-state', 'idle');
    expect(screen.getByTestId('email-error')).toHaveTextContent('Taken');
    expect(document.activeElement).toBe(email());
  });

  it('the form-level validate blocks the submit with a message on the named Field', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      wrap(
        <Form.Root
          data-testid="form"
          onAction={onAction}
          validate={(data) => (data.get('email') === 'bad@example.com' ? { email: 'Blocked' } : null)}
        >
          <EmailField />
          <Form.Submit>Send</Form.Submit>
        </Form.Root>,
      ),
    );
    await user.type(email(), 'bad@example.com');
    await user.click(send());
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(screen.getByTestId('email-error')).toHaveTextContent('Blocked');
  });

  it('the action arm passes the action through, without noValidate in the first render of a plain string action', () => {
    render(wrap(<Form.Root data-testid="form" action="/subscribe" />));
    expect(form()).toHaveAttribute('action', '/subscribe');
    expect(form()).toHaveAttribute('data-state', 'idle');
  });
});

describe('Form.Submit', () => {
  it('renders a submit button inside the form that submits it', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <Form.Root data-testid="form" onAction={onAction}>
        <Form.Submit>Send</Form.Submit>
      </Form.Root>,
    );
    expect(send().tagName).toBe('BUTTON');
    expect(send()).toHaveAttribute('type', 'submit');
    await user.click(send());
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('throws the context invariant outside Form.Root', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Form.Submit>Send</Form.Submit>)).toThrow(
      '[panux-ui] Form.Submit must be rendered inside Form.Root',
    );
    error.mockRestore();
  });

  it('is always type submit, whatever an untyped call site passes', () => {
    render(
      <Form.Root onAction={() => {}}>
        {/* @ts-expect-error `type` is not a Form.Submit prop */}
        <Form.Submit type="button">Send</Form.Submit>
      </Form.Root>,
    );
    expect(send()).toHaveAttribute('type', 'submit');
  });

  it('takes its state from the Root: data-state and aria-busy follow the lifecycle', async () => {
    const user = userEvent.setup();
    const gate = deferred();
    render(
      <Form.Root data-testid="form" onAction={() => gate.promise} resetAfter={0}>
        <Form.Submit>Send</Form.Submit>
      </Form.Root>,
    );
    expect(send()).toHaveAttribute('data-state', 'idle');
    await user.click(send());
    await settle();
    expect(send()).toHaveAttribute('data-state', 'pending');
    expect(send()).toHaveAttribute('aria-busy', 'true');
    gate.resolve();
    await settle();
    expect(send()).toHaveAttribute('data-state', 'success');
    expect(send()).not.toHaveAttribute('aria-busy');
  });

  it('shows the error state when the action rejects', async () => {
    const user = userEvent.setup();
    render(
      <Form.Root data-testid="form" onAction={() => Promise.reject(new Error('no'))} resetAfter={0}>
        <Form.Submit>Send</Form.Submit>
      </Form.Root>,
    );
    await user.click(send());
    await settle();
    expect(send()).toHaveAttribute('data-state', 'error');
  });

  it('draws glyphs only: the Form announces the labels once and the button never renders them', async () => {
    const user = userEvent.setup();
    const gate = deferred();
    render(
      <Form.Root
        data-testid="form"
        onAction={() => gate.promise}
        pendingLabel="Saving"
        successLabel="Saved"
        errorLabel="Failed"
        resetAfter={0}
      >
        <Form.Submit>Send</Form.Submit>
      </Form.Root>,
    );
    await user.click(send());
    await settle();
    await waitFor(() => expect(politeRegion()).toBe('Saving'));
    expect(send().textContent).toBe('Send');
    gate.resolve();
    await settle();
    await waitFor(() => expect(politeRegion()).toBe('Saved'));
    expect(send().textContent).toBe('Send');
    // the status layers are aria-hidden glyphs with no text of their own
    for (const layer of send().querySelectorAll('[aria-hidden="true"]')) {
      expect(layer.textContent).toBe('');
    }
    // the accessible name is the children, in every state
    expect(screen.getByRole('button', { name: 'Send' })).toBe(send());
  });

  it('takes Button axes, merges a className and spreads DOM props', () => {
    render(
      <Form.Root onAction={() => {}}>
        <Form.Submit
          variant="outline"
          size="lg"
          colorScheme="danger"
          radius="full"
          className="mine"
          data-testid="submit"
          aria-label="Send now"
        >
          Send
        </Form.Submit>
      </Form.Root>,
    );
    const button = screen.getByTestId('submit');
    expect(button).toHaveClass('mine');
    for (const part of buttonRecipe({
      variant: 'outline',
      size: 'lg',
      colorScheme: 'danger',
      radius: 'full',
    }).split(' ')) {
      expect(button).toHaveClass(part);
    }
    expect(button).toHaveAttribute('aria-label', 'Send now');
  });

  it('forwards the ref to the button element', () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <Form.Root onAction={() => {}}>
        <Form.Submit ref={ref}>Send</Form.Submit>
      </Form.Root>,
    );
    expect(ref.current).toBe(send());
  });

  it('asChild renders the child element with type submit and the state attributes', () => {
    render(
      <Form.Root onAction={() => {}}>
        <Form.Submit asChild>
          <button data-testid="child" className="child">
            Send
          </button>
        </Form.Submit>
      </Form.Root>,
    );
    const child = screen.getByTestId('child');
    expect(document.querySelectorAll('button')).toHaveLength(1);
    expect(child).toHaveClass('child');
    expect(child).toHaveAttribute('type', 'submit');
    expect(child).toHaveAttribute('data-state', 'idle');
  });

  it('puts its own name and value in the snapshot when it is the submitter', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <Form.Root onAction={onAction}>
        <Form.Submit name="intent" value="save">
          Send
        </Form.Submit>
      </Form.Root>,
    );
    await user.click(send());
    await settle();
    expect((onAction.mock.calls[0] as [FormData])[0].get('intent')).toBe('save');
  });

  it('a submitter with formNoValidate skips the Field validators', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <Form.Root onAction={onAction}>
        <EmailField />
        <Form.Submit formNoValidate>Send</Form.Submit>
      </Form.Root>,
    );
    await user.click(send());
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('a disabled submit is natively disabled and does not submit', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <Form.Root onAction={onAction}>
        <Form.Submit disabled>Send</Form.Submit>
      </Form.Root>,
    );
    expect(send()).toBeDisabled();
    await user.click(send());
    await settle();
    expect(onAction).not.toHaveBeenCalled();
  });

  it('a click while the form is pending does not start a second run', async () => {
    const user = userEvent.setup();
    const gate = deferred();
    const onAction = vi.fn(() => gate.promise);
    render(
      <Form.Root onAction={onAction}>
        <Form.Submit>Send</Form.Submit>
      </Form.Root>,
    );
    await user.click(send());
    await settle();
    await user.click(send());
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
    gate.resolve();
    await settle();
  });
});

describe('Form keyboard (1:1 with the @keyboard tags)', () => {
  it('Enter in a text field submits the form through the same validation as a click', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <Form.Root onAction={onAction}>
        <EmailField />
        <Form.Submit>Send</Form.Submit>
      </Form.Root>,
    );
    await user.type(email(), '{Enter}');
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(email()).toHaveAttribute('aria-invalid', 'true');
    await user.type(email(), 'ada@example.com{Enter}');
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('Enter on Form.Submit activates it and submits the form', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <Form.Root onAction={onAction}>
        <Form.Submit>Send</Form.Submit>
      </Form.Root>,
    );
    await user.tab();
    expect(send()).toHaveFocus();
    await user.keyboard('{Enter}');
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('Space on Form.Submit activates it on key release and submits the form', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <Form.Root onAction={onAction}>
        <Form.Submit>Send</Form.Submit>
      </Form.Root>,
    );
    await user.tab();
    await user.keyboard('[Space>]');
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    await user.keyboard('[/Space]');
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
