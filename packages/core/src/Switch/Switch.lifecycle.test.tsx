import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { announce } from '../announce/announce';
import { deferred, SwitchFixture, tick } from '../Checkbox/toggleTestUtils';
import type { ActionState } from './Switch';

// A mocked announcer counts calls exactly; the real live region is covered in Switch.announce.test.tsx.
vi.mock('../announce/announce', () => ({ announce: vi.fn() }));

const input = () => screen.getByTestId('input') as HTMLInputElement;
const PARTS = ['root', 'input', 'control', 'thumb', 'label'];
const stateOf = (id = 'root') => screen.getByTestId(id).getAttribute('data-state');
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

describe('Switch lifecycle: optimistic flip and pending', () => {
  it('without onAction the state stays idle and nothing is busy', async () => {
    render(<SwitchFixture />);
    await click();
    expect(input().checked).toBe(true);
    for (const id of PARTS) expect(stateOf(id)).toBe('idle');
    expect(input()).not.toHaveAttribute('aria-busy');
  });

  it('flips optimistically, calls onCheckedChange then onAction(checked, event), and is pending on every part with aria-busy on the input', async () => {
    const pending = deferred();
    const order: string[] = [];
    const onCheckedChange = vi.fn(() => order.push('change'));
    const onAction = vi.fn(() => {
      order.push('action');
      return pending.promise;
    });
    render(<SwitchFixture onCheckedChange={onCheckedChange} onAction={onAction} />);
    await click();
    expect(order).toEqual(['change', 'action']);
    expect(onAction).toHaveBeenCalledWith(true, expect.objectContaining({ type: 'change' }));
    expect((onAction.mock.calls[0] as unknown[])[1]).toHaveProperty('target', input());
    expect(input().checked).toBe(true);
    for (const id of PARTS) expect(stateOf(id)).toBe('pending');
    expect(input()).toHaveAttribute('aria-busy', 'true');
    // Focus stays reachable: pending is never the native disabled.
    expect(input()).not.toBeDisabled();
    expect(input()).not.toHaveAttribute('aria-disabled');
    await act(async () => pending.resolve());
  });

  it('a click while pending is preventDefault-ed and runs nothing', async () => {
    const pending = deferred();
    const onCheckedChange = vi.fn();
    const onAction = vi.fn(() => pending.promise);
    const onClick = vi.fn();
    render(
      <SwitchFixture
        onCheckedChange={onCheckedChange}
        onAction={onAction}
        inputProps={{ onClick }}
      />,
    );
    await click();
    expect(onClick).toHaveBeenCalledTimes(1);
    let notPrevented = true;
    await act(async () => {
      notPrevented = fireEvent.click(input());
      fireEvent.click(screen.getByTestId('label'));
    });
    // The blocked click's write-back of the displayed state runs one task later by design.
    await tick();
    expect(notPrevented).toBe(false);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onCheckedChange).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(input().checked).toBe(true);
    await act(async () => pending.resolve());
  });

  it('a form reset while an action is pending: a later rejection reverts to the default, not to the value from before the reset', async () => {
    const failing = deferred();
    let call = 0;
    const onAction = vi.fn(() => (++call === 1 ? Promise.resolve() : failing.promise));
    render(
      <form data-testid="form">
        <SwitchFixture onAction={onAction} />
      </form>,
    );
    await click();
    await flush();
    expect(input().checked).toBe(true);
    // Off again: pending, and the value before this flip was on.
    await click();
    expect(input().checked).toBe(false);
    expect(stateOf()).toBe('pending');
    act(() => void fireEvent.reset(screen.getByTestId('form')));
    expect(input().checked).toBe(false);
    await act(async () => {
      failing.reject(new Error('nope'));
      await Promise.resolve();
    });
    await flush();
    expect(stateOf()).toBe('error');
    expect(input().checked).toBe(false);
  });

  it('two clicks in the same task run the action once', async () => {
    const pending = deferred();
    const onAction = vi.fn(() => pending.promise);
    render(<SwitchFixture onAction={onAction} />);
    await act(async () => {
      fireEvent.click(input());
      fireEvent.click(input());
    });
    expect(onAction).toHaveBeenCalledTimes(1);
    await act(async () => pending.resolve());
  });

  it('a synchronous handler leaves the state idle', async () => {
    const onAction = vi.fn();
    render(<SwitchFixture onAction={onAction} />);
    await click();
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(stateOf()).toBe('idle');
    expect(input().checked).toBe(true);
  });

  it('does not run onAction while disabled or read-only', async () => {
    const onAction = vi.fn();
    const { rerender } = render(<SwitchFixture onAction={onAction} disabled />);
    await click();
    rerender(<SwitchFixture onAction={onAction} readOnly />);
    await click();
    expect(onAction).not.toHaveBeenCalled();
  });
});

describe('Switch lifecycle: success', () => {
  it('moves to success on resolution, drops aria-busy and returns to idle after 2000 ms by default', async () => {
    vi.useFakeTimers();
    const pending = deferred();
    render(<SwitchFixture onAction={() => pending.promise} />);
    await click();
    await act(async () => pending.resolve());
    await flush();
    for (const id of PARTS) expect(stateOf(id)).toBe('success');
    expect(input()).not.toHaveAttribute('aria-busy');
    expect(input().checked).toBe(true);
    await act(async () => void vi.advanceTimersByTime(1999));
    expect(stateOf()).toBe('success');
    await act(async () => void vi.advanceTimersByTime(1));
    expect(stateOf()).toBe('idle');
    expect(input().checked).toBe(true);
  });

  it('honours resetAfter, and resetAfter={0} keeps the state until the next flip', async () => {
    vi.useFakeTimers();
    const first = deferred();
    const { rerender } = render(<SwitchFixture resetAfter={500} onAction={() => first.promise} />);
    await click();
    await act(async () => first.resolve());
    await flush();
    await act(async () => void vi.advanceTimersByTime(500));
    expect(stateOf()).toBe('idle');
    rerender(<SwitchFixture resetAfter={0} onAction={() => Promise.resolve()} />);
    await click();
    await flush();
    expect(stateOf()).toBe('success');
    await act(async () => void vi.advanceTimersByTime(60_000));
    expect(stateOf()).toBe('success');
  });

  it('a flip after success runs a new action and cancels the pending reset timer', async () => {
    vi.useFakeTimers();
    const results = [deferred(), deferred()];
    let call = 0;
    const onAction = vi.fn(() => results[call++]!.promise);
    render(<SwitchFixture onAction={onAction} />);
    await click();
    await act(async () => results[0]!.resolve());
    await flush();
    expect(stateOf()).toBe('success');
    await click();
    expect(onAction).toHaveBeenCalledTimes(2);
    expect(stateOf()).toBe('pending');
    await act(async () => void vi.advanceTimersByTime(5000));
    expect(stateOf()).toBe('pending');
    await act(async () => results[1]!.resolve());
    await flush();
    expect(stateOf()).toBe('success');
  });
});

describe('Switch lifecycle: error and revert', () => {
  it('uncontrolled: a rejection reverts the switch, reports the previous value and shows the error state', async () => {
    vi.useFakeTimers();
    const pending = deferred();
    const onCheckedChange = vi.fn();
    render(<SwitchFixture onCheckedChange={onCheckedChange} onAction={() => pending.promise} />);
    await click();
    expect(input().checked).toBe(true);
    await act(async () => pending.reject(new Error('nope')));
    await flush();
    expect(input().checked).toBe(false);
    expect(onCheckedChange.mock.calls).toEqual([[true], [false]]);
    for (const id of PARTS) expect(stateOf(id)).toBe('error');
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-checked');
    expect(input()).not.toHaveAttribute('aria-busy');
    await act(async () => void vi.advanceTimersByTime(2000));
    expect(stateOf()).toBe('idle');
    expect(input().checked).toBe(false);
  });

  it('uncontrolled: a rejection of a switch that started on reverts to on', async () => {
    const pending = deferred();
    render(<SwitchFixture defaultChecked onAction={() => pending.promise} />);
    await click();
    expect(input().checked).toBe(false);
    await act(async () => pending.reject(new Error('nope')));
    await flush();
    expect(input().checked).toBe(true);
  });

  it('controlled: a rejection calls onCheckedChange(previous), so the parent follows', async () => {
    const pending = deferred();
    const seen: boolean[] = [];
    function Host() {
      const [checked, setChecked] = useState(false);
      return (
        <SwitchFixture
          checked={checked}
          onCheckedChange={(next) => {
            seen.push(next);
            setChecked(next);
          }}
          onAction={() => pending.promise}
        />
      );
    }
    render(<Host />);
    await click();
    expect(input().checked).toBe(true);
    await act(async () => pending.reject(new Error('nope')));
    await flush();
    expect(seen).toEqual([true, false]);
    expect(input().checked).toBe(false);
    expect(stateOf()).toBe('error');
  });

  it('a handler that throws synchronously reverts and shows the error state', async () => {
    render(
      <SwitchFixture
        onAction={() => {
          throw new Error('boom');
        }}
      />,
    );
    await click();
    await flush();
    expect(input().checked).toBe(false);
    expect(stateOf()).toBe('error');
  });

  it('a flip after an error runs again and can succeed', async () => {
    const results = [deferred(), deferred()];
    let call = 0;
    render(<SwitchFixture onAction={() => results[call++]!.promise} />);
    await click();
    await act(async () => results[0]!.reject(new Error('x')));
    await flush();
    expect(input().checked).toBe(false);
    await click();
    expect(stateOf()).toBe('pending');
    await act(async () => results[1]!.resolve());
    await flush();
    expect(input().checked).toBe(true);
    expect(stateOf()).toBe('success');
  });
});

describe('Switch lifecycle: state and onStateChange', () => {
  it('reports every transition through onStateChange, in both modes, and never calls it for a prop change', async () => {
    vi.useFakeTimers();
    const pending = deferred();
    const onStateChange = vi.fn();
    const { rerender } = render(
      <SwitchFixture onAction={() => pending.promise} onStateChange={onStateChange} />,
    );
    await click();
    await act(async () => pending.resolve());
    await flush();
    await act(async () => void vi.advanceTimersByTime(2000));
    expect(onStateChange.mock.calls.map((call) => call[0])).toEqual(['pending', 'success', 'idle']);
    onStateChange.mockClear();
    rerender(<SwitchFixture state="error" onStateChange={onStateChange} />);
    expect(onStateChange).not.toHaveBeenCalled();
  });

  it('controlled state: the displayed state follows the prop while onAction still reports through onStateChange', async () => {
    const pending = deferred();
    const onStateChange = vi.fn<(state: ActionState) => void>();
    render(
      <SwitchFixture state="idle" onAction={() => pending.promise} onStateChange={onStateChange} />,
    );
    await click();
    expect(onStateChange).toHaveBeenCalledWith('pending');
    expect(stateOf()).toBe('idle');
    expect(input()).not.toHaveAttribute('aria-busy');
    // The action is still in flight even though the prop says idle: further clicks are ignored.
    let notPrevented = true;
    await act(async () => {
      notPrevented = fireEvent.click(input());
    });
    expect(notPrevented).toBe(false);
    await act(async () => pending.resolve());
  });

  it('a controlled state of pending shows pending and aria-busy without any action', () => {
    render(<SwitchFixture state="pending" />);
    expect(stateOf('thumb')).toBe('pending');
    expect(input()).toHaveAttribute('aria-busy', 'true');
  });

  it('there is no defaultState: an unknown prop does not start the lifecycle', () => {
    render(<SwitchFixture {...({ defaultState: 'pending' } as object)} />);
    expect(stateOf()).toBe('idle');
  });
});

describe('Switch lifecycle: unmount and StrictMode', () => {
  it('a resolution after unmount sets nothing and reports nothing', async () => {
    const pending = deferred();
    const onStateChange = vi.fn();
    const { unmount } = render(
      <SwitchFixture onAction={() => pending.promise} onStateChange={onStateChange} />,
    );
    await click();
    onStateChange.mockClear();
    unmount();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    await act(async () => pending.resolve());
    await flush();
    expect(onStateChange).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it('StrictMode runs onAction once per flip and reverts once', async () => {
    const pending = deferred();
    const onAction = vi.fn(() => pending.promise);
    const onCheckedChange = vi.fn();
    render(
      <StrictMode>
        <SwitchFixture onAction={onAction} onCheckedChange={onCheckedChange} />
      </StrictMode>,
    );
    await click();
    expect(onAction).toHaveBeenCalledTimes(1);
    await act(async () => pending.reject(new Error('x')));
    await flush();
    expect(onCheckedChange.mock.calls).toEqual([[true], [false]]);
  });
});

describe('Switch announcements (counted on the announcer)', () => {
  const labels = { pendingLabel: 'Saving', successLabel: 'Saved', errorLabel: 'Save failed' };

  it('announces nothing on mount, with or without labels', () => {
    render(<SwitchFixture {...labels} />);
    render(<SwitchFixture />);
    expect(announce).not.toHaveBeenCalled();
  });

  it('announces pending then success, one message per transition, politely', async () => {
    vi.useFakeTimers();
    const pending = deferred();
    render(<SwitchFixture {...labels} onAction={() => pending.promise} />);
    await click();
    expect(vi.mocked(announce).mock.calls).toEqual([['Saving', { politeness: 'polite' }]]);
    await act(async () => pending.resolve());
    await flush();
    expect(vi.mocked(announce).mock.calls).toEqual([
      ['Saving', { politeness: 'polite' }],
      ['Saved', { politeness: 'polite' }],
    ]);
    await act(async () => void vi.advanceTimersByTime(2000));
    expect(announce).toHaveBeenCalledTimes(2);
  });

  it('announces the error label once and says nothing for the return to idle', async () => {
    vi.useFakeTimers();
    const pending = deferred();
    render(<SwitchFixture {...labels} onAction={() => pending.promise} />);
    await click();
    await act(async () => pending.reject(new Error('x')));
    await flush();
    await act(async () => void vi.advanceTimersByTime(2000));
    expect(vi.mocked(announce).mock.calls.map((call) => call[0])).toEqual([
      'Saving',
      'Save failed',
    ]);
  });

  it('has no built-in text: with no labels nothing is announced, and an empty label is silent', async () => {
    const pending = deferred();
    render(<SwitchFixture pendingLabel="" onAction={() => pending.promise} />);
    await click();
    await act(async () => pending.resolve());
    await flush();
    expect(announce).not.toHaveBeenCalled();
  });

  it('a label-only change does not announce', async () => {
    const pending = deferred();
    const { rerender } = render(<SwitchFixture {...labels} onAction={() => pending.promise} />);
    await click();
    vi.mocked(announce).mockClear();
    rerender(
      <SwitchFixture
        pendingLabel="Still saving"
        successLabel="Saved"
        errorLabel="Failed"
        onAction={() => pending.promise}
      />,
    );
    expect(announce).not.toHaveBeenCalled();
    await act(async () => pending.resolve());
  });

  it('StrictMode announces each transition once and nothing on mount', async () => {
    const pending = deferred();
    render(
      <StrictMode>
        <SwitchFixture {...labels} onAction={() => pending.promise} />
      </StrictMode>,
    );
    expect(announce).not.toHaveBeenCalled();
    await click();
    expect(announce).toHaveBeenCalledTimes(1);
    await act(async () => pending.resolve());
    await flush();
    expect(announce).toHaveBeenCalledTimes(2);
  });

  it('a controlled non-idle state present on mount announces nothing', () => {
    render(<SwitchFixture {...labels} state="success" />);
    expect(announce).not.toHaveBeenCalled();
  });

  it('a controlled state announces when the prop changes, never on mount', () => {
    const { rerender } = render(<SwitchFixture {...labels} state="idle" />);
    expect(announce).not.toHaveBeenCalled();
    rerender(<SwitchFixture {...labels} state="success" />);
    expect(vi.mocked(announce).mock.calls).toEqual([['Saved', { politeness: 'polite' }]]);
  });
});
