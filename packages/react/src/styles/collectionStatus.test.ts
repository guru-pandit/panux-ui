import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  COLLECTION_STATUSES,
  collectionStatusAttrs,
  collectionStatusRules,
} from './collectionStatus';

describe('collectionStatusAttrs', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lists the four statuses in order', () => {
    expect(COLLECTION_STATUSES).toEqual(['ready', 'loading', 'empty', 'error']);
  });

  it('defaults to ready with no aria-busy', () => {
    expect(collectionStatusAttrs(undefined)).toEqual({
      'data-status': 'ready',
      'aria-busy': undefined,
    });
  });

  it('sets aria-busy only while loading', () => {
    for (const status of COLLECTION_STATUSES) {
      const attrs = collectionStatusAttrs(status);
      expect(attrs['data-status']).toBe(status);
      expect(attrs['aria-busy']).toBe(status === 'loading' ? 'true' : undefined);
    }
  });

  it('does not warn in production, and still falls back to ready', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(collectionStatusAttrs('production-only-unknown')['data-status']).toBe('ready');
    expect(warn).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });

  it('falls back to ready and warns once for an unknown status', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(collectionStatusAttrs('busy')).toEqual({
      'data-status': 'ready',
      'aria-busy': undefined,
    });
    collectionStatusAttrs('other');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('unknown status "busy"');
  });
});

describe('collectionStatusRules', () => {
  const rules = collectionStatusRules('.root', 'data-panux-table-status');

  it('hides every status row, then shows one per non-ready status', () => {
    expect(rules.map(([selector]) => selector)).toEqual([
      '.root > * > [data-panux-table-status]',
      ".root[data-status='loading'] > * > [data-panux-table-status='loading']",
      ".root[data-status='empty'] > * > [data-panux-table-status='empty']",
      ".root[data-status='error'] > * > [data-panux-table-status='error']",
    ]);
    expect(rules[0]?.[1]).toEqual({ display: 'none' });
    for (const [, rule] of rules.slice(1)) expect(rule).toEqual({ display: 'table-row' });
  });

  it('uses child combinators only (Root > section > row)', () => {
    for (const [selector] of rules)
      expect(selector.replace(/\[[^\]]*\]/g, '')).toMatch(/^\.root > \* > $/);
  });

  it('the show rules are more specific than the hide rule', () => {
    const attrs = (selector: string) => (selector.match(/\[/g) ?? []).length;
    const hide = attrs(rules[0]?.[0] ?? '');
    for (const [selector] of rules.slice(1)) expect(attrs(selector)).toBeGreaterThan(hide);
  });
});
