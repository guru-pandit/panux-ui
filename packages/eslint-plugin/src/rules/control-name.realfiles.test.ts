import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PATTERNS, components, createEslint } from '../testing/realFiles';

// The guard lints the real files that render Input, Textarea and the Field parts
// (the globs and the ESLint setup are in ../testing/realFiles.ts), so a rule
// change that starts reporting valid, shipped usage fails here, and a real demo
// that loses its label is reported.

const FILE = 'FormsServerDemos.tsx';

function source(): string {
  return readFileSync(`${components}${FILE}`, 'utf8').replaceAll('\r\n', '\n');
}

async function lintMutated(from: string, to: string) {
  const original = source();
  expect(original.split(from), `${from} must occur exactly once`).toHaveLength(2);
  const [result] = await createEslint().lintText(original.replace(from, to), {
    filePath: `${components}${FILE}`,
  });
  return result?.messages.map((m) => [m.ruleId, m.messageId]);
}

describe('control-name on real repo files', () => {
  it('reports nothing, from any rule, on every real file that renders the Forms components', async () => {
    const results = await createEslint().lintFiles(PATTERNS);
    expect(results.length).toBeGreaterThanOrEqual(35);
    const messages = results.flatMap((result) =>
      result.messages.map((m) => `${result.filePath}:${m.line} ${m.ruleId}: ${m.message}`),
    );
    expect(messages).toEqual([]);
  });

  it('reports exactly one fieldWithoutLabel when a real demo Field loses its label', async () => {
    expect(
      await lintMutated(
        '<Field.Label>Email</Field.Label>\n          <Input type="email" name="email" />',
        '<Input type="email" name="email" />',
      ),
    ).toEqual([['panux/control-name', 'fieldWithoutLabel']]);
  });

  it('reports exactly one emptyFieldLabel when a real demo label loses its text', async () => {
    expect(
      await lintMutated(
        '<Field.Label>Bio</Field.Label>\n          <Textarea name="bio" rows={3} defaultValue="Wrote the first program." />',
        '<Field.Label />\n          <Textarea name="bio" rows={3} defaultValue="Wrote the first program." />',
      ),
    ).toEqual([['panux/control-name', 'emptyFieldLabel']]);
  });
});
