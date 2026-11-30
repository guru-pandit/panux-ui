import * as v from 'valibot';
import * as yup from 'yup';
import { z } from 'zod';
import { describe, expect, expectTypeOf, it } from 'vitest';
import type { FieldValidator } from '../Field/Field';
import {
  composeValidators,
  schemaValidator,
  type SchemaValidator,
  type SchemaValidatorContext,
  type SchemaValidatorOptions,
  type StandardSchemaIssue,
  type StandardSchemaV1Like,
} from './validation';

// These checks run under `tsc --noEmit` (the package's `typecheck` script):
// `expectTypeOf` and `@ts-expect-error` are compile-time assertions, so the
// runtime body of each test only has to execute without throwing.

describe('schemaValidator types: real libraries are Standard Schemas', () => {
  it('accepts a string schema from zod, valibot and yup', () => {
    expect(schemaValidator(z.string())).toBeTypeOf('function');
    expect(schemaValidator(z.string().email())).toBeTypeOf('function');
    expect(schemaValidator(v.string())).toBeTypeOf('function');
    expect(schemaValidator(v.pipe(v.string(), v.email()))).toBeTypeOf('function');
    expect(schemaValidator(yup.string())).toBeTypeOf('function');
    expect(schemaValidator(yup.string().required().email())).toBeTypeOf('function');
  });

  it('each library schema is structurally a StandardSchemaV1Like', () => {
    expectTypeOf(z.string()).toMatchTypeOf<StandardSchemaV1Like>();
    expectTypeOf(v.string()).toMatchTypeOf<StandardSchemaV1Like>();
    expectTypeOf(yup.string()).toMatchTypeOf<StandardSchemaV1Like>();
    expect(true).toBe(true);
  });

  it('accepts a schema whose input is wider than string (the check is contravariant)', () => {
    expect(schemaValidator(z.string().optional())).toBeTypeOf('function');
    expect(schemaValidator(z.union([z.string(), z.number()]))).toBeTypeOf('function');
    expect(schemaValidator(v.optional(v.string()))).toBeTypeOf('function');
    expect(schemaValidator(z.unknown())).toBeTypeOf('function');
  });

  it('accepts a coercing schema, whose input type is unknown', () => {
    expect(schemaValidator(z.coerce.number())).toBeTypeOf('function');
    expect(schemaValidator(z.coerce.number().min(1))).toBeTypeOf('function');
  });

  it('rejects a schema that does not accept a string, unless toInput is given', () => {
    // @ts-expect-error z.number() takes a number: pass toInput to convert the string
    schemaValidator(z.number());
    // @ts-expect-error valibot number schema takes a number
    schemaValidator(v.number());
    // @ts-expect-error yup number schema takes a number
    schemaValidator(yup.number());
    // @ts-expect-error the message option alone does not make a number schema accept a string
    schemaValidator(z.number(), { message: () => 'x' });
    expect(true).toBe(true);
  });

  it('accepts a number schema when toInput converts the value', () => {
    expect(schemaValidator(z.number(), { toInput: Number })).toBeTypeOf('function');
    expect(schemaValidator(v.number(), { toInput: (value) => Number(value) })).toBeTypeOf('function');
    expect(schemaValidator(yup.number(), { toInput: Number, message: () => 'x' })).toBeTypeOf('function');
  });

  it('rejects values that are not Standard Schemas', () => {
    // @ts-expect-error a string is not a schema (it also throws at run time)
    expect(() => schemaValidator('email')).toThrow();
    // @ts-expect-error a plain object has no "~standard" (it also throws at run time)
    expect(() => schemaValidator({ parse: () => undefined })).toThrow();
  });

  it('rejects a toInput that does not take a string', () => {
    // @ts-expect-error toInput receives the control value, a string
    schemaValidator(z.number(), { toInput: (value: number) => value });
    expect(true).toBe(true);
  });
});

describe('schemaValidator types: the result', () => {
  it('is assignable to FieldValidator', () => {
    const validator = schemaValidator(z.string());
    expectTypeOf(validator).toMatchTypeOf<FieldValidator>();
    expectTypeOf(validator).toEqualTypeOf<SchemaValidator>();
    const field: FieldValidator = validator;
    expect(field).toBe(validator);
  });

  it('a composed validator stays assignable to FieldValidator, mixing schema and hand-written validators', () => {
    const own: FieldValidator = (value, { element }) => (value && element ? undefined : 'Required');
    const composed = composeValidators(own, schemaValidator(z.string()));
    expectTypeOf(composed).toMatchTypeOf<FieldValidator>();
    const field: FieldValidator = composed;
    expect(field).toBe(composed);
  });

  it('options expose toInput and message with their documented signatures', () => {
    expectTypeOf<SchemaValidatorOptions['toInput']>().toEqualTypeOf<
      ((value: string) => unknown) | undefined
    >();
    expectTypeOf<SchemaValidatorOptions['message']>().toEqualTypeOf<
      ((issues: readonly StandardSchemaIssue[]) => string) | undefined
    >();
    expect(true).toBe(true);
  });
});

describe('schemaValidator types: SchemaValidatorOptions can be passed for a string schema', () => {
  it('accepts an options value typed SchemaValidatorOptions, directly and through a wrapper', () => {
    const options: SchemaValidatorOptions = {};
    expect(schemaValidator(z.string(), options)).toBeTypeOf('function');
    function wrap(given?: SchemaValidatorOptions) {
      return schemaValidator(z.string().min(1), given);
    }
    expect(wrap()).toBeTypeOf('function');
    expect(wrap({ message: () => 'x' })).toBeTypeOf('function');
  });

  it('still rejects a number schema without toInput (also with the broad options type) and accepts a coercing one', () => {
    const options: SchemaValidatorOptions = {};
    // @ts-expect-error z.number() takes a number, and the broad options type does not guarantee toInput
    schemaValidator(z.number(), options);
    // @ts-expect-error z.number() takes a number
    schemaValidator(z.number());
    expect(schemaValidator(z.coerce.number())).toBeTypeOf('function');
    expect(schemaValidator(z.number(), { toInput: Number })).toBeTypeOf('function');
  });
});

describe('composeValidators types: the default context is the Field context', () => {
  it('an inline validator next to schemaValidator can destructure element and validity', () => {
    const composed = composeValidators(
      (value, { element, validity }) => (value && element.id && validity.valid ? undefined : 'No'),
      schemaValidator(z.string()),
    );
    expectTypeOf(composed).toMatchTypeOf<FieldValidator>();
    const field: FieldValidator = composed;
    expect(field).toBe(composed);
  });

  it('a FieldValidator-typed validator and schemaValidator mix, and the result is a FieldValidator', () => {
    const own: FieldValidator = (_value, { signal }) => (signal.aborted ? 'Aborted' : undefined);
    const field: FieldValidator = composeValidators(own, schemaValidator(v.string()));
    expect(field).toBeTypeOf('function');
  });

  it('a server-side compose with only a signal needs the explicit SchemaValidatorContext', () => {
    const composed = composeValidators<SchemaValidatorContext>(
      (_value, { signal }) => (signal.aborted ? 'Aborted' : undefined),
      schemaValidator(z.string()),
    );
    expect(composed('a', { signal: new AbortController().signal })).toBeUndefined();
    const defaulted = composeValidators(schemaValidator(z.string()));
    // @ts-expect-error the default context also needs validity and element
    defaulted('a', { signal: new AbortController().signal });
  });
});
