import * as v from 'valibot';
import * as yup from 'yup';
import { z } from 'zod';
import { describe, expect, expectTypeOf, it } from 'vitest';
import type { FormOnActionProps } from '../Form/Form';
import {
  formDataToObject,
  issuesToErrors,
  schemaFormValidator,
  type FormDataObject,
  type FormDataToObjectOptions,
  type FormErrors,
  type FormValidator,
  type IssuesToErrorsOptions,
  type SchemaFormValidator,
  type SchemaFormValidatorOptions,
  type StandardSchemaIssue,
  type StandardSchemaV1Like,
} from './validation';

// Compile-time checks (run by `tsc --noEmit`); the runtime bodies only have to execute.

describe('form helper types', () => {
  it('schemaFormValidator accepts an object schema from zod, valibot and yup', () => {
    expect(schemaFormValidator(z.object({ a: z.string() }))).toBeTypeOf('function');
    expect(schemaFormValidator(v.object({ a: v.string() }))).toBeTypeOf('function');
    expect(schemaFormValidator(yup.object({ a: yup.string() }))).toBeTypeOf('function');
  });

  it('accepts a schema of any input type (the data is built from the form, not a string)', () => {
    expect(schemaFormValidator(z.object({ age: z.coerce.number() }))).toBeTypeOf('function');
    expect(schemaFormValidator(z.number(), { toInput: (data) => Number(data.get('n')) })).toBeTypeOf('function');
  });

  it('rejects a non-schema at compile time', () => {
    // @ts-expect-error a plain object is not a Standard Schema
    expect(() => schemaFormValidator({ a: 1 })).toThrow();
  });

  it('the returned function is assignable to a Form `validate` (FormValidator) and to core Form onAction props', () => {
    const validate = schemaFormValidator(z.object({ a: z.string() }));
    expectTypeOf(validate).toMatchTypeOf<FormValidator>();
    expectTypeOf(validate).toEqualTypeOf<SchemaFormValidator>();
    const props: FormOnActionProps = { onAction: () => {}, validate };
    expect(props.validate).toBe(validate);
  });

  it('the returned function can be called with only a signal (a server needs no Field context)', () => {
    expectTypeOf<Parameters<SchemaFormValidator>[1]>().toEqualTypeOf<{ readonly signal: AbortSignal }>();
    expect(true).toBe(true);
  });

  it('its result is FormErrors, undefined or a promise of them', () => {
    expectTypeOf<ReturnType<SchemaFormValidator>>().toEqualTypeOf<
      FormErrors | undefined | PromiseLike<FormErrors | undefined>
    >();
    expect(true).toBe(true);
  });

  it('issuesToErrors takes the issues array of a Standard Schema result and returns a string map', () => {
    expectTypeOf(issuesToErrors).parameter(0).toEqualTypeOf<ReadonlyArray<StandardSchemaIssue>>();
    expectTypeOf(issuesToErrors).returns.toEqualTypeOf<Record<string, string>>();
    const errors: FormErrors = issuesToErrors([{ message: 'x', path: ['a'] }]);
    expect(errors).toEqual({ a: 'x' });
  });

  it('a library result `issues` is accepted without a cast', async () => {
    const result = await z.object({ a: z.string() })['~standard'].validate({});
    if (result.issues) expect(issuesToErrors(result.issues)).toBeTypeOf('object');
    const fromValibot = await v.object({ a: v.string() })['~standard'].validate({});
    if (fromValibot.issues) expect(issuesToErrors(fromValibot.issues)).toBeTypeOf('object');
    const fromYup = await yup.object({ a: yup.string().required() })['~standard'].validate({});
    if (fromYup.issues) expect(issuesToErrors(fromYup.issues)).toBeTypeOf('object');
  });

  it('options: pathToName gets a PropertyKey array; message gets the issues of one name', () => {
    expectTypeOf<NonNullable<IssuesToErrorsOptions['pathToName']>>().toEqualTypeOf<
      (path: ReadonlyArray<PropertyKey>) => string | undefined
    >();
    expectTypeOf<NonNullable<IssuesToErrorsOptions['message']>>().toEqualTypeOf<
      (issues: readonly StandardSchemaIssue[]) => string
    >();
    expectTypeOf<SchemaFormValidatorOptions>().toMatchTypeOf<IssuesToErrorsOptions>();
    expectTypeOf<NonNullable<SchemaFormValidatorOptions['toInput']>>().toEqualTypeOf<
      (formData: FormData) => unknown
    >();
    expect(true).toBe(true);
  });

  it('formDataToObject returns a record of entries or arrays and takes `arrays`', () => {
    expectTypeOf(formDataToObject).returns.toEqualTypeOf<FormDataObject>();
    expectTypeOf<FormDataObject[string]>().toEqualTypeOf<FormDataEntryValue | FormDataEntryValue[]>();
    expectTypeOf<FormDataToObjectOptions>().toEqualTypeOf<{ arrays?: readonly string[] | undefined }>();
    expect(formDataToObject(new FormData(), { arrays: ['a'] })).toBeTypeOf('object');
  });

  it('a library schema is a StandardSchemaV1Like for the form helper too', () => {
    expectTypeOf(z.object({ a: z.string() })).toMatchTypeOf<StandardSchemaV1Like>();
    expectTypeOf(v.object({ a: v.string() })).toMatchTypeOf<StandardSchemaV1Like>();
    expectTypeOf(yup.object({ a: yup.string() })).toMatchTypeOf<StandardSchemaV1Like>();
    expect(true).toBe(true);
  });
});
