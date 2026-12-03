import { act, render, screen } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  FieldControl,
  FieldError,
  FieldFormContext,
  FieldLabel,
  FieldRoot,
  type FieldFormSeam,
  type FieldHandle,
} from './Field';
import { silenceConsoleError } from './fieldTestUtils';

/** A stand-in for the F1b Form: records registrations and notifications and exposes the live handles. */
function createSeam(announcementsSuppressed = false) {
  const registered: FieldHandle[] = [];
  const unregistered: FieldHandle[] = [];
  const notified: FieldHandle[] = [];
  const seam: FieldFormSeam = {
    announcementsSuppressed,
    // The stand-in Form owns the one <form> of the test document.
    formElement: () => document.querySelector('form'),
    notify(handle) {
      notified.push(handle);
    },
    register(handle) {
      registered.push(handle);
      return () => {
        unregistered.push(handle);
      };
    },
  };
  const live = () => registered.filter((handle) => !unregistered.includes(handle));
  return { seam, registered, unregistered, notified, live };
}

function Fields({
  name = 'email',
  validate,
}: {
  name?: string;
  validate?: (v: string) => string | null;
}) {
  return (
    <FieldRoot data-testid="root" validate={validate}>
      <FieldLabel>Email</FieldLabel>
      <FieldError />
      <FieldControl name={name} required />
    </FieldRoot>
  );
}

const input = () => screen.getByRole('textbox') as HTMLInputElement;

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Field to Form seam (%s)', (_name, wrap) => {
  it('registers exactly one live handle for the control and exposes name and element', () => {
    const { seam, live } = createSeam();
    render(
      wrap(
        <FieldFormContext.Provider value={seam}>
          <Fields />
        </FieldFormContext.Provider>,
      ),
    );
    expect(live()).toHaveLength(1);
    const handle = live()[0]!;
    expect(handle.name).toBe('email');
    expect(handle.element()).toBe(input());
  });

  it('a control without a name has name undefined', () => {
    const { seam, live } = createSeam();
    render(
      wrap(
        <FieldFormContext.Provider value={seam}>
          <FieldRoot>
            <FieldLabel>L</FieldLabel>
            <FieldControl />
          </FieldRoot>
        </FieldFormContext.Provider>,
      ),
    );
    expect(live()[0]?.name).toBeUndefined();
  });

  it('unregisters on unmount', () => {
    const { seam, live } = createSeam();
    const view = render(
      wrap(
        <FieldFormContext.Provider value={seam}>
          <Fields />
        </FieldFormContext.Provider>,
      ),
    );
    expect(live()).toHaveLength(1);
    view.unmount();
    expect(live()).toHaveLength(0);
  });

  it('does not register without a Form, and a control outside a Field never registers', () => {
    const { seam, registered } = createSeam();
    render(
      wrap(
        <>
          <Fields />
          <FieldFormContext.Provider value={seam}>
            <FieldControl aria-label="alone" />
          </FieldFormContext.Provider>
        </>,
      ),
    );
    expect(registered).toHaveLength(0);
  });

  it('validate("submit") resolves to the validity and shows the error', async () => {
    const { seam, live } = createSeam();
    render(
      wrap(
        <FieldFormContext.Provider value={seam}>
          <Fields validate={(v) => (v === 'ok' ? null : 'Nope')} />
        </FieldFormContext.Provider>,
      ),
    );
    // Empty and required: natively invalid.
    let result: boolean | undefined;
    await act(async () => {
      result = await live()[0]!.validate('submit');
    });
    expect(result).toBe(false);
    expect(screen.getByTestId('root')).toHaveAttribute('data-invalid');
    await act(async () => {
      input().value = 'bad';
      result = await live()[0]!.validate('submit');
    });
    expect(result).toBe(false);
    expect(screen.getByText('Nope')).toBeInTheDocument();
    await act(async () => {
      input().value = 'ok';
      result = await live()[0]!.validate('submit');
    });
    expect(result).toBe(true);
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-invalid');
  });

  it('focus() focuses the control', () => {
    const { seam, live } = createSeam();
    render(
      wrap(
        <FieldFormContext.Provider value={seam}>
          <Fields />
        </FieldFormContext.Provider>,
      ),
    );
    act(() => live()[0]!.focus());
    expect(input()).toHaveFocus();
  });

  it('reset() clears invalid, the custom validity and the message', async () => {
    const { seam, live } = createSeam();
    render(
      wrap(
        <FieldFormContext.Provider value={seam}>
          <Fields validate={() => 'Nope'} />
        </FieldFormContext.Provider>,
      ),
    );
    await act(async () => {
      input().value = 'x';
      await live()[0]!.validate('submit');
    });
    expect(screen.getByTestId('root')).toHaveAttribute('data-invalid');
    expect(input().validity.customError).toBe(true);
    act(() => live()[0]!.reset());
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-invalid');
    expect(input().validity.customError).toBe(false);
    expect(screen.queryByText('Nope')).toBeNull();
  });

  it('a throwing validator resolves validate("submit") without marking the field invalid', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { seam, live } = createSeam();
    render(
      wrap(
        <FieldFormContext.Provider value={seam}>
          <FieldRoot
            data-testid="root"
            validate={() => {
              throw new Error('x');
            }}
          >
            <FieldLabel>L</FieldLabel>
            <FieldControl name="a" />
          </FieldRoot>
        </FieldFormContext.Provider>,
      ),
    );
    let result: boolean | undefined;
    await act(async () => {
      result = await live()[0]!.validate('submit');
    });
    expect(result).toBe(true);
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-invalid');
    vi.restoreAllMocks();
  });
});

describe('Field to Form seam: misuse', () => {
  it('a throwing Field part is unaffected by a seam', () => {
    const { seam } = createSeam();
    silenceConsoleError(() => {
      expect(() =>
        render(
          <FieldFormContext.Provider value={seam}>
            <FieldLabel>x</FieldLabel>
          </FieldFormContext.Provider>,
        ),
      ).toThrow('Field.Label must be rendered inside Field.Root');
    });
  });
});
