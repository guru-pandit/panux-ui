import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  formDataToObject,
  issuesToErrors,
  schemaFormValidator,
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

const issue = (message: string, path?: StandardSchemaIssue['path']): StandardSchemaIssue =>
  path === undefined ? { message } : { message, path };
const fail = (...issues: StandardSchemaIssue[]) => ({ issues });
const signal = () => new AbortController().signal;
const isThenable = (value: unknown) =>
  typeof value === 'object' && value !== null && typeof (value as { then?: unknown }).then === 'function';

function formOf(entries: Array<[string, string | File]>): FormData {
  const data = new FormData();
  for (const [key, value] of entries) data.append(key, value);
  return data;
}

afterEach(() => {
  vi.restoreAllMocks();
});

/** A fresh module graph, so the module-level `warnOnce` set starts empty. */
async function fresh() {
  vi.resetModules();
  return import('./validation');
}

describe('formDataToObject', () => {
  it('gives a value per name and keeps empty strings', () => {
    const result = formDataToObject(formOf([['name', 'Ada'], ['note', '']]));
    expect({ ...result }).toEqual({ name: 'Ada', note: '' });
  });

  it('turns a repeated name into an array in document order, however many times it repeats', () => {
    const result = formDataToObject(formOf([['tag', 'a'], ['x', '1'], ['tag', 'b'], ['tag', 'c']]));
    expect(result.tag).toEqual(['a', 'b', 'c']);
    expect(result.x).toBe('1');
  });

  it('a name the form does not hold stays absent', () => {
    const result = formDataToObject(formOf([['a', '1']]), { arrays: ['missing'] });
    expect('missing' in result).toBe(false);
    expect(Object.keys(result)).toEqual(['a']);
  });

  it('`arrays` forces an array for a single value and leaves other names alone', () => {
    const result = formDataToObject(formOf([['tag', 'a'], ['name', 'Ada']]), { arrays: ['tag'] });
    expect(result.tag).toEqual(['a']);
    expect(result.name).toBe('Ada');
  });

  it('`arrays` does not double-wrap a name that repeats', () => {
    const result = formDataToObject(formOf([['tag', 'a'], ['tag', 'b']]), { arrays: ['tag'] });
    expect(result.tag).toEqual(['a', 'b']);
  });

  it('keeps a File value as the File itself (single and repeated)', () => {
    const one = new File(['x'], 'one.txt');
    const two = new File(['y'], 'two.txt');
    const single = formDataToObject(formOf([['doc', one]]));
    expect(single.doc).toBeInstanceOf(File);
    expect((single.doc as File).name).toBe('one.txt');
    const both = formDataToObject(formOf([['doc', one], ['doc', two]]));
    expect((both.doc as File[]).map((file) => file.name)).toEqual(['one.txt', 'two.txt']);
  });

  it('does not split dotted names into nested objects', () => {
    const result = formDataToObject(formOf([['address.city', 'Oslo']]));
    expect(result['address.city']).toBe('Oslo');
    expect('address' in result).toBe(false);
  });

  it('returns a null-prototype object', () => {
    expect(Object.getPrototypeOf(formDataToObject(new FormData()))).toBeNull();
  });

  it.each(['__proto__', 'constructor', 'prototype', 'toString', 'hasOwnProperty'])(
    'writes the name "%s" as an ordinary own key and pollutes nothing',
    (name) => {
      const result = formDataToObject(formOf([[name, 'v1'], [name, 'v2']]));
      expect(Object.getPrototypeOf(result)).toBeNull();
      expect(Object.keys(result)).toEqual([name]);
      expect(Object.getOwnPropertyDescriptor(result, name)?.value).toEqual(['v1', 'v2']);
      expect(({} as Record<string, unknown>)[name]).not.toEqual(['v1', 'v2']);
      expect(Object.prototype.hasOwnProperty.call(Object.prototype, 'v1')).toBe(false);
    },
  );

  it('an empty FormData gives an empty object', () => {
    expect(Object.keys(formDataToObject(new FormData()))).toEqual([]);
  });

  it('is a snapshot: a later change of the FormData does not change the result', () => {
    const data = formOf([['a', '1']]);
    const result = formDataToObject(data);
    data.append('a', '2');
    expect(result.a).toBe('1');
  });
});

describe('issuesToErrors: names from paths', () => {
  it('uses the first segment as the name of a flat path', () => {
    expect(issuesToErrors([issue('Bad', ['email'])])).toEqual({ email: 'Bad' });
  });

  it('joins nested segments with a dot and writes numbers as digits', () => {
    expect(issuesToErrors([issue('Bad', ['items', 0, 'name'])])).toEqual({ 'items.0.name': 'Bad' });
  });

  it('normalises { key } segments', () => {
    expect(issuesToErrors([issue('Bad', [{ key: 'a' }, { key: 1 }, 'c'])])).toEqual({ 'a.1.c': 'Bad' });
  });

  it.each([
    ['no path', undefined],
    ['an empty path', []],
    ['a symbol segment', ['a', Symbol('s')]],
    ['a { key } symbol segment', [{ key: Symbol('s') }]],
    ['an empty-string segment', ['a', '']],
  ] as const)('an issue with %s gets the root key ""', (_label, path) => {
    expect(issuesToErrors([issue('Root', path as StandardSchemaIssue['path'])])).toEqual({ '': 'Root' });
  });

  it('keeps the FIRST issue of a name by default', () => {
    expect(
      issuesToErrors([issue('First', ['a']), issue('Other', ['b']), issue('Second', ['a'])]),
    ).toEqual({ a: 'First', b: 'Other' });
  });

  it('an empty list gives an empty plain object', () => {
    const errors = issuesToErrors([]);
    expect(errors).toEqual({});
    expect(Object.getPrototypeOf(errors)).toBe(Object.prototype);
  });

  it('the result is a plain object (a Server Action can return it) with own keys, even for "__proto__"', () => {
    const errors = issuesToErrors([issue('Bad', ['__proto__']), issue('Ctor', ['constructor'])]);
    expect(Object.getPrototypeOf(errors)).toBe(Object.prototype);
    expect(Object.keys(errors).sort()).toEqual(['__proto__', 'constructor']);
    expect(Object.getOwnPropertyDescriptor(errors, '__proto__')?.value).toBe('Bad');
    expect(JSON.parse(JSON.stringify(errors))).toEqual(JSON.parse('{"__proto__":"Bad","constructor":"Ctor"}'));
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('a `pathToName` override replaces the default, receives the normalised path, and is called for a path-less issue', () => {
    const seen: unknown[] = [];
    const errors = issuesToErrors([issue('A', [{ key: 'x' }, 2]), issue('B')], {
      pathToName: (path) => {
        seen.push(path);
        return path.length === 0 ? 'form' : path.join('_');
      },
    });
    expect(seen).toEqual([['x', 2], []]);
    expect(errors).toEqual({ x_2: 'A', form: 'B' });
  });

  it.each([undefined, '', 5 as unknown as string])(
    'a `pathToName` result of %s means no field (the root key)',
    (named) => {
      expect(issuesToErrors([issue('Bad', ['a'])], { pathToName: () => named })).toEqual({ '': 'Bad' });
    },
  );

  it('a `pathToName` that throws is not caught', () => {
    expect(() =>
      issuesToErrors([issue('Bad', ['a'])], {
        pathToName: () => {
          throw new Error('boom');
        },
      }),
    ).toThrow('boom');
  });
});

describe('issuesToErrors: messages', () => {
  it('the `message` option gets only the issues of its name, in order', () => {
    const calls: Array<readonly string[]> = [];
    const errors = issuesToErrors(
      [issue('a1', ['a']), issue('b1', ['b']), issue('a2', ['a'])],
      {
        message: (issues) => {
          calls.push(issues.map((entry) => entry.message));
          return issues.map((entry) => entry.message).join(' + ');
        },
      },
    );
    expect(calls).toEqual([['a1', 'a2'], ['b1']]);
    expect(errors).toEqual({ a: 'a1 + a2', b: 'b1' });
  });

  it('calls the `message` option once per name, not once per issue', () => {
    const message = vi.fn(() => 'x');
    issuesToErrors([issue('one', ['a']), issue('two', ['a'])], { message });
    expect(message).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['empty', ''],
    ['whitespace only', '   '],
    ['not a string', 7 as unknown as string],
    ['undefined', undefined as unknown as string],
  ])('a %s message leaves only that field out, with one warning naming the `message` option', async (_label, text) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { issuesToErrors: run } = await fresh();
    const errors = run([issue(text, ['a']), issue('Fine', ['b']), issue(text, ['c'])]);
    expect(errors).toEqual({ b: 'Fine' });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('`message` option');
  });

  it('a `message` option result that is empty is left out too', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(issuesToErrors([issue('x', ['a'])], { message: () => '' })).toEqual({});
  });

  it('a message is returned as text, never interpreted', () => {
    expect(issuesToErrors([issue('<img src=x onerror=alert(1)>', ['a'])])).toEqual({
      a: '<img src=x onerror=alert(1)>',
    });
  });

  it('given something that is not an array it returns no errors and warns once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { issuesToErrors: run } = await fresh();
    expect(run(undefined as unknown as StandardSchemaIssue[])).toEqual({});
    expect(run({ message: 'x' } as unknown as StandardSchemaIssue[])).toEqual({});
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('a `message` option that throws is not caught', () => {
    expect(() =>
      issuesToErrors([issue('x', ['a'])], {
        message: () => {
          throw new Error('nope');
        },
      }),
    ).toThrow('nope');
  });
});

describe('schemaFormValidator', () => {
  it('returns undefined when the schema accepts the data', () => {
    const validate = schemaFormValidator(fakeSchema(() => ({ value: {} })));
    expect(validate(new FormData(), { signal: signal() })).toBeUndefined();
  });

  it('returns the messages by name for a failure', () => {
    const validate = schemaFormValidator(
      fakeSchema(() => fail(issue('Need email', ['email']), issue('Too short', ['password']))),
    );
    expect(validate(new FormData(), { signal: signal() })).toEqual({
      email: 'Need email',
      password: 'Too short',
    });
  });

  it('a synchronous schema gives a synchronous result that is NOT thenable', () => {
    const ok = schemaFormValidator(fakeSchema(() => ({ value: 1 })))(new FormData(), { signal: signal() });
    const bad = schemaFormValidator(fakeSchema(() => fail(issue('No', ['a']))))(new FormData(), {
      signal: signal(),
    });
    expect(isThenable(ok)).toBe(false);
    expect(isThenable(bad)).toBe(false);
  });

  it('an asynchronous schema gives a promise of the same result', async () => {
    const bad = schemaFormValidator(fakeSchema(async () => fail(issue('No', ['a']))))(new FormData(), {
      signal: signal(),
    });
    expect(isThenable(bad)).toBe(true);
    await expect(bad).resolves.toEqual({ a: 'No' });
    const ok = schemaFormValidator(fakeSchema(async () => ({ value: 1 })))(new FormData(), {
      signal: signal(),
    });
    await expect(ok).resolves.toBeUndefined();
  });

  it('validates formDataToObject(formData) by default', () => {
    const validate = vi.fn((value: unknown) => ({ value }));
    schemaFormValidator(fakeSchema(validate))(
      formOf([['a', '1'], ['tag', 'x'], ['tag', 'y']]),
      { signal: signal() },
    );
    const input = validate.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(Object.getPrototypeOf(input)).toBeNull();
    expect({ ...input }).toEqual({ a: '1', tag: ['x', 'y'] });
  });

  it('`toInput` replaces the conversion', () => {
    const validate = vi.fn((value: unknown) => ({ value }));
    const data = formOf([['age', '41']]);
    schemaFormValidator(fakeSchema(validate), {
      toInput: (formData) => ({ age: Number(formData.get('age')) }),
    })(data, { signal: signal() });
    expect(validate).toHaveBeenCalledWith({ age: 41 });
  });

  it('passes `pathToName` and `message` to issuesToErrors', () => {
    const validate = schemaFormValidator(
      fakeSchema(() => fail(issue('one', ['a', 'b']), issue('two', ['a', 'b']))),
      { pathToName: (path) => path.join('-'), message: (issues) => `${issues.length} problems` },
    );
    expect(validate(new FormData(), { signal: signal() })).toEqual({ 'a-b': '2 problems' });
  });

  it('keeps the root key "" for an issue with no field', () => {
    const validate = schemaFormValidator(fakeSchema(() => fail(issue('Passwords differ'))));
    expect(validate(new FormData(), { signal: signal() })).toEqual({ '': 'Passwords differ' });
  });

  it('does not call the schema when the signal is already aborted', () => {
    const validate = vi.fn(() => ({ value: 1 }));
    const controller = new AbortController();
    controller.abort();
    expect(
      schemaFormValidator(fakeSchema(validate))(new FormData(), { signal: controller.signal }),
    ).toBeUndefined();
    expect(validate).not.toHaveBeenCalled();
  });

  it('does not catch a throw, a rejection or a throwing toInput', async () => {
    const data = new FormData();
    expect(() =>
      schemaFormValidator(
        fakeSchema(() => {
          throw new Error('sync');
        }),
      )(data, { signal: signal() }),
    ).toThrow('sync');
    await expect(
      schemaFormValidator(fakeSchema(() => Promise.reject(new Error('async'))))(data, { signal: signal() }),
    ).rejects.toThrow('async');
    expect(() =>
      schemaFormValidator(fakeSchema(() => ({ value: 1 })), {
        toInput: () => {
          throw new Error('input');
        },
      })(data, { signal: signal() }),
    ).toThrow('input');
  });

  it('every failure whose messages are empty is treated as valid, with one warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { schemaFormValidator: make } = await fresh();
    const validate = make(fakeSchema(() => fail(issue('', ['a']), issue('  ', ['b']))));
    expect(validate(new FormData(), { signal: signal() })).toBeUndefined();
    expect(validate(new FormData(), { signal: signal() })).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['null', null],
    ['an object', { message: 'x' }],
    ['a string', 'x'],
  ])('a result whose issues is %s fails open with one warning', async (_label, issues) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { schemaFormValidator: make } = await fresh();
    const validate = make(fakeSchema(() => ({ issues })));
    expect(validate(new FormData(), { signal: signal() })).toBeUndefined();
    expect(validate(new FormData(), { signal: signal() })).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('neither undefined nor an array');
  });

  it('an empty issues array is valid', () => {
    expect(
      schemaFormValidator(fakeSchema(() => ({ issues: [] })))(new FormData(), { signal: signal() }),
    ).toBeUndefined();
  });

  it('throws when it is created with something that is not a Standard Schema, naming itself', () => {
    expect(() => schemaFormValidator({} as unknown as StandardSchemaV1Like)).toThrow(
      /schemaFormValidator\(\) expects a Standard Schema/,
    );
    expect(() => schemaFormValidator(null as unknown as StandardSchemaV1Like)).toThrow(/Standard Schema/);
    expect(() =>
      schemaFormValidator({ '~standard': {} } as unknown as StandardSchemaV1Like),
    ).toThrow(/Standard Schema/);
  });

  it('reads "~standard" exactly once, at creation', () => {
    let reads = 0;
    const schema = {
      get '~standard'() {
        reads += 1;
        return { version: 1, vendor: 'fake', validate: () => ({ value: 1 }) };
      },
    } as unknown as StandardSchemaV1Like;
    const validate = schemaFormValidator(schema);
    validate(new FormData(), { signal: signal() });
    validate(new FormData(), { signal: signal() });
    expect(reads).toBe(1);
  });

  it('warns once for a version other than 1 and names itself', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { schemaFormValidator: make } = await fresh();
    make(fakeSchema(() => ({ value: 1 }), { version: 2 }));
    make(fakeSchema(() => ({ value: 1 }), { version: 2 }));
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toMatch(/schemaFormValidator\(\) was given a schema with Standard Schema version 2/);
  });

  it('the warning of schemaValidator keeps its own text and key (the shared helper is not leaking the caller)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { schemaValidator, schemaFormValidator: make } = await fresh();
    schemaValidator(fakeSchema(() => ({ value: 1 }), { version: 2 }));
    make(fakeSchema(() => ({ value: 1 }), { version: 2 }));
    expect(warn).toHaveBeenCalledTimes(2);
    expect(String(warn.mock.calls[0]?.[0])).toContain('schemaValidator() was given');
    expect(String(warn.mock.calls[1]?.[0])).toContain('schemaFormValidator() was given');
  });

  it('never calls the schema at creation', () => {
    const validate = vi.fn(() => ({ value: 1 }));
    schemaFormValidator(fakeSchema(validate));
    expect(validate).not.toHaveBeenCalled();
  });

  it('a second argument with only a signal is enough (a Server Action has no Field context)', () => {
    const validate = schemaFormValidator(fakeSchema(() => fail(issue('No', ['a']))));
    expect(validate(new FormData(), { signal: new AbortController().signal })).toEqual({ a: 'No' });
  });
});

describe('issuesToErrors: path segments that are not a string, number or symbol', () => {
  it.each([
    ['a key-less object segment', [{}]],
    ['a null segment', [null]],
    ['a boolean segment', [true]],
    ['an undefined segment', [undefined]],
    ['a segment whose key is an object', [{ key: {} }]],
    ['a later bad segment', ['items', 0, null]],
  ])('%s makes the issue unmapped (key "")', (_label, path) => {
    const errors = issuesToErrors([issue('Bad', path as StandardSchemaIssue['path'])]);
    expect(errors).toEqual({ '': 'Bad' });
  });

  it('passes the bad segment to a custom pathToName as the empty string, so it cannot throw there', () => {
    const seen: unknown[] = [];
    issuesToErrors([issue('Bad', [null, { key: 'x' }] as StandardSchemaIssue['path'])], {
      pathToName: (path) => {
        seen.push(...path);
        return 'f';
      },
    });
    expect(seen).toEqual(['', 'x']);
  });

  it('keeps number, string and { key } segments, and two paths that join alike share the first message', () => {
    expect(
      issuesToErrors([
        issue('First', ['a.b']),
        issue('Second', ['a', 'b']),
        issue('Third', [{ key: 'items' }, 0]),
      ]),
    ).toEqual({ 'a.b': 'First', 'items.0': 'Third' });
  });
});
