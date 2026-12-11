import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createEslint, root } from '../testing/realFiles';

// The guard lints the repo's own NativeSelect, NumberInput and Slider stories. The stories import the
// components by relative path and the Field parts from `@panux-ui/core/field`, which the rules
// rightly ignore, so each file's imports are rewritten to `@panux-ui/react` before linting: the
// rules then see the real, shipped usage. A rule change that starts reporting a valid story fails
// here, and a story that loses its label, its Input or its Thumb is reported. The docs demos join
// the globs in `realFiles.ts` once they exist (F3-10).

const STORIES = [
  'packages/react/src/NativeSelect/NativeSelect.stories.tsx',
  'packages/react/src/NumberInput/NumberInput.stories.tsx',
  'packages/react/src/Slider/Slider.stories.tsx',
];

const RELATIVE_PANUX_IMPORT = /from '\.\/(?:NativeSelect|NumberInput|Slider)'/g;
const CORE_FIELD_IMPORT = /from '@panux-ui\/core\/field'/g;

function story(path: string): string {
  return readFileSync(`${root}${path}`, 'utf8')
    .replaceAll('\r\n', '\n')
    .replace(RELATIVE_PANUX_IMPORT, "from '@panux-ui/react'")
    .replace(CORE_FIELD_IMPORT, "from '@panux-ui/react'");
}

async function lint(path: string, text: string) {
  const [result] = await createEslint().lintText(text, { filePath: `${root}${path}` });
  return (result?.messages ?? []).map((m) => `${m.line} ${m.ruleId}: ${m.messageId}`);
}

const withoutLine = (messages: string[]) => messages.map((m) => m.replace(/^\d+ /, ''));

/** Applies one edit to a rewritten story, which must match exactly once, and lints it. */
async function lintMutated(path: string, from: string[], to: string[]) {
  const text = story(path);
  const needle = from.join('\n');
  expect(text.split(needle), `${needle} must occur exactly once`).toHaveLength(2);
  return withoutLine(await lint(path, text.replace(needle, to.join('\n'))));
}

describe("the F3 rules on the repo's own stories", () => {
  it.each(STORIES)('%s reports nothing, from any rule', async (path) => {
    expect(await lint(path, story(path))).toEqual([]);
  });

  it.each(STORIES)(
    '%s really imports its parts and the Field from @panux-ui/react after the rewrite (not vacuous)',
    (path) => {
      const text = story(path);
      expect(text).toMatch(/import \{[^}]*FieldRoot[^}]*\} from '@panux-ui\/react';/);
      expect(text).toMatch(
        /import \{[^}]*(NativeSelect|NumberInputRoot|Slider)\b[^}]*\} from '@panux-ui\/react';/,
      );
      expect(text).not.toMatch(/from '\.{1,2}\//);
      expect(text).not.toContain('@panux-ui/core/field');
    },
  );

  const SLIDER_FIELD = [
    '        <Slider.Root defaultValue={[40]}>',
    '          <Slider.Track>',
    '            <Slider.Range />',
    '          </Slider.Track>',
    '          <Slider.Thumb />',
    '        </Slider.Root>',
    '        <FieldDescription>From 0 to 100.</FieldDescription>',
  ];
  const NUMBER_FIELD = [
    '        <NumberInputRoot defaultValue={2} min={1} max={10}>',
    '          <NumberInputInput />',
    '          <NumberInputDecrement />',
  ];

  it('reports exactly one fieldWithoutLabel when a Slider story Field loses its label', async () => {
    expect(
      await lintMutated(
        STORIES[2] ?? '',
        ['        <FieldLabel>Volume</FieldLabel>', ...SLIDER_FIELD],
        SLIDER_FIELD,
      ),
    ).toEqual(['panux/control-name: fieldWithoutLabel']);
  });

  it('reports exactly one valueControlWithoutPart when a Slider story loses its Thumb', async () => {
    expect(
      await lintMutated(
        STORIES[2] ?? '',
        SLIDER_FIELD,
        SLIDER_FIELD.filter((line) => !line.includes('<Slider.Thumb />')),
      ),
    ).toEqual(['panux/field-parts: valueControlWithoutPart']);
  });

  it('reports exactly one valueControlWithoutPart when a NumberInput story loses its Input', async () => {
    expect(
      await lintMutated(
        STORIES[1] ?? '',
        NUMBER_FIELD,
        NUMBER_FIELD.filter((line) => !line.includes('<NumberInputInput />')),
      ),
    ).toEqual(['panux/field-parts: valueControlWithoutPart']);
  });

  it('reports exactly one numberInputRootLookProp when a NumberInput story puts size on the Root', async () => {
    expect(
      await lintMutated(
        STORIES[1] ?? '',
        NUMBER_FIELD,
        NUMBER_FIELD.map((line) => line.replace('min={1}', 'size="lg" min={1}')),
      ),
    ).toEqual(['panux/field-parts: numberInputRootLookProp']);
  });

  it('reports exactly one fieldWithoutLabel when a NativeSelect story Field loses its label', async () => {
    expect(
      await lintMutated(
        STORIES[0] ?? '',
        [
          '        <FieldLabel>Country</FieldLabel>',
          '        <FieldDescription>Where you live.</FieldDescription>',
        ],
        ['        <FieldDescription>Where you live.</FieldDescription>'],
      ),
    ).toEqual(['panux/control-name: fieldWithoutLabel']);
  });

  it('reports exactly one nativeSelectAsChildNotSelect when a NativeSelect story renders onto a div', async () => {
    expect(
      await lintMutated(
        STORIES[0] ?? '',
        [
          '        <FieldDescription>Where you live.</FieldDescription>',
          '        <NativeSelect placeholder="Choose a country">{options}</NativeSelect>',
        ],
        [
          '        <FieldDescription>Where you live.</FieldDescription>',
          '        <NativeSelect asChild><div>{options}</div></NativeSelect>',
        ],
      ),
    ).toEqual(['panux/field-parts: nativeSelectAsChildNotSelect']);
  });
});
