import * as core from '@panux-ui/core/validation';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as barrel from '../index';
import * as subpath from './Validation';

describe('@panux-ui/react/validation', () => {
  it('re-exports exactly schemaValidator and composeValidators (values)', () => {
    expect(Object.keys(subpath).sort()).toEqual(['composeValidators', 'schemaValidator']);
  });

  it('is the SAME function as the core entry, not a copy', () => {
    expect(subpath.schemaValidator).toBe(core.schemaValidator);
    expect(subpath.composeValidators).toBe(core.composeValidators);
  });

  it('the barrel re-exports the same functions as the subpath and core', () => {
    expect(barrel.schemaValidator).toBe(core.schemaValidator);
    expect(barrel.composeValidators).toBe(core.composeValidators);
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

  it('the source file is re-exports only: no directive, no react import, no hook, one import source', () => {
    const source = readFileSync(join(__dirname, 'Validation.tsx'), 'utf8');
    expect(source).not.toMatch(/^\s*['"]use (client|server)['"]/m);
    expect(source).not.toMatch(/from\s+['"]react/);
    expect(source).not.toMatch(/\buse[A-Z]\w*\(/);
    const sources = [...source.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((match) => match[1]);
    expect([...new Set(sources)]).toEqual(['@panux-ui/core/validation']);
  });
});
