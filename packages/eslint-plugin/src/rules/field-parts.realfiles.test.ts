import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PATTERNS, components, createEslint } from '../testing/realFiles';

// The guard lints the real files that render the Field and Fieldset parts (the
// globs and the ESLint setup are in ../testing/realFiles.ts), so a rule change
// that starts reporting valid, shipped usage fails here, and a real demo that is
// broken the way the rule describes is reported.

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

describe('field-parts on real repo files', () => {
  it('reports nothing, from any rule, on every real file that renders the Forms components', async () => {
    const results = await createEslint().lintFiles(PATTERNS);
    const files = results.map((result) => result.filePath);
    expect(files.some((file) => file.endsWith('FieldsetDemos.tsx'))).toBe(true);
    expect(files.some((file) => file.endsWith('FieldDemos.tsx'))).toBe(true);
    const messages = results.flatMap((result) =>
      result.messages.map((m) => `${result.filePath}:${m.line} ${m.ruleId}: ${m.message}`),
    );
    expect(messages).toEqual([]);
  });

  it('reports exactly one multipleControls when a real demo Field gets a second control', async () => {
    expect(
      await lintMutated(
        '<Input name="plan" defaultValue="Team" maxLength={20} />',
        '<Input name="plan" defaultValue="Team" maxLength={20} />\n          <Input name="plan2" />',
      ),
    ).toEqual([['panux/field-parts', 'multipleControls']]);
  });

  it('reports exactly one legendOutsideFieldset when a real demo Legend is wrapped in a div', async () => {
    expect(
      await lintMutated(
        '<Fieldset.Legend>Profile</Fieldset.Legend>',
        '<div><Fieldset.Legend>Profile</Fieldset.Legend></div>',
      ),
    ).toEqual([['panux/field-parts', 'legendOutsideFieldset']]);
  });

  it('reports exactly one asChildTagMismatch when a real demo Legend is rendered onto an input', async () => {
    expect(
      await lintMutated(
        '<Fieldset.Legend>Profile</Fieldset.Legend>',
        '<Fieldset.Legend asChild><input /></Fieldset.Legend>',
      ),
    ).toEqual([['panux/field-parts', 'asChildTagMismatch']]);
  });

  it('reports exactly one labelHtmlFor when a real demo label gets an htmlFor', async () => {
    expect(
      await lintMutated(
        '<Field.Label>Email</Field.Label>\n          <Input type="email" name="email" />',
        '<Field.Label htmlFor="email">Email</Field.Label>\n          <Input type="email" name="email" />',
      ),
    ).toEqual([['panux/field-parts', 'labelHtmlFor']]);
  });
});
