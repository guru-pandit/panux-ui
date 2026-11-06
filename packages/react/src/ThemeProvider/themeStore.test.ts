import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isPreference,
  readOsDark,
  readPreference,
  resolve,
  subscribeOs,
  subscribePreference,
  writePreference,
} from './themeStore';

// The store keeps per-key module state (`memory`, `degraded`, `emitters`), so
// every test uses its own key.
let n = 0;
const freshKey = () => `store-test-key-${(n += 1)}`;

function storageEvent(key: string | null) {
  window.dispatchEvent(new StorageEvent('storage', { key }));
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('themeStore resolver and allowlist', () => {
  it.each([
    ['light', true, 'light'],
    ['dark', false, 'dark'],
    ['contrast', true, 'contrast'],
    ['system', true, 'dark'],
    ['system', false, 'light'],
  ] as const)('resolve(%s, osDark %s) is %s (OS dark is "dark", never "contrast")', (pref, os, expected) => {
    expect(resolve(pref, os)).toBe(expected);
  });

  it('resolve never lets an out-of-allowlist value through to data-theme', () => {
    expect(resolve('banana' as never, true)).toBe('light');
    expect(resolve(undefined as never, true)).toBe('light');
  });

  it.each(['light', 'dark', 'contrast', 'system'])('isPreference accepts %s', (v) => {
    expect(isPreference(v)).toBe(true);
  });

  it.each(['', 'Light', 'DARK', ' dark', 'banana', null, undefined, 1, {}, ['dark']])(
    'isPreference rejects %j',
    (v) => {
      expect(isPreference(v)).toBe(false);
    },
  );
});

describe('themeStore read and write', () => {
  it('readPreference never writes or deletes, even for a junk value', () => {
    const key = freshKey();
    window.localStorage.setItem(key, 'banana');
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const removeItem = vi.spyOn(Storage.prototype, 'removeItem');
    expect(readPreference(key)).toBeNull();
    expect(setItem).not.toHaveBeenCalled();
    expect(removeItem).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(key)).toBe('banana');
  });

  it('writePreference ignores a value outside the allowlist (JS callers): nothing stored, nobody notified', () => {
    const key = freshKey();
    const notify = vi.fn();
    const off = subscribePreference(key, notify);
    writePreference(key, 'banana' as never);
    writePreference(key, undefined as never);
    expect(window.localStorage.getItem(key)).toBeNull();
    expect(readPreference(key)).toBeNull();
    expect(notify).not.toHaveBeenCalled();
    off();
  });

  it('writePreference stores the preference ("system" included) and notifies exactly once per write', () => {
    const key = freshKey();
    const notify = vi.fn();
    const off = subscribePreference(key, notify);
    writePreference(key, 'system');
    expect(window.localStorage.getItem(key)).toBe('system');
    expect(notify).toHaveBeenCalledTimes(1);
    writePreference(key, 'dark');
    expect(notify).toHaveBeenCalledTimes(2);
    off();
  });

  it('a write notifies only subscribers of that key', () => {
    const a = freshKey();
    const b = freshKey();
    const notifyA = vi.fn();
    const notifyB = vi.fn();
    const offA = subscribePreference(a, notifyA);
    const offB = subscribePreference(b, notifyB);
    writePreference(a, 'dark');
    expect(notifyA).toHaveBeenCalledTimes(1);
    expect(notifyB).not.toHaveBeenCalled();
    offA();
    offB();
  });
});

describe('themeStore subscription lifecycle', () => {
  it('an unsubscribed listener is never notified again (no leak in the in-tab emitter)', () => {
    const key = freshKey();
    const notify = vi.fn();
    const off = subscribePreference(key, notify);
    off();
    writePreference(key, 'dark');
    storageEvent(key);
    expect(notify).not.toHaveBeenCalled();
  });

  it('adds one storage listener per subscription and removes exactly it on unsubscribe', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const offs = [subscribePreference(freshKey(), vi.fn()), subscribePreference(freshKey(), vi.fn())];
    const added = add.mock.calls.filter(([t]) => t === 'storage');
    expect(added).toHaveLength(2);
    offs.forEach((off) => off());
    const removed = remove.mock.calls.filter(([t]) => t === 'storage');
    expect(removed).toHaveLength(2);
    for (const [, listener] of added) expect(removed.some(([, l]) => l === listener)).toBe(true);
  });

  it('unsubscribing one of two subscribers of a key leaves the other live', () => {
    const key = freshKey();
    const first = vi.fn();
    const second = vi.fn();
    const offFirst = subscribePreference(key, first);
    const offSecond = subscribePreference(key, second);
    offFirst();
    writePreference(key, 'light');
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    offSecond();
  });

  it('a storage event notifies for its own key and for a clear (null key), never for another key', () => {
    const key = freshKey();
    const notify = vi.fn();
    const off = subscribePreference(key, notify);
    storageEvent(freshKey());
    expect(notify).not.toHaveBeenCalled();
    storageEvent(key);
    expect(notify).toHaveBeenCalledTimes(1);
    storageEvent(null);
    expect(notify).toHaveBeenCalledTimes(2);
    off();
  });
});

describe('themeStore degraded storage (in-memory fallback)', () => {
  it('quota exceeded on write: the session value is served; a later successful write goes back to storage as the source of truth', () => {
    const key = freshKey();
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    writePreference(key, 'dark');
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(readPreference(key)).toBe('dark'); // storage has nothing, memory wins
    expect(window.localStorage.getItem(key)).toBeNull();

    writePreference(key, 'light'); // storage works again
    expect(window.localStorage.getItem(key)).toBe('light');
    // Recovered: the store is no longer degraded, so storage is authoritative
    // again (a value changed by something else is read, not shadowed by memory).
    window.localStorage.setItem(key, 'contrast');
    expect(readPreference(key)).toBe('contrast');
  });

  it('a storage event from another tab outranks the session fallback', () => {
    const key = freshKey();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    const off = subscribePreference(key, () => {});
    writePreference(key, 'dark');
    expect(readPreference(key)).toBe('dark');
    window.localStorage.setItem(key, 'contrast'); // "the other tab"
    storageEvent(key);
    expect(readPreference(key)).toBe('contrast');
    off();
  });

  it('a cleared storage (null key event) drops the session fallback too', () => {
    const key = freshKey();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    const off = subscribePreference(key, () => {});
    writePreference(key, 'dark');
    expect(readPreference(key)).toBe('dark');
    storageEvent(null);
    expect(readPreference(key)).toBeNull();
    off();
  });

  it('an unreadable store (getter throws) never throws and serves the session value per key', () => {
    const a = freshKey();
    const b = freshKey();
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    expect(readPreference(a)).toBeNull();
    writePreference(a, 'contrast');
    expect(readPreference(a)).toBe('contrast');
    expect(readPreference(b)).toBeNull();
  });
});

describe('themeStore OS subscription', () => {
  function stubQuery(query: Record<string, unknown>) {
    vi.stubGlobal('matchMedia', vi.fn(() => query));
  }

  it('reports light and an inert unsubscribe when matchMedia is missing', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(readOsDark()).toBe(false);
    expect(() => subscribeOs(() => {})()).not.toThrow();
  });

  it('reports light and an inert unsubscribe when matchMedia throws', () => {
    vi.stubGlobal('matchMedia', () => {
      throw new Error('boom');
    });
    expect(readOsDark()).toBe(false);
    expect(() => subscribeOs(() => {})()).not.toThrow();
  });

  it('uses addEventListener/removeEventListener("change") when available, and removes the same listener', () => {
    const addEventListener = vi.fn();
    const removeEventListener = vi.fn();
    stubQuery({ matches: true, addEventListener, removeEventListener });
    const notify = vi.fn();
    const off = subscribeOs(notify);
    expect(addEventListener).toHaveBeenCalledWith('change', notify);
    off();
    expect(removeEventListener).toHaveBeenCalledWith('change', notify);
    expect(readOsDark()).toBe(true);
  });

  it('falls back to addListener/removeListener on a legacy MediaQueryList (Safari < 14)', () => {
    const addListener = vi.fn();
    const removeListener = vi.fn();
    stubQuery({ matches: false, addListener, removeListener });
    const notify = vi.fn();
    const off = subscribeOs(notify);
    expect(addListener).toHaveBeenCalledWith(notify);
    expect(removeListener).not.toHaveBeenCalled();
    off();
    expect(removeListener).toHaveBeenCalledWith(notify);
  });

  it('ignores a storage event from sessionStorage with the same key, accepts one from localStorage', () => {
    const key = freshKey();
    const notify = vi.fn();
    const off = subscribePreference(key, notify);
    window.dispatchEvent(new StorageEvent('storage', { key, storageArea: window.sessionStorage }));
    expect(notify).not.toHaveBeenCalled();
    window.dispatchEvent(new StorageEvent('storage', { key, storageArea: window.localStorage }));
    expect(notify).toHaveBeenCalledTimes(1);
    off();
  });
});
