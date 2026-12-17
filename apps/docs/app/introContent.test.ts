import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BANNED_WORDS } from '../lib/bannedWords';
import { COMPARISON_PHRASES, COMPETITOR_PATTERNS } from '../lib/competitorNames';
import { readDocsPageFiles } from '../lib/docsContent';

/**
 * Voice and honesty test for every page that is not a component page
 * (docs-page-pattern.md section 9; EX-1a widened it from the four intro pages to
 * every intro, guide and reference page, so a page added later is covered without
 * a list to edit): no internal process references, no hype words, no "coming
 * soon" and no named competitor in prose. The banned list is shared with the
 * landing voice test (lib/bannedWords.ts); the competitor names are in
 * lib/competitorNames.ts. Component pages (`components/<slug>.mdx`) are not
 * scanned here: they may name a tool they interoperate with.
 */
const isComponentPage = (relativePath: string) => relativePath.startsWith('components/') && relativePath !== 'components/index.mdx';
const PAGES = readDocsPageFiles()
  .map((p) => p.relativePath)
  .filter((p) => !isComponentPage(p));

const INTERNAL = [
  { name: '.claude path', re: /\.claude\b/ },
  { name: 'ADR reference', re: /\bADR\b|docs\/adr/i },
  { name: 'FD0 gate', re: /\bFD0\b/ },
  { name: 'numbered step reference', re: /\bstep \d+\b/i },
  { name: 'phase reference', re: /\bphase \d\b/i },
  { name: 'checkpoint or gate', re: /\b(checkpoint|gate)\b/i },
];

const read = (page: string) => readFileSync(join(process.cwd(), 'content', 'docs', page), 'utf8');

describe.each(PAGES)('intro page %s', (page) => {
  const source = read(page);

  it('has no internal file, ADR or process references', () => {
    for (const { name, re } of INTERNAL) expect(source, name).not.toMatch(re);
  });

  it('names no other component library and makes no comparison', () => {
    for (const { name, pattern } of COMPETITOR_PATTERNS) expect(source, `competitor: ${name}`).not.toMatch(pattern);
    for (const phrase of COMPARISON_PHRASES) expect(source.toLowerCase(), `comparison: ${phrase}`).not.toContain(phrase);
  });

  it('contains no banned hype words', () => {
    for (const word of BANNED_WORDS) {
      expect(source, `banned word: ${word}`).not.toMatch(new RegExp(`\\b${word}\\b`, 'i'));
    }
  });
});

// Differentiation checklist item 1 (identity.md): a page names the pillar it serves and its observable.
// A derived page gets that line from <DerivedNote>; a prose page carries the sentence itself.
const PILLAR_PAGES = [
  'get-started/nextjs.mdx',
  'get-started/vite.mdx',
  'get-started/server-components.mdx',
  'styling/data-attributes.mdx',
  'styling/css-variables.mdx',
  'theming/context.mdx',
  'theming/tokens.mdx',
  'contract/index.mdx',
  'contract/spec-explorer.mdx',
  'contract/lint-rules.mdx',
  'contract/warnings.mdx',
  'contract/size-budgets.mdx',
  'accessibility/index.mdx',
  'accessibility/keyboard.mdx',
  'accessibility/contrast.mdx',
];

const PILLAR_SENTENCE = /This page serves (the|two) pillars?[^\n]*The observable/;
const DERIVED_NOTE = /<DerivedNote of="\w+" \/>/;
const namesPillar = (source: string) => PILLAR_SENTENCE.test(source) || DERIVED_NOTE.test(source);

describe('the pillar line of each new page', () => {
  it.each(PILLAR_PAGES)('%s names a pillar and an observable, itself or through DerivedNote', (page) => {
    expect(namesPillar(read(page)), page).toBe(true);
  });

  it('the check can fail: a page with neither is flagged', () => {
    const check = namesPillar;
    expect(check('Just prose.')).toBe(false);
    expect(check('This page serves the pillar of speed.')).toBe(false);
    expect(check('This page serves the pillar of speed. The observable is a number.')).toBe(true);
    expect(check('<DerivedNote of="spec" />')).toBe(true);
  });
});

describe('the page list', () => {
  it('covers the four intro pages, the guides, the framework, reference, contract and accessibility pages and the components index, and no component page', () => {
    for (const page of [
      'index.mdx',
      'get-started/index.mdx',
      'get-started/validation.mdx',
      'get-started/nextjs.mdx',
      'get-started/vite.mdx',
      'get-started/server-components.mdx',
      'styling/index.mdx',
      'styling/data-attributes.mdx',
      'styling/css-variables.mdx',
      'theming/index.mdx',
      'theming/context.mdx',
      'theming/tokens.mdx',
      'contract/index.mdx',
      'contract/spec-explorer.mdx',
      'contract/lint-rules.mdx',
      'contract/warnings.mdx',
      'contract/size-budgets.mdx',
      'accessibility/index.mdx',
      'accessibility/keyboard.mdx',
      'accessibility/contrast.mdx',
      'components/index.mdx',
    ]) {
      expect(PAGES, page).toContain(page);
    }
    expect(PAGES.filter(isComponentPage)).toEqual([]);
    expect(PAGES.length).toBeGreaterThanOrEqual(20);
  });

  it('the scanner can fail: it recognises each kind of violation', () => {
    expect('Panux is unlike other libraries').toSatisfy((t: string) => COMPARISON_PHRASES.some((p) => t.toLowerCase().includes(p)));
    expect('A Chakra-style page').toSatisfy((t: string) => COMPETITOR_PATTERNS.some(({ pattern }) => pattern.test(t)));
    expect('The community').not.toSatisfy((t: string) => COMPETITOR_PATTERNS.some(({ pattern }) => pattern.test(t)));
    expect(BANNED_WORDS).toContain('coming soon');
    expect('Coming soon: Dialog').toMatch(new RegExp(`\\b${'coming soon'}\\b`, 'i'));
  });
});

describe('install snippets', () => {
  it('get-started carries the pre-release note next to the install command', () => {
    const source = read('get-started/index.mdx');
    const note = source.indexOf('Alpha release: the API may change');
    const fence = source.indexOf('```npm');
    expect(note).toBeGreaterThan(-1);
    expect(fence).toBeGreaterThan(note);
    expect(fence - note).toBeLessThan(500);
  });

  it('every intro page with an install command also states the pre-release status', () => {
    for (const page of PAGES) {
      const source = read(page);
      if (/(npm|pnpm|yarn) (install|add) @panux-ui/.test(source)) {
        expect(source, page).toMatch(/Alpha release: the API may change/);
      }
    }
  });
});
