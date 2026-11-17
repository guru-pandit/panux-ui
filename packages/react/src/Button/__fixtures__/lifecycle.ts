import { act } from '@testing-library/react';
import { vi } from 'vitest';

/**
 * Shared harness for the Button lifecycle tests. Not a component directory
 * entry: tsup derives its entries from `src/<Dir>/<Dir>.tsx`, so a fixture
 * under `__fixtures__` never becomes a subpath export.
 */

/** A promise the test settles by hand, so a pending state can be held open. */
export function deferred() {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Lets resolved promises settle and React flush the resulting state updates. */
export async function settle() {
  await act(async () => {
    await Promise.resolve();
  });
}

/** Removes the shared announcer root so each test starts without one. */
export function removeAnnouncer() {
  document.querySelector('[data-panux-announcer]')?.remove();
}

/** The real polite live region owned by `announce()`; null before the first announcement. */
export function politeRegion(): HTMLElement | null {
  return document.querySelector('[data-panux-announcer] [aria-live="polite"]');
}

/**
 * Advances fake timers past the announcer's 100 ms delay, then returns the
 * text every polite region holds. Call it only under `vi.useFakeTimers()`.
 */
export async function announced(): Promise<string> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(150);
  });
  return politeRegion()?.textContent ?? '';
}
