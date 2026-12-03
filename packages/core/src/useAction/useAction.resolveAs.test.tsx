import { act, renderHook } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAction, type ActionState } from './useAction';

afterEach(() => {
  vi.useRealTimers();
});

const strict = ({ children }: { children: ReactNode }) => <StrictMode>{children}</StrictMode>;

describe.each([
  ['plain', undefined],
  ['StrictMode', strict],
])('useAction resolveAs (%s)', (_name, wrapper) => {
  it('a resolved value mapped to idle goes pending then idle, never success, and run still resolves success', async () => {
    const states: ActionState[] = [];
    const { result } = renderHook(
      () =>
        useAction<[], { errors: boolean }>(() => Promise.resolve({ errors: true }), {
          onStateChange: (state) => states.push(state),
          resolveAs: (value) => (value.errors ? 'idle' : 'success'),
        }),
      { wrapper },
    );
    let outcome!: Promise<unknown>;
    await act(async () => {
      outcome = result.current.run();
      await outcome;
    });
    expect(result.current.state).toBe('idle');
    expect(states).toEqual(['pending', 'idle']);
    await expect(outcome).resolves.toEqual({ status: 'success' });
  });

  it('a value mapped to success behaves as without the option', async () => {
    const { result } = renderHook(
      () =>
        useAction<[], string>(() => Promise.resolve('ok'), {
          resolveAs: () => 'success',
        }),
      { wrapper },
    );
    await act(async () => {
      await result.current.run();
    });
    expect(result.current.state).toBe('success');
  });

  it('receives the resolved value', async () => {
    const resolveAs = vi.fn((_value: number) => 'success' as const);
    const { result } = renderHook(
      () => useAction<[], number>(() => Promise.resolve(42), { resolveAs }),
      { wrapper },
    );
    await act(async () => {
      await result.current.run();
    });
    expect(resolveAs).toHaveBeenCalledWith(42);
  });

  it('idle starts no resetAfter timer and a later success still works', async () => {
    vi.useFakeTimers();
    const { result } = renderHook(
      () =>
        useAction<[boolean], boolean>((flag) => Promise.resolve(flag), {
          resetAfter: 50,
          resolveAs: (value) => (value ? 'idle' : 'success'),
        }),
      { wrapper },
    );
    await act(async () => {
      await result.current.run(true);
    });
    expect(result.current.state).toBe('idle');
    await act(async () => {
      await result.current.run(false);
    });
    expect(result.current.state).toBe('success');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60);
    });
    expect(result.current.state).toBe('idle');
  });

  it('a rejection ignores resolveAs and goes to error', async () => {
    const resolveAs = vi.fn(() => 'idle' as const);
    const { result } = renderHook(
      () =>
        useAction<[], void>(() => Promise.reject(new Error('x')), { resolveAs }),
      { wrapper },
    );
    await act(async () => {
      await result.current.run();
    });
    expect(result.current.state).toBe('error');
    expect(resolveAs).not.toHaveBeenCalled();
  });

  it('a synchronous handler does not call resolveAs and stays idle', async () => {
    const resolveAs = vi.fn(() => 'success' as const);
    const { result } = renderHook(
      () => useAction<[], string>(() => 'sync', { resolveAs }),
      { wrapper },
    );
    await act(async () => {
      await result.current.run();
    });
    expect(result.current.state).toBe('idle');
    expect(resolveAs).not.toHaveBeenCalled();
  });

  it('a resolveAs that throws ends the run as an error and run still never rejects', async () => {
    const boom = new Error('resolveAs broke');
    const { result } = renderHook(
      () =>
        useAction<[], string>(() => Promise.resolve('x'), {
          resolveAs: () => {
            throw boom;
          },
        }),
      { wrapper },
    );
    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.run();
    });
    expect(result.current.state).toBe('error');
    expect(result.current.error).toBe(boom);
    expect(outcome).toEqual({ status: 'error', error: boom });
  });

  it('a discarded run (reset while pending) never calls resolveAs', async () => {
    let release!: (value: string) => void;
    const resolveAs = vi.fn(() => 'idle' as const);
    const { result } = renderHook(
      () =>
        useAction<[], string>(
          () =>
            new Promise<string>((resolve) => {
              release = resolve;
            }),
          { resolveAs },
        ),
      { wrapper },
    );
    act(() => {
      void result.current.run();
    });
    act(() => result.current.reset());
    await act(async () => release('late'));
    expect(resolveAs).not.toHaveBeenCalled();
    expect(result.current.state).toBe('idle');
  });

  it('without the option a handler typed as before still resolves to success (back compatible)', async () => {
    const { result } = renderHook(() => useAction(() => Promise.resolve()), { wrapper });
    await act(async () => {
      await result.current.run();
    });
    expect(result.current.state).toBe('success');
  });
});
