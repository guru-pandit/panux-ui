import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Direct coverage for `warnOnce`/`invariant` (packages/core/src/warn/warn.ts) —
 * previously only exercised indirectly through consuming components
 * (Text.tsx's stale-`color`-prop warning, Mark.tsx's
 * `announce`+`asChild` warning, useControllableState's controlled/
 * uncontrolled-flip warning, Slot's misuse warning). Those call-site tests
 * each explicitly work around `warnOnce`'s module-level `warned` Set not
 * being resettable (see Mark.test.tsx's and Text.test.tsx's comments to that
 * effect) by relying on a globally-unique key and asserting only the first
 * call in the whole test run. That workaround is a symptom of a real gap:
 * `warnOnce`'s own dedup-by-key and NODE_ENV-gating contract — the behavior
 * every one of those call sites actually depends on — was never verified at
 * its own module boundary. `vi.resetModules()` + a fresh dynamic `import`
 * per test gives each test its own isolated `warned` Set, so dedup can be
 * asserted directly instead of by convention.
 */
describe('warnOnce', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    vi.restoreAllMocks();
  });

  it('warns via console.warn, prefixed with [panux-ui]', async () => {
    process.env.NODE_ENV = 'development';
    const { warnOnce } = await import('./warn');
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    warnOnce('test:key-a', 'first message');
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith('[panux-ui] first message');
  });

  it('dedupes by key — a second call with the same key does not warn again', async () => {
    process.env.NODE_ENV = 'development';
    const { warnOnce } = await import('./warn');
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    warnOnce('test:key-b', 'message one');
    warnOnce('test:key-b', 'message one, called again');
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith('[panux-ui] message one');
  });

  it('does not dedupe across different keys — each distinct key warns once', async () => {
    process.env.NODE_ENV = 'development';
    const { warnOnce } = await import('./warn');
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    warnOnce('test:key-c1', 'message c1');
    warnOnce('test:key-c2', 'message c2');
    expect(warnSpy).toHaveBeenCalledTimes(2);
  });

  it('never warns when NODE_ENV is production, even on the first call', async () => {
    process.env.NODE_ENV = 'production';
    const { warnOnce } = await import('./warn');
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    warnOnce('test:key-d', 'should not appear');
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('does NOT record the key as warned when suppressed by production — the same key still warns once a later call runs in development', async () => {
    // warn.ts's production check (`if (NODE_ENV === 'production') return;`)
    // runs BEFORE `warned.add(key)`, so a production-suppressed call leaves
    // no dedup record behind. Proven behaviorally here, not by reading the
    // source: a same-key call that later runs in development still warns.
    process.env.NODE_ENV = 'production';
    const { warnOnce } = await import('./warn');
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    warnOnce('test:key-e', 'suppressed in production');
    expect(warnSpy).not.toHaveBeenCalled();

    process.env.NODE_ENV = 'development';
    warnOnce('test:key-e', 'suppressed in production');
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith('[panux-ui] suppressed in production');
  });
});

describe('invariant', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('does not throw when the condition is truthy', async () => {
    const { invariant } = await import('./warn');
    expect(() => invariant(true, 'unused')).not.toThrow();
  });

  it('throws a prefixed Error when the condition is falsy', async () => {
    const { invariant } = await import('./warn');
    expect(() => invariant(false, 'broken invariant')).toThrow('[panux-ui] broken invariant');
  });

  it('throws even when NODE_ENV is production — invariant is not a dev-only check', async () => {
    const originalNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const { invariant } = await import('./warn');
    expect(() => invariant(false, 'still throws')).toThrow('[panux-ui] still throws');
    process.env.NODE_ENV = originalNodeEnv;
  });
});
