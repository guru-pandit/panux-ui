import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { announce } from '../announce/announce';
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
import { deferred, politeRegion, removeAnnouncer, settle } from './fieldTestUtils';

// F1b-1: the external message a Form pushes into a field (`FieldHandle.setExternalMessage`),
// `FieldHandle.invalid`, `FieldFormSeam.notify` and `FieldFormSeam.formElement`.
// Every field here has a Field.Error part: the `Field:external-no-error-part` warning
// (warnOnce is process-wide) is asserted in Field.external.warning.test.tsx.

vi.mock('../announce/announce', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../announce/announce')>();
  return { ...actual, announce: vi.fn(actual.announce) };
});
const announceSpy = vi.mocked(announce);

beforeEach(() => {
  removeAnnouncer();
  announceSpy.mockClear();
});
afterEach(() => {
  vi.restoreAllMocks();
});

/** A stand-in Form: one registry, a notification log that snapshots `handle.invalid`, and a configurable form element. */
function createSeam(
  formElement: () => HTMLFormElement | null = () => document.querySelector('form'),
) {
  const registered: FieldHandle[] = [];
  const unregistered: FieldHandle[] = [];
  const notified: Array<{ handle: FieldHandle; invalid: boolean }> = [];
  const seam: FieldFormSeam = {
    announcementsSuppressed: false,
    formElement,
    notify(handle) {
      notified.push({ handle, invalid: handle.invalid });
    },
    register(handle) {
      registered.push(handle);
      return () => {
        unregistered.push(handle);
      };
    },
  };
  const live = () => registered.filter((handle) => !unregistered.includes(handle));
  const handle = () => live()[0]!;
  return { seam, registered, unregistered, notified, live, handle };
}

function Harness({
  seam,
  errorChildren,
  form,
  controlProps,
  ...root
}: Omit<FieldRootProps, 'children'> & {
  seam?: FieldFormSeam;
  errorChildren?: ReactNode;
  form?: boolean;
  controlProps?: Record<string, unknown>;
}) {
  const field = (
    <FieldRoot data-testid="root" {...root}>
      <FieldLabel>Email</FieldLabel>
      <FieldError data-testid="error">{errorChildren}</FieldError>
      <FieldControl name="email" {...controlProps} />
    </FieldRoot>
  );
  const withForm = form ? <form data-testid="form">{field}</form> : field;
  return seam ? (
    <FieldFormContext.Provider value={seam}>{withForm}</FieldFormContext.Provider>
  ) : (
    withForm
  );
}

const input = () => screen.getByRole('textbox') as HTMLInputElement;
const root = () => screen.getByTestId('root');
const typeText = (value: string) => fireEvent.change(input(), { target: { value } });

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Field external message (%s)', (_name, wrap) => {
  describe('showing and clearing', () => {
    it('makes the field invalid like an engine error: data-invalid, aria-invalid, the message and aria-describedby', () => {
      const { seam, handle } = createSeam();
      render(wrap(<Harness seam={seam} />));
      expect(handle().invalid).toBe(false);
      act(() => handle().setExternalMessage('Taken'));
      expect(root()).toHaveAttribute('data-invalid');
      expect(input()).toHaveAttribute('data-invalid');
      expect(input()).toHaveAttribute('aria-invalid', 'true');
      const error = screen.getByTestId('error');
      expect(error).toHaveTextContent('Taken');
      expect(input().getAttribute('aria-describedby')).toBe(error.id);
      expect(handle().invalid).toBe(true);
    });

    it('undefined and the empty string clear it', () => {
      const { seam, handle } = createSeam();
      render(wrap(<Harness seam={seam} />));
      act(() => handle().setExternalMessage('Taken'));
      act(() => handle().setExternalMessage(undefined));
      expect(root()).not.toHaveAttribute('data-invalid');
      expect(input()).not.toHaveAttribute('aria-invalid');
      expect(screen.queryByText('Taken')).toBeNull();
      expect(handle().invalid).toBe(false);
      act(() => handle().setExternalMessage('Taken'));
      act(() => handle().setExternalMessage(''));
      expect(root()).not.toHaveAttribute('data-invalid');
    });

    it('a second message replaces the first, and setting the same message is a no-op', () => {
      const { seam, handle, notified } = createSeam();
      render(wrap(<Harness seam={seam} />));
      act(() => handle().setExternalMessage('One'));
      const count = notified.length;
      act(() => handle().setExternalMessage('One'));
      expect(notified).toHaveLength(count);
      act(() => handle().setExternalMessage('Two'));
      expect(screen.getByTestId('error')).toHaveTextContent('Two');
      expect(screen.queryByText('One')).toBeNull();
    });

    it('a field without a Form seam is unaffected (no handle exists)', () => {
      render(wrap(<Harness />));
      expect(root()).not.toHaveAttribute('data-invalid');
    });
  });

  describe('barred controls ignore a message', () => {
    it.each([
      ['disabled', { disabled: true }],
      ['read-only', { readOnly: true }],
    ])('%s: nothing is shown', (_label, props) => {
      const { seam, handle } = createSeam();
      render(wrap(<Harness seam={seam} {...props} />));
      act(() => handle().setExternalMessage('Taken'));
      expect(root()).not.toHaveAttribute('data-invalid');
      expect(screen.queryByText('Taken')).toBeNull();
      expect(handle().invalid).toBe(false);
      expect(input().validity.customError).toBe(false);
    });

    it('a control that takes no validation (type hidden) is barred too', () => {
      const { seam, handle } = createSeam();
      render(wrap(<Harness seam={seam} controlProps={{ type: 'hidden' }} />));
      act(() => handle().setExternalMessage('Taken'));
      expect(root()).not.toHaveAttribute('data-invalid');
      expect(handle().invalid).toBe(false);
    });

    it('a control inside a disabled ancestor fieldset is barred too', () => {
      const { seam, handle } = createSeam();
      render(
        wrap(
          <fieldset disabled>
            <Harness seam={seam} />
          </fieldset>,
        ),
      );
      act(() => handle().setExternalMessage('Taken'));
      expect(root()).not.toHaveAttribute('data-invalid');
    });

    it('a message set before the control became disabled can still be cleared', () => {
      const { seam, handle } = createSeam();
      const { rerender } = render(wrap(<Harness seam={seam} />));
      act(() => handle().setExternalMessage('Taken'));
      expect(root()).toHaveAttribute('data-invalid');
      rerender(wrap(<Harness seam={seam} disabled />));
      act(() => handle().setExternalMessage(undefined));
      expect(root()).not.toHaveAttribute('data-invalid');
    });
  });

  describe('message precedence: children, validator, native, external', () => {
    it('Error children win over an external message', () => {
      const { seam, handle } = createSeam();
      render(wrap(<Harness seam={seam} errorChildren="Fix it" />));
      act(() => handle().setExternalMessage('Taken'));
      expect(screen.getByTestId('error')).toHaveTextContent('Fix it');
      expect(screen.queryByText('Taken')).toBeNull();
      expect(root()).toHaveAttribute('data-invalid');
    });

    it('the validator message wins over an external one, and the external one is shown when the validator is quiet', async () => {
      const { seam, handle } = createSeam();
      const validate = (value: string) => (value === 'bad' ? 'Validator says no' : null);
      render(wrap(<Harness seam={seam} validate={validate} />));
      act(() => handle().setExternalMessage('Server says no'));
      expect(screen.getByTestId('error')).toHaveTextContent('Server says no');
      await act(async () => {
        input().value = 'bad';
        await handle().validate('submit');
      });
      expect(screen.getByTestId('error')).toHaveTextContent('Validator says no');
      await act(async () => {
        input().value = 'good';
        await handle().validate('submit');
      });
      expect(screen.getByTestId('error')).toHaveTextContent('Server says no');
    });

    it('the native message wins over an external one', async () => {
      const { seam, handle } = createSeam();
      render(wrap(<Harness seam={seam} required />));
      act(() => handle().setExternalMessage('Server says no'));
      await act(async () => {
        await handle().validate('submit');
      });
      expect(input().validity.valueMissing).toBe(true);
      expect(screen.getByTestId('error')).toHaveTextContent(input().validationMessage);
      expect(screen.queryByText('Server says no')).toBeNull();
    });
  });

  describe('engine runs never clear it', () => {
    it('a valid run keeps the field invalid and shows the external text', async () => {
      const { seam, handle } = createSeam();
      render(wrap(<Harness seam={seam} validate={() => null} />));
      act(() => handle().setExternalMessage('Taken'));
      let result: boolean | undefined;
      await act(async () => {
        result = await handle().validate('submit');
      });
      expect(result).toBe(true);
      expect(root()).toHaveAttribute('data-invalid');
      expect(screen.getByTestId('error')).toHaveTextContent('Taken');
      expect(input().validationMessage).toBe('Taken');
      // A blur run is an engine run too.
      fireEvent.blur(input());
      await settle();
      expect(root()).toHaveAttribute('data-invalid');
      expect(handle().invalid).toBe(true);
    });

    it('a failing engine run lifting later does not drop the external message', async () => {
      const { seam, handle } = createSeam();
      let message: string | null = 'Bad';
      render(wrap(<Harness seam={seam} validate={() => message} />));
      act(() => handle().setExternalMessage('Taken'));
      await act(async () => {
        await handle().validate('submit');
      });
      expect(screen.getByTestId('error')).toHaveTextContent('Bad');
      message = null;
      await act(async () => {
        await handle().validate('submit');
      });
      expect(root()).toHaveAttribute('data-invalid');
      expect(screen.getByTestId('error')).toHaveTextContent('Taken');
    });
  });

  describe('mirrored into the native validity', () => {
    it('sets a custom validity with the message and releases it when cleared', () => {
      const { seam, handle } = createSeam();
      render(wrap(<Harness seam={seam} />));
      act(() => handle().setExternalMessage('Taken'));
      expect(input().validity.customError).toBe(true);
      expect(input().validationMessage).toBe('Taken');
      act(() => handle().setExternalMessage(undefined));
      expect(input().validity.customError).toBe(false);
      expect(input().validationMessage).toBe('');
    });

    it('follows a replaced message', () => {
      const { seam, handle } = createSeam();
      render(wrap(<Harness seam={seam} />));
      act(() => handle().setExternalMessage('One'));
      act(() => handle().setExternalMessage('Two'));
      expect(input().validationMessage).toBe('Two');
    });

    it('is not mirrored while the control is natively invalid: the browser message stays', async () => {
      const { seam, handle } = createSeam();
      render(wrap(<Harness seam={seam} required />));
      const native = input().validationMessage;
      expect(input().validity.valueMissing).toBe(true);
      act(() => handle().setExternalMessage('Taken'));
      expect(input().validity.customError).toBe(false);
      expect(input().validationMessage).toBe(native);
      // The field is still invalid and shows its own message.
      expect(root()).toHaveAttribute('data-invalid');
      expect(screen.getByTestId('error')).toHaveTextContent('Taken');
      // Once the native problem is fixed by typing, the message is dismissed (a user change), and nothing is left mirrored.
      typeText('a@b.c');
      await settle();
      expect(input().validity.customError).toBe(false);
      expect(root()).not.toHaveAttribute('data-invalid');
    });

    it('a failing native run marks nativeInvalid so an external message is not mirrored either', async () => {
      const { seam, handle } = createSeam();
      render(wrap(<Harness seam={seam} required />));
      await act(async () => {
        await handle().validate('submit');
      });
      act(() => handle().setExternalMessage('Taken'));
      expect(input().validity.customError).toBe(false);
      expect(input().validity.valueMissing).toBe(true);
    });
  });

  describe('never announced by the field', () => {
    it('no per-field announcement for an external message, set, replaced or cleared', async () => {
      const { seam, handle } = createSeam();
      render(wrap(<Harness seam={seam} validate={() => null} />));
      act(() => handle().setExternalMessage('Taken'));
      await settle();
      act(() => handle().setExternalMessage('Taken twice'));
      await act(async () => {
        await handle().validate('submit');
      });
      fireEvent.blur(input());
      await settle();
      expect(announceSpy).not.toHaveBeenCalled();
      expect(politeRegion()?.textContent ?? '').toBe('');
    });

    it('an engine failure that has no text of its own does not fall back to announcing the external message', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { seam, handle } = createSeam();
      render(wrap(<Harness seam={seam} required />));
      // A browser that gives no validationMessage for the native failure.
      Object.defineProperty(input(), 'validationMessage', { configurable: true, get: () => '' });
      act(() => handle().setExternalMessage('Taken'));
      fireEvent.blur(input());
      await settle();
      expect(input().validity.valueMissing).toBe(true);
      expect(root()).toHaveAttribute('data-invalid');
      expect(announceSpy).not.toHaveBeenCalled();
    });

    it('a real engine message that a user action produces still announces while an external one is present', async () => {
      const { seam, handle } = createSeam();
      render(
        wrap(<Harness seam={seam} validate={(v) => (v === 'bad' ? 'Validator says no' : null)} />),
      );
      act(() => handle().setExternalMessage('Taken'));
      typeText('bad');
      await settle();
      expect(announceSpy).toHaveBeenCalledTimes(1);
      expect(announceSpy.mock.calls[0]![0]).toBe('Validator says no');
    });
  });

  describe('controlled invalid', () => {
    it('onInvalidChange(true) fires and the display follows the prop, not the message', () => {
      const onInvalidChange = vi.fn();
      const { seam, handle } = createSeam();
      render(wrap(<Harness seam={seam} invalid={false} onInvalidChange={onInvalidChange} />));
      act(() => handle().setExternalMessage('Taken'));
      expect(onInvalidChange).toHaveBeenCalledTimes(1);
      expect(onInvalidChange).toHaveBeenLastCalledWith(true);
      expect(root()).not.toHaveAttribute('data-invalid');
      expect(handle().invalid).toBe(false);
      expect(input().validity.customError).toBe(false);
    });

    it('with invalid controlled true the message shows, and clearing it reports false', () => {
      const onInvalidChange = vi.fn();
      const { seam, handle } = createSeam();
      render(wrap(<Harness seam={seam} invalid onInvalidChange={onInvalidChange} />));
      expect(root()).toHaveAttribute('data-invalid');
      act(() => handle().setExternalMessage('Taken'));
      // The prop already says invalid: nothing to report.
      expect(onInvalidChange).not.toHaveBeenCalled();
      expect(screen.getByTestId('error')).toHaveTextContent('Taken');
      act(() => handle().setExternalMessage(undefined));
      expect(onInvalidChange).toHaveBeenCalledTimes(1);
      expect(onInvalidChange).toHaveBeenLastCalledWith(false);
      expect(root()).toHaveAttribute('data-invalid');
    });

    it('uncontrolled: onInvalidChange reports the move into and out of invalid once each', () => {
      const onInvalidChange = vi.fn();
      const { seam, handle } = createSeam();
      render(wrap(<Harness seam={seam} onInvalidChange={onInvalidChange} />));
      act(() => handle().setExternalMessage('One'));
      act(() => handle().setExternalMessage('Two'));
      expect(onInvalidChange.mock.calls).toEqual([[true]]);
      act(() => handle().setExternalMessage(undefined));
      expect(onInvalidChange.mock.calls).toEqual([[true], [false]]);
    });
  });

  describe('cleared by the user, then re-validated', () => {
    it('the next change dismisses the message and notifies the Form', async () => {
      const { seam, handle, notified } = createSeam();
      render(wrap(<Harness seam={seam} />));
      act(() => handle().setExternalMessage('Taken'));
      notified.length = 0;
      typeText('a@b.c');
      await settle();
      expect(root()).not.toHaveAttribute('data-invalid');
      expect(screen.queryByText('Taken')).toBeNull();
      expect(input().validity.customError).toBe(false);
      expect(notified.length).toBeGreaterThanOrEqual(1);
      expect(notified.at(-1)).toEqual({ handle: handle(), invalid: false });
    });

    it('re-validates after clearing (the field was invalid): the validator can fail the new value', async () => {
      const { seam, handle } = createSeam();
      const validate = vi.fn((value: string) => (value === 'bad' ? 'Validator says no' : null));
      render(wrap(<Harness seam={seam} validate={validate} />));
      act(() => handle().setExternalMessage('Taken'));
      expect(validate).not.toHaveBeenCalled();
      typeText('bad');
      await settle();
      expect(validate).toHaveBeenCalledTimes(1);
      expect(root()).toHaveAttribute('data-invalid');
      expect(screen.getByTestId('error')).toHaveTextContent('Validator says no');
      expect(screen.queryByText('Taken')).toBeNull();
    });

    it('re-validates a field whose validateOn is submit, because it was invalid', async () => {
      const { seam, handle } = createSeam();
      const validate = vi.fn(() => null);
      render(wrap(<Harness seam={seam} validate={validate} validateOn="submit" />));
      act(() => handle().setExternalMessage('Taken'));
      typeText('x');
      await settle();
      expect(validate).toHaveBeenCalledTimes(1);
      expect(root()).not.toHaveAttribute('data-invalid');
    });

    it('while an engine error is also showing, a change clears only the external slot and the engine decides', async () => {
      const { seam, handle } = createSeam();
      render(wrap(<Harness seam={seam} validate={(v) => (v.length < 3 ? 'Too short' : null)} />));
      typeText('ab');
      await settle();
      act(() => handle().setExternalMessage('Taken'));
      typeText('abc');
      await settle();
      expect(root()).not.toHaveAttribute('data-invalid');
      expect(screen.queryByText('Taken')).toBeNull();
    });

    it('an IME composition clears the message at compositionend, not mid-composition', async () => {
      const { seam, handle } = createSeam();
      render(wrap(<Harness seam={seam} />));
      act(() => handle().setExternalMessage('Taken'));
      fireEvent.compositionStart(input());
      typeText('に');
      await settle();
      expect(root()).toHaveAttribute('data-invalid');
      fireEvent.compositionEnd(input());
      await settle();
      expect(root()).not.toHaveAttribute('data-invalid');
    });

    it('a change with no external message does not notify', async () => {
      const { seam, handle, notified } = createSeam();
      render(wrap(<Harness seam={seam} />));
      expect(handle()).toBeDefined();
      typeText('a');
      await settle();
      expect(notified).toHaveLength(0);
    });
  });

  describe('reset() clears it', () => {
    it('the slot is really empty afterwards: a later valid run leaves the field valid', async () => {
      const { seam, handle } = createSeam();
      render(wrap(<Harness seam={seam} validate={() => null} />));
      act(() => handle().setExternalMessage('Taken'));
      act(() => handle().reset());
      await act(async () => {
        await handle().validate('submit');
      });
      expect(root()).not.toHaveAttribute('data-invalid');
      expect(input().validity.customError).toBe(false);
    });

    it('the message, the invalid state and the mirrored validity', () => {
      const { seam, handle } = createSeam();
      render(wrap(<Harness seam={seam} />));
      act(() => handle().setExternalMessage('Taken'));
      expect(input().validity.customError).toBe(true);
      act(() => handle().reset());
      expect(root()).not.toHaveAttribute('data-invalid');
      expect(screen.queryByText('Taken')).toBeNull();
      expect(input().validity.customError).toBe(false);
      expect(handle().invalid).toBe(false);
    });

    it('a native form reset clears it too', () => {
      const { seam, handle } = createSeam();
      render(wrap(<Harness seam={seam} form />));
      act(() => handle().setExternalMessage('Taken'));
      act(() => {
        (screen.getByTestId('form') as HTMLFormElement).reset();
      });
      expect(root()).not.toHaveAttribute('data-invalid');
    });

    it('a validation in flight does not bring a stale message back after reset', async () => {
      const { seam, handle } = createSeam();
      const pending = deferred();
      render(wrap(<Harness seam={seam} validate={() => pending.promise} />));
      act(() => handle().setExternalMessage('Taken'));
      void handle().validate('submit');
      act(() => handle().reset());
      await act(async () => pending.resolve('Late'));
      expect(root()).not.toHaveAttribute('data-invalid');
    });
  });

  describe('FieldFormSeam.notify', () => {
    it('is not called on mount or registration', () => {
      const { seam, notified } = createSeam();
      render(wrap(<Harness seam={seam} />));
      expect(notified).toHaveLength(0);
    });

    it('is called with the registered handle when the displayed invalid state changes, reading the new state', async () => {
      const { seam, handle, notified } = createSeam();
      render(
        wrap(
          <Harness seam={seam} validateOn="change" validate={(v) => (v === 'bad' ? 'No' : null)} />,
        ),
      );
      const registered = handle();
      act(() => registered.setExternalMessage('Taken'));
      expect(notified.at(-1)).toEqual({ handle: registered, invalid: true });
      act(() => registered.setExternalMessage(undefined));
      expect(notified.at(-1)).toEqual({ handle: registered, invalid: false });
      // An engine-driven change notifies as well.
      notified.length = 0;
      typeText('bad');
      await settle();
      expect(notified.at(-1)).toEqual({ handle: registered, invalid: true });
    });

    it('a replaced message (invalid state unchanged) does not notify again', () => {
      const { seam, handle, notified } = createSeam();
      render(wrap(<Harness seam={seam} />));
      act(() => handle().setExternalMessage('One'));
      const count = notified.length;
      act(() => handle().setExternalMessage('Two'));
      expect(notified).toHaveLength(count);
    });

    it('is not called after the field unregisters', () => {
      const { seam, handle, notified } = createSeam();
      const view = render(wrap(<Harness seam={seam} />));
      const registered = handle();
      view.unmount();
      expect(() => registered.setExternalMessage('Late')).not.toThrow();
      expect(notified).toHaveLength(0);
    });

    it('a controlled field notifies when the prop changes the displayed state', () => {
      const { seam, notified } = createSeam();
      const { rerender } = render(wrap(<Harness seam={seam} invalid={false} />));
      rerender(wrap(<Harness seam={seam} invalid />));
      expect(notified.at(-1)?.invalid).toBe(true);
    });
  });

  describe('FieldFormSeam.formElement', () => {
    const submit = (form: HTMLFormElement) => {
      // jsdom has no navigation: swallow the default.
      const stop = (event: Event) => event.preventDefault();
      document.addEventListener('submit', stop);
      try {
        fireEvent.submit(form);
      } finally {
        document.removeEventListener('submit', stop);
      }
    };

    it('the field steps aside when its control is in the seam form: no own validator run on submit', async () => {
      const validate = vi.fn(() => 'Bad');
      const { seam } = createSeam(() =>
        document.querySelector<HTMLFormElement>('[data-testid="form"]'),
      );
      render(wrap(<Harness seam={seam} form validate={validate} />));
      submit(screen.getByTestId('form') as HTMLFormElement);
      await settle();
      expect(validate).not.toHaveBeenCalled();
    });

    it('a control of another form keeps the standalone behaviour: it validates on its own form submit', async () => {
      const validate = vi.fn(() => 'Bad');
      const { seam } = createSeam(() =>
        document.querySelector<HTMLFormElement>('[data-testid="other"]'),
      );
      render(
        wrap(
          <>
            <form data-testid="other" />
            <Harness seam={seam} form validate={validate} />
          </>,
        ),
      );
      submit(screen.getByTestId('form') as HTMLFormElement);
      await settle();
      expect(validate).toHaveBeenCalledTimes(1);
      expect(root()).toHaveAttribute('data-invalid');
    });

    it('a seam whose form is not mounted yet (null) does not make the field step aside', async () => {
      const validate = vi.fn(() => 'Bad');
      const { seam } = createSeam(() => null);
      render(wrap(<Harness seam={seam} form validate={validate} />));
      submit(screen.getByTestId('form') as HTMLFormElement);
      await settle();
      expect(validate).toHaveBeenCalledTimes(1);
    });

    it('is read at submit time: a form that appears later still counts', async () => {
      const validate = vi.fn(() => 'Bad');
      let current: HTMLFormElement | null = null;
      const { seam } = createSeam(() => current);
      render(wrap(<Harness seam={seam} form validate={validate} />));
      current = screen.getByTestId('form') as HTMLFormElement;
      submit(current);
      await settle();
      expect(validate).not.toHaveBeenCalled();
    });
  });

  it('a message arriving for a field that has a Field.Error part makes no warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { seam, handle } = createSeam();
    render(wrap(<Harness seam={seam} />));
    act(() => handle().setExternalMessage('Taken'));
    expect(warn.mock.calls.map((call) => String(call[0])).join('\n')).not.toContain(
      'has no Field.Error',
    );
  });
});
