/** The largest delay `setTimeout` honours: above this it fires immediately in browsers and Node. */
export const MAX_DELAY = 2_147_483_647;

/**
 * Turns a "milliseconds until X" option into a delay to schedule, or
 * `undefined` for "never". A delay that is not a finite number, is `0` or
 * negative, or is above 2147483647 (the largest value `setTimeout` supports,
 * so a bigger one would fire at once instead of waiting) means never.
 * Stateless and shared by `announce()` (`clearAfter`) and `useAction`
 * (`resetAfter`) so both read the option the same way. Internal: not a
 * package entry or subpath.
 */
export function normalizeDelay(ms: number | undefined): number | undefined {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0 || ms > MAX_DELAY) return undefined;
  return ms;
}
