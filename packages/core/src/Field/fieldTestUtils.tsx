import { act } from '@testing-library/react';
import { vi } from 'vitest';

/** Lets resolved promises settle and React flush the resulting state updates. */
export async function settle(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

export function deferred<T = string | null | undefined>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

export function removeAnnouncer(): void {
  document.querySelector('[data-panux-announcer]')?.remove();
}

export function politeRegion(): HTMLElement | null {
  return document.querySelector('[data-panux-announcer] [aria-live="polite"]');
}

/** Runs `callback` while React's expected error logging for a thrown render is silenced. */
export function silenceConsoleError<T>(callback: () => T): T {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    return callback();
  } finally {
    spy.mockRestore();
  }
}
