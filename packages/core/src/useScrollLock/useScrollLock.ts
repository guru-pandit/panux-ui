'use client';

import { useEffect } from 'react';

interface ScrollLockState {
  /** How many active locks hold the page. */
  count: number;
  /** Puts back the exact inline values captured by the first lock. */
  restore: (() => void) | null;
}

/**
 * Versioned `globalThis` key: ESM and CJS copies of this module, and any
 * duplicate bundle, share one lock count, so two overlays that each lock the
 * page never unlock it while the other is still open.
 */
const STATE_KEY = Symbol.for('@panux-ui/core/use-scroll-lock@1');

type GlobalWithState = { [STATE_KEY]?: ScrollLockState };

function getState(): ScrollLockState {
  const host = globalThis as GlobalWithState;
  let state = host[STATE_KEY];
  if (!state) {
    state = { count: 0, restore: null };
    host[STATE_KEY] = state;
  }
  return state;
}

/** Remembers one inline declaration exactly (value and priority, including "not set") and returns a function that puts it back. */
function captureInline(style: CSSStyleDeclaration, property: string): () => void {
  const value = style.getPropertyValue(property);
  const priority = style.getPropertyPriority(property);
  return () => {
    if (value === '') style.removeProperty(property);
    else style.setProperty(property, value, priority);
  };
}

function lockPage(): void {
  const root = document.documentElement;
  const { style } = root;
  const restoreOverflow = captureInline(style, 'overflow');
  const restorePadding = captureInline(style, 'padding-inline-end');

  // The width the scrollbar takes: hiding it would make the page jump sideways
  // by this much, so the same amount is added as padding on the inline-end side.
  const gutter = Math.max(0, window.innerWidth - root.clientWidth);
  if (gutter > 0) {
    // Add to whatever padding the page already has (from a stylesheet or inline).
    const existing = parseFloat(getComputedStyle(root).getPropertyValue('padding-inline-end')) || 0;
    style.setProperty('padding-inline-end', `${existing + gutter}px`);
  }
  style.setProperty('overflow', 'hidden');

  getState().restore = () => {
    restoreOverflow();
    restorePadding();
  };
}

/**
 * Takes one lock on page scrolling and returns a function that releases it.
 * The first lock measures the scrollbar gutter and hides the root scrollbar;
 * the last release restores the previous inline values. Safe to call more than
 * once per release function. Does nothing on the server.
 */
function acquire(): () => void {
  if (typeof document === 'undefined') return () => {};
  const state = getState();
  if (state.count === 0) lockPage();
  state.count += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    state.count -= 1;
    if (state.count === 0) {
      state.restore?.();
      state.restore = null;
    }
  };
}

export interface UseScrollLockOptions {
  /**
   * Whether the lock is held. Turning it off, or unmounting, releases this
   * hook's lock; the page unlocks when the last lock is released.
   * @default true
   */
  enabled?: boolean;
}

/**
 * Locks page scroll while `enabled` (an option, default `true`), without a layout shift. It sets
 * `overflow: hidden` on `document.documentElement` and adds the width of the
 * scrollbar that disappears (`window.innerWidth - documentElement.clientWidth`)
 * to the root's `padding-inline-end`, on top of any padding the root already
 * has, so fixed-width content does not jump sideways. Both are written through
 * the CSSOM (never a `style` attribute string), so a strict `style-src`
 * Content-Security-Policy allows it.
 *
 * Locks are reference counted across the whole page: a second overlay that
 * locks while the first is open adds to the count, and the page unlocks, with
 * the exact inline values it had before the first lock (empty ones included),
 * only when the last lock is released. It only runs in an effect, so it is safe
 * to render on the server.
 *
 * Content that is `position: fixed` and sticks to the right edge still shifts
 * by the scrollbar width; give it the same compensation if that matters.
 */
export function useScrollLock({ enabled = true }: UseScrollLockOptions = {}): void {
  useEffect(() => {
    if (!enabled) return;
    return acquire();
  }, [enabled]);
}
