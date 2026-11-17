import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PATTERNS, components, createEslint } from '../testing/realFiles';

// The guard lints the real files that render Button, IconButton and CloseButton
// (the globs, the ESLint setup and the reasoning are in ../testing/realFiles.ts),
// so a rule change that starts reporting valid, shipped usage fails here.

function source(name: string): string {
  return readFileSync(`${components}${name}`, 'utf8').replaceAll('\r\n', '\n');
}

async function lintMutated(name: string, from: string, to: string) {
  const original = source(name);
  expect(original).toContain(from);
  expect(original.split(from)).toHaveLength(2);
  const [result] = await createEslint().lintText(original.replace(from, to), {
    filePath: `${components}${name}`,
  });
  return result?.messages.map((m) => [m.ruleId, m.messageId]);
}

describe('icon-button-label on real repo files', () => {
  it('reports nothing, from any rule, on every real file that renders these components', async () => {
    const results = await createEslint().lintFiles(PATTERNS);
    expect(results.length).toBeGreaterThanOrEqual(20);
    const messages = results.flatMap((result) =>
      result.messages.map((m) => `${result.filePath}:${m.line} ${m.ruleId}: ${m.message}`),
    );
    expect(messages).toEqual([]);
  });

  it('reports exactly one missingLabel when a real IconButton demo loses its label', async () => {
    expect(
      await lintMutated(
        'IconButtonDemos.tsx',
        '<IconButton size="sm" label="Add item (small)">',
        '<IconButton size="sm">',
      ),
    ).toEqual([['panux/icon-button-label', 'missingLabel']]);
  });

  it('reports exactly one emptyLabel when a real CloseButton demo gets an empty label', async () => {
    expect(
      await lintMutated(
        'CloseButtonDemos.tsx',
        '<CloseButton size="sm" label="Close (small)" />',
        '<CloseButton size="sm" label="" />',
      ),
    ).toEqual([['panux/icon-button-label', 'emptyLabel']]);
  });

  it('reports exactly one iconOnlyButtonNoName when a real Button demo holds only an icon', async () => {
    expect(
      await lintMutated(
        'ButtonServerDemos.tsx',
        '<Button>Plain button</Button>',
        '<Button><svg aria-hidden="true" /></Button>',
      ),
    ).toEqual([['panux/icon-button-label', 'iconOnlyButtonNoName']]);
  });
});
