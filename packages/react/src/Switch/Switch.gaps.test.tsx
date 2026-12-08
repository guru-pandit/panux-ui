import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Switch } from './Switch';

// Gap tests from the F2 Test Engineer review: the keyboard table, the submitted value while an
// action is pending, the dev warning for a controlled/uncontrolled switch and a link in the label.

type RootProps = Parameters<typeof Switch.Root>[0];

function Toggle(props: RootProps) {
  return (
    <Switch.Root {...props}>
      <Switch.Input />
      <Switch.Control>
        <Switch.Thumb />
      </Switch.Control>
      <Switch.Label>Email alerts</Switch.Label>
    </Switch.Root>
  );
}

function deferred() {
  let resolve!: () => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

afterEach(() => vi.restoreAllMocks());

describe('Switch keyboard table, gaps', () => {
  it('Space flips it once and runs onAction once with the new state and the event', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<Toggle onAction={onAction} />);
    await user.tab();
    await user.keyboard(' ');
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onAction.mock.calls[0]?.[0]).toBe(true);
    expect(onAction.mock.calls[0]?.[1]).toHaveProperty('target', screen.getByRole('switch'));
  });

  it('Enter does not flip it and runs no action: the keyboard table lists Tab, Shift+Tab and Space only', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    const onCheckedChange = vi.fn();
    render(<Toggle onAction={onAction} onCheckedChange={onCheckedChange} />);
    await user.tab();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('switch')).not.toBeChecked();
    expect(onAction).not.toHaveBeenCalled();
    expect(onCheckedChange).not.toHaveBeenCalled();
  });

  it('Shift+Tab moves focus back to the previous focusable element and does not flip it', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(
      <>
        <button>before</button>
        <Toggle onCheckedChange={onCheckedChange} />
      </>,
    );
    await user.tab();
    await user.tab();
    expect(screen.getByRole('switch')).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByText('before')).toHaveFocus();
    expect(screen.getByRole('switch')).not.toBeChecked();
    expect(onCheckedChange).not.toHaveBeenCalled();
  });
});

describe('Switch form value while an action runs, gaps', () => {
  it('submits the optimistic value while pending and nothing again once a rejection reverts it', async () => {
    const user = userEvent.setup();
    const action = deferred();
    render(
      <form aria-label="f">
        <Toggle name="alerts" onAction={() => action.promise} />
      </form>,
    );
    const form = screen.getByRole('form') as HTMLFormElement;
    await user.click(screen.getByRole('switch'));
    expect(screen.getByRole('switch')).toHaveAttribute('aria-busy', 'true');
    expect(new FormData(form).get('alerts')).toBe('on');
    await act(async () => {
      action.reject(new Error('nope'));
      await action.promise.catch(() => {});
    });
    expect(screen.getByRole('switch')).not.toBeChecked();
    expect(new FormData(form).has('alerts')).toBe(false);
  });

  it('a click while pending does not submit a second value or run a second action', async () => {
    const user = userEvent.setup();
    const action = deferred();
    const onAction = vi.fn(() => action.promise);
    render(<Toggle onAction={onAction} />);
    await user.click(screen.getByRole('switch'));
    await user.click(screen.getByRole('switch'));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('switch')).toBeChecked();
    await act(async () => {
      action.resolve();
      await action.promise;
    });
  });
});

describe('Switch controlled and uncontrolled, gaps', () => {
  it('switching from controlled to uncontrolled warns in development and does not throw', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { rerender } = render(<Toggle checked onCheckedChange={() => {}} />);
    rerender(<Toggle checked={undefined} onCheckedChange={() => {}} />);
    expect(warn.mock.calls.flat().join(' ')).toMatch(/controlled/i);
  });
});

describe('Switch.Label with a link', () => {
  it('a click on a link inside the label does not flip the switch, a click on the text does', async () => {
    const user = userEvent.setup();
    render(
      <Switch.Root>
        <Switch.Input />
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
        <Switch.Label>
          Share data, see the{' '}
          <a href="#privacy" onClick={(event) => event.preventDefault()}>
            privacy note
          </a>
        </Switch.Label>
      </Switch.Root>,
    );
    await user.click(screen.getByRole('link', { name: 'privacy note' }));
    expect(screen.getByRole('switch')).not.toBeChecked();
    await user.click(screen.getByText(/Share data/));
    expect(screen.getByRole('switch')).toBeChecked();
  });
});
