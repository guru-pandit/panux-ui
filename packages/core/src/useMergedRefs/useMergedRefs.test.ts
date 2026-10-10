import { render, renderHook } from '@testing-library/react';
import { createElement, createRef, type RefCallback } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useMergedRefs } from './useMergedRefs';

describe('useMergedRefs', () => {
  it('sets object refs', () => {
    const a = createRef<HTMLDivElement>();
    const b = createRef<HTMLDivElement>();
    const { result } = renderHook(() => useMergedRefs(a, b));
    const node = document.createElement('div');
    result.current(node);
    expect(a.current).toBe(node);
    expect(b.current).toBe(node);
  });

  it('calls callback refs', () => {
    const cb = vi.fn();
    const { result } = renderHook(() => useMergedRefs(cb));
    const node = document.createElement('div');
    result.current(node);
    expect(cb).toHaveBeenCalledWith(node);
  });

  it('skips undefined/null refs', () => {
    const { result } = renderHook(() => useMergedRefs(undefined, null as never));
    expect(() => result.current(document.createElement('div'))).not.toThrow();
  });

  it('handles a mix of object and callback refs', () => {
    const objRef = createRef<HTMLDivElement>();
    const cb = vi.fn();
    const { result } = renderHook(() => useMergedRefs(objRef, cb, undefined));
    const node = document.createElement('div');
    result.current(node);
    expect(objRef.current).toBe(node);
    expect(cb).toHaveBeenCalledWith(node);
  });

  it('keeps the same callback identity across renders while the refs are unchanged', () => {
    const a = createRef<HTMLDivElement>();
    const cb = vi.fn();
    const { result, rerender } = renderHook(() => useMergedRefs(a, cb));
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });

  it('returns a cleanup when a member callback ref returns one, and runs it on detach (React 19)', () => {
    const cleanup = vi.fn();
    const obj = createRef<HTMLDivElement>();
    const withCleanup: RefCallback<HTMLDivElement> = () => cleanup;
    const { result } = renderHook(() => useMergedRefs(obj, withCleanup));
    const node = document.createElement('div');
    const detach = result.current(node);
    expect(typeof detach).toBe('function');
    expect(obj.current).toBe(node);
    (detach as () => void)();
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(obj.current).toBeNull();
  });

  it('runs a member cleanup when the element unmounts, instead of calling the member with null', () => {
    const calls: Array<HTMLDivElement | null> = [];
    const cleanup = vi.fn();
    const member: RefCallback<HTMLDivElement> = (node) => {
      calls.push(node);
      return cleanup;
    };
    function Probe() {
      const merged = useMergedRefs<HTMLDivElement>(member);
      return createElement('div', { ref: merged });
    }
    const { unmount } = render(createElement(Probe));
    unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toBeInstanceOf(HTMLDivElement);
  });

  it('with no cleanup, forwards null to every member on detach', () => {
    const obj = createRef<HTMLDivElement>();
    const cb = vi.fn();
    const { result } = renderHook(() => useMergedRefs(obj, cb));
    const node = document.createElement('div');
    result.current(node);
    result.current(null);
    expect(obj.current).toBeNull();
    expect(cb).toHaveBeenLastCalledWith(null);
  });
});
