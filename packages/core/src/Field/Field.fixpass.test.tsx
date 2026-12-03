import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, type ComponentProps, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FieldControl,
  FieldError,
  FieldFormContext,
  FieldLabel,
  FieldRoot,
  type FieldFormSeam,
  type FieldHandle,
  type FieldRootProps,
} from './Field';
import { deferred, removeAnnouncer, settle } from './fieldTestUtils';

/**
 * CP-F1 fix pass: the engine behaviours it pinned. Submit cancellation for a
 * synchronous validator, the seam skip, a controlled `invalid` keeping its
 * native mirror, a throwing `onInvalidChange`, a control that moves to another
 * form, and an empty id. Real timers throughout.
 */

beforeEach(() => {
  removeAnnouncer();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

function Harness({
  controlProps,
  errorChildren,
  formProps,
  ...root
}: Omit<FieldRootProps, 'children'> & {
  controlProps?: Parameters<typeof FieldControl>[0];
  errorChildren?: ReactNode;
  formProps?: ComponentProps<'form'>;
}) {
  return (
    <form data-testid="form" {...formProps}>
      <FieldRoot data-testid="root" {...root}>
        <FieldLabel>Email</FieldLabel>
        <FieldError>{errorChildren}</FieldError>
        <FieldControl {...controlProps} />
      </FieldRoot>
      <button type="submit">Send</button>
      <button type="submit" formNoValidate>
        Skip
      </button>
    </form>
  );
}

const input = () => screen.getByRole('textbox') as HTMLInputElement;
const root = () => screen.getByTestId('root');
const form = () => screen.getByTestId('form') as HTMLFormElement;

/** Submits through the real path and reports whether the field's capture listener cancelled it. */
function submit(submitter?: HTMLElement): boolean {
  let prevented = false;
  const spy = (event: Event) => {
    prevented = event.defaultPrevented;
    event.preventDefault(); // jsdom has no navigation: never let the default run
  };
  document.addEventListener('submit', spy);
  try {
    form().requestSubmit(submitter as HTMLButtonElement | undefined);
  } finally {
    document.removeEventListener('submit', spy);
  }
  return prevented;
}

function createSeam() {
  const registered: FieldHandle[] = [];
  const seam: FieldFormSeam = {
    announcementsSuppressed: false,
    // The stand-in Form owns the one <form> of the test document.
    formElement: () => document.querySelector('form'),
    notify() {},
    register(handle) {
      registered.push(handle);
      return () => {};
    },
  };
  return { seam, registered };
}

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Field fix pass (%s)', (_name, wrap) => {
  describe('S4: a submit is cancelled for a synchronous validator', () => {
    it('cancels a submit the sync validator rejects, marks the field and mirrors the message', async () => {
      render(wrap(<Harness validate={() => 'Bad'} validateOn="submit" />));
      expect(submit()).toBe(true);
      await settle();
      expect(root()).toHaveAttribute('data-invalid');
      expect(input().validity.customError).toBe(true);
      expect(input().validationMessage).toBe('Bad');
    });

    it('does not cancel a submit the validator accepts', async () => {
      render(wrap(<Harness validate={() => null} validateOn="submit" />));
      expect(submit()).toBe(false);
      await settle();
      expect(root()).not.toHaveAttribute('data-invalid');
    });

    it('does not cancel a submit of a noValidate form, but still marks the field', async () => {
      render(
        wrap(<Harness validate={() => 'Bad'} validateOn="submit" formProps={{ noValidate: true }} />),
      );
      expect(submit()).toBe(false);
      await settle();
      expect(root()).toHaveAttribute('data-invalid');
    });

    it('does not cancel a submit made by a formNoValidate submitter', async () => {
      render(wrap(<Harness validate={() => 'Bad'} validateOn="submit" />));
      expect(submit(screen.getByRole('button', { name: 'Skip' }))).toBe(false);
      await settle();
      expect(root()).toHaveAttribute('data-invalid');
    });

    it('cannot hold back a submit for an async validator (that is the Form job)', async () => {
      const pending = deferred();
      render(wrap(<Harness validate={() => pending.promise} validateOn="submit" />));
      expect(submit()).toBe(false);
      await act(async () => pending.resolve('Bad'));
      await settle();
      expect(root()).toHaveAttribute('data-invalid');
    });

    it('does not cancel the submit of a disabled control (it is not validated)', async () => {
      const validate = vi.fn(() => 'Bad');
      render(wrap(<Harness validate={validate} controlProps={{ disabled: true }} />));
      expect(submit()).toBe(false);
      expect(validate).not.toHaveBeenCalled();
    });

    it('native required still blocks a submit: the invalid event marks the field', async () => {
      render(wrap(<Harness controlProps={{ required: true }} />));
      form().requestSubmit();
      await settle();
      expect(root()).toHaveAttribute('data-invalid');
    });
  });

  describe('S3: with a Form seam the field does not validate on submit by itself', () => {
    it('the validator is not called by the submit listener, and the submit is not cancelled by the field', async () => {
      const validate = vi.fn(() => 'Bad');
      const { seam } = createSeam();
      render(
        wrap(
          <FieldFormContext.Provider value={seam}>
            <Harness validate={validate} validateOn="submit" />
          </FieldFormContext.Provider>,
        ),
      );
      expect(submit()).toBe(false);
      await settle();
      expect(validate).not.toHaveBeenCalled();
    });

    it('the Form calls the handle: the validator runs exactly once', async () => {
      const validate = vi.fn(() => 'Bad');
      const { seam, registered } = createSeam();
      render(
        wrap(
          <FieldFormContext.Provider value={seam}>
            <Harness validate={validate} validateOn="submit" controlProps={{ name: 'a' }} />
          </FieldFormContext.Provider>,
        ),
      );
      let result: boolean | undefined;
      await act(async () => {
        result = await registered[registered.length - 1]!.validate('submit');
      });
      expect(validate).toHaveBeenCalledTimes(1);
      expect(result).toBe(false);
    });

    it('the native invalid listener stays: a natively invalid control is still marked on submit', async () => {
      const { seam } = createSeam();
      render(
        wrap(
          <FieldFormContext.Provider value={seam}>
            <Harness controlProps={{ required: true }} />
          </FieldFormContext.Provider>,
        ),
      );
      form().requestSubmit();
      await settle();
      expect(root()).toHaveAttribute('data-invalid');
    });
  });

  describe('S10: a controlled invalid keeps its native mirror after a valid run', () => {
    it('invalid={true} with Error children stays customError after the user types and the run clears', async () => {
      render(
        wrap(
          <Harness invalid validate={() => null} errorChildren="Server says no" />,
        ),
      );
      expect(input().validity.customError).toBe(true);
      await userEvent.type(input(), 'a');
      await settle();
      expect(root()).toHaveAttribute('data-invalid');
      expect(input().validity.customError).toBe(true);
      expect(input().validationMessage).toBe('Server says no');
    });

    it('releases the mirror when the consumer finally sets invalid to false', async () => {
      const { rerender } = render(
        wrap(<Harness invalid validate={() => null} errorChildren="Server says no" />),
      );
      expect(input().validity.customError).toBe(true);
      rerender(wrap(<Harness invalid={false} validate={() => null} errorChildren="Server says no" />));
      expect(input().validity.customError).toBe(false);
    });
  });

  describe('a throwing onInvalidChange', () => {
    it('is reported asynchronously and never becomes an unhandled rejection of the run', async () => {
      const errors: unknown[] = [];
      const real = globalThis.queueMicrotask.bind(globalThis);
      vi.spyOn(globalThis, 'queueMicrotask').mockImplementation((callback) =>
        real(() => {
          try {
            callback();
          } catch (error) {
            errors.push(error);
          }
        }),
      );
      const unhandled = vi.fn();
      process.on('unhandledRejection', unhandled);
      const boom = new Error('consumer boom');
      render(
        wrap(
          <Harness
            validate={() => 'Bad'}
            onInvalidChange={() => {
              throw boom;
            }}
          />,
        ),
      );
      await act(async () => {
        fireEvent.blur(input());
        await Promise.resolve();
      });
      await settle();
      await new Promise((resolve) => setTimeout(resolve, 0));
      process.off('unhandledRejection', unhandled);
      expect(errors).toContain(boom);
      expect(unhandled).not.toHaveBeenCalled();
      expect(root()).toHaveAttribute('data-invalid');
    });
  });

  describe('a control that moves to another form', () => {
    it('the submit and reset listeners follow the control form', async () => {
      function Moving({ target }: { target: string | undefined }) {
        return (
          <>
            <form id="a" data-testid="a" />
            <form id="b" data-testid="b" />
            <FieldRoot data-testid="root" validate={() => 'Bad'} validateOn="submit">
              <FieldLabel>Email</FieldLabel>
              <FieldError />
              <FieldControl form={target} />
            </FieldRoot>
          </>
        );
      }
      const { rerender } = render(wrap(<Moving target="a" />));
      const a = screen.getByTestId('a') as HTMLFormElement;
      const b = screen.getByTestId('b') as HTMLFormElement;
      rerender(wrap(<Moving target="b" />));
      // The old form no longer drives this field.
      a.requestSubmit();
      await settle();
      expect(root()).not.toHaveAttribute('data-invalid');
      // The new one does.
      let prevented = false;
      const spy = (event: Event) => {
        prevented = event.defaultPrevented;
        event.preventDefault();
      };
      document.addEventListener('submit', spy);
      b.requestSubmit();
      document.removeEventListener('submit', spy);
      await settle();
      expect(prevented).toBe(true);
      expect(root()).toHaveAttribute('data-invalid');
    });
  });

  describe('S5: an empty id is no id', () => {
    it('an empty control id falls back to the generated id and the label follows it', () => {
      render(
        wrap(
          <FieldRoot>
            <FieldLabel>Name</FieldLabel>
            <FieldControl id="" />
          </FieldRoot>,
        ),
      );
      const control = screen.getByRole('textbox');
      expect(control.id).toMatch(/-control$/);
      expect(screen.getByText('Name')).toHaveAttribute('for', control.id);
    });

    it('standalone, an empty id renders no id attribute', () => {
      render(wrap(<FieldControl id="" aria-label="x" />));
      expect(screen.getByRole('textbox')).not.toHaveAttribute('id');
    });

    it('a real id replaced by an empty one hands the label back to the generated id', () => {
      const ui = (id: string) => (
        <FieldRoot>
          <FieldLabel>Name</FieldLabel>
          <FieldControl id={id} />
        </FieldRoot>
      );
      const { rerender } = render(wrap(ui('mine')));
      expect(screen.getByText('Name')).toHaveAttribute('for', 'mine');
      rerender(wrap(ui('')));
      expect(screen.getByText('Name')).toHaveAttribute('for', screen.getByRole('textbox').id);
      expect(screen.getByRole('textbox').id).toMatch(/-control$/);
    });
  });
});
