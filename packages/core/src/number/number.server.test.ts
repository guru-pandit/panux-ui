// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createNumberFormatter, getNumberSymbols, parseNumber, snapToStep } from './number';

describe('number without a DOM (server)', () => {
  it('has no document in this environment', () => {
    expect(typeof document).toBe('undefined');
    expect(typeof window).toBe('undefined');
  });

  it('formats, reads symbols, parses and snaps in plain node', () => {
    const symbols = getNumberSymbols('de-DE');
    const text = createNumberFormatter('de-DE').format(1234.5);
    expect(parseNumber(text, symbols)).toBe(1234.5);
    expect(snapToStep(0.1 + 0.2, 0, 0.1)).toBe(0.3);
  });

  it('imports without react (the module has no react import)', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const source = readFileSync(join(__dirname, 'number.ts'), 'utf8');
    expect(source).not.toMatch(/from\s+['"]react/);
    expect(source).not.toMatch(/^['"]use client['"]/m);
  });
});
