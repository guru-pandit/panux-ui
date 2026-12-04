// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { boostExactTitle, CANDIDATE_LIMIT, rankSearchResults, RESULT_LIMIT } from './search-boost';

/**
 * `rankSearchResults` is the dialog's one call (PanuxSearchDialog.tsx): the boost
 * over the long candidate list, then the first RESULT_LIMIT items. The limits and
 * the order of the two steps are the deviation the developer accepted in EX-1b
 * (a page titled like the query can sit past the client's own cut of 60).
 */

interface Item {
  id: string;
  url: string;
  type: 'page' | 'text';
  content: string;
}

const page = (slug: string, title: string): Item => ({ id: `/docs/${slug}`, url: `/docs/${slug}`, type: 'page', content: title });
const text = (slug: string, n: number): Item => ({ id: `/docs/${slug}:${n}`, url: `/docs/${slug}`, type: 'text', content: 'body' });

/** `count` groups of a page item and one text item each, none titled `Styling`. */
function filler(count: number): Item[] {
  return Array.from({ length: count }, (_, i) => [page(`c${i}`, `Component ${i}`), text(`c${i}`, i)]).flat();
}

describe('the limits', () => {
  it('ask the client for more candidates than the dialog shows, and show the usual 60', () => {
    expect(RESULT_LIMIT).toBe(60);
    expect(CANDIDATE_LIMIT).toBeGreaterThan(RESULT_LIMIT);
  });
});

describe('rankSearchResults', () => {
  it('pulls an exact-title page from past the result limit into the shown list, whole group first', () => {
    const candidates = [...filler(40), page('styling', 'Styling'), text('styling', 1)];
    expect(candidates.findIndex((i) => i.id === '/docs/styling')).toBeGreaterThanOrEqual(RESULT_LIMIT);
    // The plain boost-less cut would lose it:
    expect(candidates.slice(0, RESULT_LIMIT).some((i) => i.id === '/docs/styling')).toBe(false);
    const shown = rankSearchResults(candidates, 'styling');
    expect(shown).toHaveLength(RESULT_LIMIT);
    expect(shown.slice(0, 2).map((i) => i.id)).toEqual(['/docs/styling', '/docs/styling:1']);
  });

  it('trims AFTER the boost: the shown list is the first 60 of the boosted candidates, in boosted order', () => {
    const candidates = [...filler(60), page('styling', 'Styling')];
    expect(rankSearchResults(candidates, 'styling')).toEqual(boostExactTitle(candidates, 'styling').slice(0, RESULT_LIMIT));
  });

  it('with no exact match it returns exactly the first 60 of the client list, nothing else changed', () => {
    const candidates = filler(100);
    expect(rankSearchResults(candidates, 'component')).toEqual(candidates.slice(0, RESULT_LIMIT));
  });

  it('returns a short list whole, and an empty one empty', () => {
    const few = [page('a', 'A'), text('a', 1)];
    expect(rankSearchResults(few, 'a')).toEqual(few);
    expect(rankSearchResults([], 'a')).toEqual([]);
  });

  it('passes the aliases through to the boost', () => {
    const candidates = [...filler(3), page('components/form', 'Form'), text('components/form', 9)];
    const shown = rankSearchResults(candidates, 'form.submit', { formsubmit: '/docs/components/form' });
    expect(shown[0]!.id).toBe('/docs/components/form');
  });

  it('never returns an item the client did not return', () => {
    const candidates = [...filler(70), page('styling', 'Styling')];
    const ids = new Set(candidates.map((i) => i.id));
    for (const item of rankSearchResults(candidates, 'styling')) expect(ids.has(item.id)).toBe(true);
  });
});
