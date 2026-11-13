// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { announce } from './announce';

describe('announce without a DOM (server)', () => {
  it('has no document in this environment', () => {
    expect(typeof document).toBe('undefined');
  });

  it('is a silent no-op that creates no shared state', () => {
    expect(() => announce('hello')).not.toThrow();
    expect(() => announce('hello', { politeness: 'assertive', clearAfter: 0 })).not.toThrow();
    expect(
      (globalThis as Record<symbol, unknown>)[Symbol.for('@panux-ui/core/announce@1')],
    ).toBeUndefined();
  });
});
