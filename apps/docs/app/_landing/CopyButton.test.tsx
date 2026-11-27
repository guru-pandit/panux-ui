import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CopyButton } from './CopyButton';

describe('CopyButton', () => {
  afterEach(() => vi.useRealTimers());

  it('keeps one accessible name that contains its visible text, and announces the result politely', async () => {
    const user = userEvent.setup();
    render(<CopyButton text="pnpm add x" label="Copy install command" />);
    const button = screen.getByRole('button', { name: 'Copy install command' });
    expect(button).toHaveTextContent('Copy');
    await user.click(button);
    expect(await screen.findByRole('status')).toHaveTextContent('Copied to clipboard');
    // The name is unchanged and the visible text still sits inside it (label in name).
    expect(screen.getByRole('button', { name: 'Copy install command' })).toHaveTextContent('Copy');
    expect(await navigator.clipboard.readText()).toBe('pnpm add x');
  });

  it('clears the status after a moment', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<CopyButton text="x" label="Copy x" />);
    await user.click(screen.getByRole('button', { name: 'Copy x' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Copied');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600);
    });
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});
