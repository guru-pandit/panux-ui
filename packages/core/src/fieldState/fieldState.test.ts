import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  getFieldControlAria,
  getFieldStateProps,
  joinIds,
  resolveFieldMessage,
} from './fieldState';

describe('getFieldStateProps', () => {
  const KEYS = [
    'data-invalid',
    'data-validating',
    'data-required',
    'data-disabled',
    'data-readonly',
  ];

  it('has every key present when nothing is on, all undefined', () => {
    const props = getFieldStateProps({});
    expect(Object.keys(props).sort()).toEqual([...KEYS].sort());
    for (const key of KEYS) expect(props[key as keyof typeof props]).toBeUndefined();
  });

  it('has every key present even when called without options', () => {
    expect(Object.keys(getFieldStateProps()).sort()).toEqual([...KEYS].sort());
  });

  it('maps each flag to its own attribute as an empty string', () => {
    expect(getFieldStateProps({ invalid: true })['data-invalid']).toBe('');
    expect(getFieldStateProps({ validating: true })['data-validating']).toBe('');
    expect(getFieldStateProps({ required: true })['data-required']).toBe('');
    expect(getFieldStateProps({ disabled: true })['data-disabled']).toBe('');
    expect(getFieldStateProps({ readOnly: true })['data-readonly']).toBe('');
  });

  it('turns on only the flag given', () => {
    const props = getFieldStateProps({ invalid: true });
    expect(props).toEqual({
      'data-invalid': '',
      'data-validating': undefined,
      'data-required': undefined,
      'data-disabled': undefined,
      'data-readonly': undefined,
    });
  });

  it('turns every flag on together', () => {
    const props = getFieldStateProps({
      invalid: true,
      validating: true,
      required: true,
      disabled: true,
      readOnly: true,
    });
    expect(Object.values(props)).toEqual(['', '', '', '', '']);
  });

  it('has no data-state key (Field has no data-state)', () => {
    expect(getFieldStateProps({ invalid: true })).not.toHaveProperty('data-state');
  });
});

describe('getFieldControlAria', () => {
  it('has no keys when valid and nothing describes the control', () => {
    expect(getFieldControlAria({})).toEqual({});
    expect(getFieldControlAria()).toEqual({});
    expect(Object.keys(getFieldControlAria({ invalid: false }))).toEqual([]);
  });

  it('sets aria-invalid to true (never "false") only while invalid', () => {
    expect(getFieldControlAria({ invalid: true })).toEqual({ 'aria-invalid': true });
    expect('aria-invalid' in getFieldControlAria({ invalid: false })).toBe(false);
  });

  it('sets aria-describedby only when there are ids', () => {
    expect(getFieldControlAria({ describedBy: 'a b' })).toEqual({ 'aria-describedby': 'a b' });
    expect('aria-describedby' in getFieldControlAria({ describedBy: '' })).toBe(false);
    expect('aria-describedby' in getFieldControlAria({ describedBy: undefined })).toBe(false);
  });

  it('combines both', () => {
    expect(getFieldControlAria({ invalid: true, describedBy: 'd e' })).toEqual({
      'aria-invalid': true,
      'aria-describedby': 'd e',
    });
  });
});

describe('joinIds', () => {
  it('joins in the order given', () => {
    expect(joinIds('consumer', 'description', 'error')).toBe('consumer description error');
  });

  it('filters undefined, null, false and empty entries', () => {
    expect(joinIds(undefined, 'a', null, false, '', 'b', '   ')).toBe('a b');
  });

  it('returns undefined when nothing is left', () => {
    expect(joinIds()).toBeUndefined();
    expect(joinIds(undefined, null, false, '')).toBeUndefined();
  });

  it('keeps an entry that is itself a list', () => {
    expect(joinIds('x y', 'z')).toBe('x y z');
  });

  it('splits an entry on any whitespace and normalises the separators', () => {
    expect(joinIds('  x \t y\n', 'z')).toBe('x y z');
  });

  it('dedupes an id across and within entries, keeping the first occurrence', () => {
    expect(joinIds('a b', 'b c', 'a', 'c d')).toBe('a b c d');
    expect(joinIds('a a a')).toBe('a');
  });
});

describe('resolveFieldMessage', () => {
  it('prefers the children over the validator and the native message', () => {
    expect(
      resolveFieldMessage({ hasChildren: true, validatorMessage: 'v', nativeMessage: 'n' }),
    ).toEqual({
      source: 'children',
    });
  });

  it('prefers the validator message over the native one', () => {
    expect(resolveFieldMessage({ validatorMessage: 'v', nativeMessage: 'n' })).toEqual({
      source: 'validator',
      message: 'v',
    });
  });

  it('falls back to the native message', () => {
    expect(resolveFieldMessage({ nativeMessage: 'n' })).toEqual({ source: 'native', message: 'n' });
  });

  it('is none when every source is absent or empty', () => {
    expect(resolveFieldMessage({})).toEqual({ source: 'none' });
    expect(resolveFieldMessage({ validatorMessage: '', nativeMessage: null })).toEqual({
      source: 'none',
    });
  });

  it('skips an empty validator message for the native one', () => {
    expect(resolveFieldMessage({ validatorMessage: '', nativeMessage: 'n' }).source).toBe('native');
  });

  describe('the external source (a message a Form pushed in)', () => {
    it('is the last source: used only when every other one is absent', () => {
      expect(resolveFieldMessage({ externalMessage: 'e' })).toEqual({
        source: 'external',
        message: 'e',
      });
    });

    it('loses to the children, the validator and the native message, in that order', () => {
      const all = { validatorMessage: 'v', nativeMessage: 'n', externalMessage: 'e' };
      expect(resolveFieldMessage({ hasChildren: true, ...all })).toEqual({ source: 'children' });
      expect(resolveFieldMessage(all)).toEqual({ source: 'validator', message: 'v' });
      expect(resolveFieldMessage({ nativeMessage: 'n', externalMessage: 'e' })).toEqual({
        source: 'native',
        message: 'n',
      });
    });

    it('treats an empty or null external message as absent', () => {
      expect(resolveFieldMessage({ externalMessage: '' })).toEqual({ source: 'none' });
      expect(resolveFieldMessage({ externalMessage: null })).toEqual({ source: 'none' });
      expect(resolveFieldMessage({ nativeMessage: 'n', externalMessage: '' }).source).toBe('native');
    });
  });
});

describe('fieldState.ts is server-safe (G2 source guard)', () => {
  const source = readFileSync(join(__dirname, 'fieldState.ts'), 'utf8');

  it('has no "use client" directive', () => {
    expect(source).not.toMatch(/['"]use client['"]/);
  });

  it('imports nothing at all (no react, no sibling)', () => {
    expect(source).not.toMatch(/^\s*import\s/m);
    expect(source).not.toMatch(/from\s+['"]react/);
  });

  it('calls no hook', () => {
    expect(source).not.toMatch(/\buse[A-Z]\w*\(/);
  });
});

describe('field-state edge cases', () => {
  it('every helper returns a fresh object per call, so a caller that mutates one never poisons the next', () => {
    const a = getFieldStateProps();
    (a as unknown as Record<string, unknown>)['data-invalid'] = 'poisoned';
    expect(getFieldStateProps()['data-invalid']).toBeUndefined();
    const aria = getFieldControlAria({ invalid: true });
    delete aria['aria-invalid'];
    expect(getFieldControlAria({ invalid: true })['aria-invalid']).toBe(true);
    const none = getFieldControlAria();
    (none as Record<string, unknown>)['aria-invalid'] = true;
    expect(getFieldControlAria()).toEqual({});
  });

  it('getFieldStateProps treats every falsy flag as off, never as an attribute', () => {
    const falsy = getFieldStateProps({
      invalid: false,
      validating: undefined,
      required: false,
      disabled: undefined,
      readOnly: false,
    });
    expect(Object.values(falsy).every((value) => value === undefined)).toBe(true);
  });

  it('getFieldControlAria leaves aria-invalid out for invalid false or undefined and describedby out for an empty string', () => {
    expect(getFieldControlAria({ invalid: false, describedBy: '' })).toEqual({});
    expect(getFieldControlAria({ invalid: undefined, describedBy: undefined })).toEqual({});
    expect(Object.keys(getFieldControlAria({ invalid: false, describedBy: 'x' }))).toEqual([
      'aria-describedby',
    ]);
  });

  it('joinIds keeps first-seen order for a long mixed list and does not reorder or sort', () => {
    expect(joinIds('z', false, 'a', undefined, 'm', '', 'b')).toBe('z a m b');
  });

  it('joinIds treats a whitespace-only description of a part as absent, whatever the whitespace', () => {
    expect(joinIds('\t', '\n', ' ')).toBeUndefined();
  });

  it('resolveFieldMessage: children win even when both other sources are empty or null', () => {
    expect(resolveFieldMessage({ hasChildren: true, validatorMessage: null, nativeMessage: '' })).toEqual({
      source: 'children',
    });
  });

  it('resolveFieldMessage: null and empty sources everywhere, and an empty object, resolve to none', () => {
    expect(resolveFieldMessage({})).toEqual({ source: 'none' });
    expect(
      resolveFieldMessage({ hasChildren: false, validatorMessage: null, nativeMessage: null }),
    ).toEqual({ source: 'none' });
  });

  it('resolveFieldMessage: the native message is used when the validator message is null', () => {
    expect(resolveFieldMessage({ validatorMessage: null, nativeMessage: 'Fill this in' })).toEqual({
      source: 'native',
      message: 'Fill this in',
    });
  });
});
