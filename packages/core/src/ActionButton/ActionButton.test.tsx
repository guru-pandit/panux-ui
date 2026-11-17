import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, StrictMode, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ActionButton, type ActionState } from './ActionButton';

function deferred() {
  let resolve!: () => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Lets resolved promises settle and React flush the resulting state updates. */
async function settle() {
  await act(async () => {
    await Promise.resolve();
  });
}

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

function removeAnnouncer() {
  document.querySelector('[data-panux-announcer]')?.remove();
}

function politeRegion(): HTMLElement | null {
  return document.querySelector('[data-panux-announcer] [aria-live="polite"]');
}

function assertiveRegion(): HTMLElement | null {
  return document.querySelector('[data-panux-announcer] [aria-live="assertive"]');
}

beforeEach(() => {
  removeAnnouncer();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  removeAnnouncer();
});

describe('ActionButton lifecycle (uncontrolled)', () => {
  it('renders an idle button with data-state="idle" and no type', () => {
    render(<ActionButton>Save</ActionButton>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button.tagName).toBe('BUTTON');
    expect(button).toHaveAttribute('data-state', 'idle');
    expect(button).not.toHaveAttribute('type');
    expect(button).not.toHaveAttribute('aria-busy');
    expect(button).not.toHaveAttribute('aria-disabled');
    expect(button).not.toHaveAttribute('data-disabled');
  });

  it('passes children through unchanged (no layers or spinner)', () => {
    render(
      <ActionButton>
        <span data-testid="child">Save</span>
      </ActionButton>,
    );
    expect(screen.getByRole('button').children).toHaveLength(1);
    expect(screen.getByTestId('child')).toBeInTheDocument();
  });

  it('goes idle -> pending -> success with busy attributes while pending', async () => {
    const d = deferred();
    const onAction = vi.fn(() => d.promise);
    const onStateChange = vi.fn();
    render(
      <ActionButton onAction={onAction} onStateChange={onStateChange}>
        Save
      </ActionButton>,
    );
    const button = screen.getByRole('button');
    await userEvent.click(button);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(button).toHaveAttribute('data-state', 'pending');
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).not.toHaveAttribute('disabled');
    expect(button).not.toHaveAttribute('data-disabled');

    d.resolve();
    await settle();
    expect(button).toHaveAttribute('data-state', 'success');
    expect(button).not.toHaveAttribute('aria-busy');
    expect(button).not.toHaveAttribute('aria-disabled');
    expect(onStateChange.mock.calls.map((c) => c[0])).toEqual(['pending', 'success']);
  });

  it('goes pending -> error on a rejected promise, with no unhandled rejection', async () => {
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    try {
      const d = deferred();
      render(<ActionButton onAction={() => d.promise}>Save</ActionButton>);
      const button = screen.getByRole('button');
      await userEvent.click(button);
      d.reject(new Error('boom'));
      await settle();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(button).toHaveAttribute('data-state', 'error');
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', unhandled);
    }
  });

  it('goes to error when onAction throws synchronously', async () => {
    render(
      <ActionButton
        onAction={() => {
          throw new Error('sync');
        }}
      >
        Save
      </ActionButton>,
    );
    const button = screen.getByRole('button');
    await userEvent.click(button);
    expect(button).toHaveAttribute('data-state', 'error');
  });

  it('stays idle when onAction returns synchronously', async () => {
    const onAction = vi.fn();
    const onStateChange = vi.fn();
    render(
      <ActionButton onAction={onAction} onStateChange={onStateChange}>
        Save
      </ActionButton>,
    );
    const button = screen.getByRole('button');
    await userEvent.click(button);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(button).toHaveAttribute('data-state', 'idle');
    expect(onStateChange).not.toHaveBeenCalled();
  });

  it('passes the click event to onAction', async () => {
    const onAction = vi.fn();
    render(<ActionButton onAction={onAction}>Save</ActionButton>);
    await userEvent.click(screen.getByRole('button'));
    expect(onAction.mock.calls[0]?.[0]).toMatchObject({ type: 'click' });
  });

  it('runs again from success and from error', async () => {
    let fail = false;
    const onAction = vi.fn(async () => {
      if (fail) throw new Error('x');
    });
    render(<ActionButton onAction={onAction}>Save</ActionButton>);
    const button = screen.getByRole('button');
    await userEvent.click(button);
    await settle();
    expect(button).toHaveAttribute('data-state', 'success');
    fail = true;
    await userEvent.click(button);
    await settle();
    expect(button).toHaveAttribute('data-state', 'error');
    fail = false;
    await userEvent.click(button);
    await settle();
    expect(button).toHaveAttribute('data-state', 'success');
    expect(onAction).toHaveBeenCalledTimes(3);
  });

  it('does nothing and stays idle when there is no onAction', async () => {
    const onClick = vi.fn();
    render(<ActionButton onClick={onClick}>Save</ActionButton>);
    const button = screen.getByRole('button');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(button).toHaveAttribute('data-state', 'idle');
  });
});

describe('ActionButton click handling', () => {
  it('ignores a second click while pending: onAction once, onClick not at all', async () => {
    const d = deferred();
    const onAction = vi.fn(() => d.promise);
    const onClick = vi.fn();
    render(
      <ActionButton onAction={onAction} onClick={onClick}>
        Save
      </ActionButton>,
    );
    const button = screen.getByRole('button');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    await userEvent.click(button);
    await userEvent.click(button);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
    d.resolve();
    await settle();
  });

  it('prevents the default action of a click while pending', async () => {
    const d = deferred();
    render(<ActionButton onAction={() => d.promise}>Save</ActionButton>);
    const button = screen.getByRole('button');
    // The first click starts the action and is not cancelled.
    expect(fireEvent.click(button)).toBe(true);
    // fireEvent returns false when the event was cancelled with preventDefault.
    expect(fireEvent.click(button)).toBe(false);
    d.resolve();
    await settle();
  });

  it('does not submit a form twice: a submit button clicked while pending is blocked', async () => {
    const d = deferred();
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <ActionButton type="submit" onAction={() => d.promise}>
          Save
        </ActionButton>
      </form>,
    );
    const button = screen.getByRole('button');
    await userEvent.click(button);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    await userEvent.click(button);
    await userEvent.click(button);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    d.resolve();
    await settle();
  });

  it('controlled state="idle" held while an action is in flight: a second click runs no onClick, no second submit, onAction once', async () => {
    const d = deferred();
    const onAction = vi.fn(() => d.promise);
    const onClick = vi.fn();
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <ActionButton type="submit" state="idle" onAction={onAction} onClick={onClick}>
          Save
        </ActionButton>
      </form>,
    );
    const button = screen.getByRole('button');
    await userEvent.click(button);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    // The display is still idle, but the action is in flight.
    expect(button).toHaveAttribute('data-state', 'idle');
    expect(button).not.toHaveAttribute('aria-busy');
    await userEvent.click(button);
    await userEvent.click(button);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(fireEvent.click(button)).toBe(false);
    d.resolve();
    await settle();
    // Settled: clicks run again.
    await userEvent.click(button);
    expect(onAction).toHaveBeenCalledTimes(2);
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  it('skips onAction when onClick calls preventDefault, but still runs onClick', async () => {
    const onAction = vi.fn();
    const onClick = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(
      <ActionButton onAction={onAction} onClick={onClick}>
        Save
      </ActionButton>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onAction).not.toHaveBeenCalled();
  });

  it('calls onClick before onAction', async () => {
    const order: string[] = [];
    render(
      <ActionButton onClick={() => order.push('click')} onAction={() => void order.push('action')}>
        Save
      </ActionButton>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(order).toEqual(['click', 'action']);
  });

  it('keeps focus on the button while pending (never the native disabled attribute)', async () => {
    const d = deferred();
    render(<ActionButton onAction={() => d.promise}>Save</ActionButton>);
    const button = screen.getByRole('button');
    button.focus();
    expect(document.activeElement).toBe(button);
    await userEvent.click(button);
    expect(button).toHaveAttribute('data-state', 'pending');
    expect(button).not.toHaveAttribute('disabled');
    expect(document.activeElement).toBe(button);
    d.resolve();
    await settle();
    expect(document.activeElement).toBe(button);
  });
});

describe('ActionButton disabled', () => {
  it('sets the native disabled attribute and data-disabled, and ignores clicks', async () => {
    const onAction = vi.fn();
    const onClick = vi.fn();
    render(
      <ActionButton disabled onAction={onAction} onClick={onClick}>
        Save
      </ActionButton>,
    );
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('data-disabled', '');
    expect(button).not.toHaveAttribute('aria-disabled');
    await userEvent.click(button);
    expect(onAction).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('ActionButton resetAfter', () => {
  async function runOnce(resetAfter: number | undefined) {
    vi.useFakeTimers();
    const d = deferred();
    render(
      <ActionButton onAction={() => d.promise} resetAfter={resetAfter}>
        Save
      </ActionButton>,
    );
    const button = screen.getByRole('button');
    fireEvent.click(button);
    d.resolve();
    await settle();
    expect(button).toHaveAttribute('data-state', 'success');
    return button;
  }

  it('has no automatic reset by default', async () => {
    const button = await runOnce(undefined);
    expect(vi.getTimerCount()).toBe(0);
    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });
    expect(button).toHaveAttribute('data-state', 'success');
  });

  it('returns to idle after resetAfter milliseconds', async () => {
    const button = await runOnce(2000);
    await act(async () => {
      vi.advanceTimersByTime(1999);
    });
    expect(button).toHaveAttribute('data-state', 'success');
    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    expect(button).toHaveAttribute('data-state', 'idle');
  });

  it('resets from error too', async () => {
    vi.useFakeTimers();
    const d = deferred();
    render(
      <ActionButton onAction={() => d.promise} resetAfter={500}>
        Save
      </ActionButton>,
    );
    const button = screen.getByRole('button');
    fireEvent.click(button);
    d.reject(new Error('x'));
    await settle();
    expect(button).toHaveAttribute('data-state', 'error');
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(button).toHaveAttribute('data-state', 'idle');
  });

  it.each([0, Number.NaN, -1, Number.POSITIVE_INFINITY, 2147483648])(
    'never resets for resetAfter=%s',
    async (value) => {
      const button = await runOnce(value);
      expect(vi.getTimerCount()).toBe(0);
      await act(async () => {
        vi.advanceTimersByTime(2 ** 31);
      });
      expect(button).toHaveAttribute('data-state', 'success');
    },
  );

  it('resets for resetAfter=2147483647 (the largest supported delay)', async () => {
    const button = await runOnce(2147483647);
    expect(vi.getTimerCount()).toBe(1);
    await act(async () => {
      vi.advanceTimersByTime(2147483647);
    });
    expect(button).toHaveAttribute('data-state', 'idle');
  });
});

describe('ActionButton controlled state', () => {
  it('displays the state prop and follows it through changes', () => {
    const { rerender } = render(<ActionButton state="idle">Save</ActionButton>);
    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('data-state', 'idle');
    rerender(<ActionButton state="pending">Save</ActionButton>);
    expect(button).toHaveAttribute('data-state', 'pending');
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    rerender(<ActionButton state="error">Save</ActionButton>);
    expect(button).toHaveAttribute('data-state', 'error');
    expect(button).not.toHaveAttribute('aria-busy');
    rerender(<ActionButton state="success">Save</ActionButton>);
    expect(button).toHaveAttribute('data-state', 'success');
  });

  it('runs onAction and reports transitions through onStateChange without changing the display', async () => {
    const d = deferred();
    const onAction = vi.fn(() => d.promise);
    const onStateChange = vi.fn();
    render(
      <ActionButton state="idle" onAction={onAction} onStateChange={onStateChange}>
        Save
      </ActionButton>,
    );
    const button = screen.getByRole('button');
    await userEvent.click(button);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onStateChange).toHaveBeenLastCalledWith('pending');
    expect(button).toHaveAttribute('data-state', 'idle');
    d.resolve();
    await settle();
    expect(onStateChange.mock.calls.map((c: unknown[]) => c[0])).toEqual(['pending', 'success']);
    expect(button).toHaveAttribute('data-state', 'idle');
  });

  it('blocks clicks while the displayed state is pending and applies the re-entry guard', async () => {
    const d = deferred();
    const onAction = vi.fn(() => d.promise);
    const onClick = vi.fn();
    const { rerender } = render(
      <ActionButton state="pending" onAction={onAction} onClick={onClick}>
        Save
      </ActionButton>,
    );
    const button = screen.getByRole('button');
    await userEvent.click(button);
    expect(onAction).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();

    // Displayed idle but an action is in flight: the re-entry guard holds.
    rerender(
      <ActionButton state="idle" onAction={onAction} onClick={onClick}>
        Save
      </ActionButton>,
    );
    await userEvent.click(button);
    await userEvent.click(button);
    expect(onAction).toHaveBeenCalledTimes(1);
    d.resolve();
    await settle();
  });

  it('reports the resetAfter return to idle through onStateChange without changing the display', async () => {
    vi.useFakeTimers();
    const d = deferred();
    const onStateChange = vi.fn();
    render(
      <ActionButton
        state="success"
        resetAfter={1000}
        onAction={() => d.promise}
        onStateChange={onStateChange}
      >
        Save
      </ActionButton>,
    );
    const button = screen.getByRole('button');
    fireEvent.click(button);
    d.resolve();
    await settle();
    expect(onStateChange.mock.calls.map((c: unknown[]) => c[0])).toEqual(['pending', 'success']);
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(onStateChange).toHaveBeenLastCalledWith('idle');
    expect(onStateChange).toHaveBeenCalledTimes(3);
    expect(button).toHaveAttribute('data-state', 'success');
  });

  it('warns exactly once when it switches between controlled and uncontrolled', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { rerender } = render(<ActionButton>Save</ActionButton>);
    rerender(<ActionButton state="pending">Save</ActionButton>);
    rerender(<ActionButton>Save</ActionButton>);
    rerender(<ActionButton state="idle">Save</ActionButton>);
    const switchWarnings = warn.mock.calls.filter((call) =>
      String(call[0]).includes('ActionButton switched between controlled and uncontrolled'),
    );
    expect(switchWarnings).toHaveLength(1);
  });
});

describe('ActionButton announcements', () => {
  const labels = { pendingLabel: 'Saving', successLabel: 'Saved', errorLabel: 'Save failed' };

  it('announces the pending and success labels politely after the announcer delay', async () => {
    vi.useFakeTimers();
    const d = deferred();
    render(
      <ActionButton onAction={() => d.promise} {...labels}>
        Save
      </ActionButton>,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(politeRegion()?.textContent ?? '').toBe('');
    await act(async () => {
      vi.advanceTimersByTime(99);
    });
    expect(politeRegion()?.textContent ?? '').toBe('');
    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    expect(politeRegion()?.textContent).toBe('Saving');
    expect(politeRegion()).toHaveAttribute('aria-live', 'polite');

    d.resolve();
    await settle();
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    expect(politeRegion()?.textContent).toBe('Saved');
    expect(assertiveRegion()?.textContent).toBe('');
  });

  it('announces the error label', async () => {
    vi.useFakeTimers();
    const d = deferred();
    render(
      <ActionButton onAction={() => d.promise} {...labels}>
        Save
      </ActionButton>,
    );
    fireEvent.click(screen.getByRole('button'));
    d.reject(new Error('x'));
    await settle();
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    expect(politeRegion()?.textContent).toBe('Save failed');
  });

  it('announces nothing for idle, including the reset back to idle', async () => {
    vi.useFakeTimers();
    const d = deferred();
    render(
      <ActionButton onAction={() => d.promise} resetAfter={1000} {...labels}>
        Save
      </ActionButton>,
    );
    fireEvent.click(screen.getByRole('button'));
    d.resolve();
    await settle();
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    expect(politeRegion()?.textContent).toBe('Saved');
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    // Still the success message (its own 7 s clear has not elapsed); idle wrote nothing new.
    expect(politeRegion()?.textContent).toBe('Saved');
  });

  it('announces nothing when the matching label is absent or empty, and does not warn', async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const d = deferred();
    render(
      <ActionButton onAction={() => d.promise} pendingLabel="" errorLabel="Save failed">
        Save
      </ActionButton>,
    );
    fireEvent.click(screen.getByRole('button'));
    d.resolve();
    await settle();
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(document.querySelector('[data-panux-announcer]')).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it('never announces on the first mount, even with a non-idle controlled state and a label', async () => {
    vi.useFakeTimers();
    render(
      <ActionButton state="pending" {...labels}>
        Save
      </ActionButton>,
    );
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(document.querySelector('[data-panux-announcer]')).toBeNull();
  });

  it('keeps the first-mount skip under StrictMode double-invoked effects', async () => {
    vi.useFakeTimers();
    render(
      <StrictMode>
        <ActionButton state="success" {...labels}>
          Save
        </ActionButton>
      </StrictMode>,
    );
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(document.querySelector('[data-panux-announcer]')).toBeNull();
  });

  it('announces when a controlled state prop changes, and not for an unchanged re-render', async () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <ActionButton state="idle" {...labels}>
        Save
      </ActionButton>,
    );
    rerender(
      <ActionButton state="pending" {...labels}>
        Save
      </ActionButton>,
    );
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    expect(politeRegion()?.textContent).toBe('Saving');
    rerender(
      <ActionButton state="pending" {...labels} className="again">
        Save
      </ActionButton>,
    );
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    expect(politeRegion()?.textContent).toBe('Saving');
    rerender(
      <ActionButton state="error" {...labels}>
        Save
      </ActionButton>,
    );
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    expect(politeRegion()?.textContent).toBe('Save failed');
  });

  it('announces each transition under StrictMode (pending then success)', async () => {
    vi.useFakeTimers();
    const d = deferred();
    render(
      <StrictMode>
        <ActionButton onAction={() => d.promise} {...labels}>
          Save
        </ActionButton>
      </StrictMode>,
    );
    fireEvent.click(screen.getByRole('button'));
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    expect(politeRegion()?.textContent).toBe('Saving');
    d.resolve();
    await settle();
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    expect(politeRegion()?.textContent).toBe('Saved');
  });
});

describe('ActionButton lifecycle edge cases', () => {
  it('survives StrictMode double mount and still runs the lifecycle', async () => {
    const d = deferred();
    render(
      <StrictMode>
        <ActionButton onAction={() => d.promise}>Save</ActionButton>
      </StrictMode>,
    );
    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('data-state', 'idle');
    await userEvent.click(button);
    expect(button).toHaveAttribute('data-state', 'pending');
    d.resolve();
    await settle();
    expect(button).toHaveAttribute('data-state', 'success');
  });

  it('ignores a stale result after unmount: no announcement, no state-update warning', async () => {
    vi.useFakeTimers();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onStateChange = vi.fn();
    const d = deferred();
    const { unmount } = render(
      <ActionButton
        onAction={() => d.promise}
        onStateChange={onStateChange}
        pendingLabel="Saving"
        successLabel="Saved"
      >
        Save
      </ActionButton>,
    );
    fireEvent.click(screen.getByRole('button'));
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    expect(politeRegion()?.textContent).toBe('Saving');
    unmount();
    d.resolve();
    await settle();
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(politeRegion()?.textContent).toBe('Saving');
    expect(onStateChange.mock.calls.map((c) => c[0])).toEqual(['pending']);
    expect(error).not.toHaveBeenCalled();
  });

  it('leaves no timer behind when it unmounts while a reset is scheduled', async () => {
    vi.useFakeTimers();
    const d = deferred();
    const { unmount } = render(
      <ActionButton onAction={() => d.promise} resetAfter={5000}>
        Save
      </ActionButton>,
    );
    fireEvent.click(screen.getByRole('button'));
    d.resolve();
    await settle();
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('leaves no timer behind when it unmounts while an action is in flight', async () => {
    vi.useFakeTimers();
    const d = deferred();
    const { unmount } = render(
      <ActionButton onAction={() => d.promise} resetAfter={5000}>
        Save
      </ActionButton>,
    );
    fireEvent.click(screen.getByRole('button'));
    unmount();
    d.resolve();
    await settle();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('ActionButton asChild', () => {
  it('merges the lifecycle attributes onto the child and renders no button', () => {
    render(
      <ActionButton asChild state="pending">
        <a href="/x" data-testid="link">
          Go
        </a>
      </ActionButton>,
    );
    const link = screen.getByTestId('link');
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('href', '/x');
    expect(link).toHaveAttribute('data-state', 'pending');
    expect(link).toHaveAttribute('aria-busy', 'true');
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('runs the child onClick first, then onClick and onAction', async () => {
    const order: string[] = [];
    render(
      <ActionButton
        asChild
        onClick={() => order.push('slot-click')}
        onAction={() => void order.push('action')}
      >
        <a href="#top" onClick={() => order.push('child-click')}>
          Go
        </a>
      </ActionButton>,
    );
    await userEvent.click(screen.getByRole('link'));
    expect(order).toEqual(['child-click', 'slot-click', 'action']);
  });

  it('prevents navigation and ignores re-entry while pending', async () => {
    const d = deferred();
    const onAction = vi.fn(() => d.promise);
    render(
      <ActionButton asChild onAction={onAction}>
        <a href="#top">Go</a>
      </ActionButton>,
    );
    const link = screen.getByRole('link');
    fireEvent.click(link);
    expect(fireEvent.click(link)).toBe(false);
    expect(onAction).toHaveBeenCalledTimes(1);
    d.resolve();
    await settle();
  });

  it('disabled: aria-disabled and data-disabled, no native disabled, click prevented, warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onAction = vi.fn();
    const onClick = vi.fn();
    render(
      <>
        <ActionButton asChild disabled onAction={onAction} onClick={onClick}>
          <a href="#top" data-testid="one">
            One
          </a>
        </ActionButton>
        <ActionButton asChild disabled>
          <a href="#top" data-testid="two">
            Two
          </a>
        </ActionButton>
      </>,
    );
    const link = screen.getByTestId('one');
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).toHaveAttribute('data-disabled', '');
    expect(link).not.toHaveAttribute('disabled');
    expect(fireEvent.click(link)).toBe(false);
    expect(onAction).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
    const warnings = warn.mock.calls.filter((call) => String(call[0]).includes('asChild'));
    expect(warnings).toHaveLength(1);
    expect(String(warnings[0]?.[0])).toMatch(/Remove href from a disabled link/);
  });

  it('forwards a ref to the child element', () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <ActionButton asChild ref={ref}>
        <a href="#top">Go</a>
      </ActionButton>,
    );
    expect(ref.current).toBe(screen.getByRole('link'));
  });
});

describe('ActionButton DOM contract', () => {
  it('forwards an object ref and a callback ref to the button', () => {
    const objectRef = createRef<HTMLButtonElement>();
    const callbackRef = vi.fn();
    const { rerender } = render(<ActionButton ref={objectRef}>Save</ActionButton>);
    expect(objectRef.current).toBe(screen.getByRole('button'));
    rerender(<ActionButton ref={callbackRef}>Save</ActionButton>);
    expect(callbackRef).toHaveBeenCalledWith(screen.getByRole('button'));
  });

  it('spreads DOM props onto the element', () => {
    render(
      <ActionButton id="x" className="c" data-foo="bar" aria-label="Save it" type="submit" name="n">
        Save
      </ActionButton>,
    );
    const button = screen.getByRole('button', { name: 'Save it' });
    expect(button).toHaveAttribute('id', 'x');
    expect(button).toHaveClass('c');
    expect(button).toHaveAttribute('data-foo', 'bar');
    expect(button).toHaveAttribute('type', 'submit');
    expect(button).toHaveAttribute('name', 'n');
  });

  it('does not let rest props override data-state, aria-busy or aria-disabled while they apply', () => {
    const rest = {
      'data-state': 'idle',
      'aria-busy': false,
      'aria-disabled': false,
    } as Record<string, unknown>;
    render(
      <ActionButton state="pending" {...rest}>
        Save
      </ActionButton>,
    );
    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('data-state', 'pending');
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveAttribute('aria-disabled', 'true');
  });

  it('removes a stray consumer data-disabled when not disabled, on both render paths, and writes it when disabled', () => {
    const stray = { 'data-disabled': 'x' } as Record<string, unknown>;
    render(
      <>
        <ActionButton data-testid="plain" {...stray}>
          A
        </ActionButton>
        <ActionButton asChild {...stray}>
          <a href="#top" data-testid="link">
            B
          </a>
        </ActionButton>
        <ActionButton data-testid="off" disabled {...stray}>
          C
        </ActionButton>
      </>,
    );
    expect(screen.getByTestId('plain')).not.toHaveAttribute('data-disabled');
    expect(screen.getByTestId('link')).not.toHaveAttribute('data-disabled');
    expect(screen.getByTestId('off')).toHaveAttribute('data-disabled', '');
  });

  it('lets a consumer aria-disabled pass through when the lifecycle has no opinion', () => {
    render(<ActionButton aria-disabled="true">Save</ActionButton>);
    expect(screen.getByRole('button')).toHaveAttribute('aria-disabled', 'true');
  });

  it('accepts every ActionState value as the controlled state', () => {
    const states: ActionState[] = ['idle', 'pending', 'success', 'error'];
    const nodes: ReactNode[] = states.map((s) => (
      <ActionButton key={s} state={s}>
        {s}
      </ActionButton>
    ));
    render(<>{nodes}</>);
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('data-state'))).toEqual(states);
  });
});

describe('ActionButton labels and unknown states', () => {
  it.each(['constructor', 'toString', '__proto__'])(
    'an untyped state %j announces nothing (no object lookup of the label)',
    async (unknown) => {
      vi.useFakeTimers();
      const labels = { pendingLabel: 'Saving', successLabel: 'Saved', errorLabel: 'Failed' };
      const { rerender } = render(
        <ActionButton state="idle" {...labels}>
          Save
        </ActionButton>,
      );
      rerender(
        <ActionButton state={unknown as unknown as ActionState} {...labels}>
          Save
        </ActionButton>,
      );
      await act(async () => {
        vi.advanceTimersByTime(500);
      });
      expect(document.querySelector('[data-panux-announcer]')).toBeNull();
    },
  );

  it('a label-only change while the state is unchanged stays silent', async () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <ActionButton state="idle" pendingLabel="Saving">
        Save
      </ActionButton>,
    );
    rerender(
      <ActionButton state="pending" pendingLabel="Saving">
        Save
      </ActionButton>,
    );
    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    expect(politeRegion()?.textContent).toBe('Saving');
    rerender(
      <ActionButton state="pending" pendingLabel="Still saving">
        Save
      </ActionButton>,
    );
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(politeRegion()?.textContent).toBe('Saving');
  });
});

describe('ActionButton callbacks that throw', () => {
  it('a throwing onStateChange never leaves the button pending: it settles, resets, and each error is re-thrown asynchronously', async () => {
    vi.useFakeTimers();
    const errors = captureAsyncErrors();
    const boom = new Error('boom');
    const onStateChange = vi.fn(() => {
      throw boom;
    });
    const d = deferred();
    render(
      <ActionButton onAction={() => d.promise} onStateChange={onStateChange} resetAfter={1000}>
        Save
      </ActionButton>,
    );
    const button = screen.getByRole('button');
    fireEvent.click(button);
    expect(button).toHaveAttribute('data-state', 'pending');
    expect(button).toHaveAttribute('aria-busy', 'true');
    await act(async () => {
      d.resolve();
      await Promise.resolve();
    });
    expect(button).toHaveAttribute('data-state', 'success');
    expect(button).not.toHaveAttribute('aria-busy');
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(button).toHaveAttribute('data-state', 'idle');
    expect(onStateChange.mock.calls.map((call) => (call as unknown[])[0])).toEqual([
      'pending',
      'success',
      'idle',
    ]);
    expect(errors).toEqual([boom, boom, boom]);
  });
});

describe('ActionButton forced state without an action', () => {
  it('a controlled pending state with no onAction still ignores a click: onClick not called, default prevented', () => {
    const onClick = vi.fn();
    render(
      <ActionButton state="pending" onClick={onClick}>
        Save
      </ActionButton>,
    );
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    act(() => {
      screen.getByRole('button').dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('announces a state again when a controlled state returns to the value it first mounted with', async () => {
    vi.useFakeTimers();
    const labels = { successLabel: 'Saved' };
    const { rerender } = render(
      <ActionButton state="success" {...labels}>
        Save
      </ActionButton>,
    );
    rerender(
      <ActionButton state="idle" {...labels}>
        Save
      </ActionButton>,
    );
    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    expect(politeRegion()).toBeNull();
    rerender(
      <ActionButton state="success" {...labels}>
        Save
      </ActionButton>,
    );
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    expect(politeRegion()?.textContent).toBe('Saved');
  });
});
