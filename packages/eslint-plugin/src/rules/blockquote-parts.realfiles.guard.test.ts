import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import panux from '../index';

/**
 * Guards for the guard in `blockquote-parts.realfiles.test.ts`: that test is only
 * worth something if its glob really enumerates real files, those files really
 * exercise the rule (import a Blockquote part from `@panux-ui/react`), and its
 * mutated fixture really differs from the real source.
 */
const root = fileURLToPath(new URL('../../../../', import.meta.url));
const demos = `${root}apps/docs/app/components/BlockquoteDemos.tsx`;

const PATTERNS = [
  'apps/docs/app/components/BlockquoteDemos.tsx',
  'apps/docs/app/components/ComponentThumbnails.tsx',
  'apps/docs/app/components/ProseDemos.tsx',
  'packages/react/src/Blockquote/*.{ts,tsx}',
  'packages/react/src/Prose/*.{ts,tsx}',
  'packages/react/src/asChild.contract.test.tsx',
];

function createEslint(): ESLint {
  return new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: [
      {
        files: ['**/*.{ts,tsx}'],
        languageOptions: {
          parser: tseslint.parser,
          parserOptions: { ecmaFeatures: { jsx: true } },
        },
      },
      panux.configs.recommended,
    ] as ESLint.Options['overrideConfig'],
  });
}

const PANUX_PART_IMPORT = /from '@panux-ui\/react(\/blockquote)?'/;

describe('the real-file guard is not vacuous', () => {
  it('enumerates at least one file per pattern, and files that import the parts from @panux-ui/react', async () => {
    const eslint = createEslint();
    const perPattern = await Promise.all(PATTERNS.map((pattern) => eslint.lintFiles([pattern])));
    perPattern.forEach((results, index) => {
      expect(results.length, `pattern ${PATTERNS[index]} matched no file`).toBeGreaterThan(0);
    });
    const files = perPattern.flat().map((result) => result.filePath);
    expect(new Set(files).size).toBe(files.length);
    // Files the rule can actually act on: they import something from the package
    // and name a Blockquote part.
    const relevant = files.filter((file) => {
      const text = readFileSync(file, 'utf8');
      return PANUX_PART_IMPORT.test(text) && /Blockquote(\.|Root|Content|Caption)/.test(text);
    });
    expect(relevant.length).toBeGreaterThanOrEqual(2);
    expect(relevant.some((file) => file.endsWith('BlockquoteDemos.tsx'))).toBe(true);
  });

  it('lints the unmutated demo source clean (the control for the mutated fixture)', async () => {
    const source = readFileSync(demos, 'utf8');
    const [result] = await createEslint().lintText(source, { filePath: demos });
    expect(result?.messages).toEqual([]);
  });

  it('really mutates the source: the fixture differs from the file and the file stays unchanged', async () => {
    const original = readFileSync(demos, 'utf8').replaceAll('\r\n', '\n');
    const caption = '<Blockquote.Caption>Example Author, The Field Notes</Blockquote.Caption>';
    const marker = `          ${caption}\n        </Blockquote.Root>`;
    const mutated = original.replace(
      marker,
      `        </Blockquote.Root>\n        <div>${caption}</div>`,
    );
    expect(mutated).not.toBe(original);
    expect(mutated.length).not.toBe(original.length);
    expect(readFileSync(demos, 'utf8').replaceAll('\r\n', '\n')).toBe(original);
  });

  it('is silent once the import no longer comes from @panux-ui/react (the rule tracks the real import)', async () => {
    const source = readFileSync(demos, 'utf8').replaceAll('\r\n', '\n');
    const caption = '<Blockquote.Caption>Example Author, The Field Notes</Blockquote.Caption>';
    const marker = `          ${caption}\n        </Blockquote.Root>`;
    expect(source).toContain(marker);
    const mutated = source
      .replace(marker, `        </Blockquote.Root>\n        <div>${caption}</div>`)
      .replace(
        "import { Blockquote } from '@panux-ui/react/blockquote';",
        "import { Blockquote } from './not-panux';",
      );
    expect(mutated).toContain("'./not-panux'");
    const [result] = await createEslint().lintText(mutated, { filePath: demos });
    expect(result?.messages).toEqual([]);
  });

  it('reports an asChild tag mismatch when a real demo child tag is changed', async () => {
    const source = readFileSync(demos, 'utf8').replaceAll('\r\n', '\n');
    const original =
      '<figcaption id="quote-as-child-caption">Example Author, The Field Notes</figcaption>';
    expect(source).toContain(original);
    const mutated = source.replace(original, original.replaceAll('figcaption', 'p'));
    const [result] = await createEslint().lintText(mutated, { filePath: demos });
    expect(result?.messages.map((m) => m.messageId)).toEqual(['asChildTagMismatch']);
  });
});
