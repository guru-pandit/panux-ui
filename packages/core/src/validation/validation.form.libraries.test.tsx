import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as v from 'valibot';
import * as yup from 'yup';
import { z } from 'zod';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FieldControl, FieldError, FieldLabel, FieldRoot } from '../Field/Field';
import { FormRoot } from '../Form/Form';
import { politeRegion, removeAnnouncer, settle } from '../Form/formTestUtils';
import {
  formDataToObject,
  issuesToErrors,
  schemaFormValidator,
  type FormErrors,
  type FormValidator,
  type StandardSchemaV1Like,
} from './validation';

const EMAIL = 'Enter a valid email address';
const SHORT = 'Use at least 8 characters';
const NAME = 'Name is required';

interface Library {
  name: string;
  /** Whether `validate` returns synchronously for a synchronous schema (yup always returns a promise). */
  sync: boolean;
  signUp: () => StandardSchemaV1Like;
  items: () => StandardSchemaV1Like;
  rootRefine: () => StandardSchemaV1Like;
  pathRefine: () => StandardSchemaV1Like;
}

const libraries: Library[] = [
  {
    name: 'zod',
    sync: true,
    signUp: () =>
      z.object({
        email: z.string().email(EMAIL),
        password: z.string().min(8, SHORT),
      }),
    items: () => z.object({ items: z.array(z.object({ name: z.string().min(1, NAME) })) }),
    rootRefine: () =>
      z
        .object({ password: z.string(), confirm: z.string() })
        .refine((value) => value.password === value.confirm, { message: 'Passwords differ' }),
    pathRefine: () =>
      z
        .object({ password: z.string(), confirm: z.string() })
        .refine((value) => value.password === value.confirm, {
          message: 'Passwords differ',
          path: ['confirm'],
        }),
  },
  {
    name: 'valibot',
    sync: true,
    signUp: () =>
      v.object({
        email: v.pipe(v.string(), v.email(EMAIL)),
        password: v.pipe(v.string(), v.minLength(8, SHORT)),
      }),
    items: () =>
      v.object({ items: v.array(v.object({ name: v.pipe(v.string(), v.minLength(1, NAME)) })) }),
    rootRefine: () =>
      v.pipe(
        v.object({ password: v.string(), confirm: v.string() }),
        v.check((value) => value.password === value.confirm, 'Passwords differ'),
      ),
    pathRefine: () =>
      v.pipe(
        v.object({ password: v.string(), confirm: v.string() }),
        v.forward(
          v.partialCheck(
            [['password'], ['confirm']],
            (value) => value.password === value.confirm,
            'Passwords differ',
          ),
          ['confirm'],
        ),
      ),
  },
  {
    name: 'yup',
    sync: false,
    signUp: () =>
      yup.object({
        email: yup.string().email(EMAIL).required(EMAIL),
        password: yup.string().min(8, SHORT).required(SHORT),
      }),
    items: () =>
      yup.object({ items: yup.array(yup.object({ name: yup.string().required(NAME) })).required() }),
    rootRefine: () =>
      yup
        .object({ password: yup.string().required(), confirm: yup.string().required() })
        .test('match', 'Passwords differ', (value) => value.password === value.confirm),
    pathRefine: () =>
      yup.object({
        password: yup.string().required(),
        confirm: yup
          .string()
          .required()
          .test('match', 'Passwords differ', function (value) {
            return value === this.parent.password;
          }),
      }),
  },
];

const signal = () => new AbortController().signal;
const formOf = (entries: Array<[string, string]>) => {
  const data = new FormData();
  for (const [key, value] of entries) data.append(key, value);
  return data;
};
const isThenable = (value: unknown) =>
  typeof value === 'object' && value !== null && typeof (value as { then?: unknown }).then === 'function';

beforeEach(() => {
  removeAnnouncer();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe.each(libraries)('schemaFormValidator with $name', (library) => {
  it('returns the first message per field name for a failing form', async () => {
    const validate = schemaFormValidator(library.signUp());
    const result = validate(formOf([['email', 'nope'], ['password', 'short']]), { signal: signal() });
    expect(isThenable(result)).toBe(!library.sync);
    await expect(Promise.resolve(result)).resolves.toEqual({ email: EMAIL, password: SHORT });
  });

  it('returns undefined for valid data', async () => {
    const validate = schemaFormValidator(library.signUp());
    const result = validate(formOf([['email', 'a@b.co'], ['password', 'long enough']]), {
      signal: signal(),
    });
    await expect(Promise.resolve(result)).resolves.toBeUndefined();
  });

  it('reports only the invalid field', async () => {
    const validate = schemaFormValidator(library.signUp());
    const result = validate(formOf([['email', 'a@b.co'], ['password', 'x']]), { signal: signal() });
    await expect(Promise.resolve(result)).resolves.toEqual({ password: SHORT });
  });

  it('joins an array path with dots: items.0.name', async () => {
    const validate = schemaFormValidator(library.items(), {
      toInput: (data) => ({ items: data.getAll('name').map((name) => ({ name })) }),
    });
    const result = validate(formOf([['name', 'Ada'], ['name', '']]), { signal: signal() });
    await expect(Promise.resolve(result)).resolves.toEqual({ 'items.1.name': NAME });
  });

  it('an object-level check with no path becomes the root key ""', async () => {
    const validate = schemaFormValidator(library.rootRefine());
    const result = validate(formOf([['password', 'a'], ['confirm', 'b']]), { signal: signal() });
    await expect(Promise.resolve(result)).resolves.toEqual({ '': 'Passwords differ' });
  });

  it('a check given a path lands on that field', async () => {
    const validate = schemaFormValidator(library.pathRefine());
    const result = validate(formOf([['password', 'a'], ['confirm', 'b']]), { signal: signal() });
    await expect(Promise.resolve(result)).resolves.toEqual({ confirm: 'Passwords differ' });
  });

  it('works as a Server Action would: formDataToObject, the schema, then issuesToErrors', async () => {
    const schema = library.signUp();
    const result = await schema['~standard'].validate(
      formDataToObject(formOf([['email', 'nope'], ['password', 'short']])),
    );
    expect(result.issues).toBeDefined();
    const errors: FormErrors = issuesToErrors(result.issues ?? []);
    expect(errors).toEqual({ email: EMAIL, password: SHORT });
    expect(Object.getPrototypeOf(errors)).toBe(Object.prototype);
  });

  it('a `message` override sees only the issues of its field', async () => {
    const validate = schemaFormValidator(library.signUp(), {
      message: (issues) => `${issues.length} issue(s): ${issues[0]?.message}`,
    });
    const result = validate(formOf([['email', 'nope'], ['password', 'short']]), { signal: signal() });
    await expect(Promise.resolve(result)).resolves.toMatchObject({
      email: expect.stringContaining(EMAIL) as unknown,
    });
  });
});

function SignUp({
  validate,
  onAction,
}: {
  validate?: FormValidator;
  onAction: (formData: FormData) => void | FormErrors | PromiseLike<void | FormErrors>;
}) {
  return (
    <FormRoot
      data-testid="form"
      onAction={onAction}
      validate={validate}
      resetAfter={0}
      invalidLabel="Fix the errors"
    >
      <FieldRoot>
        <FieldLabel>Email</FieldLabel>
        <FieldError data-testid="error-email" />
        <FieldControl name="email" />
      </FieldRoot>
      <FieldRoot>
        <FieldLabel>Password</FieldLabel>
        <FieldError data-testid="error-password" />
        <FieldControl name="password" />
      </FieldRoot>
      <button type="submit">Create</button>
    </FormRoot>
  );
}

describe.each(libraries)('core Form with schemaFormValidator ($name)', (library) => {
  it('a schema error map reaches each Field.Error, focuses the first invalid field and announces once', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<SignUp validate={schemaFormValidator(library.signUp())} onAction={onAction} />);
    await user.type(screen.getByLabelText('Email'), 'nope');
    await user.type(screen.getByLabelText('Password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Create' }));
    await settle();
    expect(screen.getByTestId('error-email')).toHaveTextContent(EMAIL);
    expect(screen.getByTestId('error-password')).toHaveTextContent(SHORT);
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Email')).toHaveFocus();
    expect(onAction).not.toHaveBeenCalled();
    expect(screen.getByTestId('form')).toHaveAttribute('data-invalid');
    await waitFor(() => expect(politeRegion()?.textContent ?? '').toBe('Fix the errors'));
  });

  it('a message goes away when the user edits that field, and the next valid submit runs onAction once with a FormData', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<SignUp validate={schemaFormValidator(library.signUp())} onAction={onAction} />);
    await user.type(screen.getByLabelText('Email'), 'nope');
    await user.type(screen.getByLabelText('Password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Create' }));
    await settle();
    expect(screen.getByTestId('error-email')).toHaveTextContent(EMAIL);

    await user.clear(screen.getByLabelText('Email'));
    await user.type(screen.getByLabelText('Email'), 'ada@example.com');
    expect(screen.getByLabelText('Email')).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('error-password')).toHaveTextContent(SHORT);

    await user.clear(screen.getByLabelText('Password'));
    await user.type(screen.getByLabelText('Password'), 'long enough');
    await user.click(screen.getByRole('button', { name: 'Create' }));
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
    const args = onAction.mock.calls[0] as unknown[];
    expect(args).toHaveLength(1);
    expect((args[0] as FormData).get('email')).toBe('ada@example.com');
  });

  it('an object-level check with no path blocks the submit and nothing is submitted', async () => {
    const user = userEvent.setup();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onAction = vi.fn();
    render(
      <FormRoot onAction={onAction} validate={schemaFormValidator(library.rootRefine())} resetAfter={0} data-testid="form">
        <FieldRoot>
          <FieldLabel>Password</FieldLabel>
          <FieldError />
          <FieldControl name="password" />
        </FieldRoot>
        <FieldRoot>
          <FieldLabel>Confirm</FieldLabel>
          <FieldError />
          <FieldControl name="confirm" />
        </FieldRoot>
        <button type="submit">Create</button>
      </FormRoot>,
    );
    await user.type(screen.getByLabelText('Password'), 'a');
    await user.type(screen.getByLabelText('Confirm'), 'b');
    await user.click(screen.getByRole('button', { name: 'Create' }));
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(screen.getByTestId('form')).toHaveAttribute('data-invalid');
    // The warning is `warnOnce`, so only the first library to get here sees it: the text is asserted in its own test below.
    for (const [message] of warn.mock.calls) expect(String(message)).toContain('names no registered Field');
  });

  it('a check given a path shows on that Field and lets a fix through', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <FormRoot onAction={onAction} validate={schemaFormValidator(library.pathRefine())} resetAfter={0}>
        <FieldRoot>
          <FieldLabel>Password</FieldLabel>
          <FieldError />
          <FieldControl name="password" />
        </FieldRoot>
        <FieldRoot>
          <FieldLabel>Confirm</FieldLabel>
          <FieldError data-testid="error-confirm" />
          <FieldControl name="confirm" />
        </FieldRoot>
        <button type="submit">Create</button>
      </FormRoot>,
    );
    await user.type(screen.getByLabelText('Password'), 'a');
    await user.type(screen.getByLabelText('Confirm'), 'b');
    await user.click(screen.getByRole('button', { name: 'Create' }));
    await settle();
    expect(screen.getByTestId('error-confirm')).toHaveTextContent('Passwords differ');
    expect(screen.getByLabelText('Confirm')).toHaveFocus();
    await user.clear(screen.getByLabelText('Confirm'));
    await user.type(screen.getByLabelText('Confirm'), 'a');
    await user.click(screen.getByRole('button', { name: 'Create' }));
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('a Server Action style onAction can return issuesToErrors(...) and it reaches Field.Error', async () => {
    const user = userEvent.setup();
    const schema = library.signUp();
    const action = async (formData: FormData): Promise<FormErrors | void> => {
      const result = await schema['~standard'].validate(formDataToObject(formData));
      if (result.issues) return issuesToErrors(result.issues);
    };
    render(<SignUp onAction={action} />);
    await user.type(screen.getByLabelText('Email'), 'nope');
    await user.type(screen.getByLabelText('Password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Create' }));
    await settle(8);
    await waitFor(() => expect(screen.getByTestId('error-email')).toHaveTextContent(EMAIL));
    expect(screen.getByTestId('error-password')).toHaveTextContent(SHORT);
    expect(screen.getByLabelText('Email')).toHaveFocus();
    expect(screen.getByTestId('form')).toHaveAttribute('data-state', 'idle');
  });
});

describe('an unmapped schema issue', () => {
  it('warns once, names the root key and the refine fix, and announces invalidLabel', async () => {
    const user = userEvent.setup();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.resetModules();
    const { schemaFormValidator: make } = await import('./validation');
    const { FormRoot: Root } = await import('../Form/Form');
    const field = await import('../Field/Field');
    const schema = z
      .object({ password: z.string() })
      .refine(() => false, { message: 'Nope' });
    render(
      <Root onAction={() => {}} validate={make(schema)} resetAfter={0} invalidLabel="Fix the errors">
        <field.FieldRoot>
          <field.FieldLabel>Password</field.FieldLabel>
          <field.FieldError />
          <field.FieldControl name="password" />
        </field.FieldRoot>
        <button type="submit">Create</button>
      </Root>,
    );
    await user.click(screen.getByRole('button', { name: 'Create' }));
    await settle();
    await user.click(screen.getByRole('button', { name: 'Create' }));
    await settle();
    const texts = warn.mock.calls.map(([message]) => String(message)).filter((text) => text.includes('names no registered Field'));
    expect(texts).toHaveLength(1);
    expect(texts[0]).toContain('(""');
    expect(texts[0]).toContain("refine(..., { path: ['fieldName'] })");
    await waitFor(() => expect(politeRegion()?.textContent ?? '').toBe('Fix the errors'));
  });
});

describe('the Form passes a snapshot copy to the validator (the schema cannot disturb the next step)', () => {
  it('a validator that mutates its FormData does not change what onAction receives', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <SignUp
        validate={(data) => {
          data.set('email', 'changed');
          return undefined;
        }}
        onAction={onAction}
      />,
    );
    await user.type(screen.getByLabelText('Email'), 'ada@example.com');
    await user.click(screen.getByRole('button', { name: 'Create' }));
    await act(async () => {
      await Promise.resolve();
    });
    await settle();
    expect((onAction.mock.calls[0]?.[0] as FormData).get('email')).toBe('ada@example.com');
  });
});
