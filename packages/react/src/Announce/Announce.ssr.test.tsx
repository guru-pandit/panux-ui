import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Announce } from './Announce';

describe('Announce server render', () => {
  it('renders without a hooks or window error and emits an empty region', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToString(<Announce>Saved</Announce>);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect(markup).toMatch(/^<span[^>]*role="status"[^>]*><\/span>$/);
    expect(markup).toContain('aria-atomic="true"');
    expect(markup).not.toContain('Saved');
  });

  it('emits the assertive attribute set and the hiding styles', () => {
    const markup = renderToStaticMarkup(<Announce politeness="assertive">Failed</Announce>);
    expect(markup).toContain('aria-live="assertive"');
    expect(markup).not.toContain('role=');
    expect(markup).toContain('position:absolute');
    expect(markup).not.toContain('Failed');
  });
});
