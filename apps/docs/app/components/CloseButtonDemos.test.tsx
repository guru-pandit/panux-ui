import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  CloseButtonCompositionExample,
  CloseButtonDismissiblePanelExample,
} from './CloseButtonDemos';

// `Example` renders its Code tab through Shiki; the other demo tests mock the
// same module so the highlight call resolves deterministically.
vi.mock('../../lib/highlight', () => ({
  highlightCode: vi.fn(async (code: string) => `<pre><code>${code}</code></pre>`),
}));

describe('CloseButtonDismissiblePanelExample (focus management is the page job)', () => {
  it('moves focus to the restore button on dismissal and back to the close button on re-open', async () => {
    const user = userEvent.setup();
    render(<CloseButtonDismissiblePanelExample />);
    const close = screen.getByRole('button', { name: 'Dismiss release notice' });
    close.focus();
    await user.keyboard('{Enter}');
    const restore = screen.getByRole('button', { name: 'Show the notice again' });
    expect(restore).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Dismiss release notice' })).toHaveFocus();
  });

  it('does not steal focus on the first render', () => {
    render(<CloseButtonDismissiblePanelExample />);
    expect(screen.getByRole('button', { name: 'Dismiss release notice' })).not.toHaveFocus();
  });
});

describe('CloseButtonCompositionExample (removable filters)', () => {
  const removeButton = (name: string) =>
    screen.getByRole('button', { name: `Remove filter ${name}` });

  it('moves focus to the button that takes the removed row place', async () => {
    const user = userEvent.setup();
    render(<CloseButtonCompositionExample />);
    removeButton('Design').focus();
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('button', { name: 'Remove filter Design' })).toBeNull();
    expect(removeButton('Accessibility')).toHaveFocus();
  });

  it('moves focus to the previous row when the last row is removed', async () => {
    const user = userEvent.setup();
    render(<CloseButtonCompositionExample />);
    removeButton('Performance').focus();
    await user.keyboard('{Enter}');
    expect(removeButton('Accessibility')).toHaveFocus();
  });

  it('moves focus to the list when no row is left, and to the first row after a restore', async () => {
    const user = userEvent.setup();
    render(<CloseButtonCompositionExample />);
    const list = screen.getByRole('list', { name: 'Active filters' });
    for (const name of ['Design', 'Accessibility', 'Performance']) {
      removeButton(name).focus();
      await user.keyboard('{Enter}');
    }
    expect(list).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Restore filters' }));
    expect(removeButton('Design')).toHaveFocus();
  });
});
