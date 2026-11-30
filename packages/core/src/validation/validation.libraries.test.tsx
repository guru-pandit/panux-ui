import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as v from 'valibot';
import * as yup from 'yup';
import { z } from 'zod';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { announce } from '../announce/announce';
import { FieldControl, FieldError, FieldLabel, FieldRoot, type FieldValidator } from '../Field/Field';
import { deferred, politeRegion, removeAnnouncer } from '../Field/fieldTestUtils';
import { schemaValidator, type StandardSchemaV1Like } from './validation';

// The real announcer still runs (so the live region can be read); the spy counts the calls.
vi.mock('../announce/announce', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../announce/announce')>();
  return { ...actual, announce: vi.fn(actual.announce) };
});

const announceSpy = vi.mocked(announce);

beforeEach(() => {
  removeAnnouncer();
  announceSpy.mockClear();
});

const MESSAGE = 'Enter a valid email address';

type Schema = StandardSchemaV1Like<string | undefined>;

interface Library {
  name: string;
  /** Whether the library's `validate` returns synchronously for a synchronous schema (yup always returns a promise). */
  sync: boolean;
  email: (message: string) => Schema;
  /** A schema whose check is asynchronous: `check(value)` resolves true when valid. */
  asyncCheck: (check: (value: string) => Promise<boolean>, message: string) => Schema;
}

const libraries: Library[] = [
  {
    name: 'zod',
    sync: true,
    email: (message) => z.string().email(message),
    asyncCheck: (check, message) => z.string().refine(check, message),
  },
  {
    name: 'valibot',
    sync: true,
    email: (message) => v.pipe(v.string(), v.email(message)),
    asyncCheck: (check, message) => v.pipeAsync(v.string(), v.checkAsync(check, message)),
  },
  {
    name: 'yup',
    sync: false,
    email: (message) => yup.string().email(message),
    asyncCheck: (check, message) => yup.string().test('check', message, (value) => check(value ?? '')),
  },
];

interface HarnessProps {
  validate: FieldValidator;
  validateOn?: 'blur' | 'change' | 'submit';
  required?: boolean;
}

function Harness({ validate, validateOn, required }: HarnessProps) {
  return (
    <form data-testid="form">
      <FieldRoot data-testid="root" validate={validate} validateOn={validateOn} required={required}>
        <FieldLabel>Email</FieldLabel>
        <FieldError data-testid="error" />
        <FieldControl name="email" />
      </FieldRoot>
    </form>
  );
}

const input = () => screen.getByRole('textbox') as HTMLInputElement;
const root = () => screen.getByTestId('root');
const type = (value: string) => fireEvent.change(input(), { target: { value } });
const blur = () => fireEvent.blur(input());

/** Wraps a schema so the number of `validate` calls is observable, without changing what it does. */
function counted(schema: Schema) {
  const calls = vi.fn();
  const wrapped = {
    '~standard': {
      ...schema['~standard'],
      validate: (value: unknown) => {
        calls(value);
        return schema['~standard'].validate(value);
      },
    },
  } as Schema;
  return { schema: wrapped, calls };
}

describe.each(libraries)('schemaValidator with real $name in a Field', (library) => {
  it('shows the schema message after a blur with an invalid value, mirrors it to validationMessage and announces it once', async () => {
    render(<Harness validate={schemaValidator(library.email(MESSAGE))} />);
    type('not-an-email');
    blur();
    await waitFor(() => expect(root()).toHaveAttribute('data-invalid'));
    expect(screen.getByTestId('error')).toHaveTextContent(MESSAGE);
    expect(input().validationMessage).toBe(MESSAGE);
    expect(input()).toHaveAttribute('aria-invalid', 'true');

    await waitFor(() => expect(politeRegion()?.textContent).toBe(MESSAGE));
    blur();
    type('still-not-an-email');
    await waitFor(() => expect(root()).toHaveAttribute('data-invalid'));
    expect(announceSpy).toHaveBeenCalledTimes(1);
    expect(announceSpy).toHaveBeenCalledWith(MESSAGE, { politeness: 'polite' });
  });

  it('clears the message when the value becomes valid', async () => {
    render(<Harness validate={schemaValidator(library.email(MESSAGE))} />);
    type('not-an-email');
    blur();
    await waitFor(() => expect(root()).toHaveAttribute('data-invalid'));
    type('ada@example.com');
    await waitFor(() => expect(root()).not.toHaveAttribute('data-invalid'));
    expect(input().validationMessage).toBe('');
  });

  it('a valid value is valid', async () => {
    render(<Harness validate={schemaValidator(library.email(MESSAGE))} />);
    type('ada@example.com');
    blur();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(root()).not.toHaveAttribute('data-invalid');
  });

  it('an empty required field shows the native message and the schema is not called', async () => {
    const { schema, calls } = counted(library.email(MESSAGE));
    render(<Harness validate={schemaValidator(schema)} required />);
    blur();
    await waitFor(() => expect(root()).toHaveAttribute('data-invalid'));
    expect(input().validationMessage).not.toBe('');
    expect(input().validationMessage).not.toBe(MESSAGE);
    expect(screen.getByTestId('error')).not.toHaveTextContent(MESSAGE);
    expect(calls).not.toHaveBeenCalled();
  });

  it('an HTML-looking message renders as text and creates no element', async () => {
    const html = '<img src=x onerror=alert(1)> <b>bold</b>';
    const { container } = render(<Harness validate={schemaValidator(library.email(html))} />);
    type('nope');
    blur();
    await waitFor(() => expect(root()).toHaveAttribute('data-invalid'));
    expect(screen.getByTestId('error').textContent).toBe(html);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('b')).toBeNull();
    expect(screen.getByTestId('error').children).toHaveLength(0);
  });

  it(`the validator result is ${library.sync ? 'synchronous' : 'a promise'} for a synchronous schema`, async () => {
    const validate = schemaValidator(library.email(MESSAGE));
    const result = validate('nope', { signal: new AbortController().signal });
    if (library.sync) expect(result).toBe(MESSAGE);
    else {
      expect(typeof (result as PromiseLike<unknown>).then).toBe('function');
      await expect(result).resolves.toBe(MESSAGE);
    }
  });

  it('an asynchronous check sets data-validating and a superseded run is discarded', async () => {
    const gates = new Map<string, ReturnType<typeof deferred<boolean>>>();
    const check = (value: string) => {
      const gate = deferred<boolean>();
      gates.set(value, gate);
      return gate.promise;
    };
    render(<Harness validate={schemaValidator(library.asyncCheck(check, 'Taken'))} validateOn="change" />);

    type('taken');
    await waitFor(() => expect(gates.has('taken')).toBe(true));
    await waitFor(() => expect(root()).toHaveAttribute('data-validating'));

    type('free');
    await waitFor(() => expect(gates.has('free')).toBe(true));
    expect(root()).toHaveAttribute('data-validating');

    // The newer run settles first (valid), then the superseded one lands with a failure: it must be discarded.
    await act(async () => {
      gates.get('free')?.resolve(true);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    await waitFor(() => expect(root()).not.toHaveAttribute('data-validating'));
    await act(async () => {
      gates.get('taken')?.resolve(false);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(root()).not.toHaveAttribute('data-invalid');
    expect(input().validationMessage).toBe('');
  });

  it('an asynchronous failure shows the message once it settles', async () => {
    render(
      <Harness
        validate={schemaValidator(library.asyncCheck(async () => false, 'Taken'))}
        validateOn="change"
      />,
    );
    type('taken');
    await waitFor(() => expect(root()).toHaveAttribute('data-invalid'));
    expect(screen.getByTestId('error')).toHaveTextContent('Taken');
    expect(root()).not.toHaveAttribute('data-validating');
  });

  it(
    library.sync
      ? 'a native submit through requestSubmit is cancelled by the synchronous schema'
      : 'a native submit is NOT held back by an asynchronous schema (that is what the Form is for)',
    async () => {
      render(<Harness validate={schemaValidator(library.email(MESSAGE))} validateOn="submit" />);
      const form = screen.getByTestId('form') as HTMLFormElement;
      let prevented: boolean | undefined;
      form.addEventListener('submit', (event) => {
        prevented = event.defaultPrevented;
        event.preventDefault(); // jsdom would otherwise report "not implemented: navigation"
      });
      type('not-an-email');
      act(() => form.requestSubmit());
      expect(prevented).toBe(library.sync);
      await waitFor(() => expect(root()).toHaveAttribute('data-invalid'));
    },
  );

  it('a native submit of a valid value is not cancelled', async () => {
    render(<Harness validate={schemaValidator(library.email(MESSAGE))} validateOn="submit" />);
    const form = screen.getByTestId('form') as HTMLFormElement;
    let prevented: boolean | undefined;
    form.addEventListener('submit', (event) => {
      prevented = event.defaultPrevented;
      event.preventDefault();
    });
    type('ada@example.com');
    act(() => form.requestSubmit());
    expect(prevented).toBe(false);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(root()).not.toHaveAttribute('data-invalid');
  });
});

describe('schemaValidator inside a Field', () => {
  it('a schema that throws fails open (the Field warns once and does not mark the field invalid)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const throwing: Schema = {
      '~standard': {
        version: 1,
        vendor: 'fake',
        validate: () => {
          throw new Error('schema bug');
        },
      },
    };
    render(<Harness validate={schemaValidator(throwing)} />);
    type('x');
    blur();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(root()).not.toHaveAttribute('data-invalid');
    expect(warn.mock.calls.some((call) => String(call[0]).includes('validator threw'))).toBe(true);
    warn.mockRestore();
  });
});
