import { useCallback, useSyncExternalStore, type RefObject } from 'react';

/**
 * Live readouts of the real DOM, so the landing page's callouts show what the
 * element actually carries and cannot drift from it. Each hook subscribes with a
 * `MutationObserver` and reads the current value as its snapshot. On the server
 * and during hydration they return the given fallback, which is what the
 * documented initial render produces.
 */

const noop = () => {};

/** The current value of an attribute on the referenced element (`null` when absent). */
export function useObservedAttribute(
  ref: RefObject<HTMLElement | null>,
  name: string,
): string | null {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const element = ref.current;
      if (!element || typeof MutationObserver === 'undefined') return noop;
      const observer = new MutationObserver(onChange);
      observer.observe(element, { attributes: true, attributeFilter: [name] });
      return () => observer.disconnect();
    },
    [ref, name],
  );
  return useSyncExternalStore(
    subscribe,
    () => ref.current?.getAttribute(name) ?? null,
    () => null,
  );
}

/** The rendered height of the referenced element in CSS pixels, or `null` before it is measured. */
export function useObservedHeight(ref: RefObject<HTMLElement | null>): number | null {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const element = ref.current;
      if (!element || typeof ResizeObserver === 'undefined') return noop;
      const observer = new ResizeObserver(onChange);
      observer.observe(element);
      return () => observer.disconnect();
    },
    [ref],
  );
  return useSyncExternalStore(
    subscribe,
    () => {
      const height = ref.current?.getBoundingClientRect().height;
      return height ? Math.round(height * 100) / 100 : null;
    },
    () => null,
  );
}

const POLITE_REGION = '[data-panux-announcer] [aria-live="polite"]';

function readAnnouncer(): string {
  return document.querySelector(POLITE_REGION)?.textContent ?? '';
}

function subscribeAnnouncer(onChange: () => void): () => void {
  if (typeof MutationObserver === 'undefined') return noop;
  // `announce()` appends its root to the body on first use and writes the
  // message into the polite region later, so watch the body's subtree for both.
  const observer = new MutationObserver(onChange);
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  return () => observer.disconnect();
}

/**
 * The text currently in the global polite live region that `announce()` from
 * `@panux-ui/core` writes (`div[data-panux-announcer] [aria-live="polite"]`),
 * which is what a screen reader is given. Empty until a message is written and
 * after it is cleared (seven seconds by default).
 */
export function useAnnouncerText(): string {
  return useSyncExternalStore(subscribeAnnouncer, readAnnouncer, () => '');
}
