import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { FieldValidator } from '../Field/Field';
import {
  composeValidators,
  schemaValidator,
  type SchemaValidatorContext,
  type StandardSchemaIssue,
  type StandardSchemaV1Like,
} from './validation';

/** Hand-made Standard Schema v1: no library involved. */
function fakeSchema(
  validate: (value: unknown) => unknown,
  props: Record<string, unknown> = {},
): StandardSchemaV1Like {
  return {
    '~standard': { version: 1, vendor: 'fake', validate, ...props },
  } as unknown as StandardSchemaV1Like;
}

const ok = (value: unknown = 'ok') => ({ value });
const fail = (...messages: string[]) => ({
  issues: messages.map((message): StandardSchemaIssue => ({ message })),
});

function context(signal: AbortSignal = new AbortController().signal): SchemaValidatorContext {
  return { signal };
}

const isThenable = (value: unknown) =>
  typeof value === 'object' && value !== null && typeof (value as { then?: unknown }).then === 'function';

afterEach(() => {
  vi.restoreAllMocks();
});

/** A fresh module graph, so the module-level `warnOnce` set starts empty. */
async function fresh() {
  vi.resetModules();
  return import('./validation');
}

describe('schemaValidator: results', () => {
  it('returns undefined for a synchronous success', () => {
    const validate = schemaValidator(fakeSchema(() => ok()));
    expect(validate('a', context())).toBeUndefined();
  });

  it('returns the first issue message for a synchronous failure with several issues', () => {
    const validate = schemaValidator(fakeSchema(() => fail('First', 'Second', 'Third')));
    expect(validate('a', context())).toBe('First');
  });

  it('a synchronous schema gives a synchronous result that is NOT thenable (this is what cancels a native submit)', () => {
    const success = schemaValidator(fakeSchema(() => ok()))('a', context());
    const failure = schemaValidator(fakeSchema(() => fail('No')))('a', context());
    expect(isThenable(success)).toBe(false);
    expect(isThenable(failure)).toBe(false);
    expect(failure).toBe('No');
  });

  it('is a plain function, never an async function', () => {
    const validate = schemaValidator(fakeSchema(() => ok()));
    expect(Object.prototype.toString.call(validate)).toBe('[object Function]');
    expect(validate.constructor.name).toBe('Function');
  });

  it('maps an asynchronous success and failure to a promise of the message', async () => {
    const success = schemaValidator(fakeSchema(async () => ok()))('a', context());
    const failure = schemaValidator(fakeSchema(async () => fail('Taken')))('a', context());
    expect(isThenable(success)).toBe(true);
    expect(isThenable(failure)).toBe(true);
    await expect(success).resolves.toBeUndefined();
    await expect(failure).resolves.toBe('Taken');
  });

  it('accepts a thenable that is not a native promise', async () => {
    const thenable = { then: (resolve: (value: unknown) => void) => resolve(fail('Late')) };
    const result = schemaValidator(fakeSchema(() => thenable))('a', context());
    await expect(result).resolves.toBe('Late');
  });

  it('does not catch a schema that throws', () => {
    const validate = schemaValidator(
      fakeSchema(() => {
        throw new Error('boom');
      }),
    );
    expect(() => validate('a', context())).toThrow('boom');
  });

  it('does not catch a schema that rejects', async () => {
    const validate = schemaValidator(fakeSchema(() => Promise.reject(new Error('nope'))));
    await expect(validate('a', context())).rejects.toThrow('nope');
  });

  it('discards the transformed output value', () => {
    const validate = schemaValidator(fakeSchema(() => ({ value: 42 })));
    expect(validate('a', context())).toBeUndefined();
  });

  it('returns an HTML-looking message verbatim as a string (it is never interpreted)', () => {
    const html = '<img src=x onerror=alert(1)> &amp; <b>bold</b>';
    const validate = schemaValidator(fakeSchema(() => fail(html)));
    expect(validate('a', context())).toBe(html);
  });

  it('works with a schema that is a function (some libraries build callable schemas)', () => {
    const callable = Object.assign(() => undefined, {
      '~standard': { version: 1, vendor: 'fn', validate: () => fail('Callable') },
    });
    const validate = schemaValidator(callable as unknown as StandardSchemaV1Like);
    expect(validate('a', context())).toBe('Callable');
  });

  it('calls validate as a method of the "~standard" object (a library may rely on this)', () => {
    const props = {
      version: 1,
      vendor: 'this',
      self: 'me',
      validate(this: { self: string }) {
        return this.self === 'me' ? ok() : fail('lost this');
      },
    };
    const validate = schemaValidator({ '~standard': props } as unknown as StandardSchemaV1Like);
    expect(validate('a', context())).toBeUndefined();
  });
});

describe('schemaValidator: issue paths are ignored at Field level', () => {
  const paths: Array<[string, unknown]> = [
    ['PropertyKeys', ['user', 'email']],
    ['{ key } segments', [{ key: 'user' }, { key: 'email' }]],
    ['numbers', ['items', 0, 'name']],
    ['symbols', [Symbol('s'), { key: Symbol('t') }]],
    ['an empty path', []],
    ['an undefined path', undefined],
    ['no path property', 'omit'],
  ];

  it.each(paths)('uses the message whatever the path (%s)', (_name, path) => {
    const issue = path === 'omit' ? { message: 'Msg' } : { message: 'Msg', path };
    const validate = schemaValidator(fakeSchema(() => ({ issues: [issue] })));
    expect(validate('a', context())).toBe('Msg');
  });

  it('passes the issues unchanged (paths included) to the message option', () => {
    const issues = [{ message: 'A', path: ['x', 1] }, { message: 'B' }];
    const seen: unknown[] = [];
    const validate = schemaValidator(fakeSchema(() => ({ issues })), {
      message: (given) => {
        seen.push(given);
        return 'custom';
      },
    });
    expect(validate('a', context())).toBe('custom');
    expect(seen).toEqual([issues]);
  });
});

describe('schemaValidator: options', () => {
  it('first issue wins by default; the message option overrides it', () => {
    const schema = fakeSchema(() => fail('One', 'Two'));
    expect(schemaValidator(schema)('a', context())).toBe('One');
    expect(
      schemaValidator(schema, { message: (issues) => issues.map((i) => i.message).join(' / ') })('a', context()),
    ).toBe('One / Two');
  });

  it('the message option is used for an asynchronous failure too', async () => {
    const validate = schemaValidator(fakeSchema(async () => fail('One', 'Two')), {
      message: (issues) => `${issues.length} problems`,
    });
    await expect(validate('a', context())).resolves.toBe('2 problems');
  });

  it('toInput is applied before validate; the default is identity', () => {
    const received: unknown[] = [];
    const schema = fakeSchema((value) => {
      received.push(value);
      return ok();
    });
    schemaValidator(schema)('42', context());
    schemaValidator(schema, { toInput: Number })('42', context());
    expect(received).toEqual(['42', 42]);
  });

  it('a throwing toInput or message option is not caught', () => {
    const throwingInput = schemaValidator(fakeSchema(() => ok()), {
      toInput: () => {
        throw new Error('input');
      },
    });
    expect(() => throwingInput('a', context())).toThrow('input');
    const throwingMessage = schemaValidator(fakeSchema(() => fail('x')), {
      message: () => {
        throw new Error('message');
      },
    });
    expect(() => throwingMessage('a', context())).toThrow('message');
  });
});

describe('schemaValidator: abort', () => {
  it('skips validate and returns undefined when the signal is already aborted', () => {
    const validate = vi.fn(() => fail('No'));
    const controller = new AbortController();
    controller.abort();
    const result = schemaValidator(fakeSchema(validate))('a', context(controller.signal));
    expect(result).toBeUndefined();
    expect(validate).not.toHaveBeenCalled();
  });

  it('does not run toInput either when already aborted', () => {
    const toInput = vi.fn((value: string) => value);
    const controller = new AbortController();
    controller.abort();
    schemaValidator(fakeSchema(() => ok()), { toInput })('a', context(controller.signal));
    expect(toInput).not.toHaveBeenCalled();
  });
});

describe('schemaValidator: misuse', () => {
  it.each([
    ['null', null],
    ['undefined', undefined],
    ['a string', 'schema'],
    ['a number', 1],
    ['an empty object', {}],
    ['a "~standard" without validate', { '~standard': { version: 1, vendor: 'x' } }],
    ['a "~standard" that is null', { '~standard': null }],
    ['a validate that is not callable', { '~standard': { version: 1, validate: 'no' } }],
  ])('throws an invariant when CALLED with %s', (_name, value) => {
    expect(() => schemaValidator(value as never)).toThrow(/\[panux-ui\] schemaValidator\(\) expects a Standard Schema/);
  });

  it('throws when schemaValidator() is called, not when the validator runs', () => {
    expect(() => schemaValidator({} as never)).toThrow();
  });

  it('accepts a version other than 1 when validate is callable, with a developer warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { schemaValidator: create } = await fresh();
    const validate = create(fakeSchema(() => fail('v2'), { version: 2 }) as never);
    expect(validate('a', context())).toBe('v2');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toMatch(/version 2/);
    create(fakeSchema(() => ok(), { version: 2 }) as never);
    expect(warn).toHaveBeenCalledTimes(1); // warnOnce
  });

  it('does not warn for version 1', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { schemaValidator: create } = await fresh();
    create(fakeSchema(() => ok()));
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('schemaValidator: an empty message', () => {
  it.each([
    ['an empty string', ''],
    ['whitespace', '  \n\t'],
  ])('fails open with one warning naming the message option (%s)', async (_name, text) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { schemaValidator: create } = await fresh();
    const validate = create(fakeSchema(() => fail(text)));
    expect(validate('a', context())).toBeUndefined();
    expect(validate('b', context())).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('`message` option');
  });

  it('fails open for a failure with no issues, and for a message option that returns nothing', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { schemaValidator: create } = await fresh();
    expect(create(fakeSchema(() => ({ issues: [] })))('a', context())).toBeUndefined();
    expect(
      create(fakeSchema(() => fail('x')), { message: () => undefined as unknown as string })('a', context()),
    ).toBeUndefined();
  });

  it('fails open for an asynchronous failure with an empty message', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { schemaValidator: create } = await fresh();
    await expect(create(fakeSchema(async () => fail('')))('a', context())).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('schemaValidator: wording and shape guards', () => {
  it('a non-string message warns that the message was "empty or not a string"', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { schemaValidator: create } = await fresh();
    const validate = create(fakeSchema(() => fail('x')), { message: () => 42 as unknown as string });
    expect(validate('a', context())).toBeUndefined();
    expect(String(warn.mock.calls[0]?.[0])).toContain('empty or not a string');
  });

  it.each([
    ['null', null],
    ['a string', 'Bad'],
    ['an object', { 0: { message: 'Bad' }, length: 1 }],
  ])('a result whose issues is %s fails open with one warning, never a message', async (_name, issues) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { schemaValidator: create } = await fresh();
    const validate = create(fakeSchema(() => ({ issues })));
    expect(validate('a', context())).toBeUndefined();
    expect(validate('b', context())).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('issues');
  });

  it('reads "~standard" exactly once when creating the validator, however often it validates', () => {
    let reads = 0;
    const target = {
      get '~standard'() {
        reads += 1;
        return { version: 1, vendor: 'count', validate: () => fail('Counted') };
      },
    };
    const validate = schemaValidator(target as unknown as StandardSchemaV1Like);
    validate('a', context());
    validate('b', context());
    expect(reads).toBe(1);
  });

  it('uses the object it validated, even when a later read would return a different one', () => {
    let reads = 0;
    const target = {
      get '~standard'() {
        reads += 1;
        return reads === 1
          ? { version: 1, vendor: 'first', validate: () => fail('First') }
          : { version: 1, vendor: 'second' };
      },
    };
    const validate = schemaValidator(target as unknown as StandardSchemaV1Like);
    expect(validate('a', context())).toBe('First');
  });
});

describe('composeValidators', () => {
  it('runs validators in order and stops at the first non-empty message', () => {
    const calls: string[] = [];
    const make = (name: string, result: string | null | undefined) => () => {
      calls.push(name);
      return result;
    };
    const validate = composeValidators<SchemaValidatorContext>(make('a', undefined), make('b', 'B failed'), make('c', 'C failed'));
    expect(validate('x', context())).toBe('B failed');
    expect(calls).toEqual(['a', 'b']);
  });

  it('returns undefined when every validator passes (null, undefined and the empty string are valid)', () => {
    const validate = composeValidators<SchemaValidatorContext>(
      () => undefined,
      () => null,
      () => '',
    );
    expect(validate('x', context())).toBeUndefined();
  });

  it('no validators: valid', () => {
    expect(composeValidators<SchemaValidatorContext>()('x', context())).toBeUndefined();
  });

  it('stays synchronous while every validator is synchronous', () => {
    const pass = composeValidators<SchemaValidatorContext>(() => undefined, () => undefined)('x', context());
    const failed = composeValidators<SchemaValidatorContext>(() => undefined, () => 'No')('x', context());
    expect(isThenable(pass)).toBe(false);
    expect(isThenable(failed)).toBe(false);
    expect(failed).toBe('No');
  });

  it('is a plain function, never an async function', () => {
    expect(composeValidators<SchemaValidatorContext>(() => undefined).constructor.name).toBe('Function');
  });

  it('continues asynchronously once a validator returns a thenable, and keeps the order', async () => {
    const calls: string[] = [];
    const validate = composeValidators<SchemaValidatorContext>(
      () => {
        calls.push('sync');
        return undefined;
      },
      async () => {
        calls.push('async');
        return undefined;
      },
      () => {
        calls.push('after');
        return 'Late failure';
      },
      () => {
        calls.push('never');
        return 'No';
      },
    );
    const result = validate('x', context());
    expect(isThenable(result)).toBe(true);
    expect(calls).toEqual(['sync', 'async']);
    await expect(result).resolves.toBe('Late failure');
    expect(calls).toEqual(['sync', 'async', 'after']);
  });

  it('an asynchronous message short-circuits the later validators', async () => {
    const later = vi.fn(() => 'later');
    const validate = composeValidators<SchemaValidatorContext>(async () => 'Taken', later);
    await expect(validate('x', context())).resolves.toBe('Taken');
    expect(later).not.toHaveBeenCalled();
  });

  it('passes the same value, the same context object and so the same signal to each validator', () => {
    const seen: Array<[string, SchemaValidatorContext]> = [];
    const record = (value: string, given: SchemaValidatorContext) => {
      seen.push([value, given]);
      return undefined;
    };
    const given = context();
    composeValidators<SchemaValidatorContext>(record, record, record)('value', given);
    expect(seen).toHaveLength(3);
    for (const [value, received] of seen) {
      expect(value).toBe('value');
      expect(received).toBe(given);
      expect(received.signal).toBe(given.signal);
    }
  });

  it('stops when the signal is already aborted, calling no validator', () => {
    const validator = vi.fn(() => 'No');
    const controller = new AbortController();
    controller.abort();
    expect(composeValidators<SchemaValidatorContext>(validator)('x', context(controller.signal))).toBeUndefined();
    expect(validator).not.toHaveBeenCalled();
  });

  it('stops when the signal aborts while an asynchronous validator is pending', async () => {
    const controller = new AbortController();
    const second = vi.fn(() => 'No');
    const validate = composeValidators<SchemaValidatorContext>(async () => {
      controller.abort();
      return undefined;
    }, second);
    await expect(validate('x', context(controller.signal))).resolves.toBeUndefined();
    expect(second).not.toHaveBeenCalled();
  });

  it('a throw propagates synchronously', () => {
    const second = vi.fn();
    const validate = composeValidators<SchemaValidatorContext>(() => {
      throw new Error('boom');
    }, second);
    expect(() => validate('x', context())).toThrow('boom');
    expect(second).not.toHaveBeenCalled();
  });

  it('a rejection propagates as a rejection', async () => {
    const validate = composeValidators<SchemaValidatorContext>(() => Promise.reject(new Error('nope')), () => 'No');
    await expect(validate('x', context())).rejects.toThrow('nope');
  });

  it('composes with schemaValidator', async () => {
    const validate = composeValidators<SchemaValidatorContext>(
      schemaValidator(fakeSchema((v) => (v === '' ? fail('Required') : ok()))),
      schemaValidator(fakeSchema(async (v) => (v === 'taken' ? fail('Taken') : ok()))),
    );
    expect(validate('', context())).toBe('Required');
    await expect(validate('taken', context())).resolves.toBe('Taken');
    await expect(validate('free', context())).resolves.toBeUndefined();
  });
});

describe('types', () => {
  it('the returned function is assignable to a Field validator', () => {
    const validator = schemaValidator(fakeSchema(() => ok()));
    expectTypeOf(validator).toMatchTypeOf<FieldValidator>();
    const assigned: FieldValidator = validator;
    expect(assigned).toBe(validator);
  });

  it('a composed validator of Field validators is assignable to a Field validator', () => {
    const own: FieldValidator = (value) => (value ? undefined : 'Required');
    const composed: FieldValidator = composeValidators(own, schemaValidator(fakeSchema(() => ok())));
    expect(typeof composed).toBe('function');
  });
});
