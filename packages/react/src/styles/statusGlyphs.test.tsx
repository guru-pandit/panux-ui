import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ErrorGlyph, InfoGlyph, StatusGlyph, SuccessGlyph, WarningGlyph } from './statusGlyphs';
import { STATUSES, type Status } from './statusScheme';

const markup = (status: Status) => renderToStaticMarkup(<StatusGlyph status={status} />);

describe('statusGlyphs', () => {
  it.each(STATUSES)('the %s glyph is decorative, 16 grid and currentColor', (status) => {
    const html = markup(status);
    expect(html).toContain('data-panux-status-glyph=""');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('focusable="false"');
    expect(html).toContain('viewBox="0 0 16 16"');
    expect(html).toContain('stroke="currentColor"');
    expect(html).toContain('fill="none"');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  it('every status has a distinct shape (not colour alone)', () => {
    const shapes = STATUSES.map(markup);
    expect(new Set(shapes).size).toBe(STATUSES.length);
  });

  it('draws i in a circle, check in a circle, exclamation in a triangle, cross in a circle', () => {
    expect(markup('info')).toContain('<circle');
    expect(markup('info')).toContain('M8 7.25v3.75M8 5h.01');
    expect(markup('success')).toContain('<circle');
    expect(markup('success')).toContain('M5.25 8.1l1.9 1.9 3.6-4.1');
    expect(markup('warning')).not.toContain('<circle');
    expect(markup('warning')).toContain('M8 1.75l6.5 11.5h-13z');
    expect(markup('warning')).toContain('M8 6.25v3M8 11.25h.01');
    expect(markup('error')).toContain('<circle');
    expect(markup('error')).toContain('M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4');
  });

  it('the named glyphs equal what StatusGlyph renders for their status', () => {
    expect(renderToStaticMarkup(<InfoGlyph />)).toBe(markup('info'));
    expect(renderToStaticMarkup(<SuccessGlyph />)).toBe(markup('success'));
    expect(renderToStaticMarkup(<WarningGlyph />)).toBe(markup('warning'));
    expect(renderToStaticMarkup(<ErrorGlyph />)).toBe(markup('error'));
  });

  it('an unknown status falls back to the info glyph', () => {
    expect(renderToStaticMarkup(<StatusGlyph status={'nope' as Status} />)).toBe(markup('info'));
  });

  it('is not exported from the barrel (private to the Feedback family)', async () => {
    const barrel = await import('../index');
    expect(Object.keys(barrel)).not.toContain('StatusGlyph');
    expect(Object.keys(barrel)).not.toContain('statusTokens');
  });
});
