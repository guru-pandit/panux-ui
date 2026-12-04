// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { COMPARISON_PHRASES, COMPETITOR_NAMES, COMPETITOR_PATTERNS } from './competitorNames';

/** The scan list behind the site's voice rule (no competitor named). The list itself must stay precise. */
const hit = (text: string) => COMPETITOR_PATTERNS.filter(({ pattern }) => pattern.test(text)).map(({ name }) => name);

describe('COMPETITOR_PATTERNS', () => {
  it('has one pattern per name, names unique ignoring case', () => {
    expect(COMPETITOR_PATTERNS.map((p) => p.name)).toEqual([...COMPETITOR_NAMES]);
    expect(new Set(COMPETITOR_NAMES.map((n) => n.toLowerCase())).size).toBe(COMPETITOR_NAMES.length);
  });

  it.each([...COMPETITOR_NAMES])('%s is caught by its own pattern, in any case and inside prose', (name) => {
    expect(hit(name)).toContain(name);
    expect(hit(name.toUpperCase())).toContain(name);
    expect(hit(`Compared with ${name}, this page...`)).toContain(name);
    expect(hit(`(${name}).`)).toContain(name);
  });

  it('matches whole words only: a name inside a longer word is ordinary prose', () => {
    for (const prose of ['the community', 'a sumuian muis', 'bootstrapping the build', 'radixes', 'preradix', 'xMUI', 'antdx', 'mantine2 words']) {
      expect(hit(prose), prose).toEqual([]);
    }
  });

  it('escapes the dot of a name: Blueprint.js does not match Blueprintxjs', () => {
    expect(hit('Blueprintxjs')).toEqual([]);
    expect(hit('Blueprint.js')).toEqual(['Blueprint.js']);
  });

  it('leaves generic words that are also library names out (they would flag ordinary prose)', () => {
    expect(hit('a carbon footprint and a blueprint for the build')).toEqual([]);
  });
});

describe('COMPARISON_PHRASES', () => {
  it('are lowercase, so the scanner can lowercase the page once', () => {
    for (const phrase of COMPARISON_PHRASES) expect(phrase).toBe(phrase.toLowerCase());
  });
});
