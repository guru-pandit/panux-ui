import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PREVIEW_DIR_HTML_ATTRIBUTE,
  PREVIEW_DIR_STORAGE_KEY,
  getPreviewDirection,
  setPreviewDirection,
  subscribePreviewDirection,
  usePreviewDirection,
} from './previewDirection';

describe('previewDirection store', () => {
  beforeEach(() => {
    window.localStorage.clear();
    setPreviewDirection('ltr');
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    setPreviewDirection('ltr');
  });

  it('uses the documented storage key and a non-reserved html attribute', () => {
    expect(PREVIEW_DIR_STORAGE_KEY).toBe('panux-docs-preview-dir');
    expect(PREVIEW_DIR_HTML_ATTRIBUTE).toBe('data-docs-preview-dir');
    expect(PREVIEW_DIR_HTML_ATTRIBUTE.startsWith('data-panux-')).toBe(false);
  });

  it('defaults to ltr', () => {
    expect(getPreviewDirection()).toBe('ltr');
  });

  it('persists the value, mirrors it to <html data-docs-preview-dir>, and updates subscribers', () => {
    const { result } = renderHook(() => usePreviewDirection());
    expect(result.current).toBe('ltr');

    act(() => setPreviewDirection('rtl'));

    expect(result.current).toBe('rtl');
    expect(window.localStorage.getItem(PREVIEW_DIR_STORAGE_KEY)).toBe('rtl');
    expect(document.documentElement.getAttribute(PREVIEW_DIR_HTML_ATTRIBUTE)).toBe('rtl');

    act(() => setPreviewDirection('ltr'));

    expect(result.current).toBe('ltr');
    expect(document.documentElement.hasAttribute(PREVIEW_DIR_HTML_ATTRIBUTE)).toBe(false);
  });

  it('never writes <html dir>', () => {
    act(() => setPreviewDirection('rtl'));
    expect(document.documentElement.hasAttribute('dir')).toBe(false);
  });

  it('whitelists a tampered cross-tab storage value to ltr', () => {
    const { result } = renderHook(() => usePreviewDirection());
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: PREVIEW_DIR_STORAGE_KEY, newValue: 'rtl' }),
      );
    });
    expect(result.current).toBe('rtl');

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: PREVIEW_DIR_STORAGE_KEY, newValue: '<img src=x>' }),
      );
    });
    expect(result.current).toBe('ltr');
    expect(document.documentElement.hasAttribute(PREVIEW_DIR_HTML_ATTRIBUTE)).toBe(false);
  });

  it('mirrors a cross-tab change to <html data-docs-preview-dir> and notifies subscribers', () => {
    const { result } = renderHook(() => usePreviewDirection());
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: PREVIEW_DIR_STORAGE_KEY, newValue: 'rtl' }),
      );
    });
    expect(result.current).toBe('rtl');
    expect(document.documentElement.getAttribute(PREVIEW_DIR_HTML_ATTRIBUTE)).toBe('rtl');
  });

  it('treats localStorage.clear() in another tab (storage event with key null) as ltr', () => {
    const { result } = renderHook(() => usePreviewDirection());
    act(() => setPreviewDirection('rtl'));
    expect(result.current).toBe('rtl');
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: null, newValue: null }));
    });
    expect(result.current).toBe('ltr');
    expect(document.documentElement.hasAttribute(PREVIEW_DIR_HTML_ATTRIBUTE)).toBe(false);
  });

  it('coerces any non-"rtl" value passed by an untyped caller to ltr (never persists junk)', () => {
    act(() => setPreviewDirection('sideways' as never));
    expect(getPreviewDirection()).toBe('ltr');
    expect(window.localStorage.getItem(PREVIEW_DIR_STORAGE_KEY)).toBe('ltr');
    expect(document.documentElement.hasAttribute(PREVIEW_DIR_HTML_ATTRIBUTE)).toBe(false);
  });

  it('re-reads storage when the first subscriber attaches, so a change made in another tab while nothing was subscribed is not missed', () => {
    setPreviewDirection('ltr');
    // Another tab changes the value while no component is subscribed (no
    // storage listener is attached, so the cached value goes stale).
    window.localStorage.setItem(PREVIEW_DIR_STORAGE_KEY, 'rtl');
    expect(getPreviewDirection()).toBe('ltr');
    const unsubscribe = subscribePreviewDirection(() => {});
    expect(getPreviewDirection()).toBe('rtl');
    expect(document.documentElement.getAttribute(PREVIEW_DIR_HTML_ATTRIBUTE)).toBe('rtl');
    unsubscribe();
  });

  it('stops notifying after unsubscribe and removes its window storage listener with the last subscriber', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const listener = vi.fn();
    const unsubscribe = subscribePreviewDirection(listener);
    expect(add.mock.calls.filter(([type]) => type === 'storage')).toHaveLength(1);

    act(() => setPreviewDirection('rtl'));
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    expect(remove.mock.calls.filter(([type]) => type === 'storage')).toHaveLength(1);
    act(() => setPreviewDirection('ltr'));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('ignores storage events for other keys', () => {
    const { result } = renderHook(() => usePreviewDirection());
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'theme', newValue: 'rtl' }));
    });
    expect(result.current).toBe('ltr');
  });

  it('survives localStorage throwing on write — the choice still applies in-session', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    const { result } = renderHook(() => usePreviewDirection());
    expect(() => act(() => setPreviewDirection('rtl'))).not.toThrow();
    expect(result.current).toBe('rtl');
  });

  it('reads a stored rtl value on first access in a fresh module and ignores junk', async () => {
    vi.resetModules();
    window.localStorage.setItem(PREVIEW_DIR_STORAGE_KEY, 'rtl');
    const fresh = await import('./previewDirection');
    expect(fresh.getPreviewDirection()).toBe('rtl');

    vi.resetModules();
    window.localStorage.setItem(PREVIEW_DIR_STORAGE_KEY, 'sideways');
    const junk = await import('./previewDirection');
    expect(junk.getPreviewDirection()).toBe('ltr');
  });

  it('falls back to ltr when localStorage throws on read', async () => {
    vi.resetModules();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    const fresh = await import('./previewDirection');
    expect(fresh.getPreviewDirection()).toBe('ltr');
  });

  it('keeps the window storage listener until the LAST subscriber leaves', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const first = subscribePreviewDirection(vi.fn());
    const second = subscribePreviewDirection(vi.fn());
    first();
    expect(remove.mock.calls.filter(([type]) => type === 'storage')).toHaveLength(0);
    second();
    expect(remove.mock.calls.filter(([type]) => type === 'storage')).toHaveLength(1);
  });

  it('does not notify subscribers for a cross-tab event that carries the value already held', () => {
    const listener = vi.fn();
    const unsubscribe = subscribePreviewDirection(listener);
    act(() => setPreviewDirection('rtl'));
    listener.mockClear();
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: PREVIEW_DIR_STORAGE_KEY, newValue: 'rtl' }),
      );
    });
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('is server-safe: with no window it reads ltr and subscribing does not throw', () => {
    vi.stubGlobal('window', undefined);
    try {
      expect(getPreviewDirection()).toBe('ltr');
      let unsubscribe: (() => void) | undefined;
      expect(() => {
        unsubscribe = subscribePreviewDirection(() => {});
      }).not.toThrow();
      expect(() => unsubscribe?.()).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
