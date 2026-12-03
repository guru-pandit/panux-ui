import * as core from '@panux-ui/core/validation';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as barrel from '../index';
import * as subpath from './Validation';

describe('@panux-ui/react/validation', () => {
  it('re-exports exactly the five validation functions (values)', () => {
    expect(Object.keys(subpath).sort()).toEqual([
      'composeValidators',
      'formDataToObject',
      'issuesToErrors',
      'schemaFormValidator',
      'schemaValidator',
    ]);
  });

  it('is the SAME function as the core entry, not a copy', () => {
    expect(subpath.schemaValidator).toBe(core.schemaValidator);
    expect(subpath.composeValidators).toBe(core.composeValidators);
    expect(subpath.schemaFormValidator).toBe(core.schemaFormValidator);
    expect(subpath.issuesToErrors).toBe(core.issuesToErrors);
    expect(subpath.formDataToObject).toBe(core.formDataToObject);
  });

  it('the barrel re-exports the same functions as the subpath and core', () => {
    expect(barrel.schemaValidator).toBe(core.schemaValidator);
    expect(barrel.composeValidators).toBe(core.composeValidators);
    expect(barrel.schemaFormValidator).toBe(core.schemaFormValidator);
    expect(barrel.issuesToErrors).toBe(core.issuesToErrors);
    expect(barrel.formDataToObject).toBe(core.formDataToObject);
  });

  it('works through the react entry: a synchronous schema gives a synchronous message', () => {
    const schema = {
      '~standard': {
        version: 1 as const,
        vendor: 'fake',
        validate: (value: unknown) =>
          value === '' ? { issues: [{ message: 'Required' }] } : { value },
      },
    };
    const validate = barrel.schemaValidator(schema);
    const signal = new AbortController().signal;
    expect(validate('', { signal })).toBe('Required');
    expect(validate('x', { signal })).toBeUndefined();
  });

  it('works through the react entry at Form level: a schema error map has the shape a Form accepts', () => {
    const schema = {
      '~standard': {
        version: 1 as const,
        vendor: 'fake',
        validate: (value: unknown) =>
          (value as Record<string, unknown>).name === ''
            ? { issues: [{ message: 'Name is required', path: ['name'] }] }
            : { value },
      },
    };
    const data = new FormData();
    data.append('name', '');
    const validate = barrel.schemaFormValidator(schema);
    expect(validate(data, { signal: new AbortController().signal })).toEqual({ name: 'Name is required' });
    expect(barrel.issuesToErrors([{ message: 'Bad', path: ['a', 1] }])).toEqual({ 'a.1': 'Bad' });
    expect({ ...barrel.formDataToObject(data) }).toEqual({ name: '' });
  });

  it('the source file is re-exports only: no directive, no react import, no hook, one import source', () => {
    const source = readFileSync(join(__dirname, 'Validation.tsx'), 'utf8');
    expect(source).not.toMatch(/^\s*['"]use (client|server)['"]/m);
    expect(source).not.toMatch(/from\s+['"]react/);
    expect(source).not.toMatch(/\buse[A-Z]\w*\(/);
    const sources = [...source.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((match) => match[1]);
    expect([...new Set(sources)]).toEqual(['@panux-ui/core/validation']);
  });
});
