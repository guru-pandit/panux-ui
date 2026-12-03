'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { normalizeDelay } from '../announce/normalizeDelay';

export type ActionState = 'idle' | 'pending' | 'success' | 'error';

export type ActionResult = { status: 'success' } | { status: 'error'; error: unknown };

export interface UseActionOptions<Result = void> {
  /**
   * Milliseconds after entering `success` or `error` before returning to
   * `idle`. Only a finite number from just above `0` up to `2147483647` (the
   * largest delay a timer supports) schedules a reset. Omitted, `0`, a negative
   * number, `NaN`, `Infinity` and anything above `2147483647` mean the state
   * stays until `reset` or the next `run`.
   */
  resetAfter?: number;
  /**
   * Called once per state change, with the new state, after the hook's own
   * state and reset timer are settled. If it throws, the error is re-thrown
   * asynchronously (see `useAction`) and the lifecycle carries on unharmed.
   */
  onStateChange?: (state: ActionState) => void;
  /**
   * Decides where a handler that RESOLVES (returns a thenable that fulfils)
   * ends: `'success'` (the default, and what happens without this option) or
   * `'idle'`, for a resolved value that is not a success, such as a map of
   * validation errors the server returned. It receives the resolved value,
   * runs once per resolution (never for a rejection, a synchronous return or a
   * discarded run) and its result is read at that moment. With `'idle'` the
   * state goes `pending -> idle`: `success` is never entered, so no
   * `resetAfter` timer starts, and `run` still resolves with
   * `{ status: 'success' }` because the handler did not fail. A synchronous
   * handler already ends at `idle`, so it is not passed to this function. If it
   * throws, the run ends as an error, like a rejection. Any other return value
   * is treated as `'success'`.
   */
  resolveAs?: (value: Result) => 'success' | 'idle';
}

export interface UseActionReturn<Args extends unknown[]> {
  state: ActionState;
  /** The rejection or thrown value. Undefined unless `state` is `'error'`. */
  error: unknown;
  /** Runs the handler. Never rejects; resolves with the outcome. Ignored while pending (returns the in-flight promise). */
  run: (...args: Args) => Promise<ActionResult>;
  /** Returns to `idle`. From `pending` the in-flight result is discarded. */
  reset: () => void;
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return (
    value !== null &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof (value as { then?: unknown }).then === 'function'
  );
}

/**
 * Tracks the lifecycle of an async action: `idle -> pending -> success | error`.
 *
 * A handler that returns a thenable moves the state to `pending`, then to
 * `success` on resolution or `error` on rejection. A handler that returns
 * synchronously (a non-thenable) has nothing to wait for: it moves `success`
 * or `error` from an earlier run back to `idle`, and `run` resolves with
 * `success`; a handler that throws synchronously goes to `error` exactly like
 * a rejection. `run` never rejects. While `pending`, `run` is ignored: it
 * returns the in-flight promise and does not call the handler again. `reset`
 * returns to `idle` from any state; from `pending` it discards the in-flight
 * result, so a late resolution never overwrites newer state (each run carries
 * an id). With a valid `resetAfter` (see its option), `success` and `error` return to
 * `idle` after that many milliseconds; the timer is cleared by `reset`, by a new `run` and on
 * unmount, and nothing sets state after unmount.
 *
 * A consumer callback that throws (`onStateChange`) never corrupts the
 * lifecycle: the state, the reset timer and the handler's promise are already
 * settled when it is called, and the error is re-thrown asynchronously from a
 * microtask, so it surfaces as an uncaught error (`window.onerror`,
 * `uncaughtException`) exactly as if it had been thrown from an event handler,
 * and `run` still never rejects. A handler that throws, rejects or returns a
 * thenable whose `then` throws (or whose `then` getter throws) goes to `error`.
 *
 * The optional `resolveAs` (see {@link UseActionOptions}) lets a handler that
 * resolves with a value that is not a success, such as a map of validation
 * errors, end at `idle` instead of `success`. Without it nothing changes, and a
 * handler typed as before (`void | PromiseLike<void>`) still type-checks.
 *
 * The hook does not announce, sets no attributes and has no strings.
 * Components compose it with `announce()` from `@panux-ui/core/announce` for
 * screen-reader feedback and expose `state` as `data-state` for styling.
 */
export function useAction<Args extends unknown[] = [], Result = void>(
  handler: (...args: Args) => Result | PromiseLike<Result>,
  { resetAfter, onStateChange, resolveAs }: UseActionOptions<Result> = {},
): UseActionReturn<Args> {
  const [snapshot, setSnapshot] = useState<{ state: ActionState; error: unknown }>({
    state: 'idle',
    error: undefined,
  });

  const handlerRef = useRef(handler);
  handlerRef.current = handler;
  const resetAfterRef = useRef(resetAfter);
  resetAfterRef.current = resetAfter;
  const onStateChangeRef = useRef(onStateChange);
  onStateChangeRef.current = onStateChange;
  const resolveAsRef = useRef(resolveAs);
  resolveAsRef.current = resolveAs;

  const stateRef = useRef<ActionState>('idle');
  const runIdRef = useRef(0);
  const inflightRef = useRef<Promise<ActionResult> | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // A throwing consumer callback must not leave the lifecycle half-updated
  // (stuck pending, a skipped reset timer, an orphaned handler promise), and
  // swallowing it would hide the bug. So it is re-thrown from a microtask: that
  // reports it as an uncaught error in every runtime that supports React 19
  // (`reportError` is missing from Node, `queueMicrotask` is in all of them),
  // without unwinding through `run`, which must never reject.
  const notify = useCallback((state: ActionState) => {
    try {
      onStateChangeRef.current?.(state);
    } catch (error) {
      queueMicrotask(() => {
        throw error;
      });
    }
  }, []);

  const transition = useCallback(
    (state: ActionState, error?: unknown) => {
      if (!mountedRef.current) return;
      clearTimer();
      const changed = stateRef.current !== state;
      stateRef.current = state;
      const nextError = state === 'error' ? error : undefined;
      // Same state and same error: keep the previous snapshot so React skips the render.
      setSnapshot((previous) =>
        previous.state === state && Object.is(previous.error, nextError)
          ? previous
          : { state, error: nextError },
      );
      const delay = normalizeDelay(resetAfterRef.current);
      if ((state === 'success' || state === 'error') && delay !== undefined) {
        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          transition('idle');
        }, delay);
      }
      // Last: state and timer are settled before consumer code runs.
      if (changed) notify(state);
    },
    [clearTimer, notify],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      runIdRef.current += 1;
      inflightRef.current = null;
      clearTimer();
    };
  }, [clearTimer]);

  const run = useCallback(
    (...args: Args): Promise<ActionResult> => {
      if (inflightRef.current) return inflightRef.current;
      clearTimer();
      const id = ++runIdRef.current;

      const fail = (error: unknown): ActionResult => {
        if (id === runIdRef.current) {
          inflightRef.current = null;
          transition('error', error);
        }
        return { status: 'error', error };
      };
      const succeed = (value: Result): ActionResult => {
        if (id === runIdRef.current) {
          let target: 'success' | 'idle' = 'success';
          try {
            target = resolveAsRef.current?.(value) === 'idle' ? 'idle' : 'success';
          } catch (error) {
            return fail(error);
          }
          inflightRef.current = null;
          transition(target);
        }
        return { status: 'success' };
      };

      let returned: Result | PromiseLike<Result>;
      let thenable: boolean;
      try {
        returned = handlerRef.current(...args);
        // Inside the try: reading `then` can throw (a hostile getter, a Proxy).
        thenable = isThenable(returned);
      } catch (error) {
        return Promise.resolve(fail(error));
      }

      if (!thenable) {
        // Synchronous handler: nothing to wait for, so the state stays idle.
        transition('idle');
        return Promise.resolve({ status: 'success' });
      }

      transition('pending');
      const inflight = Promise.resolve(returned as PromiseLike<Result>).then(succeed, fail);
      inflightRef.current = inflight;
      return inflight;
    },
    [clearTimer, transition],
  );

  const reset = useCallback(() => {
    runIdRef.current += 1;
    inflightRef.current = null;
    transition('idle');
  }, [transition]);

  return { state: snapshot.state, error: snapshot.error, run, reset };
}
