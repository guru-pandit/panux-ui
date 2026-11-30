import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { announce } from '../announce/announce';
import {
  FieldControl,
  FieldError,
  FieldLabel,
  FieldRoot,
  type FieldValidator,
} from '../Field/Field';
import { deferred, politeRegion, removeAnnouncer } from '../Field/fieldTestUtils';
import {
  composeValidators,
  schemaValidator,
  type StandardSchemaV1Like,
} from './validation';

vi.mock('../announce/announce', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../announce/announce')>();
  return { ...actual, announce: vi.fn(actual.announce) };
});

const announceSpy = vi.mocked(announce);

beforeEach(() => {
  removeAnnouncer();
  announceSpy.mockClear();
});

const fakeSchema = (validate: (value: unknown) => unknown) =>
  ({
    '~standard': { version: 1, vendor: 'fake', validate },
  }) as unknown as StandardSchemaV1Like<string>;

const requiredWord = fakeSchema((value) =>
  value === 'ok' ? { value } : { issues: [{ message: 'Say ok', path: ['ignored'] }] },
);

function Harness({
  validate,
  validateOn = 'blur',
  testId = 'root',
  name = 'field',
}: {
  validate: FieldValidator;
  validateOn?: 'blur' | 'change' | 'submit';
  testId?: string;
  name?: string;
}) {
  return (
    <FieldRoot data-testid={testId} validate={validate} validateOn={validateOn}>
      <FieldLabel>{name}</FieldLabel>
      <FieldError data-testid={`${testId}-error`} />
      <FieldControl name={name} />
    </FieldRoot>
  );
}

const flush = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

describe('schemaValidator in a real Field: lifecycle edges', () => {
  it('under StrictMode (double effects) a failure is announced exactly once', async () => {
    render(
      <StrictMode>
        <Harness validate={schemaValidator(requiredWord)} />
      </StrictMode>,
    );
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'nope' } });
    fireEvent.blur(input);
    await waitFor(() => expect(screen.getByTestId('root')).toHaveAttribute('data-invalid'));
    await flush();
    expect(announceSpy).toHaveBeenCalledTimes(1);
    expect(announceSpy).toHaveBeenCalledWith('Say ok', { politeness: 'polite' });
    await waitFor(() => expect(politeRegion()?.textContent).toBe('Say ok'));
    // The path of the issue is ignored: the visible message is exactly the issue message.
    expect(screen.getByTestId('root-error')).toHaveTextContent('Say ok');
  });

  it('an async result that lands after the field UNMOUNTED is ignored: no announcement, no warning', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const gate = deferred<unknown>();
    const { unmount } = render(
      <Harness validate={schemaValidator(fakeSchema(() => gate.promise))} validateOn="change" />,
    );
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'x' } });
    await waitFor(() => expect(screen.getByTestId('root')).toHaveAttribute('data-validating'));
    unmount();
    await act(async () => {
      gate.resolve({ issues: [{ message: 'Too late' }] });
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(announceSpy).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    error.mockRestore();
    warn.mockRestore();
  });

  it('a signal aborted by a newer run is passed on: the older, late FAILURE is discarded and the newer SUCCESS stands', async () => {
    const gates: Array<ReturnType<typeof deferred<unknown>>> = [];
    const validate = schemaValidator(
      fakeSchema(() => {
        const gate = deferred<unknown>();
        gates.push(gate);
        return gate.promise;
      }),
    );
    render(<Harness validate={validate} validateOn="change" />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'a' } });
    await waitFor(() => expect(gates).toHaveLength(1));
    fireEvent.change(input, { target: { value: 'ab' } });
    await waitFor(() => expect(gates).toHaveLength(2));
    await act(async () => {
      gates[1]?.resolve({ value: 'ab' });
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    await act(async () => {
      gates[0]?.resolve({ issues: [{ message: 'Stale failure' }] });
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-invalid');
    expect(announceSpy).not.toHaveBeenCalled();
  });

  it('a rejecting async schema fails open and warns once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <Harness validate={schemaValidator(fakeSchema(() => Promise.reject(new Error('down'))))} />,
    );
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'x' } });
    fireEvent.blur(input);
    await flush();
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-invalid');
    expect(warn.mock.calls.some((call) => String(call[0]).includes('validator threw'))).toBe(true);
    warn.mockRestore();
  });

  it('a schema returning an EMPTY issues array leaves the field valid with no announcement', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<Harness validate={schemaValidator(fakeSchema(() => ({ issues: [] })))} />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'x' } });
    fireEvent.blur(input);
    await flush();
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-invalid');
    expect(announceSpy).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('one schemaValidator instance drives two fields independently, across re-renders', async () => {
    const shared = schemaValidator(requiredWord);
    const { rerender } = render(
      <>
        <Harness validate={shared} testId="a" name="alpha" />
        <Harness validate={shared} testId="b" name="beta" />
      </>,
    );
    const [alpha, beta] = screen.getAllByRole('textbox') as [HTMLInputElement, HTMLInputElement];
    fireEvent.change(alpha, { target: { value: 'bad' } });
    fireEvent.blur(alpha);
    fireEvent.change(beta, { target: { value: 'ok' } });
    fireEvent.blur(beta);
    await flush();
    expect(screen.getByTestId('a')).toHaveAttribute('data-invalid');
    expect(screen.getByTestId('b')).not.toHaveAttribute('data-invalid');
    rerender(
      <>
        <Harness validate={shared} testId="a" name="alpha" />
        <Harness validate={shared} testId="b" name="beta" />
      </>,
    );
    fireEvent.change(alpha, { target: { value: 'ok' } });
    await flush();
    expect(screen.getByTestId('a')).not.toHaveAttribute('data-invalid');
    expect(screen.getByTestId('b')).not.toHaveAttribute('data-invalid');
  });

  it('composeValidators in a real Field receives the Field context (validity and element) and the schema message wins in order', async () => {
    const seen: Array<{ hasValidity: boolean; isInput: boolean }> = [];
    render(
      <Harness
        validate={composeValidators((_value, { validity, element }) => {
          seen.push({ hasValidity: !!validity, isInput: element instanceof HTMLInputElement });
          return undefined;
        }, schemaValidator(requiredWord))}
      />,
    );
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'nope' } });
    fireEvent.blur(input);
    await waitFor(() => expect(screen.getByTestId('root-error')).toHaveTextContent('Say ok'));
    expect(seen[0]).toEqual({ hasValidity: true, isInput: true });
  });
});
