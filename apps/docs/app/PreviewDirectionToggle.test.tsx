import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PreviewDirectionToggle } from './PreviewDirectionToggle';
import {
  PREVIEW_DIR_STORAGE_KEY,
  getPreviewDirection,
  setPreviewDirection,
} from './previewDirection';

describe('PreviewDirectionToggle', () => {
  beforeEach(() => {
    window.localStorage.clear();
    setPreviewDirection('ltr');
  });
  afterEach(() => {
    vi.restoreAllMocks();
    setPreviewDirection('ltr');
    window.localStorage.clear();
  });

  it('is one native button named "RTL previews" whose visible text "RTL" is part of the name', () => {
    render(<PreviewDirectionToggle />);
    const button = screen.getByRole('button', { name: 'RTL previews' });
    expect(button.tagName).toBe('BUTTON');
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveTextContent('RTL');
    expect(button.getAttribute('aria-label')).toContain(button.textContent!);
  });

  it('starts unpressed and toggles aria-pressed + the store on click', async () => {
    const user = userEvent.setup();
    render(<PreviewDirectionToggle />);
    const button = screen.getByRole('button', { name: 'RTL previews' });
    expect(button).toHaveAttribute('aria-pressed', 'false');

    await user.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(getPreviewDirection()).toBe('rtl');
    expect(window.localStorage.getItem(PREVIEW_DIR_STORAGE_KEY)).toBe('rtl');

    await user.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(getPreviewDirection()).toBe('ltr');
  });

  it('activates with Enter and with Space (native button behaviour)', async () => {
    const user = userEvent.setup();
    render(<PreviewDirectionToggle />);
    const button = screen.getByRole('button', { name: 'RTL previews' });
    button.focus();

    await user.keyboard('{Enter}');
    expect(button).toHaveAttribute('aria-pressed', 'true');
    await user.keyboard(' ');
    expect(button).toHaveAttribute('aria-pressed', 'false');
  });

  it('reflects a change made elsewhere (another toggle instance or tab)', () => {
    render(<PreviewDirectionToggle />);
    act(() => setPreviewDirection('rtl'));
    expect(screen.getByRole('button', { name: 'RTL previews' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('server-renders unpressed and hydrates without a mismatch even when the stored value is rtl', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const html = renderToString(<PreviewDirectionToggle />);
    expect(html).toContain('aria-pressed="false"');

    // A later client already holds an RTL choice.
    setPreviewDirection('rtl');

    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    let root!: ReturnType<typeof hydrateRoot>;
    await act(async () => {
      root = hydrateRoot(host, <PreviewDirectionToggle />);
    });

    expect(errors).not.toHaveBeenCalled();
    expect(host.querySelector('button')).toHaveAttribute('aria-pressed', 'true');
    act(() => root.unmount());
    host.remove();
  });
});
