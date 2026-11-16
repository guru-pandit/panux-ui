import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import panux from '../index';

// The repo root. The guard lints real files that use the Blockquote parts, so a
// rule change that starts reporting valid, shipped usage fails here.
const root = fileURLToPath(new URL('../../../../', import.meta.url));
const demos = `${root}apps/docs/app/components/BlockquoteDemos.tsx`;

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

describe('blockquote-parts on real repo files', () => {
  it('reports nothing on every real file that uses the Blockquote parts', async () => {
    const results = await createEslint().lintFiles([
      'apps/docs/app/components/BlockquoteDemos.tsx',
      'apps/docs/app/components/ComponentThumbnails.tsx',
      'apps/docs/app/components/ProseDemos.tsx',
      'packages/react/src/Blockquote/*.{ts,tsx}',
      'packages/react/src/Prose/*.{ts,tsx}',
      'packages/react/src/asChild.contract.test.tsx',
    ]);
    // Not vacuous: the demo files import the parts from @panux-ui/react/blockquote.
    expect(readFileSync(demos, 'utf8')).toContain("from '@panux-ui/react/blockquote'");
    expect(results.length).toBeGreaterThanOrEqual(10);
    const messages = results.flatMap((result) =>
      result.messages.map((m) => `${result.filePath}:${m.line} ${m.ruleId}: ${m.message}`),
    );
    expect(messages).toEqual([]);
  });

  it('reports exactly one error when a demo Caption is moved out of its Root', async () => {
    const source = readFileSync(demos, 'utf8').replaceAll('\r\n', '\n');
    const caption = '<Blockquote.Caption>Example Author, The Field Notes</Blockquote.Caption>';
    const original = `          ${caption}\n        </Blockquote.Root>`;
    expect(source).toContain(original);
    // The Caption now sits in a plain div after the Root. (A capitalised parent
    // such as the demo's Stack would stay silent by policy.)
    const mutated = source.replace(
      original,
      `        </Blockquote.Root>\n        <div>${caption}</div>`,
    );
    const [result] = await createEslint().lintText(mutated, { filePath: demos });
    expect(result?.messages.map((m) => [m.ruleId, m.messageId])).toEqual([
      ['panux/blockquote-parts', 'captionOutsideRoot'],
    ]);
  });
});
