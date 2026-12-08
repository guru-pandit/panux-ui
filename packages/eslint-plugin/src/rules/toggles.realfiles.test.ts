import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createEslint, root } from '../testing/realFiles';

// The guard lints the repo's own Checkbox, Radio and Switch stories. The stories import the components by relative
// path, which the rules rightly ignore, so each file's imports are rewritten to
// `@panux-ui/react` before linting: the rules then see the real, shipped usage.
// A rule change that starts reporting a valid story fails here, and a story that
// loses its label (or gets a second one) is reported. The docs demos for the
// toggles join the globs in `realFiles.ts` once they exist (F2-8).

const STORIES = [
  'packages/react/src/Checkbox/Checkbox.stories.tsx',
  'packages/react/src/Radio/Radio.stories.tsx',
  'packages/react/src/Switch/Switch.stories.tsx',
];

const RELATIVE_PANUX_IMPORT =
  /from '(?:\.\.\/(?:Field|Fieldset|Checkbox|Radio|Switch|Input|Textarea)\/\w+|\.\/(?:Checkbox|Radio|Switch|Input|Textarea|Field|Fieldset))'/g;

function story(path: string): string {
  return readFileSync(`${root}${path}`, 'utf8')
    .replaceAll('\r\n', '\n')
    .replace(RELATIVE_PANUX_IMPORT, "from '@panux-ui/react'");
}

async function lint(path: string, text: string) {
  const [result] = await createEslint().lintText(text, { filePath: `${root}${path}` });
  return (result?.messages ?? []).map((m) => `${m.line} ${m.ruleId}: ${m.messageId}`);
}

describe("the toggle rules on the repo's own stories", () => {
  it.each(STORIES)('%s reports nothing, from any rule', async (path) => {
    expect(await lint(path, story(path))).toEqual([]);
  });

  it.each(STORIES)(
    '%s really imports the toggle from @panux-ui/react after the rewrite (not vacuous)',
    (path) => {
      const compound = /(Checkbox|Radio|Switch)\.stories/.exec(path)?.[1] ?? '';
      const text = story(path);
      expect(text).toContain(`import { ${compound} } from '@panux-ui/react';`);
      expect(text).toContain(`<${compound}.`);
      expect(text).not.toMatch(/from '\.{1,2}\//);
    },
  );

  /** Applies one edit to a rewritten story, which must match exactly once, and lints it. */
  async function lintMutated(path: string, from: string[], to: string[]) {
    const text = story(path);
    const needle = from.join('\n');
    expect(text.split(needle), `${needle} must occur exactly once`).toHaveLength(2);
    return lint(path, text.replace(needle, to.join('\n')));
  }

  const RADIO_LABEL = [
    '        <Radio.Label>',
    '          I accept the <a href="#terms">terms of service</a>',
    '        </Radio.Label>',
  ];
  const withoutLine = (messages: string[]) => messages.map((m) => m.replace(/^\d+ /, ''));

  it('reports exactly one toggleWithoutName when a Radio story item loses its label', async () => {
    const messages = await lintMutated(
      STORIES[1] ?? '',
      [...RADIO_LABEL, '      </Radio.Item>'],
      ['      </Radio.Item>'],
    );
    expect(withoutLine(messages)).toEqual(['panux/control-name: toggleWithoutName']);
  });

  it('reports exactly one emptyToggleLabel when a Radio story item label loses its text', async () => {
    const messages = await lintMutated(STORIES[1] ?? '', RADIO_LABEL, ['        <Radio.Label />']);
    expect(withoutLine(messages)).toEqual(['panux/control-name: emptyToggleLabel']);
  });

  it('reports exactly one toggleLabelTwice when a Switch story gets a second label', async () => {
    const messages = await lintMutated(
      STORIES[2] ?? '',
      [
        '      <Switch.Label>Email alerts</Switch.Label>',
        '    </Switch.Root>',
        '  ),',
        '};',
        '',
        '/** The action always fails',
      ],
      [
        '      <Switch.Label>Email alerts</Switch.Label>',
        '      <Switch.Label>Again</Switch.Label>',
        '    </Switch.Root>',
        '  ),',
        '};',
        '',
        '/** The action always fails',
      ],
    );
    expect(withoutLine(messages)).toEqual(['panux/field-parts: toggleLabelTwice']);
  });

  it('reports exactly one toggleWithoutInput when a Checkbox story loses its Input', async () => {
    const messages = await lintMutated(
      STORIES[0] ?? '',
      ['        <Checkbox.Input aria-label="As child" />'],
      [],
    );
    expect(withoutLine(messages)).toEqual(['panux/field-parts: toggleWithoutInput']);
  });
});
