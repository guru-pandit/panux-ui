import { act, renderHook } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAction, type ActionState } from './useAction';

function deferred() {
  let resolve!: () => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useAction', () => {
  it('starts idle with no error', () => {
    const { result } = renderHook(() => useAction(() => {}));
    expect(result.current.state).toBe('idle');
    expect(result.current.error).toBeUndefined();
  });

  it('goes idle -> pending -> success and resolves { status: success }', async () => {
    const d = deferred();
    const { result } = renderHook(() => useAction(() => d.promise));
    let outcome!: Promise<unknown>;
    act(() => {
      outcome = result.current.run();
    });
    expect(result.current.state).toBe('pending');
    await act(async () => {
      d.resolve();
      await outcome;
    });
    expect(result.current.state).toBe('success');
    await expect(outcome).resolves.toEqual({ status: 'success' });
  });

  it('goes pending -> error on rejection, exposes the error, and run never rejects', async () => {
    const boom = new Error('boom');
    const d = deferred();
    const { result } = renderHook(() => useAction(() => d.promise));
    let outcome!: Promise<unknown>;
    act(() => {
      outcome = result.current.run();
    });
    await act(async () => {
      d.reject(boom);
      await outcome;
    });
    expect(result.current.state).toBe('error');
    expect(result.current.error).toBe(boom);
    await expect(outcome).resolves.toEqual({ status: 'error', error: boom });
  });

  it('runs again from success and from error', async () => {
    let fail = false;
    const handler = vi.fn(async () => {
      if (fail) throw new Error('x');
    });
    const { result } = renderHook(() => useAction(handler));
    await act(async () => {
      await result.current.run();
    });
    expect(result.current.state).toBe('success');
    fail = true;
    await act(async () => {
      await result.current.run();
    });
    expect(result.current.state).toBe('error');
    fail = false;
    await act(async () => {
      await result.current.run();
    });
    expect(result.current.state).toBe('success');
    expect(result.current.error).toBeUndefined();
    expect(handler).toHaveBeenCalledTimes(3);
  });

  it('forwards args to the handler', async () => {
    const handler = vi.fn(async (_a: string, _b: number) => {});
    const { result } = renderHook(() => useAction(handler));
    await act(async () => {
      await result.current.run('a', 2);
    });
    expect(handler).toHaveBeenCalledWith('a', 2);
  });

  it('treats a synchronous non-thenable handler as success without leaving idle', async () => {
    const seen: ActionState[] = [];
    const { result } = renderHook(() =>
      useAction(() => {}, { onStateChange: (s) => seen.push(s) }),
    );
    let outcome!: Promise<unknown>;
    act(() => {
      outcome = result.current.run();
    });
    expect(result.current.state).toBe('idle');
    await expect(outcome).resolves.toEqual({ status: 'success' });
    expect(seen).toEqual([]);
  });

  it('treats a synchronous throw as an error', async () => {
    const boom = new Error('sync');
    const { result } = renderHook(() =>
      useAction(() => {
        throw boom;
      }),
    );
    let outcome!: Promise<unknown>;
    act(() => {
      outcome = result.current.run();
    });
    expect(result.current.state).toBe('error');
    expect(result.current.error).toBe(boom);
    await expect(outcome).resolves.toEqual({ status: 'error', error: boom });
  });

  it('ignores re-entry while pending: same promise, handler called once', async () => {
    const d = deferred();
    const handler = vi.fn(() => d.promise);
    const { result } = renderHook(() => useAction(handler));
    let first!: Promise<unknown>;
    let second!: Promise<unknown>;
    act(() => {
      first = result.current.run();
      second = result.current.run();
    });
    expect(second).toBe(first);
    expect(handler).toHaveBeenCalledTimes(1);
    await act(async () => {
      d.resolve();
      await first;
    });
  });

  it('reset from pending returns to idle and discards the late result', async () => {
    const d = deferred();
    const { result } = renderHook(() => useAction(() => d.promise));
    let outcome!: Promise<unknown>;
    act(() => {
      outcome = result.current.run();
    });
    act(() => result.current.reset());
    expect(result.current.state).toBe('idle');
    await act(async () => {
      d.resolve();
      await outcome;
    });
    expect(result.current.state).toBe('idle');
  });

  it('reset from success and error returns to idle', async () => {
    const { result } = renderHook(() => useAction(async () => {}));
    await act(async () => {
      await result.current.run();
    });
    act(() => result.current.reset());
    expect(result.current.state).toBe('idle');

    const failing = renderHook(() =>
      useAction(async () => {
        throw new Error('x');
      }),
    );
    await act(async () => {
      await failing.result.current.run();
    });
    expect(failing.result.current.state).toBe('error');
    act(() => failing.result.current.reset());
    expect(failing.result.current.state).toBe('idle');
    expect(failing.result.current.error).toBeUndefined();
  });

  it('a stale resolution never overwrites a newer run', async () => {
    const first = deferred();
    const second = deferred();
    const queue = [first, second];
    const { result } = renderHook(() => useAction(() => queue.shift()!.promise));
    let p1!: Promise<unknown>;
    let p2!: Promise<unknown>;
    act(() => {
      p1 = result.current.run();
    });
    act(() => result.current.reset());
    act(() => {
      p2 = result.current.run();
    });
    await act(async () => {
      first.reject(new Error('stale'));
      await p1;
    });
    expect(result.current.state).toBe('pending');
    expect(result.current.error).toBeUndefined();
    await act(async () => {
      second.resolve();
      await p2;
    });
    expect(result.current.state).toBe('success');
  });

  it.each([
    ['success', async () => {}],
    [
      'error',
      async () => {
        throw new Error('x');
      },
    ],
  ])('resetAfter returns to idle after %s', async (expected, handler) => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useAction(handler, { resetAfter: 1000 }));
    await act(async () => {
      await result.current.run();
    });
    expect(result.current.state).toBe(expected);
    act(() => {
      vi.advanceTimersByTime(999);
    });
    expect(result.current.state).toBe(expected);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.state).toBe('idle');
  });

  it.each([0, -1, Number.NaN, Infinity, -Infinity, 2_147_483_648])(
    'never resets when resetAfter is %s (the state stays until reset or the next run)',
    async (value) => {
      vi.useFakeTimers();
      const { result } = renderHook(() => useAction(async () => {}, { resetAfter: value }));
      await act(async () => {
        await result.current.run();
      });
      expect(result.current.state).toBe('success');
      expect(vi.getTimerCount()).toBe(0);
      act(() => {
        vi.advanceTimersByTime(10 * 60 * 1000);
      });
      expect(result.current.state).toBe('success');
    },
  );

  it('still resets at the largest allowed delay, 2147483647 ms', async () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useAction(async () => {}, { resetAfter: 2_147_483_647 }));
    await act(async () => {
      await result.current.run();
    });
    expect(vi.getTimerCount()).toBe(1);
    act(() => {
      vi.advanceTimersByTime(2_147_483_646);
    });
    expect(result.current.state).toBe('success');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.state).toBe('idle');
  });

  it('does not re-render when a transition leaves state and error unchanged', async () => {
    let renders = 0;
    const { result } = renderHook(() => {
      renders += 1;
      return useAction(() => {});
    });
    const before = renders;
    // A synchronous handler keeps the state idle: no snapshot change, no render.
    await act(async () => {
      await result.current.run();
    });
    expect(renders).toBe(before);
    act(() => result.current.reset());
    expect(renders).toBe(before);
    expect(result.current.state).toBe('idle');
  });

  it('a synchronous handler moves success or error back to idle', async () => {
    let fail = false;
    const { result } = renderHook(() =>
      useAction(() => {
        if (fail) throw new Error('sync');
      }),
    );
    fail = true;
    await act(async () => {
      await result.current.run();
    });
    expect(result.current.state).toBe('error');
    fail = false;
    await act(async () => {
      await result.current.run();
    });
    expect(result.current.state).toBe('idle');
    expect(result.current.error).toBeUndefined();
  });

  it('a new run clears a pending reset timer', async () => {
    vi.useFakeTimers();
    const d = deferred();
    let first = true;
    const { result } = renderHook(() =>
      useAction(
        () => {
          if (first) {
            first = false;
            return Promise.resolve();
          }
          return d.promise;
        },
        { resetAfter: 1000 },
      ),
    );
    await act(async () => {
      await result.current.run();
    });
    expect(vi.getTimerCount()).toBe(1);
    act(() => {
      void result.current.run();
    });
    expect(vi.getTimerCount()).toBe(0);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current.state).toBe('pending');
    await act(async () => {
      d.resolve();
      await Promise.resolve();
    });
  });

  it('reset clears a pending reset timer', async () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useAction(async () => {}, { resetAfter: 1000 }));
    await act(async () => {
      await result.current.run();
    });
    act(() => result.current.reset());
    expect(vi.getTimerCount()).toBe(0);
  });

  it('unmount mid-flight sets no state and leaves no timers', async () => {
    vi.useFakeTimers();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const d = deferred();
    const onStateChange = vi.fn();
    const { result, unmount } = renderHook(() =>
      useAction(() => d.promise, { resetAfter: 1000, onStateChange }),
    );
    let outcome!: Promise<unknown>;
    act(() => {
      outcome = result.current.run();
    });
    unmount();
    d.resolve();
    await outcome;
    expect(onStateChange).toHaveBeenCalledTimes(1); // only 'pending'
    expect(vi.getTimerCount()).toBe(0);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('unmount clears a pending reset timer', async () => {
    vi.useFakeTimers();
    const { result, unmount } = renderHook(() => useAction(async () => {}, { resetAfter: 1000 }));
    await act(async () => {
      await result.current.run();
    });
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('calls onStateChange once per state change', async () => {
    const seen: ActionState[] = [];
    const { result } = renderHook(() =>
      useAction(async () => {}, { onStateChange: (s) => seen.push(s) }),
    );
    await act(async () => {
      await result.current.run();
    });
    act(() => result.current.reset());
    act(() => result.current.reset());
    expect(seen).toEqual(['pending', 'success', 'idle']);
  });

  it('uses the latest handler without changing run identity', async () => {
    const a = vi.fn(async () => {});
    const b = vi.fn(async () => {});
    const { result, rerender } = renderHook(({ h }) => useAction(h), { initialProps: { h: a } });
    const run = result.current.run;
    rerender({ h: b });
    expect(result.current.run).toBe(run);
    await act(async () => {
      await result.current.run();
    });
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledTimes(1);
  });

  it('works under StrictMode', async () => {
    const wrapper = ({ children }: { children: ReactNode }) => <StrictMode>{children}</StrictMode>;
    const handler = vi.fn(async () => {});
    const { result } = renderHook(() => useAction(handler, { resetAfter: 50 }), { wrapper });
    await act(async () => {
      await result.current.run();
    });
    expect(result.current.state).toBe('success');
    expect(handler).toHaveBeenCalledTimes(1);
  });
});

/**
 * Collects errors re-thrown from a microtask (`queueMicrotask(() => { throw e })`)
 * instead of letting them fail the run as uncaught exceptions. Everything else
 * queued still runs.
 */
function captureAsyncErrors(): unknown[] {
  const errors: unknown[] = [];
  const real = globalThis.queueMicrotask.bind(globalThis);
  vi.spyOn(globalThis, 'queueMicrotask').mockImplementation((callback) =>
    real(() => {
      try {
        callback();
      } catch (error) {
        errors.push(error);
      }
    }),
  );
  return errors;
}

describe('useAction hostile thenables', () => {
  it('a then getter that throws goes to error, and run still resolves', async () => {
    const boom = new Error('getter');
    const hostile = {
      get then(): never {
        throw boom;
      },
    };
    const { result } = renderHook(() => useAction(() => hostile as unknown as PromiseLike<void>));
    let outcome!: Promise<unknown>;
    act(() => {
      outcome = result.current.run();
    });
    await act(async () => {
      await outcome;
    });
    await expect(outcome).resolves.toEqual({ status: 'error', error: boom });
    expect(result.current.state).toBe('error');
    expect(result.current.error).toBe(boom);
  });

  it('a thenable whose then throws goes to error', async () => {
    const boom = new Error('then');
    const thenable = {
      then(): never {
        throw boom;
      },
    };
    const { result } = renderHook(() => useAction(() => thenable as unknown as PromiseLike<void>));
    let outcome!: Promise<unknown>;
    act(() => {
      outcome = result.current.run();
    });
    await act(async () => {
      await outcome;
    });
    await expect(outcome).resolves.toEqual({ status: 'error', error: boom });
    expect(result.current.state).toBe('error');
  });
});

describe('useAction consumer callbacks that throw', () => {
  async function drive(
    handler: () => PromiseLike<void> | void,
    onStateChange: (state: ActionState) => void,
  ) {
    const hook = renderHook(() => useAction(handler, { resetAfter: 1000, onStateChange }));
    let outcome!: Promise<unknown>;
    act(() => {
      outcome = hook.result.current.run();
    });
    return { ...hook, outcome: () => outcome };
  }

  it('onStateChange throwing on pending: still pending, then success, timer scheduled, error re-thrown once', async () => {
    vi.useFakeTimers();
    const errors = captureAsyncErrors();
    const boom = new Error('cb-pending');
    const d = deferred();
    const { result, outcome } = await drive(
      () => d.promise,
      (state) => {
        if (state === 'pending') throw boom;
      },
    );
    expect(result.current.state).toBe('pending');
    await act(async () => {
      d.resolve();
      await outcome();
    });
    await expect(outcome()).resolves.toEqual({ status: 'success' });
    expect(result.current.state).toBe('success');
    expect(errors).toEqual([boom]);
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.state).toBe('idle');
  });

  it('onStateChange throwing on success: run resolves, the reset timer is scheduled, error re-thrown once', async () => {
    vi.useFakeTimers();
    const errors = captureAsyncErrors();
    const boom = new Error('cb-success');
    const d = deferred();
    const { result, outcome } = await drive(
      () => d.promise,
      (state) => {
        if (state === 'success') throw boom;
      },
    );
    await act(async () => {
      d.resolve();
      await outcome();
    });
    await expect(outcome()).resolves.toEqual({ status: 'success' });
    expect(result.current.state).toBe('success');
    expect(errors).toEqual([boom]);
    expect(vi.getTimerCount()).toBe(1);
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.state).toBe('idle');
  });

  it('onStateChange throwing on error: run resolves with the handler error, not the callback error', async () => {
    vi.useFakeTimers();
    const errors = captureAsyncErrors();
    const boom = new Error('cb-error');
    const failure = new Error('handler');
    const d = deferred();
    const { result, outcome } = await drive(
      () => d.promise,
      (state) => {
        if (state === 'error') throw boom;
      },
    );
    await act(async () => {
      d.reject(failure);
      await outcome();
    });
    await expect(outcome()).resolves.toEqual({ status: 'error', error: failure });
    expect(result.current.state).toBe('error');
    expect(result.current.error).toBe(failure);
    expect(errors).toEqual([boom]);
    expect(vi.getTimerCount()).toBe(1);
  });

  it('a throwing callback with a synchronously throwing handler: run does not reject', async () => {
    const errors = captureAsyncErrors();
    const boom = new Error('cb');
    const failure = new Error('sync');
    const { result } = renderHook(() =>
      useAction(
        () => {
          throw failure;
        },
        {
          onStateChange: () => {
            throw boom;
          },
        },
      ),
    );
    let outcome!: Promise<unknown>;
    act(() => {
      outcome = result.current.run();
    });
    await act(async () => {
      await outcome;
    });
    await expect(outcome).resolves.toEqual({ status: 'error', error: failure });
    expect(errors).toEqual([boom]);
  });
});
