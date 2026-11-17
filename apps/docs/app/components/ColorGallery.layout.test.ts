import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * B1 live QA D1: the `### Colors` gallery (4 variants x 5 color schemes) on the
 * Button, IconButton and CloseButton pages is wider than a 390 px preview pane,
 * and the Example root is `overflow: hidden`, so the right-hand columns were
 * unreachable. jsdom has no layout, so the fix is pinned at its source: the
 * module CSS must reflow the grid through a container query (never rely on a
 * scroll or on overflow), and all three demos must use that grid.
 */
const css = readFileSync(join(__dirname, 'ButtonDemos.module.css'), 'utf8');

function block(selector: string, from = 0): string {
  const start = css.indexOf(selector, from);
  if (start < 0) return '';
  return css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
}

describe('colour gallery reflow (Button, IconButton, CloseButton Colors examples)', () => {
  it('.colorWrap is an inline-size container that the gallery queries', () => {
    const wrap = block('.colorWrap {');
    expect(wrap).toMatch(/container-type:\s*inline-size\s*;/);
    expect(wrap).toMatch(/inline-size:\s*100%\s*;/);
  });

  it('reflows below a container width: wrapping columns, header row hidden, scheme names shown', () => {
    const at = css.indexOf('@container (max-width:');
    expect(at, 'a @container rule exists').toBeGreaterThan(-1);
    const rest = css.slice(at);
    expect(rest).toMatch(/\.colorGrid\s*\{[^}]*grid-template-columns:\s*repeat\(auto-fill,/);
    expect(rest).toMatch(/\.colorHead\s*\{[^}]*display:\s*none\s*;/);
    expect(rest).toMatch(/\.colorRowLabel\s*\{[^}]*grid-column:\s*1\s*\/\s*-1\s*;/);
    expect(rest).toMatch(/\.colorCell::before\s*\{[^}]*display:\s*block\s*;/);
  });

  it('the wide grid does not depend on horizontal scrolling', () => {
    expect(block('.colorGrid {')).not.toMatch(/overflow/);
  });

  it.each(['ButtonDemos.tsx', 'IconButtonDemos.tsx', 'CloseButtonDemos.tsx'])(
    '%s Colors example renders the grid inside .colorWrap with a data-scheme on every cell',
    (file) => {
      const source = readFileSync(join(__dirname, file), 'utf8');
      expect(source).toContain('.colorWrap}');
      expect(source).toContain('.colorGrid}');
      expect(source).toContain('data-scheme={colorScheme}');
      expect(source).toMatch(/colorSchemes = \['accent', 'neutral', 'danger', 'success', 'warning'\]/);
    },
  );
});
