import type { ThemeMode } from '@panux-ui/tokens';

/**
 * What a user (or an integrator) chooses: one of the three token modes, or
 * `'system'` to follow the OS `prefers-color-scheme`. `data-theme` only ever
 * receives a {@link ThemeMode}; `'system'` is resolved to one before it gets
 * there.
 */
export type ThemePreference = ThemeMode | 'system';

/**
 * The density names `ThemeProvider density` accepts: `compact` (0.875x),
 * `comfortable` (1x) and `spacious` (1.125x) of the control heights.
 * Declared here, with {@link ThemePreference}, so the props-table generator
 * sees one definition.
 */
export type ThemeDensity = 'compact' | 'comfortable' | 'spacious';

export const DEFAULT_STORAGE_KEY = 'panux-ui-theme';

const PREFERENCES: readonly string[] = ['light', 'dark', 'contrast', 'system'];

/**
 * The allowlist for every value that comes from outside (storage, a script
 * attribute, a prop at runtime). `ThemeScript`'s source repeats exactly this
 * list; ThemeScript.test.tsx "ThemeScript parity with the runtime resolver"
 * fails if the two ever disagree.
 */
export function isPreference(value: unknown): value is ThemePreference {
  return typeof value === 'string' && PREFERENCES.includes(value);
}

/** The one resolution rule: `'system'` follows the OS, a mode is itself, and anything else resolves to `'light'`. */
export function resolve(preference: ThemePreference, osDark: boolean): ThemeMode {
  if (preference === 'system') return osDark ? 'dark' : 'light';
  return isPreference(preference) ? preference : 'light';
}

const OS_QUERY = '(prefers-color-scheme: dark)';

// Per-key session values, used only when storage itself is unusable (private
// mode, quota, a SecurityError). Nothing here runs at module scope against
// `window`; every access below is guarded.
const memory = new Map<string, ThemePreference>();
const degraded = new Set<string>();
const emitters = new Map<string, Set<() => void>>();

// Reading the `window.localStorage` property itself can throw (SecurityError),
// so every caller wraps this in its own try/catch.
function storage(): Storage {
  return window.localStorage;
}

/**
 * The stored preference, or `null` when nothing valid is stored (nothing, an
 * unreadable store, or a value outside the allowlist). Never throws, never
 * writes, never deletes.
 */
export function readPreference(key: string): ThemePreference | null {
  if (typeof window === 'undefined') return null;
  let raw: string | null = null;
  let readable = false;
  try {
    raw = storage().getItem(key);
    readable = true;
  } catch {
    readable = false;
  }
  if (!readable) {
    degraded.add(key);
    return memory.get(key) ?? null;
  }
  if (degraded.has(key) && memory.has(key)) return memory.get(key) ?? null;
  return isPreference(raw) ? raw : null;
}

/** Persists a preference (user action only) and tells every provider sharing the key in this tab. */
export function writePreference(key: string, preference: ThemePreference): void {
  if (typeof window === 'undefined' || !isPreference(preference)) return;
  memory.set(key, preference);
  try {
    storage().setItem(key, preference);
    degraded.delete(key);
  } catch {
    degraded.add(key);
  }
  emitters.get(key)?.forEach((notify) => notify());
}

/**
 * Subscribes to changes of one key: writes made by providers in this tab (the
 * `storage` event does not fire in the writing tab) and writes made by other
 * tabs. An event with a `null` key means the whole storage was cleared.
 */
export function subscribePreference(key: string, notify: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  let listeners = emitters.get(key);
  if (!listeners) {
    listeners = new Set();
    emitters.set(key, listeners);
  }
  listeners.add(notify);

  const onStorage = (event: StorageEvent) => {
    // `storage` also fires for sessionStorage; only localStorage is ours. A
    // synthetic event with no `storageArea` is accepted.
    if (event.storageArea) {
      let local: Storage | null = null;
      try {
        local = window.localStorage;
      } catch {
        return;
      }
      if (event.storageArea !== local) return;
    }
    if (event.key !== key && event.key !== null) return;
    // Another tab (or a clear) wrote: its value is newer than any session fallback.
    memory.delete(key);
    degraded.delete(key);
    notify();
  };
  window.addEventListener('storage', onStorage);

  return () => {
    window.removeEventListener('storage', onStorage);
    listeners.delete(notify);
    if (listeners.size === 0) emitters.delete(key);
  };
}

function osQuery(): MediaQueryList | null {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(OS_QUERY)
      : null;
  } catch {
    return null;
  }
}

/** Whether the OS prefers dark right now; `false` when it cannot be asked. */
export function readOsDark(): boolean {
  return osQuery()?.matches === true;
}

/** Subscribes to OS preference changes. */
export function subscribeOs(notify: () => void): () => void {
  const query = osQuery();
  if (!query) return () => {};
  if (typeof query.addEventListener === 'function') {
    query.addEventListener('change', notify);
    return () => query.removeEventListener('change', notify);
  }
  // Safari < 14.
  query.addListener(notify);
  return () => query.removeListener(notify);
}
