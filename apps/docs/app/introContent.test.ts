import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Voice and honesty test for the four intro pages (docs-page-pattern.md
 * section 9): no internal process references and no hype words in prose.
 * The banned list mirrors the landing voice test (Landing.test.tsx).
 */
const PAGES = ['index.mdx', 'get-started/index.mdx', 'styling/index.mdx', 'theming/index.mdx'];

const BANNED_WORDS = [
  'beautiful',
  'blazing',
  'blazingly',
  'magical',
  'magic',
  'seamless',
  'seamlessly',
  'powerful',
  'effortless',
  'effortlessly',
  'stunning',
  'delightful',
  'revolutionary',
  'cutting-edge',
  'next-generation',
  'world-class',
  'best-in-class',
  'supercharge',
  'lightning',
  'game-changing',
  'robust',
  'simply',
  'just',
];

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

  it('contains no banned hype words', () => {
    for (const word of BANNED_WORDS) {
      expect(source, `banned word: ${word}`).not.toMatch(new RegExp(`\\b${word}\\b`, 'i'));
    }
  });
});

describe('install snippets', () => {
  it('get-started carries the pre-release note next to the install command', () => {
    const source = read('get-started/index.mdx');
    const note = source.indexOf('Pre-release: not on npm yet');
    const fence = source.indexOf('```npm');
    expect(note).toBeGreaterThan(-1);
    expect(fence).toBeGreaterThan(note);
    expect(fence - note).toBeLessThan(500);
  });

  it('every intro page with an install command also states the pre-release status', () => {
    for (const page of PAGES) {
      const source = read(page);
      if (/(npm|pnpm|yarn) (install|add) @panux-ui/.test(source)) {
        expect(source, page).toMatch(/Pre-release: not on npm yet/);
      }
    }
  });
});
