import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FieldControl, FieldError, FieldLabel, FieldRoot, type FieldRootProps } from './Field';
import { deferred, removeAnnouncer, settle } from './fieldTestUtils';

beforeEach(() => {
  removeAnnouncer();
  // A thrown validator logs one development warning; keep the output clean.
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

interface HarnessProps extends Omit<FieldRootProps, 'children'> {
  errorChildren?: ReactNode;
  controlProps?: Parameters<typeof FieldControl>[0];
  form?: boolean;
}

function Harness({ errorChildren, controlProps, form, ...root }: HarnessProps) {
  const field = (
    <FieldRoot data-testid="root" {...root}>
      <FieldLabel>Email</FieldLabel>
      <FieldError>{errorChildren}</FieldError>
      <FieldControl {...controlProps} />
    </FieldRoot>
  );
  return form ? <form data-testid="form">{field}</form> : field;
}

const input = () => screen.getByRole('textbox') as HTMLInputElement;
const root = () => screen.getByTestId('root');

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Field validation engine (%s)', (_name, wrap) => {
  describe('native validity first', () => {
    it('a natively invalid control is invalid with the native message, the validator is not called, custom validity untouched', async () => {
      const validate = vi.fn(() => 'from validator');
      render(wrap(<Harness validate={validate} controlProps={{ required: true }} />));
      await userEvent.click(input());
      await userEvent.tab();
      expect(root()).toHaveAttribute('data-invalid');
      expect(input()).toHaveAttribute('aria-invalid', 'true');
      expect(validate).not.toHaveBeenCalled();
      expect(input().validity.valueMissing).toBe(true);
      expect(input().validity.customError).toBe(false);
      // jsdom gives a generic validationMessage; real browsers give a localised one.
      expect(screen.getByText(input().validationMessage)).toBeInTheDocument();
    });

    it('becomes valid once the native constraint is met (no validator needed)', async () => {
      render(wrap(<Harness controlProps={{ required: true }} />));
      await userEvent.click(input());
      await userEvent.tab();
      expect(root()).toHaveAttribute('data-invalid');
      await userEvent.type(input(), 'a');
      expect(root()).not.toHaveAttribute('data-invalid');
      expect(input()).not.toHaveAttribute('aria-invalid');
    });
  });

  describe('validator results', () => {
    it('a non-empty string is invalid, is shown, and is mirrored into validity.customError', async () => {
      render(wrap(<Harness validate={(v) => (v === 'bad' ? 'Not allowed' : null)} />));
      await userEvent.type(input(), 'bad');
      await userEvent.tab();
      expect(root()).toHaveAttribute('data-invalid');
      expect(screen.getByText('Not allowed')).toBeInTheDocument();
      expect(input().validity.customError).toBe(true);
      expect(input().validationMessage).toBe('Not allowed');
    });

    it.each([[null], [undefined], ['']])(
      '%j means valid and clears custom validity',
      async (result) => {
        let current: string | null | undefined = 'Bad';
        render(wrap(<Harness validate={() => current} />));
        await userEvent.click(input());
        await userEvent.tab();
        expect(input().validity.customError).toBe(true);
        current = result;
        await userEvent.click(input());
        await userEvent.tab();
        expect(root()).not.toHaveAttribute('data-invalid');
        expect(input().validity.customError).toBe(false);
        expect(input().validationMessage).toBe('');
      },
    );

    it('passes the value, a signal, the validity and the element', async () => {
      const validate = vi.fn(() => null);
      render(wrap(<Harness validate={validate} />));
      await userEvent.type(input(), 'hi');
      await userEvent.tab();
      const [value, context] = validate.mock.calls.at(-1) as unknown as [
        string,
        Record<string, unknown>,
      ];
      expect(value).toBe('hi');
      expect(context.signal).toBeInstanceOf(AbortSignal);
      expect(context.validity).toBe(input().validity);
      expect(context.element).toBe(input());
    });

    it('Error children win over the validator message and become the native message', async () => {
      render(wrap(<Harness validate={() => 'validator text'} errorChildren="Children text" />));
      await userEvent.click(input());
      await userEvent.tab();
      expect(screen.getByText('Children text')).toBeInTheDocument();
      expect(screen.queryByText('validator text')).toBeNull();
      expect(input().validationMessage).toBe('Children text');
    });

    it('the validator message wins over the native message when the control is natively valid', async () => {
      render(wrap(<Harness validate={() => 'validator text'} />));
      await userEvent.click(input());
      await userEvent.tab();
      expect(screen.getByText('validator text')).toBeInTheDocument();
    });

    it('is skipped for a disabled control', async () => {
      const validate = vi.fn(() => 'x');
      render(wrap(<Harness validate={validate} disabled />));
      fireEvent.blur(input());
      fireEvent.change(input(), { target: { value: 'a' } });
      expect(validate).not.toHaveBeenCalled();
      expect(root()).not.toHaveAttribute('data-invalid');
    });

    it('is skipped for a read-only control', async () => {
      const validate = vi.fn(() => 'x');
      render(wrap(<Harness validate={validate} readOnly />));
      fireEvent.blur(input());
      expect(validate).not.toHaveBeenCalled();
    });
  });

  describe('validateOn', () => {
    it('blur (the default): validates on blur, not while typing', async () => {
      const validate = vi.fn(() => null);
      render(wrap(<Harness validate={validate} />));
      await userEvent.type(input(), 'abc');
      expect(validate).not.toHaveBeenCalled();
      await userEvent.tab();
      expect(validate).toHaveBeenCalledTimes(1);
    });

    it('change: validates on every change, not on blur', async () => {
      const validate = vi.fn(() => null);
      render(wrap(<Harness validate={validate} validateOn="change" />));
      await userEvent.type(input(), 'ab');
      expect(validate).toHaveBeenCalledTimes(2);
      await userEvent.tab();
      expect(validate).toHaveBeenCalledTimes(2);
    });

    it('submit: not on blur or change, but on the form submit event', async () => {
      const validate = vi.fn(() => 'Bad');
      render(wrap(<Harness validate={validate} validateOn="submit" form />));
      await userEvent.type(input(), 'ab');
      await userEvent.tab();
      expect(validate).not.toHaveBeenCalled();
      fireEvent.submit(screen.getByTestId('form'));
      await settle();
      expect(validate).toHaveBeenCalledTimes(1);
      expect(root()).toHaveAttribute('data-invalid');
    });

    it('the native invalid event on the control validates as a submit', async () => {
      render(wrap(<Harness controlProps={{ required: true }} validateOn="submit" />));
      expect(root()).not.toHaveAttribute('data-invalid');
      fireEvent(input(), new Event('invalid'));
      await settle();
      expect(root()).toHaveAttribute('data-invalid');
    });

    it('once shown invalid, re-validates on every change whatever validateOn is', async () => {
      render(wrap(<Harness validate={(v) => (v.length < 3 ? 'Too short' : null)} />));
      await userEvent.type(input(), 'a');
      await userEvent.tab();
      expect(root()).toHaveAttribute('data-invalid');
      await userEvent.type(input(), 'bc');
      expect(root()).not.toHaveAttribute('data-invalid');
      expect(input().validity.customError).toBe(false);
    });

    it('with validateOn="submit", an invalid field re-validates on change after the submit showed it', async () => {
      render(wrap(<Harness validate={(v) => (v ? null : 'Required')} validateOn="submit" form />));
      fireEvent.submit(screen.getByTestId('form'));
      await settle();
      expect(root()).toHaveAttribute('data-invalid');
      await userEvent.type(input(), 'x');
      expect(root()).not.toHaveAttribute('data-invalid');
    });
  });

  describe('async validators', () => {
    it('marks data-validating while pending and settles to the result', async () => {
      const pending = deferred();
      render(wrap(<Harness validate={() => pending.promise} />));
      await userEvent.click(input());
      await userEvent.tab();
      expect(root()).toHaveAttribute('data-validating');
      expect(root()).not.toHaveAttribute('data-invalid');
      expect(input()).toHaveAttribute('data-validating');
      await act(async () => pending.resolve('Taken'));
      await settle();
      expect(root()).not.toHaveAttribute('data-validating');
      expect(root()).toHaveAttribute('data-invalid');
      expect(screen.getByText('Taken')).toBeInTheDocument();
    });

    it('a new run aborts the previous one and a stale result is ignored', async () => {
      const first = deferred();
      const second = deferred();
      const signals: AbortSignal[] = [];
      let call = 0;
      render(
        wrap(
          <Harness
            validateOn="change"
            validate={(_value, { signal }) => {
              signals.push(signal);
              call += 1;
              return call === 1 ? first.promise : second.promise;
            }}
          />,
        ),
      );
      await userEvent.type(input(), 'a');
      expect(signals[0]?.aborted).toBe(false);
      await userEvent.type(input(), 'b');
      expect(signals[0]?.aborted).toBe(true);
      expect(signals[1]?.aborted).toBe(false);
      await act(async () => second.resolve(null));
      await settle();
      expect(root()).not.toHaveAttribute('data-invalid');
      // The older run lands last with a failure: it must not win.
      await act(async () => first.resolve('stale failure'));
      await settle();
      expect(root()).not.toHaveAttribute('data-invalid');
      expect(screen.queryByText('stale failure')).toBeNull();
      expect(root()).not.toHaveAttribute('data-validating');
    });

    it('aborts the in-flight run on unmount and ignores its late result', async () => {
      const pending = deferred();
      let signal: AbortSignal | undefined;
      const view = render(
        wrap(
          <Harness
            validate={(_v, context) => {
              signal = context.signal;
              return pending.promise;
            }}
          />,
        ),
      );
      await userEvent.click(input());
      await userEvent.tab();
      view.unmount();
      expect(signal?.aborted).toBe(true);
      await act(async () => pending.resolve('late'));
      await settle();
    });

    it('a rejected validator discards the run: not invalid, not validating', async () => {
      const pending = deferred();
      render(wrap(<Harness validate={() => pending.promise} />));
      await userEvent.click(input());
      await userEvent.tab();
      expect(root()).toHaveAttribute('data-validating');
      await act(async () => pending.reject(new Error('network')));
      await settle();
      expect(root()).not.toHaveAttribute('data-invalid');
      expect(root()).not.toHaveAttribute('data-validating');
    });

    it('a validator that throws synchronously discards the run: not invalid', async () => {
      render(
        wrap(
          <Harness
            validate={() => {
              throw new Error('boom');
            }}
          />,
        ),
      );
      await userEvent.click(input());
      await userEvent.tab();
      expect(root()).not.toHaveAttribute('data-invalid');
      expect(input().validity.customError).toBe(false);
    });
  });

  describe('invalid is controlled with onInvalidChange', () => {
    it('reports transitions, uncontrolled, once per change', async () => {
      const onInvalidChange = vi.fn();
      render(
        wrap(
          <Harness
            onInvalidChange={onInvalidChange}
            validate={(v) => (v === 'x' ? 'Bad' : null)}
          />,
        ),
      );
      await userEvent.type(input(), 'x');
      await userEvent.tab();
      expect(onInvalidChange).toHaveBeenCalledTimes(1);
      expect(onInvalidChange).toHaveBeenLastCalledWith(true);
      await userEvent.type(input(), 'y');
      expect(onInvalidChange).toHaveBeenCalledTimes(2);
      expect(onInvalidChange).toHaveBeenLastCalledWith(false);
    });

    it('controlled, the displayed state follows the prop; the engine only reports', async () => {
      const onInvalidChange = vi.fn();
      render(
        wrap(<Harness invalid={false} onInvalidChange={onInvalidChange} validate={() => 'Bad'} />),
      );
      await userEvent.click(input());
      await userEvent.tab();
      expect(onInvalidChange).toHaveBeenCalledWith(true);
      expect(root()).not.toHaveAttribute('data-invalid');
      expect(screen.queryByText('Bad')).toBeNull();
    });

    it('controlled invalid with Error children mirrors the children into validity', () => {
      render(wrap(<Harness invalid errorChildren="Server says no" />));
      expect(root()).toHaveAttribute('data-invalid');
      expect(input().validationMessage).toBe('Server says no');
      expect(input().validity.customError).toBe(true);
    });

    it('releases the mirrored validity when the controlled prop goes back to valid', () => {
      const { rerender } = render(wrap(<Harness invalid errorChildren="No" />));
      expect(input().validity.customError).toBe(true);
      rerender(wrap(<Harness invalid={false} errorChildren="No" />));
      expect(input().validity.customError).toBe(false);
    });
  });

  describe('IME composition', () => {
    it('skips change validation while composing and validates once on compositionend', async () => {
      const validate = vi.fn((v: string) => (v.length < 2 ? 'Short' : null));
      const onValueChange = vi.fn();
      render(
        wrap(<Harness validate={validate} validateOn="change" controlProps={{ onValueChange }} />),
      );
      const el = input();
      fireEvent.compositionStart(el);
      fireEvent.change(el, { target: { value: 'k' } });
      fireEvent.change(el, { target: { value: 'ka' } });
      expect(validate).not.toHaveBeenCalled();
      // onValueChange still fires on every change.
      expect(onValueChange).toHaveBeenCalledTimes(2);
      fireEvent.compositionEnd(el);
      await settle();
      expect(validate).toHaveBeenCalledTimes(1);
      expect(validate).toHaveBeenLastCalledWith('ka', expect.anything());
    });

    it('skips a change event whose nativeEvent.isComposing is true', async () => {
      const validate = vi.fn(() => null);
      render(wrap(<Harness validate={validate} validateOn="change" />));
      fireEvent.input(input(), { target: { value: 'a' }, isComposing: true });
      expect(validate).not.toHaveBeenCalled();
      fireEvent.input(input(), { target: { value: 'ab' } });
      expect(validate).toHaveBeenCalledTimes(1);
    });

    it('does not announce while composing', async () => {
      render(wrap(<Harness validate={() => 'Bad'} validateOn="change" />));
      fireEvent.compositionStart(input());
      fireEvent.change(input(), { target: { value: 'a' } });
      await settle();
      expect(root()).not.toHaveAttribute('data-invalid');
    });
  });

  describe('form reset', () => {
    it('clears invalid and the custom validity', async () => {
      const onInvalidChange = vi.fn();
      render(wrap(<Harness form validate={() => 'Bad'} onInvalidChange={onInvalidChange} />));
      await userEvent.click(input());
      await userEvent.tab();
      expect(root()).toHaveAttribute('data-invalid');
      expect(input().validity.customError).toBe(true);
      act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
      expect(root()).not.toHaveAttribute('data-invalid');
      expect(input().validity.customError).toBe(false);
      expect(onInvalidChange).toHaveBeenLastCalledWith(false);
      expect(screen.queryByText('Bad')).toBeNull();
    });

    it('cancels a validation that is still pending', async () => {
      const pending = deferred();
      render(wrap(<Harness form validate={() => pending.promise} />));
      await userEvent.click(input());
      await userEvent.tab();
      expect(root()).toHaveAttribute('data-validating');
      act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
      expect(root()).not.toHaveAttribute('data-validating');
      await act(async () => pending.resolve('late'));
      await settle();
      expect(root()).not.toHaveAttribute('data-invalid');
    });
  });
});
