import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { announce } from '../announce/announce';
import { FormRoot } from './Form';
import { NamedField, politeRegion, removeAnnouncer, settle } from './formTestUtils';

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

function ErrorsForm({
  errors,
  onAction = () => {},
  children,
}: {
  errors?: Record<string, string>;
  onAction?: (formData: FormData) => void | Promise<void>;
  children?: ReactNode;
}) {
  return (
    <FormRoot data-testid="form" onAction={onAction} resetAfter={0} errors={errors} invalidLabel="Fix the errors">
      {children ?? (
        <>
          <NamedField name="a" />
          <NamedField name="b" />
          <button type="submit">Send</button>
        </>
      )}
    </FormRoot>
  );
}

const input = (name: string) => screen.getByLabelText(name) as HTMLInputElement;
const error = (name: string) => screen.getByTestId(`error-${name}`);
const invalidAnnouncements = () =>
  announceSpy.mock.calls.filter(([message]) => message === 'Fix the errors').length;

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Form errors prop (%s)', (_name, wrap) => {
  it('applies the messages on mount without moving focus or announcing', async () => {
    render(wrap(<ErrorsForm errors={{ b: 'Taken' }} />));
    await settle();
    expect(error('b')).toHaveTextContent('Taken');
    expect(input('b')).toHaveAttribute('aria-invalid', 'true');
    expect(document.body).toHaveFocus();
    expect(invalidAnnouncements()).toBe(0);
    expect(screen.getByTestId('form')).toHaveAttribute('data-invalid');
  });

  it('compares by CONTENT: a new object with the same entries does nothing', async () => {
    const { rerender } = render(wrap(<ErrorsForm errors={{ b: 'Taken' }} />));
    await settle();
    rerender(wrap(<ErrorsForm errors={{ b: 'Taken' }} />));
    await settle();
    expect(document.body).toHaveFocus();
    expect(invalidAnnouncements()).toBe(0);
    expect(error('b')).toHaveTextContent('Taken');
  });

  it('a content change after mount focuses the first control that shows one and announces once', async () => {
    const { rerender } = render(wrap(<ErrorsForm errors={{ b: 'Taken' }} />));
    await settle();
    rerender(wrap(<ErrorsForm errors={{ a: 'Nope', b: 'Taken' }} />));
    await settle();
    expect(input('a')).toHaveFocus();
    expect(error('a')).toHaveTextContent('Nope');
    expect(invalidAnnouncements()).toBe(1);
  });

  it('removing every entry clears the messages without announcing', async () => {
    const { rerender } = render(wrap(<ErrorsForm errors={{ b: 'Taken' }} />));
    await settle();
    rerender(wrap(<ErrorsForm errors={{}} />));
    await settle();
    expect(input('b')).not.toHaveAttribute('aria-invalid');
    expect(invalidAnnouncements()).toBe(0);
  });

  it('a user change dismisses that field entry, and the others stay', async () => {
    const user = userEvent.setup();
    render(wrap(<ErrorsForm errors={{ a: 'One', b: 'Two' }} />));
    await settle();
    await user.type(input('a'), 'x');
    await settle();
    expect(input('a')).not.toHaveAttribute('aria-invalid');
    expect(input('b')).toHaveAttribute('aria-invalid', 'true');
  });

  it('a synchronous onAction: the entries are hidden by the submit and shown again once it settles (OQ-FB-3)', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(wrap(<ErrorsForm errors={{ b: 'Taken' }} onAction={onAction} />));
    await settle();
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(input('b')).toHaveAttribute('aria-invalid', 'true');
    expect(error('b')).toHaveTextContent('Taken');
  });

  it('a fast async onAction (settles before React renders pending) shows the entries again', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn(async () => {});
    render(wrap(<ErrorsForm errors={{ b: 'Taken' }} onAction={onAction} />));
    await settle();
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('form')).toHaveAttribute('data-state', 'success');
    expect(input('b')).toHaveAttribute('aria-invalid', 'true');
    expect(error('b')).toHaveTextContent('Taken');
  });

  it('a rejected onAction also shows the entries again', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn(async () => {
      throw new Error('down');
    });
    render(wrap(<ErrorsForm errors={{ b: 'Taken' }} onAction={onAction} />));
    await settle();
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(screen.getByTestId('form')).toHaveAttribute('data-state', 'error');
    expect(error('b')).toHaveTextContent('Taken');
  });

  it('an invalid submit (a Field fails) restores the entries, since no new answer replaced them', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      wrap(
        <ErrorsForm errors={{ b: 'Taken' }} onAction={onAction}>
          <NamedField name="a" required />
          <NamedField name="b" />
          <button type="submit">Send</button>
        </ErrorsForm>,
      ),
    );
    await settle();
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(input('a')).toHaveAttribute('aria-invalid', 'true');
    expect(input('b')).toHaveAttribute('aria-invalid', 'true');
    expect(error('b')).toHaveTextContent('Taken');
  });

  it('a user reset dismisses the entries until the content changes', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      wrap(
        <ErrorsForm errors={{ b: 'Taken' }}>
          <NamedField name="b" />
          <button type="reset">Clear</button>
        </ErrorsForm>,
      ),
    );
    await settle();
    expect(input('b')).toHaveAttribute('aria-invalid', 'true');
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    await settle();
    expect(input('b')).not.toHaveAttribute('aria-invalid');
    expect(screen.getByTestId('form')).not.toHaveAttribute('data-invalid');
    rerender(
      wrap(
        <ErrorsForm errors={{ b: 'Taken again' }}>
          <NamedField name="b" />
          <button type="reset">Clear</button>
        </ErrorsForm>,
      ),
    );
    await settle();
    expect(error('b')).toHaveTextContent('Taken again');
  });

  it('after a user reset, a Field that mounts later does not receive the dismissed entry', async () => {
    const user = userEvent.setup();
    function Late({ show }: { show: boolean }) {
      return (
        <ErrorsForm errors={{ late: 'Too late' }}>
          <NamedField name="b" />
          {show ? <NamedField name="late" /> : null}
          <button type="reset">Clear</button>
        </ErrorsForm>
      );
    }
    const { rerender } = render(wrap(<Late show={false} />));
    await settle();
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    await settle();
    rerender(wrap(<Late show />));
    await settle();
    expect(input('late')).not.toHaveAttribute('aria-invalid');
  });

  it('a reset a consumer cancels (onReset preventDefault) changes nothing', async () => {
    const user = userEvent.setup();
    render(
      wrap(
        <FormRoot
          data-testid="form"
          onAction={() => {}}
          errors={{ b: 'Taken' }}
          onReset={(event) => event.preventDefault()}
        >
          <NamedField name="b" />
          <button type="reset">Clear</button>
        </FormRoot>,
      ),
    );
    await settle();
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    await settle();
    expect(input('b')).toHaveAttribute('aria-invalid', 'true');
    expect(error('b')).toHaveTextContent('Taken');
    expect(screen.getByTestId('form')).toHaveAttribute('data-invalid');
  });

  it('applies the same identical messages again when the submission settles (they survive an automatic form reset)', async () => {
    const user = userEvent.setup();
    let release!: () => void;
    const onAction = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
    render(wrap(<ErrorsForm errors={{ b: 'Taken' }} onAction={onAction} />));
    await settle();
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    // The submit cleared the message; the identical `errors` content arrives again with the response.
    expect(input('b')).not.toHaveAttribute('aria-invalid');
    await act(async () => release());
    await settle();
    await waitFor(() => expect(input('b')).toHaveAttribute('aria-invalid', 'true'));
    expect(error('b')).toHaveTextContent('Taken');
  });

  it('an entry whose name matches no Field is ignored and never blocks the form', async () => {
    const user = userEvent.setup();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onAction = vi.fn();
    const { rerender } = render(wrap(<ErrorsForm errors={{}} onAction={onAction} />));
    rerender(wrap(<ErrorsForm errors={{ ghost: 'Nobody home' }} onAction={onAction} />));
    await settle();
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[aria-invalid]')).toBeNull();
    warn.mockRestore();
  });

  it('an entry applies to every Field with that name', async () => {
    render(
      wrap(
        <ErrorsForm errors={{ same: 'Shared' }}>
          <NamedField name="same" label="First" />
          <NamedField name="same" label="Second" />
        </ErrorsForm>,
      ),
    );
    await settle();
    expect(screen.getAllByText('Shared')).toHaveLength(2);
  });

  it('a Field mounted after the messages arrived receives its message when it registers', async () => {
    function Late({ show }: { show: boolean }) {
      return (
        <ErrorsForm errors={{ late: 'Too late' }}>
          <>{show ? <NamedField name="late" /> : null}</>
        </ErrorsForm>
      );
    }
    const { rerender } = render(wrap(<Late show={false} />));
    await settle();
    rerender(wrap(<Late show />));
    await settle();
    expect(error('late')).toHaveTextContent('Too late');
    expect(politeRegion()).toBeNull();
  });
});
