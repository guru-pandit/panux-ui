// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  composeValidators,
  schemaValidator,
  type SchemaValidatorContext,
  type StandardSchemaV1Like,
} from './validation';

describe('validation in a node (server) environment', () => {
  it('the test really runs without a DOM', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('imports and runs with no window or document: create, validate sync and async, compose', async () => {
    const schema = {
      '~standard': {
        version: 1,
        vendor: 'server',
        validate: (value: unknown) =>
          value === 'ok' ? { value } : { issues: [{ message: 'Say ok' }] },
      },
    } as unknown as StandardSchemaV1Like<string>;
    const signal = new AbortController().signal;
    const validate = schemaValidator(schema);
    expect(validate('ok', { signal })).toBeUndefined();
    expect(validate('no', { signal })).toBe('Say ok');
    const composed = composeValidators<SchemaValidatorContext>(validate, async () => 'Async');
    await expect(composed('ok', { signal })).resolves.toBe('Async');
  });

  it('the source touches no browser global (window, document, navigator, localStorage) at module scope or call time', () => {
    const source = readFileSync(join(__dirname, 'validation.ts'), 'utf8')
      // Comments may mention anything; only code matters.
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    expect(source).not.toMatch(
      /\b(window|document|navigator|localStorage|sessionStorage|globalThis)\b/,
    );
    expect(source).not.toMatch(/\bfrom\s+['"]react/);
  });

  it('imports only the warn entry and files of its own folder (never react or a client entry); the dist guard G2 is the real check', () => {
    const source = readFileSync(join(__dirname, 'validation.ts'), 'utf8');
    const imports = [...source.matchAll(/^import[^;]*from\s+['"]([^'"]+)['"]/gm)].map(
      (match) => match[1],
    );
    expect(imports).toContain('../warn/warn');
    for (const specifier of imports) {
      expect(specifier === '../warn/warn' || /^\.\/[\w.-]+$/.test(String(specifier))).toBe(true);
    }
  });
});
