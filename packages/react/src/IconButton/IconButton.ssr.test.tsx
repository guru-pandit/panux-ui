import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { IconButton } from './IconButton';

const icon = (
  <svg aria-hidden="true" viewBox="0 0 16 16">
    <path d="M8 1 1 8h2v7h4v-4h2v4h4V8h2z" />
  </svg>
);

describe('IconButton server render', () => {
  it('renders the plain path with the label as aria-label and no hooks, window or document error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToString(
      <IconButton label="Copy link" variant="outline">
        {icon}
      </IconButton>,
    );
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect(markup).toMatch(/^<button[^>]*>.*<\/button>$/);
    expect(markup).toContain('aria-label="Copy link"');
    expect(markup).toContain('type="button"');
    expect(markup).toContain('data-state="idle"');
    expect(markup).toContain('panux-icon-button-');
  });

  it('renders the lifecycle path as idle with its status layers hidden from assistive tech and no label text rendered', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToString(
      <IconButton
        label="Save"
        onAction={() => {}}
        pendingLabel="Saving"
        successLabel="Saved"
        errorLabel="Failed"
      >
        {icon}
      </IconButton>,
    );
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect(markup).toContain('aria-label="Save"');
    expect(markup).toContain('data-state="idle"');
    expect(markup).not.toContain('aria-busy');
    // Three layers and two glyphs from Button, plus the icon child's own aria-hidden.
    expect(markup.match(/aria-hidden="true"/g)?.length).toBe(6);
    // Icon-only draws no status text, and the internal marker is not emitted.
    for (const text of ['Saving', 'Saved', 'Failed']) expect(markup).not.toContain(text);
    expect(markup).not.toContain('data-panux-icon-only');
  });

  it.each(['pending', 'success', 'error'] as const)(
    'renders a forced %s state with status labels and no label text on the server',
    (state) => {
      const markup = renderToStaticMarkup(
        <IconButton
          label="Save"
          state={state}
          pendingLabel="Saving"
          successLabel="Saved"
          errorLabel="Failed"
        >
          {icon}
        </IconButton>,
      );
      expect(markup).toContain(`data-state="${state}"`);
      for (const text of ['Saving', 'Saved', 'Failed']) expect(markup).not.toContain(text);
    },
  );

  it('renders the exclamation mark, not the cross, in the error layer on the server', () => {
    const markup = renderToStaticMarkup(
      <IconButton label="Save" state="error" errorLabel="Failed">
        {icon}
      </IconButton>,
    );
    expect(markup).toContain('d="M8 3v6.5M8 13h.01"');
    expect(markup).not.toContain('M4 4l8 8M12 4l-8 8');
  });

  it('renders a forced state on the server', () => {
    const markup = renderToStaticMarkup(
      <IconButton label="Save" state="pending">
        {icon}
      </IconButton>,
    );
    expect(markup).toContain('data-state="pending"');
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain('aria-label="Save"');
  });

  it('renders an asChild link with the label on the server', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToStaticMarkup(
      <IconButton asChild label="Docs">
        <a href="/docs">{icon}</a>
      </IconButton>,
    );
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect(markup).toMatch(/^<a [^>]*href="\/docs"[^>]*>/);
    expect(markup).toContain('aria-label="Docs"');
    expect(markup).not.toContain('type=');
  });
});
