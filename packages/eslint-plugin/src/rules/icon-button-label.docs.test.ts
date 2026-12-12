import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import panux from '../index';

/**
 * The examples on `docs/rules/icon-button-label.md` are executable claims:
 * every "Incorrect" block must be reported with the message id of the section it
 * sits in, and every "Correct" block must lint clean. Each block is one program
 * and carries its own import, exactly as a reader would paste it.
 */
const doc = readFileSync(
  fileURLToPath(new URL('../../docs/rules/icon-button-label.md', import.meta.url)),
  'utf8',
).replaceAll('\r\n', '\n');

interface Example {
  section: string;
  kind: 'Incorrect' | 'Correct';
  code: string;
}

function examples(): Example[] {
  const found: Example[] = [];
  let section = '';
  let kind: Example['kind'] | undefined;
  const lines = doc.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const heading = /^### `(\w+)`/.exec(line);
    if (heading) section = heading[1] ?? '';
    if (line === 'Incorrect:') kind = 'Incorrect';
    else if (line === 'Correct:') kind = 'Correct';
    else if (line.startsWith('```tsx') && kind) {
      const body: string[] = [];
      for (i++; i < lines.length && lines[i] !== '```'; i++) body.push(lines[i] ?? '');
      found.push({ section, kind, code: body.join('\n') });
      // A section can have more blocks after the first without a new label.
      if (kind === 'Incorrect' && lines[i + 2] !== '```tsx') kind = undefined;
    } else if (line.startsWith('## ')) kind = undefined;
  }
  return found;
}

function lint(code: string) {
  return new Linter({ configType: 'flat' }).verify(
    code,
    [
      {
        files: ['**/*.tsx'],
        languageOptions: {
          parser: tseslint.parser as Linter.Parser,
          parserOptions: { ecmaFeatures: { jsx: true } },
        },
      },
      panux.configs.recommended as Linter.Config,
    ],
    { filename: 'doc.tsx' },
  );
}

const all = examples();
const IDS = [
  'missingLabel',
  'emptyLabel',
  'labelNotText',
  'iconOnlyButtonNoName',
  'iconOnlySubmitNoName',
  'iconOnlySegmentNoName',
];

describe('docs/rules/icon-button-label.md examples', () => {
  it('has incorrect and correct examples for each of the six message ids (the extractor is not vacuous)', () => {
    for (const id of IDS) {
      expect(
        all.some((e) => e.section === id && e.kind === 'Incorrect'),
        `${id} incorrect`,
      ).toBe(true);
      expect(
        all.some((e) => e.section === id && e.kind === 'Correct'),
        `${id} correct`,
      ).toBe(true);
    }
    expect(all.every((e) => IDS.includes(e.section))).toBe(true);
  });

  it('gives every example its own import from @panux-ui/react', () => {
    for (const { code } of all) expect(code).toMatch(/^import .* from '@panux-ui\/react';/m);
  });

  it.each(all.filter((e) => e.kind === 'Incorrect'))(
    'Incorrect example under $section is reported with only that id',
    ({ section, code }) => {
      const messages = lint(code);
      expect(messages.filter((m) => m.fatal)).toEqual([]);
      expect(messages.length).toBeGreaterThan(0);
      expect([...new Set(messages.map((m) => m.messageId))]).toEqual([section]);
    },
  );

  it.each(all.filter((e) => e.kind === 'Correct'))(
    'Correct example under $section lints clean',
    ({ code }) => {
      expect(lint(code).map((m) => m.messageId ?? `FATAL: ${m.message}`)).toEqual([]);
    },
  );
});
