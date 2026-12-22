import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CloseButton } from '../CloseButton/CloseButton';
import { CloseGlyph } from './closeGlyph';

/**
 * SSR markup equality for the shared X glyph (D2-0). The literal below is the
 * markup the glyph produced while it was inlined in CloseButton.tsx (captured
 * from the source at 96e4943), so moving it to styles/ cannot change the
 * Close button's output unnoticed.
 */
const PINNED_GLYPH_MARKUP =
  '<svg data-panux-close-glyph="" aria-hidden="true" focusable="false" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M4.25 4.25 11.75 11.75"></path><path d="M11.75 4.25 4.25 11.75"></path></svg>';

describe('CloseGlyph: server markup', () => {
  it('renders exactly the markup the inline glyph produced', () => {
    expect(renderToStaticMarkup(<CloseGlyph />)).toBe(PINNED_GLYPH_MARKUP);
  });

  it('is the glyph a default CloseButton renders', () => {
    expect(renderToStaticMarkup(<CloseButton label="Close" />)).toContain(PINNED_GLYPH_MARKUP);
  });
});
