import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deferred,
  politeRegion,
  removeAnnouncer,
  SwitchFixture,
} from '../Checkbox/toggleTestUtils';

// The real live region (the lifecycle file counts calls on a mocked announcer).
beforeEach(() => {
  removeAnnouncer();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const click = () => act(() => void fireEvent.click(screen.getByTestId('input')));

describe('Switch announcements in the live region', () => {
  it('speaks the pending and success labels politely after the announcer delay, and nothing on mount', async () => {
    const pending = deferred();
    render(
      <SwitchFixture pendingLabel="Saving" successLabel="Saved" onAction={() => pending.promise} />,
    );
    expect(document.querySelector('[data-panux-announcer]')).toBeNull();
    await click();
    expect(politeRegion()?.textContent ?? '').toBe('');
    await act(async () => void vi.advanceTimersByTime(100));
    expect(politeRegion()?.textContent).toBe('Saving');
    expect(politeRegion()).toHaveAttribute('aria-live', 'polite');
    await act(async () => pending.resolve());
    await act(async () => void vi.advanceTimersByTime(100));
    expect(politeRegion()?.textContent).toBe('Saved');
  });

  it('speaks the error label after a rejection', async () => {
    const pending = deferred();
    render(<SwitchFixture errorLabel="Save failed" onAction={() => pending.promise} />);
    await click();
    await act(async () => pending.reject(new Error('x')));
    await act(async () => void vi.advanceTimersByTime(100));
    expect(politeRegion()?.textContent).toBe('Save failed');
  });

  it('speaks nothing for a switch with no labels', async () => {
    const pending = deferred();
    render(<SwitchFixture onAction={() => pending.promise} />);
    await click();
    await act(async () => pending.resolve());
    await act(async () => void vi.advanceTimersByTime(500));
    expect(document.querySelector('[data-panux-announcer]')).toBeNull();
  });
});
