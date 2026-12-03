import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FieldValidator } from '../Field/Field';
import * as entry from './validation';
import * as barrel from '../index';
import {
  composeValidators,
  schemaValidator,
  type SchemaValidatorContext,
  type StandardSchemaIssue,
  type StandardSchemaV1Like,
} from './validation';

/** Hand-made Standard Schema v1: no library involved. */
function fakeSchema(validate: (value: unknown) => unknown): StandardSchemaV1Like {
  return {
    '~standard': { version: 1, vendor: 'fake', validate },
  } as unknown as StandardSchemaV1Like;
}

const ctx = (signal: AbortSignal = new AbortController().signal): SchemaValidatorContext => ({
  signal,
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function fresh() {
  vi.resetModules();
  return import('./validation');
}

describe('schemaValidator edge: result shapes', () => {
  it('a result with BOTH value and issues is a failure (the issues field existing means failed)', () => {
    const validate = schemaValidator(
      fakeSchema(() => ({ value: 'x', issues: [{ message: 'Bad' }] })),
    );
    expect(validate('a', ctx())).toBe('Bad');
  });

  it('an explicit `issues: undefined` next to a value is a success', () => {
    const validate = schemaValidator(fakeSchema(() => ({ value: 'x', issues: undefined })));
    expect(validate('a', ctx())).toBeUndefined();
  });

  it('an empty issues array fails open with one warning (documented behaviour), never a blank message', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { schemaValidator: create } = await fresh();
    const validate = create(fakeSchema(() => ({ issues: [] })));
    expect(validate('a', ctx())).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a number', 42],
    ['null', null],
    ['undefined', undefined],
    ['an object', { text: 'Bad' }],
    ['an array', ['Bad']],
  ])(
    'an issue whose message is %s fails open instead of returning a non-string',
    async (_name, message) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { schemaValidator: create } = await fresh();
      const validate = create(fakeSchema(() => ({ issues: [{ message }] })));
      expect(validate('a', ctx())).toBeUndefined();
    },
  );

  it('a `message` option returning a non-string fails open', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { schemaValidator: create } = await fresh();
    const validate = create(
      fakeSchema(() => ({ issues: [{ message: 'x' }] })),
      {
        message: () => 42 as unknown as string,
      },
    );
    expect(validate('a', ctx())).toBeUndefined();
  });

  it('a message with surrounding spaces is returned untrimmed (only an all-blank message is empty)', () => {
    const validate = schemaValidator(fakeSchema(() => ({ issues: [{ message: '  Bad  ' }] })));
    expect(validate('a', ctx())).toBe('  Bad  ');
  });

  it('the message option receives the ORIGINAL issues array (same reference), and a frozen array works', () => {
    const issues: ReadonlyArray<StandardSchemaIssue> = Object.freeze([
      Object.freeze({ message: 'A' }),
      Object.freeze({ message: 'B' }),
    ]);
    let seen: unknown;
    const validate = schemaValidator(
      fakeSchema(() => ({ issues })),
      {
        message: (given) => {
          seen = given;
          return given.map((issue) => issue.message).join(' + ');
        },
      },
    );
    expect(validate('a', ctx())).toBe('A + B');
    expect(seen).toBe(issues);
  });

  it('a real thenable that is not a Promise resolves to the message, and a rejecting thenable rejects', async () => {
    const thenable = {
      then: (resolve: (value: unknown) => void) => resolve({ issues: [{ message: 'Late' }] }),
    };
    await expect(schemaValidator(fakeSchema(() => thenable))('a', ctx())).resolves.toBe('Late');
    const rejecting = {
      then: (_ok: unknown, reject: (reason: unknown) => void) => reject(new Error('no')),
    };
    await expect(schemaValidator(fakeSchema(() => rejecting))('a', ctx())).rejects.toThrow('no');
  });
});

describe('schemaValidator edge: abort during an async validate', () => {
  it('the adapter does not throw and does not consult the signal after the call (the Field discards the late result)', async () => {
    let release!: (result: unknown) => void;
    const controller = new AbortController();
    const validate = schemaValidator(
      fakeSchema(() => new Promise((resolve) => (release = resolve))),
    );
    const pending = validate('a', ctx(controller.signal));
    controller.abort();
    release({ issues: [{ message: 'Too late' }] });
    // Resolves (never rejects); discarding is the Field's job, proven in validation.field.test.tsx.
    await expect(pending).resolves.toBe('Too late');
  });
});

describe('schemaValidator edge: toInput', () => {
  it.each([
    ['undefined', undefined],
    ['null', null],
    ['an object', { n: 1 }],
    ['NaN', Number.NaN],
    ['an empty string', ''],
  ])('passes a toInput result of %s to validate unchanged', (_name, converted) => {
    const validateSpy = vi.fn(() => ({ value: 1 }));
    const validate = schemaValidator(fakeSchema(validateSpy) as StandardSchemaV1Like<number>, {
      toInput: () => converted,
    });
    validate('raw', ctx());
    expect(validateSpy).toHaveBeenCalledTimes(1);
    const arg = (validateSpy.mock.calls[0] as unknown[])[0];
    expect(Object.is(arg, converted)).toBe(true);
  });

  it('toInput receives the original string, once per run', () => {
    const toInput = vi.fn((value: string) => Number(value));
    const validate = schemaValidator(
      fakeSchema(() => ({ value: 1 })) as StandardSchemaV1Like<number>,
      { toInput },
    );
    validate('12', ctx());
    expect(toInput).toHaveBeenCalledTimes(1);
    expect(toInput).toHaveBeenCalledWith('12');
  });
});

describe('schemaValidator edge: the schema object', () => {
  it('a frozen schema and a frozen "~standard" object work', () => {
    const schema = Object.freeze({
      '~standard': Object.freeze({
        version: 1,
        vendor: 'frozen',
        validate: () => ({ issues: [{ message: 'Frozen' }] }),
      }),
    }) as unknown as StandardSchemaV1Like;
    expect(schemaValidator(schema)('a', ctx())).toBe('Frozen');
  });

  it('a Proxy schema works', () => {
    const target = fakeSchema(() => ({ issues: [{ message: 'Proxy' }] }));
    const proxy = new Proxy(target, {});
    expect(schemaValidator(proxy)('a', ctx())).toBe('Proxy');
  });

  it('a "~standard" getter that throws makes schemaValidator() throw at creation, never later', () => {
    const schema = {
      get '~standard'(): never {
        throw new Error('getter boom');
      },
    } as unknown as StandardSchemaV1Like;
    expect(() => schemaValidator(schema)).toThrow('getter boom');
  });

  it('a class instance with an inherited "~standard" works (zod and valibot schemas are class instances)', () => {
    class Schema {
      readonly '~standard' = {
        version: 1,
        vendor: 'class',
        validate: () => ({ issues: [{ message: 'Class' }] }),
      };
    }
    class Child extends Schema {}
    expect(schemaValidator(new Child() as unknown as StandardSchemaV1Like)('a', ctx())).toBe(
      'Class',
    );
  });

  it('the Standard Schema docs example schema works as a hand-written conformant schema', () => {
    // Taken from the shape in https://standardschema.dev (a string schema).
    const stringSchema: StandardSchemaV1Like<string, string> = {
      '~standard': {
        version: 1,
        vendor: 'docs-example',
        validate(value: unknown) {
          return typeof value === 'string'
            ? { value }
            : { issues: [{ message: 'Expected string' }] };
        },
      },
    };
    const validate = schemaValidator(stringSchema);
    expect(validate('hello', ctx())).toBeUndefined();
    const withNumberInput = schemaValidator(stringSchema, { toInput: (value) => Number(value) });
    expect(withNumberInput('5', ctx())).toBe('Expected string');
  });

  it('one validator instance is reusable: runs are independent across calls, signals and fields', () => {
    const seen: unknown[] = [];
    const validate = schemaValidator(
      fakeSchema((value) => {
        seen.push(value);
        return value === 'bad' ? { issues: [{ message: 'Bad' }] } : { value };
      }),
    );
    const a = new AbortController();
    const b = new AbortController();
    expect(validate('bad', ctx(a.signal))).toBe('Bad');
    expect(validate('good', ctx(b.signal))).toBeUndefined();
    a.abort();
    expect(validate('bad', ctx(a.signal))).toBeUndefined(); // aborted: skipped
    expect(validate('bad', ctx(b.signal))).toBe('Bad'); // another signal is unaffected
    expect(seen).toEqual(['bad', 'good', 'bad']);
  });
});

describe('composeValidators edge', () => {
  it('zero validators is valid; one validator behaves like itself', () => {
    expect(composeValidators<SchemaValidatorContext>()('a', ctx())).toBeUndefined();
    expect(composeValidators<SchemaValidatorContext>(() => 'Only')('a', ctx())).toBe('Only');
    expect(composeValidators<SchemaValidatorContext>(() => undefined)('a', ctx())).toBeUndefined();
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['the empty string', ''],
    ['a number', 0],
    ['false', false],
    ['an object', {}],
  ])('a validator result of %s counts as valid and the next one runs', (_name, result) => {
    const next = vi.fn(() => 'Next');
    const composed = composeValidators<SchemaValidatorContext>((() => result) as never, next);
    expect(composed('a', ctx())).toBe('Next');
    expect(next).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['the empty string', ''],
    ['a number', 7],
  ])(
    'an ASYNC validator result of %s counts as valid and the next one runs',
    async (_name, result) => {
      const composed = composeValidators<SchemaValidatorContext>((async () => result) as never, () => 'Next');
      await expect(composed('a', ctx())).resolves.toBe('Next');
    },
  );

  it('a thenable that is not a Promise is awaited, and a late rejection after an async pass propagates', async () => {
    const thenable = {
      then: (resolve: (value: unknown) => void) => resolve(undefined),
    } as PromiseLike<undefined>;
    const composed = composeValidators<SchemaValidatorContext>(
      () => thenable,
      () => Promise.reject(new Error('second failed')),
    );
    await expect(composed('a', ctx())).rejects.toThrow('second failed');
  });

  it('a sync throw in a validator AFTER an async one becomes a rejection, not a sync throw', async () => {
    const composed = composeValidators<SchemaValidatorContext>(
      async () => undefined,
      () => {
        throw new Error('late throw');
      },
    );
    const result = composed('a', ctx());
    await expect(result).rejects.toThrow('late throw');
  });

  it('nested composeValidators keep order and short-circuit across levels', async () => {
    const calls: string[] = [];
    const v = (name: string, message?: string) => () => {
      calls.push(name);
      return message;
    };
    const inner = composeValidators<SchemaValidatorContext>(v('a'), v('b', 'B failed'), v('c'));
    const outer = composeValidators<SchemaValidatorContext>(v('first'), inner, v('last', 'never'));
    expect(outer('x', ctx())).toBe('B failed');
    expect(calls).toEqual(['first', 'a', 'b']);
    // And through an async layer.
    calls.length = 0;
    const asyncInner = composeValidators<SchemaValidatorContext>(async () => undefined, v('b2', 'B2'));
    const asyncOuter = composeValidators<SchemaValidatorContext>(v('first'), asyncInner, v('last', 'never'));
    await expect(asyncOuter('x', ctx())).resolves.toBe('B2');
    expect(calls).toEqual(['first', 'b2']);
  });

  it('passes the context through untouched: extras like validity and element reach every validator', () => {
    interface FieldLikeContext extends SchemaValidatorContext {
      readonly validity: { valid: boolean };
      readonly element: { id: string };
    }
    const context: FieldLikeContext = {
      signal: new AbortController().signal,
      validity: { valid: true },
      element: { id: 'email' },
    };
    const received: FieldLikeContext[] = [];
    const composed = composeValidators<FieldLikeContext>(
      (_value, c) => {
        received.push(c);
        return undefined;
      },
      (_value, c) => {
        received.push(c);
        return c.element.id === 'email' && c.validity.valid ? 'Seen extras' : undefined;
      },
    );
    expect(composed('a', context)).toBe('Seen extras');
    expect(received[0]).toBe(context);
    expect(received[1]).toBe(context);
  });

  it('stops, resolving to no message, when the signal aborts between two async validators', async () => {
    const controller = new AbortController();
    const second = vi.fn(() => 'Second');
    const composed = composeValidators<SchemaValidatorContext>(async () => {
      controller.abort();
      return undefined;
    }, second);
    await expect(composed('a', ctx(controller.signal))).resolves.toBeUndefined();
    expect(second).not.toHaveBeenCalled();
  });

  it('types: composes validators of differing context types by the narrowest context, and stays a FieldValidator', () => {
    const plain = (_value: string, _context: SchemaValidatorContext) => undefined;
    const withElement = (_value: string, context: SchemaValidatorContext & { element: unknown }) =>
      context.element ? undefined : 'No element';
    const composed = composeValidators<SchemaValidatorContext & { element: unknown }>(
      plain,
      withElement,
    );
    expect(typeof composed).toBe('function');
    const field: FieldValidator = composeValidators(
      plain,
      schemaValidator(fakeSchema(() => ({ value: 1 }))),
    );
    expect(typeof field).toBe('function');
  });
});

describe('the public surface', () => {
  it('the entry exports exactly the five functions, and the core barrel re-exports the same functions', () => {
    expect(Object.keys(entry).sort()).toEqual([
      'composeValidators',
      'formDataToObject',
      'issuesToErrors',
      'schemaFormValidator',
      'schemaValidator',
    ]);
    expect(barrel.schemaValidator).toBe(entry.schemaValidator);
    expect(barrel.composeValidators).toBe(entry.composeValidators);
    expect(barrel.schemaFormValidator).toBe(entry.schemaFormValidator);
    expect(barrel.issuesToErrors).toBe(entry.issuesToErrors);
    expect(barrel.formDataToObject).toBe(entry.formDataToObject);
  });
});
