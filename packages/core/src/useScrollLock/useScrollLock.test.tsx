import { render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useScrollLock } from './useScrollLock';

function Lock({ enabled }: { enabled?: boolean }) {
  useScrollLock(enabled === undefined ? undefined : { enabled });
  return null;
}

const root = document.documentElement;
const originalInnerWidth = window.innerWidth;

/** Pretend the page has a scrollbar `gutter` px wide. */
function mockGutter(gutter: number) {
  Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true, writable: true });
  Object.defineProperty(root, 'clientWidth', { value: 1024 - gutter, configurable: true });
}

beforeEach(() => {
  root.removeAttribute('style');
});

afterEach(() => {
  Object.defineProperty(window, 'innerWidth', {
    value: originalInnerWidth,
    configurable: true,
    writable: true,
  });
  delete (root as unknown as Record<string, unknown>).clientWidth;
  root.removeAttribute('style');
});

describe('useScrollLock', () => {
  it('takes an options object: no argument and an empty object both lock, { enabled: false } does not', () => {
    function Empty() {
      useScrollLock({});
      return null;
    }
    function Off() {
      useScrollLock({ enabled: false });
      return null;
    }
    const off = render(<Off />);
    expect(root.style.overflow).toBe('');
    off.unmount();
    const empty = render(<Empty />);
    expect(root.style.overflow).toBe('hidden');
    empty.unmount();
    expect(root.style.overflow).toBe('');
    const none = render(<Lock />);
    expect(root.style.overflow).toBe('hidden');
    none.unmount();
  });

  it('sets overflow hidden and pads the inline end by the measured scrollbar gutter', () => {
    mockGutter(15);
    render(<Lock />);
    expect(root.style.overflow).toBe('hidden');
    expect(root.style.paddingInlineEnd).toBe('15px');
  });

  it('adds the gutter on top of existing inline padding', () => {
    mockGutter(15);
    root.style.paddingInlineEnd = '8px';
    render(<Lock />);
    expect(root.style.paddingInlineEnd).toBe('23px');
  });

  it('adds the gutter on top of padding that comes from a stylesheet', () => {
    mockGutter(10);
    const sheet = document.createElement('style');
    sheet.textContent = 'html { padding-inline-end: 4px; }';
    document.head.appendChild(sheet);
    try {
      render(<Lock />);
      expect(root.style.paddingInlineEnd).toBe('14px');
    } finally {
      sheet.remove();
    }
  });

  it('adds no padding when there is no scrollbar gutter (overlay scrollbars)', () => {
    mockGutter(0);
    render(<Lock />);
    expect(root.style.overflow).toBe('hidden');
    expect(root.style.paddingInlineEnd).toBe('');
  });

  it('restores empty inline values exactly when there were none', () => {
    mockGutter(15);
    const { unmount } = render(<Lock />);
    unmount();
    expect(root.style.overflow).toBe('');
    expect(root.style.paddingInlineEnd).toBe('');
    expect(root.hasAttribute('style') ? root.getAttribute('style') : '').toBe('');
  });

  it('restores the exact previous non-empty inline values', () => {
    mockGutter(15);
    root.style.overflow = 'scroll';
    root.style.paddingInlineEnd = '8px';
    const { unmount } = render(<Lock />);
    expect(root.style.overflow).toBe('hidden');
    unmount();
    expect(root.style.overflow).toBe('scroll');
    expect(root.style.paddingInlineEnd).toBe('8px');
  });

  it('does nothing when disabled', () => {
    mockGutter(15);
    render(<Lock enabled={false} />);
    expect(root.style.overflow).toBe('');
    expect(root.style.paddingInlineEnd).toBe('');
  });

  it('locks when enabled flips on and unlocks when it flips off', () => {
    mockGutter(15);
    const { rerender } = render(<Lock enabled={false} />);
    rerender(<Lock enabled />);
    expect(root.style.overflow).toBe('hidden');
    rerender(<Lock enabled={false} />);
    expect(root.style.overflow).toBe('');
  });

  it('is reference counted: unlocking one of two locks keeps the page locked', () => {
    mockGutter(15);
    const a = render(<Lock />);
    const b = render(<Lock />);
    // The second lock does not measure again or stack padding.
    expect(root.style.paddingInlineEnd).toBe('15px');
    a.unmount();
    expect(root.style.overflow).toBe('hidden');
    expect(root.style.paddingInlineEnd).toBe('15px');
    b.unmount();
    expect(root.style.overflow).toBe('');
    expect(root.style.paddingInlineEnd).toBe('');
  });

  it('unlocks in either order and restores the values captured by the first lock', () => {
    mockGutter(15);
    root.style.overflow = 'auto';
    const a = render(<Lock />);
    const b = render(<Lock />);
    b.unmount();
    expect(root.style.overflow).toBe('hidden');
    a.unmount();
    expect(root.style.overflow).toBe('auto');
  });

  it('works under StrictMode', () => {
    mockGutter(15);
    const { unmount } = render(
      <StrictMode>
        <Lock />
      </StrictMode>,
    );
    expect(root.style.overflow).toBe('hidden');
    expect(root.style.paddingInlineEnd).toBe('15px');
    unmount();
    expect(root.style.overflow).toBe('');
    expect(root.style.paddingInlineEnd).toBe('');
  });

  it('writes through the CSSOM, never setAttribute("style")', () => {
    mockGutter(15);
    const spy = vi.spyOn(root, 'setAttribute');
    const { unmount } = render(<Lock />);
    unmount();
    expect(spy.mock.calls.filter(([name]) => name === 'style')).toEqual([]);
    spy.mockRestore();
  });

  it('shares one count across module copies (vi.resetModules)', async () => {
    mockGutter(15);
    const first = await import('./useScrollLock');
    vi.resetModules();
    const second = await import('./useScrollLock');
    expect(second.useScrollLock).not.toBe(first.useScrollLock);

    function A() {
      first.useScrollLock();
      return null;
    }
    function B() {
      second.useScrollLock();
      return null;
    }
    const a = render(<A />);
    const b = render(<B />);
    expect(root.style.paddingInlineEnd).toBe('15px');
    a.unmount();
    // The other copy's lock still holds the page.
    expect(root.style.overflow).toBe('hidden');
    b.unmount();
    expect(root.style.overflow).toBe('');
  });
});

// Gap tests (Phase 3 review).
describe('useScrollLock: inline priority and a negative gutter', () => {
  it('restores an inline declaration together with its !important priority', () => {
    mockGutter(15);
    root.style.setProperty('overflow', 'scroll', 'important');
    root.style.setProperty('padding-inline-end', '8px', 'important');
    const { unmount } = render(<Lock />);
    unmount();
    expect(root.style.getPropertyValue('overflow')).toBe('scroll');
    expect(root.style.getPropertyPriority('overflow')).toBe('important');
    expect(root.style.getPropertyValue('padding-inline-end')).toBe('8px');
    expect(root.style.getPropertyPriority('padding-inline-end')).toBe('important');
  });

  it('never writes negative padding when clientWidth exceeds innerWidth', () => {
    mockGutter(-20); // clientWidth 1044 > innerWidth 1024
    root.style.paddingInlineEnd = '5px';
    const { unmount } = render(<Lock />);
    expect(root.style.overflow).toBe('hidden');
    expect(root.style.paddingInlineEnd).toBe('5px');
    unmount();
    expect(root.style.paddingInlineEnd).toBe('5px');
  });
});
