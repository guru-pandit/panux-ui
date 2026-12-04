import { describe, expect, it } from 'vitest';
import { readDocsPageFiles } from '../lib/docsContent';
import { normalizeKey, compactKey } from '../lib/search-boost';
import relevanceQueries from '../lib/search-relevance-queries.json';

/**
 * Guards on the pinned relevance rows themselves (the real search runs them in
 * search-index.test.ts). EX-1 plan OQ-8: when a new page would displace a pinned
 * page, reword the page first; never loosen a row silently. The exact-title boost
 * makes that sharp: a page titled like a pinned query moves to the front of that
 * query, so a new title can quietly take over an old row. This file fails on that
 * before the slow search run does, and names the page.
 */

const rows = relevanceQueries.queries as Array<{ q: string; pages: string[]; top: number }>;
const pages = readDocsPageFiles();
const urls = new Set(pages.map((p) => p.url));

/** Every page whose title equals a row's query (either key spelling) while the row does not accept that page. */
function titlesTakingOverRows(
  rowList: Array<{ q: string; pages: string[] }>,
  pageList: Array<{ url: string; frontmatter: Record<string, string> }>,
): string[] {
  const taken: string[] = [];
  for (const row of rowList) {
    for (const p of pageList) {
      const title = p.frontmatter.title ?? '';
      const sameTitle = normalizeKey(title) === normalizeKey(row.q) || compactKey(title) === compactKey(row.q);
      if (sameTitle && !row.pages.includes(p.url)) taken.push(`"${row.q}" is now the title of ${p.url} ("${title}"), which the row does not accept`);
    }
  }
  return taken;
}

describe('the pinned relevance rows', () => {
  it('are well formed: a query, at least one page that exists, a top of at least 1, no repeated query', () => {
    const seen = new Set<string>();
    for (const row of rows) {
      expect(row.q.trim(), 'query').not.toBe('');
      expect(row.pages.length, `${row.q}: pages`).toBeGreaterThan(0);
      for (const url of row.pages) expect(urls.has(url), `${row.q} -> ${url} is a page`).toBe(true);
      expect(Number.isInteger(row.top) && row.top >= 1, `${row.q}: top`).toBe(true);
      // Exact spelling: `form submit` and `Form.Submit` are two real rows (the dotted one is the export name).
      expect(seen.has(row.q), `${row.q} is listed twice`).toBe(false);
      seen.add(row.q);
    }
  });

  it('are not taken over by a page titled like the query (the boost would put it first, ahead of the pinned pages)', () => {
    expect(titlesTakingOverRows(rows, pages)).toEqual([]);
  });

  it('keep the "keyboard" row on the four component pages and accept the Keyboard reference page as a fifth, top 3 unchanged', () => {
    const row = rows.find((r) => r.q === 'keyboard');
    expect(row, 'the keyboard row exists').toBeDefined();
    expect(row!.pages).toEqual([
      '/docs/components/button',
      '/docs/components/input',
      '/docs/components/icon-button',
      '/docs/components/close-button',
      '/docs/accessibility/keyboard',
    ]);
    expect(row!.top).toBe(3);
  });

  it('title the keyboard reference page "Keyboard" (developer decision 2026-12-04) and let the keyboard row accept it', () => {
    const keyboard = pages.find((p) => p.url === '/docs/accessibility/keyboard');
    expect(keyboard?.frontmatter.title).toBe('Keyboard');
    expect(rows.find((r) => normalizeKey(r.q) === normalizeKey(keyboard!.frontmatter.title!))?.pages).toContain('/docs/accessibility/keyboard');
  });
});

describe('the row guard can fail', () => {
  const row = { q: 'keyboard', pages: ['/docs/components/button'] };

  it('flags a page titled like the query that the row does not accept, by either key spelling', () => {
    expect(titlesTakingOverRows([row], [{ url: '/docs/accessibility/keyboard', frontmatter: { title: 'Keyboard' } }])).toHaveLength(1);
    expect(
      titlesTakingOverRows([{ q: 'Form.Submit', pages: [] }], [{ url: '/docs/x', frontmatter: { title: 'form submit' } }]),
    ).toHaveLength(1);
    expect(titlesTakingOverRows([{ q: 'form submit', pages: [] }], [{ url: '/docs/x', frontmatter: { title: 'FormSubmit' } }])).toHaveLength(1);
  });

  it('passes a page the row accepts, and a title that only contains the query', () => {
    expect(titlesTakingOverRows([row], [{ url: '/docs/components/button', frontmatter: { title: 'Keyboard' } }])).toEqual([]);
    expect(titlesTakingOverRows([row], [{ url: '/docs/x', frontmatter: { title: 'Keyboard shortcuts' } }])).toEqual([]);
  });
});
