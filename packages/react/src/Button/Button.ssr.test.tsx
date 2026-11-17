import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';

describe('Button server render', () => {
  it('renders the plain path without a hooks, window or document error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToString(<Button variant="outline">Save</Button>);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect(markup).toMatch(/^<button[^>]*>Save<\/button>$/);
    expect(markup).toContain('type="button"');
    expect(markup).toContain('data-state="idle"');
  });

  it('renders the lifecycle path as idle with its status layers, hidden from assistive tech', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToString(
      <Button onAction={() => {}} pendingLabel="Saving" successLabel="Saved" errorLabel="Failed">
        Save
      </Button>,
    );
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect(markup).toContain('data-state="idle"');
    expect(markup).not.toContain('aria-busy');
    expect(markup.match(/aria-hidden="true"/g)?.length).toBe(5); // three layers and two icons
    expect(markup).toContain('Saving');
    expect(markup.split('>Save<').length - 1).toBe(1); // the children are rendered once
  });

  it('renders a forced state on the server', () => {
    const markup = renderToStaticMarkup(<Button state="pending">Save</Button>);
    expect(markup).toContain('data-state="pending"');
    expect(markup).toContain('aria-busy="true"');
  });

  it('renders an asChild link, plain and disabled, on the server', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const plain = renderToStaticMarkup(
      <Button asChild>
        <a href="/docs">Docs</a>
      </Button>,
    );
    const disabled = renderToStaticMarkup(
      <Button asChild disabled>
        <a href="/docs">Docs</a>
      </Button>,
    );
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect(plain).toMatch(/^<a [^>]*href="\/docs"[^>]*>Docs<\/a>$/);
    expect(plain).not.toContain('type=');
    expect(disabled).toContain('aria-disabled="true"');
    expect(disabled).toContain('data-disabled=""');
  });
});
