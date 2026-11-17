import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { CloseButton } from './CloseButton';

describe('CloseButton server render', () => {
  it('renders the exclamation mark in the error layer on the server, beside the X', () => {
    const markup = renderToStaticMarkup(<CloseButton label="Close" state="error" />);
    expect(markup).toContain('d="M8 3v6.5M8 13h.01"');
    expect(markup).toContain('data-panux-close-glyph');
    expect(markup).not.toContain('M4 4l8 8M12 4l-8 8');
  });

  it('renders the plain path with the label, the X glyph and no hooks, window or document error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToString(<CloseButton label="Close" />);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect(markup).toMatch(/^<button[^>]*>.*<\/button>$/);
    expect(markup).toContain('aria-label="Close"');
    expect(markup).toContain('type="button"');
    expect(markup).toContain('data-state="idle"');
    expect(markup).toContain('panux-close-button-');
    expect(markup).toContain('panux-icon-button-');
    expect(markup).toMatch(/<svg[^>]*data-panux-close-glyph[^>]*aria-hidden="true"/);
    expect(markup).toContain('focusable="false"');
  });

  it('renders the lifecycle path as idle with the glyph and the three status layers', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToString(
      <CloseButton
        label="Dismiss"
        onAction={() => {}}
        pendingLabel="Dismissing"
        successLabel="Dismissed"
        errorLabel="Failed"
      />,
    );
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect(markup).toContain('aria-label="Dismiss"');
    expect(markup).toContain('data-state="idle"');
    expect(markup).not.toContain('aria-busy');
    // Three layers and two glyphs from Button, plus the X's own aria-hidden.
    expect(markup.match(/aria-hidden="true"/g)?.length).toBe(6);
  });

  it.each(['pending', 'success', 'error'] as const)(
    'renders a forced %s state with status labels and no label text on the server',
    (state) => {
      const markup = renderToStaticMarkup(
        <CloseButton
          label="Dismiss"
          state={state}
          pendingLabel="Dismissing"
          successLabel="Dismissed"
          errorLabel="Failed"
        />,
      );
      expect(markup).toContain(`data-state="${state}"`);
      for (const text of ['Dismissing', 'Dismissed', 'Failed']) expect(markup).not.toContain(text);
    },
  );

  it('renders a custom child instead of the X, and a forced state, on the server', () => {
    const markup = renderToStaticMarkup(
      <CloseButton label="Dismiss" state="pending">
        <svg aria-hidden="true" data-testid="custom" />
      </CloseButton>,
    );
    expect(markup).toContain('data-testid="custom"');
    expect(markup).not.toContain('data-panux-close-glyph');
    expect(markup).toContain('data-state="pending"');
    expect(markup).toContain('aria-busy="true"');
  });

  it('renders an asChild link with the label on the server', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToStaticMarkup(
      <CloseButton asChild label="Back">
        <a href="/home">
          <svg aria-hidden="true" />
        </a>
      </CloseButton>,
    );
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect(markup).toMatch(/^<a [^>]*href="\/home"[^>]*>/);
    expect(markup).toContain('aria-label="Back"');
    expect(markup).not.toContain('type=');
  });
});
