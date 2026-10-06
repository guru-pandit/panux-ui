import { useSyncExternalStore } from 'react';
import { PREVIEW_DIR_HTML_ATTRIBUTE, PREVIEW_DIR_STORAGE_KEY } from './previewDirectionKeys';

/**
 * Docs-only "RTL preview" state. Flips ONLY the Example preview panes
 * (`Example.tsx`), never the docs chrome, `<html dir>`, or any Code tab.
 *
 * A module-level store (not React context, not a cookie) so every `Example`
 * on a page and the toolbar toggle share one value without a provider, and
 * so it survives client-side navigation. Persisted in `localStorage` under
 * `panux-docs-preview-dir`; the stored value is whitelisted to `'ltr' | 'rtl'`
 * before it is ever used, and all storage access is wrapped in try/catch
 * (private browsing, disabled storage, quota).
 *
 * The setter also mirrors the value to `<html data-docs-preview-dir>`. That
 * attribute is a CSS bridge only (`preview-direction.css`) so the panes are
 * already right-to-left in the pre-hydration window; it is deliberately NOT
 * in the reserved `data-panux-*` namespace, which belongs to the library.
 */
export type PreviewDirection = 'ltr' | 'rtl';

export { PREVIEW_DIR_HTML_ATTRIBUTE, PREVIEW_DIR_STORAGE_KEY };

function parse(value: unknown): PreviewDirection {
  return value === 'rtl' ? 'rtl' : 'ltr';
}

let current: PreviewDirection | undefined;
const listeners = new Set<() => void>();
let storageListening = false;

function readStored(): PreviewDirection {
  try {
    return parse(window.localStorage.getItem(PREVIEW_DIR_STORAGE_KEY));
  } catch {
    return 'ltr';
  }
}

function mirrorToHtml(direction: PreviewDirection) {
  const root = document.documentElement;
  if (direction === 'rtl') root.setAttribute(PREVIEW_DIR_HTML_ATTRIBUTE, 'rtl');
  else root.removeAttribute(PREVIEW_DIR_HTML_ATTRIBUTE);
}

function emit() {
  listeners.forEach((listener) => listener());
}

function onStorage(event: StorageEvent) {
  // `key === null` is `localStorage.clear()` from another tab.
  if (event.key !== PREVIEW_DIR_STORAGE_KEY && event.key !== null) return;
  const next = parse(event.key === null ? null : event.newValue);
  if (next === current) return;
  current = next;
  mirrorToHtml(next);
  emit();
}

/** Current direction. Always `'ltr'` outside the browser. */
export function getPreviewDirection(): PreviewDirection {
  if (typeof window === 'undefined') return 'ltr';
  if (current === undefined) current = readStored();
  return current;
}

/** Sets, persists and mirrors the direction; notifies every subscriber. */
export function setPreviewDirection(direction: PreviewDirection): void {
  const next = parse(direction);
  current = next;
  try {
    window.localStorage.setItem(PREVIEW_DIR_STORAGE_KEY, next);
  } catch {
    // Storage unavailable — the choice still applies for this page session.
  }
  mirrorToHtml(next);
  emit();
}

export function subscribePreviewDirection(listener: () => void): () => void {
  listeners.add(listener);
  if (!storageListening && typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
    storageListening = true;
    // No listener was attached while every subscriber was unmounted (a client
    // navigation to a page without a toggle or Example), so another tab's
    // change was missed: re-read storage instead of serving the cached value.
    current = readStored();
    mirrorToHtml(current);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && storageListening) {
      window.removeEventListener('storage', onStorage);
      storageListening = false;
    }
  };
}

const getServerSnapshot = (): PreviewDirection => 'ltr';

/**
 * Subscribes to the preview direction. The server snapshot is always
 * `'ltr'`, so the server render and the hydration render agree; React then
 * re-renders with the stored value if it differs.
 */
export function usePreviewDirection(): PreviewDirection {
  return useSyncExternalStore(subscribePreviewDirection, getPreviewDirection, getServerSnapshot);
}
