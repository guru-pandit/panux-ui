// @vitest-environment node
//
// Node on purpose: the module is server-safe (no React, no DOM), so it must
// run where `window` and `document` do not exist.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getButtonStateProps, shouldBlockClick } from './buttonState';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('getButtonStateProps', () => {
  it('runs without a DOM', () => {
    expect(typeof window).toBe('undefined');
    expect(getButtonStateProps({}).disabledLink).toBe(false);
  });

  // warnOnce keeps a module-level set for the whole file: this test must be the first to trigger the key.
  it('warns once per process for a disabled asChild link, and only for that case', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    getButtonStateProps({ disabled: true });
    getButtonStateProps({ asChild: true });
    expect(warn).not.toHaveBeenCalled();
    getButtonStateProps({ disabled: true, asChild: true });
    getButtonStateProps({ disabled: true, asChild: true, pending: true });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toMatch(/Remove href from a disabled link/);
  });

  it('an enabled idle button gets only a data-disabled key that is undefined', () => {
    const { props, disabledLink } = getButtonStateProps({});
    expect(disabledLink).toBe(false);
    expect(props).toEqual({ 'data-disabled': undefined });
    // The key is present on purpose: spread after the rest props it removes a stray value.
    expect(Object.keys(props)).toEqual(['data-disabled']);
    const stray: Record<string, unknown> = { 'data-disabled': 'x' };
    expect({ ...stray, ...props }['data-disabled']).toBeUndefined();
  });

  it('a disabled native element gets disabled and data-disabled, no aria', () => {
    const { props, disabledLink } = getButtonStateProps({ disabled: true });
    expect(disabledLink).toBe(false);
    expect(props).toEqual({ disabled: true, 'data-disabled': '' });
    expect(props).not.toHaveProperty('aria-disabled');
  });

  it('pending sets aria-busy and aria-disabled and never the native disabled', () => {
    const { props } = getButtonStateProps({ pending: true });
    expect(props).toEqual({
      'data-disabled': undefined,
      'aria-busy': true,
      'aria-disabled': true,
    });
    expect(props).not.toHaveProperty('disabled');
  });

  it('a disabled asChild link gets aria-disabled and data-disabled but no native disabled', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { props, disabledLink } = getButtonStateProps({ disabled: true, asChild: true });
    expect(disabledLink).toBe(true);
    expect(props).toEqual({ 'data-disabled': '', 'aria-disabled': true });
    expect(props).not.toHaveProperty('disabled');
  });

  it('asChild alone changes nothing', () => {
    expect(getButtonStateProps({ asChild: true }).props).toEqual({ 'data-disabled': undefined });
  });
});

describe('shouldBlockClick', () => {
  const eventStub = () => ({ preventDefault: vi.fn() });

  it('lets a click through untouched when neither pending nor a disabled link', () => {
    const event = eventStub();
    expect(shouldBlockClick(event, {})).toBe(false);
    expect(shouldBlockClick(event, { pending: false, disabledLink: false })).toBe(false);
    expect(event.preventDefault).not.toHaveBeenCalled();
  });

  it('prevents the default action and returns true while pending', () => {
    const event = eventStub();
    expect(shouldBlockClick(event, { pending: true })).toBe(true);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
  });

  it('prevents the default action and returns true for a disabled link', () => {
    const event = eventStub();
    expect(shouldBlockClick(event, { disabledLink: true })).toBe(true);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
  });
});
