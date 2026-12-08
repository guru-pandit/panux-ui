// @vitest-environment node
import { createElement } from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SliderRange, SliderRoot, SliderThumb, SliderTrack } from './Slider';

function tree(props: Record<string, unknown> = {}, thumbs = 1) {
  return createElement(
    SliderRoot,
    { name: 'vol', defaultValue: thumbs === 2 ? [25, 75] : [25], ...props },
    createElement(SliderTrack, null, createElement(SliderRange, null)),
    ...Array.from({ length: thumbs }, (_, index) =>
      createElement(SliderThumb, { key: index, 'aria-label': `Thumb ${index}` }),
    ),
  );
}

// The entry is a client entry (its directive is pinned by scripts/verify-build.test.ts). This file proves the
// part of the contract that still applies when it is rendered on a server: no window, no document, no
// browser language, no timer or pointer at render, and the same markup every time.
describe('Slider on the server (no window, no document)', () => {
  it('renders without touching window or document', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
    const html = renderToString(tree());
    expect(html).toContain('type="range"');
    expect(html).toContain('value="25"');
    expect(html).toContain('name="vol"');
    expect(html).toContain('--panux-slider-position-0:0.25');
  });

  it('renders a range with both thumbs and the group role', () => {
    const html = renderToString(tree({}, 2));
    expect(html).toContain('role="group"');
    expect(html.match(/type="range"/g)).toHaveLength(2);
    expect(html).toContain('--panux-slider-position-1:0.75');
  });

  it('renders the value text for the locale that was passed, never the ambient language', () => {
    const html = renderToStaticMarkup(
      tree({ locale: 'de-DE', defaultValue: [1234.5], max: 5000, step: 0.5, formatOptions: { maximumFractionDigits: 1 } }),
    );
    const expected = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(1234.5);
    expect(html).toContain(`aria-valuetext="${expected}"`);
  });

  it('renders nothing that depends on time or randomness: two renders are identical', () => {
    expect(renderToString(tree())).toBe(renderToString(tree()));
    expect(renderToString(tree({}, 2))).toBe(renderToString(tree({}, 2)));
  });

  it('does not leak the consumer-only state: no event handler or function reaches the markup', () => {
    const html = renderToString(tree());
    expect(html).not.toMatch(/function|=>|onChange|onKeyDown|onPointer/);
  });
});
