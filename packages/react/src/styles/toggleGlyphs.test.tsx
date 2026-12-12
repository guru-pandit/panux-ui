import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  TOGGLE_GLYPH_STROKE,
  TOGGLE_GLYPHS,
  ToggleCheckGlyph,
  ToggleChevronGlyph,
  ToggleDashGlyph,
  ToggleDotGlyph,
} from './toggleGlyphs';

/**
 * Drift test for the private toggle glyphs (D9), in the manner of the Close
 * button's X: the geometry is pinned as literals here, so a nudge to a path, the
 * stroke weight, the grid or the colour fails a test instead of shipping as a
 * silent redraw of every checkbox, radio and (later) docs diagram.
 */

function render(Glyph: () => React.JSX.Element): Element {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(<Glyph />);
  return host.firstElementChild as Element;
}

describe('toggle glyphs: pinned geometry (16 grid)', () => {
  it('the geometry table is exactly these literals', () => {
    expect(TOGGLE_GLYPHS).toEqual({
      check: { viewBox: '0 0 16 16', d: 'M3.5 8.25 6.5 11.25 12.5 5.25' },
      dash: { viewBox: '0 0 16 16', d: 'M4 8H12' },
      dot: { viewBox: '0 0 16 16', cx: 8, cy: 8, r: 4 },
      chevron: { viewBox: '0 0 16 16', d: 'M4 6 8 10 12 6' },
    });
    expect(TOGGLE_GLYPH_STROKE).toBe(1.75);
  });

  it('every point of the check, the dash and the dot lies inside the 16 grid with a margin for the round caps', () => {
    const numbers = (d: string): number[] => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    for (const d of [TOGGLE_GLYPHS.check.d, TOGGLE_GLYPHS.dash.d, TOGGLE_GLYPHS.chevron.d]) {
      for (const n of numbers(d)) {
        expect(n).toBeGreaterThanOrEqual(TOGGLE_GLYPH_STROKE / 2);
        expect(n).toBeLessThanOrEqual(16 - TOGGLE_GLYPH_STROKE / 2);
      }
    }
    const { cx, cy, r } = TOGGLE_GLYPHS.dot;
    expect(cx - r).toBeGreaterThanOrEqual(0);
    expect(cx + r).toBeLessThanOrEqual(16);
    expect(cy - r).toBeGreaterThanOrEqual(0);
    expect(cy + r).toBeLessThanOrEqual(16);
    // Centred on the grid, so the mark centres in the Control.
    expect(cx).toBe(8);
    expect(cy).toBe(8);
  });

  it('the dash is horizontal and centred, the check ends on the right and above where it starts', () => {
    expect(TOGGLE_GLYPHS.dash.d).toBe('M4 8H12');
    const [x1, y1, x2, y2, x3, y3] = TOGGLE_GLYPHS.check.d.match(/-?\d+(\.\d+)?/g)!.map(Number) as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    expect(x1).toBeLessThan(x2);
    expect(x2).toBeLessThan(x3);
    expect(y2).toBeGreaterThan(y1);
    expect(y3).toBeLessThan(y2);
  });

  it('the chevron points down on two exact 45 degree strokes and is centred on the grid', () => {
    const [x1, y1, x2, y2, x3, y3] = TOGGLE_GLYPHS.chevron.d.match(/-?\d+(\.\d+)?/g)!.map(Number) as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    expect(Math.abs(x2 - x1)).toBe(Math.abs(y2 - y1));
    expect(Math.abs(x3 - x2)).toBe(Math.abs(y3 - y2));
    expect(y2).toBeGreaterThan(y1);
    expect(y3).toBeLessThan(y2);
    expect(y1).toBe(y3);
    // Symmetric about the vertical axis and centred horizontally and vertically on the 16 grid.
    expect(x1 + x3).toBe(16);
    expect(x2).toBe(8);
    expect((y1 + y2) / 2).toBe(8);
  });

  it('both strokes of the check are exactly 45 degrees (design-system B.1 allows only 0, 45 and 90)', () => {
    const [x1, y1, x2, y2, x3, y3] = TOGGLE_GLYPHS.check.d.match(/-?\d+(\.\d+)?/g)!.map(Number) as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    expect(Math.abs(x2 - x1)).toBe(Math.abs(y2 - y1));
    expect(Math.abs(x3 - x2)).toBe(Math.abs(y3 - y2));
  });
});

describe('toggle glyphs: rendered markup', () => {
  it.each([
    ['check', ToggleCheckGlyph],
    ['dash', ToggleDashGlyph],
    ['dot', ToggleDotGlyph],
    ['chevron', ToggleChevronGlyph],
  ] as const)(
    '%s is an aria-hidden, non-focusable svg that fills its box and draws in currentColor',
    (name, Glyph) => {
      const svg = render(Glyph);
      expect(svg.tagName.toLowerCase()).toBe('svg');
      expect(svg.getAttribute('data-panux-toggle-glyph')).toBe(name);
      expect(svg.getAttribute('aria-hidden')).toBe('true');
      expect(svg.getAttribute('focusable')).toBe('false');
      expect(svg.getAttribute('viewBox')).toBe('0 0 16 16');
      expect(svg.getAttribute('width')).toBe('100%');
      expect(svg.getAttribute('height')).toBe('100%');
      // No colour of its own: only currentColor, never a hex, so forced colors and every theme reach it.
      const markup = svg.outerHTML;
      expect(markup).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgb\(|hsl\(/);
      expect(markup).toContain('currentColor');
      expect(markup).not.toContain('<title');
      expect(svg.hasAttribute('style')).toBe(false);
    },
  );

  it('the check, the dash and the chevron are single round-capped strokes of 1.75; the dot is a filled disc with no stroke', () => {
    for (const Glyph of [ToggleCheckGlyph, ToggleDashGlyph, ToggleChevronGlyph]) {
      const svg = render(Glyph);
      expect(svg.getAttribute('fill')).toBe('none');
      expect(svg.getAttribute('stroke')).toBe('currentColor');
      expect(svg.getAttribute('stroke-width')).toBe('1.75');
      expect(svg.getAttribute('stroke-linecap')).toBe('round');
      expect(svg.querySelectorAll('path')).toHaveLength(1);
    }
    expect(render(ToggleCheckGlyph).querySelector('path')?.getAttribute('d')).toBe(
      TOGGLE_GLYPHS.check.d,
    );
    expect(render(ToggleDashGlyph).querySelector('path')?.getAttribute('d')).toBe(
      TOGGLE_GLYPHS.dash.d,
    );
    expect(render(ToggleChevronGlyph).querySelector('path')?.getAttribute('d')).toBe(
      TOGGLE_GLYPHS.chevron.d,
    );
    const dot = render(ToggleDotGlyph);
    expect(dot.getAttribute('fill')).toBe('currentColor');
    expect(dot.getAttribute('stroke')).toBe('none');
    const circle = dot.querySelector('circle');
    expect(circle?.getAttribute('cx')).toBe('8');
    expect(circle?.getAttribute('cy')).toBe('8');
    expect(circle?.getAttribute('r')).toBe('4');
  });

  it('shares the stroke weight with the Close button X (one visual language for the private glyphs)', () => {
    const close = readFileSync(join(__dirname, '..', 'CloseButton', 'CloseButton.tsx'), 'utf-8');
    expect(close).toContain(`strokeWidth="${TOGGLE_GLYPH_STROKE}"`);
  });

  it('is a plain module: no "use client", no hook import, no icons dependency', () => {
    const source = readFileSync(join(__dirname, 'toggleGlyphs.tsx'), 'utf-8');
    expect(source).not.toMatch(/^\s*['"]use client['"]/m);
    expect(source).not.toMatch(/from 'react'/);
    expect(source).not.toMatch(/from '@panux-ui\/icons/);
  });
});
