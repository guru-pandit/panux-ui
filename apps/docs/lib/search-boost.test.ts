// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { compactKey as generatorCompactKey } from '../scripts/generate-reference-data.mjs';
import { boostExactTitle, compactKey, normalizeKey, type SearchAliases } from './search-boost';

/**
 * The exact-title boost (ISSUE-F1B-5). The list shape is what the Orama static
 * client returns: a `page` item whose content is the highlighted title, then the
 * page's heading and text items, then the next page.
 */

interface Item {
  id: string;
  url: string;
  type: 'page' | 'heading' | 'text';
  content: string;
}

const page = (url: string, title: string): Item => ({ id: url, url, type: 'page', content: title });
const heading = (url: string, id: string, content: string): Item => ({ id: `${url}#${id}`, url: `${url}#${id}`, type: 'heading', content });
const text = (url: string, n: number, content = 'body'): Item => ({ id: `${url}:${n}`, url, type: 'text', content });

const ALIASES: SearchAliases = {
  formsubmit: '/docs/components/form',
  formroot: '/docs/components/form',
  iconbutton: '/docs/components/icon-button',
};

/** Field first (more text matches), Form second, the way the real list ranked `form`. */
function ranked(): Item[] {
  return [
    page('/docs/components/field', 'Field'),
    heading('/docs/components/field', 'form', 'Inside a form'),
    text('/docs/components/field', 1),
    page('/docs/components/form', '<mark>Form</mark>'),
    heading('/docs/components/form', 'usage', 'Usage'),
    text('/docs/components/form', 2),
    page('/docs/components/input', 'Input'),
    text('/docs/components/input', 3),
  ];
}

const urls = (items: Item[]) => items.map((i) => i.id);

describe('normalizeKey and compactKey', () => {
  it('strips the highlighter marks, lowercases and collapses dots, spaces, underscores and hyphens', () => {
    expect(normalizeKey('<mark>Form</mark>.<mark>Submit</mark>')).toBe('form submit');
    expect(normalizeKey('  Aspect   Ratio ')).toBe('aspect ratio');
    expect(normalizeKey('form-submit_x')).toBe('form submit x');
    expect(compactKey('Form.Submit')).toBe('formsubmit');
    expect(compactKey('FormSubmit')).toBe('formsubmit');
    expect(compactKey('form submit')).toBe('formsubmit');
  });

  it('strips only mark tags: any other markup stays part of the key', () => {
    expect(normalizeKey('<b>Form</b>')).toBe('<b>form</b>');
    expect(compactKey('<script>x</script>')).toBe('<script>x</script>');
  });
});

describe('the two copies of compactKey (the build-time alias generator and the search boost)', () => {
  // The aliases file is keyed by the generator's compactKey and looked up with the boost's:
  // a difference between the two would silently drop an alias.
  const fixtures = [
    'Form.Submit', 'FormSubmit', 'form submit', 'form-submit', 'form_submit', '  Aspect   Ratio ', 'aspect-ratio', 'AspectRatio',
    '<mark>Form</mark>.<mark>Submit</mark>', '<b>Form</b>', '', '   ', '...', '-_-', 'a.b.c', 'A  B\tC\nD', 'IconButton', 'Icon.Button', 'Ünï.cödé',
  ];

  it.each(fixtures.map((f) => [f]))('give the same key for %j', (text) => {
    expect(generatorCompactKey(text)).toBe(compactKey(text));
  });
});

describe('boostExactTitle', () => {
  it('moves the page whose title is the query to the front, with its whole group', () => {
    const out = boostExactTitle(ranked(), 'form', {});
    expect(urls(out)).toEqual([
      '/docs/components/form',
      '/docs/components/form#usage',
      '/docs/components/form:2',
      '/docs/components/field',
      '/docs/components/field#form',
      '/docs/components/field:1',
      '/docs/components/input',
      '/docs/components/input:3',
    ]);
  });

  it('strips the <mark> tags of the page item before comparing (the title arrives highlighted)', () => {
    const results = [page('/docs/components/field', 'Field'), page('/docs/components/form', '<mark>Form</mark>')];
    expect(urls(boostExactTitle(results, 'FORM', {}))[0]).toBe('/docs/components/form');
  });

  it('matches a title spelled with spaces by the query without them, and the other way round', () => {
    const results = [page('/a', 'Input'), page('/docs/components/icon-button', 'Icon Button')];
    expect(boostExactTitle(results, 'iconbutton', {})[0]!.url).toBe('/docs/components/icon-button');
    expect(boostExactTitle(results, 'icon-button', {})[0]!.url).toBe('/docs/components/icon-button');
    expect(boostExactTitle(results, 'Icon.Button', {})[0]!.url).toBe('/docs/components/icon-button');
  });

  it('uses an alias to put the page first, for every spelling of the alias', () => {
    for (const query of ['Form.Submit', 'form submit', 'FormSubmit', 'form-submit', 'FORMSUBMIT']) {
      const out = boostExactTitle(ranked(), query, ALIASES);
      expect(out[0]!.url, query).toBe('/docs/components/form');
    }
  });

  it('keeps the relative order of everything it does not move', () => {
    const out = boostExactTitle(ranked(), 'form', {});
    const rest = urls(out).filter((id) => !id.startsWith('/docs/components/form'));
    expect(rest).toEqual(urls(ranked()).filter((id) => !id.startsWith('/docs/components/form')));
  });

  it('keeps the original order among several matches (a title match and an alias match tie)', () => {
    const results = [page('/docs/components/input', 'Input'), page('/docs/components/form', 'Form'), page('/docs/components/field', 'Field')];
    const out = boostExactTitle(results, 'form', { form: '/docs/components/input' });
    expect(out.map((i) => i.url)).toEqual(['/docs/components/input', '/docs/components/form', '/docs/components/field']);
    const reversed = boostExactTitle([...results].reverse(), 'form', { form: '/docs/components/input' });
    expect(reversed.map((i) => i.url)).toEqual(['/docs/components/form', '/docs/components/input', '/docs/components/field']);
  });

  it('returns the same item objects, none added, none removed, none edited', () => {
    const input = ranked();
    const copy = structuredClone(input);
    const out = boostExactTitle(input, 'form', ALIASES);
    expect(out).toHaveLength(input.length);
    expect(new Set(out)).toEqual(new Set(input));
    expect(input).toEqual(copy);
    for (const item of out) expect(input).toContain(item);
  });

  it('never inserts a page that the search did not return', () => {
    const results = [page('/docs/components/field', 'Field'), text('/docs/components/field', 1)];
    const out = boostExactTitle(results, 'Form.Submit', ALIASES);
    expect(out).toEqual(results);
    expect(out.some((i) => i.url.startsWith('/docs/components/form'))).toBe(false);
  });

  it('does not match a heading or text item that happens to equal the query', () => {
    const results = [page('/docs/components/field', 'Field'), heading('/docs/components/field', 'form', 'Form'), page('/docs/components/input', 'Input')];
    expect(urls(boostExactTitle(results, 'form', {}))).toEqual(urls(results));
  });

  it('matches only a whole title, never a prefix or a substring', () => {
    const results = [page('/docs/components/textarea', 'Textarea'), page('/docs/components/text', 'Text')];
    expect(boostExactTitle(results, 'text', {})[0]!.url).toBe('/docs/components/text');
    expect(boostExactTitle([...results].reverse(), 'text', {})[0]!.url).toBe('/docs/components/text');
    const partial = [page('/a', 'Icon Button'), page('/b', 'Button')];
    expect(boostExactTitle(partial, 'icon', {})[0]!.url).toBe('/a');
    expect(boostExactTitle(partial, 'button', {})[0]!.url).toBe('/b');
  });

  it('injects nothing: markup in a title or in the query is only ever compared as text', () => {
    const hostile = [page('/a', 'Input'), page('/b', '<img src=x onerror=alert(1)>')];
    const out = boostExactTitle(hostile, '<img src=x onerror=alert(1)>', {});
    expect(out.map((i) => i.content)).toEqual(['<img src=x onerror=alert(1)>', 'Input']);
    // A query shaped like a mark tag cannot make a page match: the tags are stripped from both sides, not interpreted.
    const results = [page('/a', 'Input'), page('/b', 'Form')];
    expect(boostExactTitle(results, '<mark>form</mark>', {})[0]!.url).toBe('/b');
    expect(boostExactTitle(results, '<b>form</b>', {})[0]!.url).toBe('/a');
    // Alias values are page URLs compared as strings, never rendered.
    expect(boostExactTitle(results, 'x', { x: '<script>' })).toEqual(results);
  });

  it('is stable and idempotent', () => {
    const once = boostExactTitle(ranked(), 'form', ALIASES);
    expect(boostExactTitle(once, 'form', ALIASES)).toEqual(once);
    expect(boostExactTitle(ranked(), 'form', ALIASES)).toEqual(once);
  });

  it('leaves the list alone for an empty query, a query of separators, or no exact match', () => {
    expect(boostExactTitle(ranked(), '', ALIASES)).toEqual(ranked());
    expect(boostExactTitle(ranked(), ' . - ', ALIASES)).toEqual(ranked());
    expect(boostExactTitle(ranked(), 'formul', ALIASES)).toEqual(ranked());
  });

  it('handles an empty list, and items that precede the first page item', () => {
    expect(boostExactTitle([], 'form', ALIASES)).toEqual([]);
    const stray = [text('/x', 0), ...ranked()];
    expect(boostExactTitle(stray, 'form', {})[0]).toBe(stray[0]);
    expect(boostExactTitle(stray, 'form', {})[1]!.url).toBe('/docs/components/form');
  });

  it('matches an alias against the page item only: a heading of the aliased page inside another group does not count', () => {
    const results = [page('/docs/components/field', 'Field'), heading('/docs/components/form', 'usage', 'Form'), page('/docs/components/input', 'Input')];
    expect(boostExactTitle(results, 'formroot', ALIASES)).toEqual(results);
  });
});
