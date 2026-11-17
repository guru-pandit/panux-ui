import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LifecycleDemo } from './LifecycleDemo';

/** The live value shown in the callout named `name` (the code element's next sibling). */
function calloutValue(name: string): string {
  const label = screen.getByText(name, { selector: 'code' });
  return label.nextElementSibling?.textContent ?? '';
}

describe('LifecycleDemo', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.querySelector('[data-panux-announcer]')?.remove();
    delete (globalThis as Record<symbol, unknown>)[Symbol.for('@panux-ui/core/announce@1')];
  });

  it('renders a real Button in its lifecycle form and the four callouts at idle', () => {
    render(<LifecycleDemo delayMs={20} />);
    const button = screen.getByRole('button', { name: 'Save changes' });
    expect(button).toHaveAttribute('data-state', 'idle');
    expect(calloutValue('data-state')).toBe('idle');
    expect(calloutValue('aria-busy')).toBe('absent');
    expect(screen.getByText('--panux-control-height-md', { selector: 'code' })).toBeInTheDocument();
    expect(calloutValue('polite announcer')).toBe('empty');
  });

  it('reflects idle, pending and success from the real element as the action runs', async () => {
    const user = userEvent.setup();
    render(<LifecycleDemo delayMs={50} />);
    const button = screen.getByRole('button', { name: 'Save changes' });

    await user.click(button);
    await waitFor(() => expect(calloutValue('data-state')).toBe('pending'));
    expect(button).toHaveAttribute('data-state', 'pending');
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(calloutValue('aria-busy')).toBe('true');

    await waitFor(() => expect(calloutValue('data-state')).toBe('success'));
    expect(button).toHaveAttribute('data-state', 'success');
    expect(calloutValue('aria-busy')).toBe('absent');
  });

  it('reaches error when the next result is set to fail', async () => {
    const user = userEvent.setup();
    render(<LifecycleDemo delayMs={20} />);
    await user.click(screen.getByRole('radio', { name: 'Fail' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(calloutValue('data-state')).toBe('error'));
    expect(screen.getByRole('button', { name: 'Save changes' })).toHaveAttribute(
      'data-state',
      'error',
    );
  });

  it('shows the text of the real polite live region once announce() writes it', async () => {
    const user = userEvent.setup();
    // announce() writes 100 ms after the state change, so the action outlasts that.
    render(<LifecycleDemo delayMs={500} />);
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(calloutValue('polite announcer')).toBe('"Saving…"'));
    const region = document.querySelector('[data-panux-announcer] [aria-live="polite"]');
    expect(region?.textContent).toBe('Saving…');
    await waitFor(() => expect(calloutValue('polite announcer')).toBe('"Saved"'), {
      timeout: 2000,
    });
  });

  it('shows the measured button height once it has one', async () => {
    class FakeResizeObserver {
      constructor(private readonly callback: () => void) {}
      observe() {
        this.callback();
      }
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      height: 40,
    } as DOMRect);
    render(<LifecycleDemo delayMs={20} />);
    await waitFor(() => expect(calloutValue('--panux-control-height-md')).toBe('40px'));
  });

  it('keeps the outcome choice in a labelled fieldset', () => {
    render(<LifecycleDemo delayMs={20} />);
    expect(screen.getByRole('group', { name: 'Result of the next press' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Succeed' })).toBeChecked();
  });
});
