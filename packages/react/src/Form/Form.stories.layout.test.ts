import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * ISSUE-F1B-4: the StateGallery put four 320px forms in a four-column grid with no room for them, so the last
 * one overflowed a 1280px viewport. jsdom has no layout, so the fix is pinned at its source: a wrapping flex row
 * with a gap, and each form allowed to shrink to the canvas.
 */
const source = readFileSync(join(__dirname, 'Form.stories.tsx'), 'utf8').replace(/\r\n/g, '\n');

describe('Form StateGallery layout (ISSUE-F1B-4)', () => {
  it('lays the four forms out in a wrapping flex row with a gap', () => {
    const grid = /const grid: CSSProperties = \{([^}]*)\}/.exec(source)?.[1] ?? '';
    expect(grid).toMatch(/display: 'flex'/);
    expect(grid).toMatch(/flexWrap: 'wrap'/);
    expect(grid).toMatch(/gap: \d+/);
    expect(grid).not.toContain('gridTemplateColumns');
  });

  it('lets each form shrink to the canvas and uses that style in the gallery', () => {
    expect(source).toMatch(/const gridStack: CSSProperties = \{ \.\.\.stack, maxInlineSize: '100%' \}/);
    const gallery = source.slice(source.indexOf('export const StateGallery'), source.indexOf('export const WithServerErrors'));
    expect(gallery).toContain('style={gridStack}');
  });
});
