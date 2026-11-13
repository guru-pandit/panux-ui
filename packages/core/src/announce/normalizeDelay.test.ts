import { describe, expect, it } from 'vitest';
import { MAX_DELAY, normalizeDelay } from './normalizeDelay';

describe('normalizeDelay', () => {
  it('keeps a finite delay in (0, 2147483647] as it is', () => {
    expect(normalizeDelay(1)).toBe(1);
    expect(normalizeDelay(0.5)).toBe(0.5);
    expect(normalizeDelay(7000)).toBe(7000);
    expect(normalizeDelay(2_147_483_647)).toBe(2_147_483_647);
    expect(MAX_DELAY).toBe(2_147_483_647);
  });

  it.each([2_147_483_648, 1e12, Infinity, 0, -0, -1, -Infinity, Number.NaN])(
    'returns undefined ("never") for %s',
    (value) => {
      expect(normalizeDelay(value)).toBeUndefined();
    },
  );

  it('returns undefined for undefined and for a value that is not a number', () => {
    expect(normalizeDelay(undefined)).toBeUndefined();
    expect(normalizeDelay('100' as unknown as number)).toBeUndefined();
  });
});
