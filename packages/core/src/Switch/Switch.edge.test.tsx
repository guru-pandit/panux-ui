import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { announce } from '../announce/announce';
import { FormRoot } from '../Form/Form';
import { deferred, SwitchFixture } from '../Checkbox/toggleTestUtils';
import type { ActionState } from './Switch';

vi.mock('../announce/announce', () => ({ announce: vi.fn() }));

const input = () => screen.getByTestId('input') as HTMLInputElement;
const stateOf = () => screen.getByTestId('root').getAttribute('data-state');
const flush = () =>
  act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
const click = () => act(() => void fireEvent.click(input()));

beforeEach(() => {
  vi.mocked(announce).mockClear();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('Switch edge: what onAction returns', () => {
  it.each([
    ['a number', () => 42],
    ['an object without then', () => ({ ok: true })],
    ['null', () => null],
    ['a string', () => 'saved'],
  ])(
    '%s is a synchronous return: the state stays idle and the flip stands',
    async (_label, action) => {
      const onStateChange = vi.fn();
      render(
        <SwitchFixture onAction={action as unknown as () => void} onStateChange={onStateChange} />,
      );
      await click();
      await flush();
      expect(stateOf()).toBe('idle');
      expect(input().checked).toBe(true);
      expect(onStateChange).not.toHaveBeenCalled();
    },
  );

  it('a custom thenable that resolves ends in success, one that rejects reverts', async () => {
    vi.useFakeTimers();
    const resolving = {
      then: (resolve: (value: unknown) => void) => resolve(1),
    } as PromiseLike<unknown>;
    const rejecting = {
      then: (_resolve: unknown, reject: (reason: unknown) => void) => reject(new Error('no')),
    } as PromiseLike<unknown>;
    const { rerender } = render(<SwitchFixture onAction={() => resolving} />);
    await click();
    await flush();
    expect(stateOf()).toBe('success');
    expect(input().checked).toBe(true);
    rerender(<SwitchFixture onAction={() => rejecting} />);
    await click();
    await flush();
    expect(stateOf()).toBe('error');
    expect(input().checked).toBe(true);
  });

  it('a synchronous throw does not leave the switch blocked: the next flip runs', async () => {
    let attempt = 0;
    const onAction = vi.fn(() => {
      attempt += 1;
      if (attempt === 1) throw new Error('first');
    });
    render(<SwitchFixture onAction={onAction} resetAfter={0} />);
    await click();
    await flush();
    expect(stateOf()).toBe('error');
    expect(input().checked).toBe(false);
    await click();
    await flush();
    expect(onAction).toHaveBeenCalledTimes(2);
    expect(input().checked).toBe(true);
    expect(stateOf()).toBe('idle');
  });
});

describe('Switch edge: controlled parent', () => {
  it('a parent that ignores the change keeps the display, and the lifecycle still completes without a stuck pending', async () => {
    vi.useFakeTimers();
    const pending = deferred();
    render(
      <SwitchFixture checked={false} onCheckedChange={() => {}} onAction={() => pending.promise} />,
    );
    await click();
    expect(input().checked).toBe(false);
    expect(stateOf()).toBe('pending');
    await act(async () => pending.resolve());
    await flush();
    expect(stateOf()).toBe('success');
    await act(async () => void vi.advanceTimersByTime(2000));
    expect(stateOf()).toBe('idle');
    expect(input().checked).toBe(false);
  });

  it('a parent that accepts follows the flip, and a rejection hands back the previous value', async () => {
    const pending = deferred();
    const seen: boolean[] = [];
    function Parent() {
      const [on, setOn] = useState(false);
      return (
        <SwitchFixture
          checked={on}
          onCheckedChange={(next) => {
            seen.push(next);
            setOn(next);
          }}
          onAction={() => pending.promise}
        />
      );
    }
    render(<Parent />);
    await click();
    expect(input().checked).toBe(true);
    await act(async () => pending.reject(new Error('x')));
    await flush();
    expect(seen).toEqual([true, false]);
    expect(input().checked).toBe(false);
  });
});

describe('Switch edge: timers and unmount', () => {
  it('unmounting during the success wait clears the reset timer: nothing fires afterwards', async () => {
    vi.useFakeTimers();
    const onStateChange = vi.fn();
    const { unmount } = render(
      <SwitchFixture onAction={() => Promise.resolve()} onStateChange={onStateChange} />,
    );
    await click();
    await flush();
    expect(stateOf()).toBe('success');
    onStateChange.mockClear();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    await act(async () => void vi.advanceTimersByTime(10_000));
    expect(onStateChange).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it('unmounting during the error wait clears the reset timer too', async () => {
    vi.useFakeTimers();
    const { unmount } = render(<SwitchFixture onAction={() => Promise.reject(new Error('x'))} />);
    await click();
    await flush();
    expect(stateOf()).toBe('error');
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('a rejection after unmount reverts nothing and calls onCheckedChange no more', async () => {
    const pending = deferred();
    const onCheckedChange = vi.fn();
    const { unmount } = render(
      <SwitchFixture onCheckedChange={onCheckedChange} onAction={() => pending.promise} />,
    );
    await click();
    onCheckedChange.mockClear();
    unmount();
    await act(async () => pending.reject(new Error('late')));
    await flush();
    expect(onCheckedChange).not.toHaveBeenCalled();
  });

  it('StrictMode: the whole lifecycle reports pending, success, idle exactly once each', async () => {
    vi.useFakeTimers();
    const states: ActionState[] = [];
    render(
      <StrictMode>
        <SwitchFixture
          onAction={() => Promise.resolve()}
          onStateChange={(next) => states.push(next)}
        />
      </StrictMode>,
    );
    await click();
    await flush();
    await act(async () => void vi.advanceTimersByTime(2000));
    expect(states).toEqual(['pending', 'success', 'idle']);
  });

  it('five flips in a row, each after the previous settled, run five actions in order', async () => {
    const calls: boolean[] = [];
    render(
      <SwitchFixture
        resetAfter={0}
        onAction={(next) => {
          calls.push(next);
          return Promise.resolve();
        }}
      />,
    );
    for (let index = 0; index < 5; index += 1) {
      await click();
      await flush();
    }
    expect(calls).toEqual([true, false, true, false, true]);
    expect(input().checked).toBe(true);
  });
});

describe('Switch edge: form reset while pending', () => {
  it('a reset button returns the display to the default at once without calling onCheckedChange, and the action still completes', async () => {
    vi.useFakeTimers();
    const pending = deferred();
    const onCheckedChange = vi.fn();
    render(
      <form>
        <SwitchFixture onCheckedChange={onCheckedChange} onAction={() => pending.promise} />
        <button type="reset">Reset</button>
      </form>,
    );
    await click();
    expect(input().checked).toBe(true);
    onCheckedChange.mockClear();
    await act(async () => void fireEvent.click(screen.getByText('Reset')));
    await act(async () => void vi.advanceTimersByTime(1));
    expect(input().checked).toBe(false);
    expect(onCheckedChange).not.toHaveBeenCalled();
    await act(async () => pending.resolve());
    await flush();
    expect(stateOf()).toBe('success');
    expect(input().checked).toBe(false);
  });

  it('a Form reset button does the same inside a Form', async () => {
    vi.useFakeTimers();
    const pending = deferred();
    render(
      <FormRoot onAction={() => {}}>
        <SwitchFixture name="wifi" onAction={() => pending.promise} />
        <button type="reset">Reset</button>
      </FormRoot>,
    );
    await click();
    await act(async () => void fireEvent.click(screen.getByText('Reset')));
    await act(async () => void vi.advanceTimersByTime(1));
    expect(input().checked).toBe(false);
    await act(async () => pending.resolve());
    await flush();
    expect(input().checked).toBe(false);
  });
});

describe('Switch edge: attributes', () => {
  it('keeps role=switch and never aria-checked, in every lifecycle state', async () => {
    const pending = deferred();
    render(<SwitchFixture onAction={() => pending.promise} resetAfter={0} />);
    expect(input()).toHaveAttribute('role', 'switch');
    expect(input()).not.toHaveAttribute('aria-checked');
    await click();
    expect(input()).not.toHaveAttribute('aria-checked');
    expect(input()).toHaveAttribute('role', 'switch');
    await act(async () => pending.resolve());
    await flush();
    expect(input()).not.toHaveAttribute('aria-checked');
  });

  it('aria-readonly follows read-only, aria-invalid follows invalid', () => {
    const { rerender } = render(<SwitchFixture />);
    expect(input()).not.toHaveAttribute('aria-readonly');
    expect(input()).not.toHaveAttribute('aria-invalid');
    rerender(<SwitchFixture readOnly invalid />);
    expect(input()).toHaveAttribute('aria-readonly', 'true');
    expect(input()).toHaveAttribute('aria-invalid', 'true');
  });
});
