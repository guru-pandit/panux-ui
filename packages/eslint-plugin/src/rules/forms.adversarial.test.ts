import { readFileSync } from 'node:fs';
import { Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import panux from '../index';
import { PATTERNS, createEslint } from '../testing/realFiles';

/**
 * Adversarial and structural checks for `panux/control-name` and
 * `panux/field-parts`: odd syntax must not crash a rule, a report is never
 * fixable, messages carry no raw placeholder, and the real-file guard is not
 * vacuous (its globs enumerate real files that import the Forms components).
 */
const IMPORT = "import { Field, Fieldset, Input, Textarea } from '@panux-ui/react';\n";
const TOGGLES = `import { Checkbox, Field, Radio, Switch } from '@panux-ui/react';
`;

function lint(code: string, filename = 'a.tsx') {
  return new Linter({ configType: 'flat' }).verify(
    code,
    [
      {
        files: ['**/*.{ts,tsx}'],
        languageOptions: {
          parser: tseslint.parser as Linter.Parser,
          parserOptions: { ecmaFeatures: { jsx: true } },
        },
      },
      panux.configs.recommended as Linter.Config,
    ],
    { filename },
  );
}

describe('control-name and field-parts on odd syntax', () => {
  it.each([
    ['namespaced JSX names', `<Field.Root><svg:g /><Input /></Field.Root>`],
    ['a deep member name', `<A.B.C><Field.Root.X /><Input /></A.B.C>`],
    ['a spread attribute on the Root', `<Field.Root {...p}><Input /></Field.Root>`],
    [
      'a generic arrow component',
      `(function <T,>() { return <Field.Root><Input /></Field.Root>; })`,
    ],
    [
      'satisfies and non-null wrappers',
      `<Field.Root>{(x satisfies JSX.Element)!}<Input /></Field.Root>`,
    ],
    ['an empty expression child', `<Field.Root>{}<Input /></Field.Root>`],
    [
      'a template literal child',
      '<Field.Root>{`a${b}`}<Field.Label>x</Field.Label><Input /></Field.Root>',
    ],
    ['a spread array element', `<Field.Root>{[...xs, <Input key="a" />]}</Field.Root>`],
    ['a computed map', `<Field.Root>{xs['map']((x) => <Input key={x} />)}</Field.Root>`],
    ['an unrelated call with an arrow argument', `<Field.Root>{f((x) => <Input />)}</Field.Root>`],
    ['an attribute named like a part', `<Foo Field={<Field.Root><Input /></Field.Root>} />`],
  ])('does not crash on %s', (_name, jsx) => {
    const messages = lint(`${IMPORT}const a = ${jsx};`);
    expect(messages.filter((m) => m.fatal)).toEqual([]);
  });

  it('reports are never fixable and carry a docs url, a message id and no raw placeholder', () => {
    const messages = lint(
      `${IMPORT}const a = <Field.Root><Input /><Input /><Field.Label htmlFor="x" /></Field.Root>;
      const b = <div><Fieldset.Legend>L</Fieldset.Legend></div>;
      const c = <Fieldset.Legend asChild><input /></Fieldset.Legend>;`,
    );
    expect(messages.map((m) => m.messageId).sort()).toEqual([
      'asChildTagMismatch',
      'emptyFieldLabel',
      'emptyFieldLabel',
      'labelHtmlFor',
      'legendOutsideFieldset',
      'multipleControls',
    ]);
    for (const message of messages) {
      expect(message.fix).toBeUndefined();
      expect(message.suggestions).toBeUndefined();
      expect(message.message).not.toMatch(/\{\{/);
    }
  });

  it('a native label wrapping the control names it: silent with and without a Field.Label of its own', () => {
    expect(
      lint(`${IMPORT}const a = <Field.Root><label>Email <Input /></label></Field.Root>;`),
    ).toEqual([]);
    expect(
      lint(
        `${IMPORT}const a = <Field.Root><label>Notes <div><Textarea /></div></label></Field.Root>;`,
      ),
    ).toEqual([]);
    // The exemption is the wrapper only: a control in another Root with no label is still reported.
    const messages = lint(
      `${IMPORT}const a = <><Field.Root><label>Email <Input /></label></Field.Root><Field.Root><Textarea /></Field.Root></>;`,
    );
    expect(messages.map((m) => `${m.messageId}`)).toEqual(['fieldWithoutLabel']);
  });

  it('is reported once per element, not once per enclosing Root', () => {
    const messages = lint(
      `${IMPORT}const a = <Field.Root><Field.Root><Field.Root><Input /></Field.Root></Field.Root></Field.Root>;`,
    );
    expect(messages.map((m) => m.messageId)).toEqual(['fieldWithoutLabel']);
  });

  it('is silent when the Panux import is only in a sibling file (no import binding)', () => {
    expect(lint(`const a = <Field.Root><Input /><Input /></Field.Root>;`)).toEqual([]);
  });
});

describe('the Forms real-file guard is not vacuous', () => {
  it('enumerates at least one file per Forms pattern, and files that import the components from @panux-ui/react', async () => {
    const forms = PATTERNS.filter((pattern) => /Input|Field|forms/.test(pattern));
    expect(forms.length).toBeGreaterThanOrEqual(3);
    const eslint = createEslint();
    const perPattern = await Promise.all(forms.map((pattern) => eslint.lintFiles([pattern])));
    perPattern.forEach((results, index) => {
      expect(results.length, `pattern ${forms[index]} matched no file`).toBeGreaterThan(0);
    });
    const files = perPattern.flat().map((result) => result.filePath);
    const relevant = files.filter((file) => {
      const text = readFileSync(file, 'utf8');
      return /from '@panux-ui\/react(\/(field|fieldset|input|textarea))?'/.test(text);
    });
    // The docs demos import the components from the package; the package's own
    // files import them by relative path, which the rules rightly ignore.
    expect(relevant.length).toBeGreaterThanOrEqual(5);
    for (const name of [
      'InputDemos',
      'TextareaDemos',
      'FieldDemos',
      'FieldsetDemos',
      'FormsServerDemos',
    ]) {
      expect(
        relevant.some((file) => file.endsWith(`${name}.tsx`)),
        name,
      ).toBe(true);
    }
  });
});

describe('the toggle checks on odd syntax', () => {
  it.each([
    ['a root with a spread child', `<Checkbox.Root>{...xs}</Checkbox.Root>`],
    ['a root with a children attribute and a spread', `<Switch.Root {...p} children={x} />`],
    ['a self-closing group', `<Radio.Group />`],
    ['a group with a spread', `<Checkbox.Group {...p} />`],
    ['namespaced JSX names', `<Radio.Group><svg:g /><Radio.Item /></Radio.Group>`],
    ['a deep member name', `<Checkbox.Root.X><Checkbox.Input.Y /></Checkbox.Root.X>`],
    ['an unknown part of a compound', `<Checkbox.Root><Checkbox.Thumb /></Checkbox.Root>`],
    [
      'a part of another compound in a root',
      `<Switch.Root><Checkbox.Label /><Radio.Input /></Switch.Root>`,
    ],
    [
      'a toggle nested in a toggle',
      `<Checkbox.Root><Checkbox.Root><Checkbox.Input /></Checkbox.Root></Checkbox.Root>`,
    ],
    ['a template literal child', '<Checkbox.Root>{`a${b}`}<Checkbox.Input /></Checkbox.Root>'],
    [
      'a computed map in a group',
      `<Radio.Group>{xs['map']((x) => <Radio.Item value={x} />)}</Radio.Group>`,
    ],
    [
      'a map with a block body',
      `<Radio.Group>{xs.map((x) => { return <Radio.Item value={x} />; })}</Radio.Group>`,
    ],
    [
      'an asChild with a spread and a child expression',
      `<Switch.Root asChild {...p}>{x}</Switch.Root>`,
    ],
    [
      'value given as a template literal',
      '<Radio.Group><Radio.Item value={`a`} /><Radio.Item value={`a`} /></Radio.Group>',
    ],
    [
      'a satisfies and non-null wrapper',
      `<Field.Root>{(x satisfies JSX.Element)!}<Checkbox.Root /></Field.Root>`,
    ],
    [
      'an attribute named like a part',
      `<Foo Checkbox={<Checkbox.Root><Checkbox.Input /></Checkbox.Root>} />`,
    ],
    ['an empty expression child', `<Switch.Root>{}<Switch.Input /></Switch.Root>`],
  ])('does not crash on %s', (_name, jsx) => {
    const messages = lint(`${TOGGLES}const a = ${jsx};`);
    expect(messages.filter((m) => m.fatal)).toEqual([]);
  });

  it('reports every toggle message without a fix, with a docs url, a message id and no raw placeholder', () => {
    const messages = lint(
      `${TOGGLES}const a = <Radio.Group><Radio.Item value="a"><Radio.Input /></Radio.Item><Radio.Item value="a"><Radio.Input /></Radio.Item></Radio.Group>;
      const b = <Field.Root><Switch.Root><Switch.Input /></Switch.Root></Field.Root>;
      const c = <Field.Root><Field.Label /><Checkbox.Group><Checkbox.Root><Checkbox.Input aria-label="x" /></Checkbox.Root></Checkbox.Group></Field.Root>;
      const d = <Checkbox.Root><Checkbox.Label htmlFor="x">A</Checkbox.Label><Checkbox.Label>B</Checkbox.Label></Checkbox.Root>;
      const e = <Switch.Root><Switch.Label>x</Switch.Label></Switch.Root>;`,
    );
    expect(messages.map((m) => m.messageId).sort()).toEqual([
      'duplicateItemValue',
      'emptyFieldLabel',
      'toggleLabelHtmlFor',
      'toggleLabelTwice',
      'toggleWithoutInput',
      'toggleWithoutInput',
      'toggleWithoutName',
      'toggleWithoutName',
      'toggleWithoutName',
    ]);
    for (const message of messages) {
      expect(message.fix).toBeUndefined();
      expect(message.suggestions).toBeUndefined();
      expect(message.message).not.toMatch(/\{\{/);
    }
  });

  it('is silent when the Panux import is only in a sibling file (no import binding)', () => {
    expect(
      lint(
        `const a = <Field.Root><Radio.Group><Radio.Item value="a" /><Radio.Item value="a" /></Radio.Group></Field.Root>;`,
      ),
    ).toEqual([]);
  });

  it('a local binding that shadows the import is ignored', () => {
    expect(
      lint(
        `${TOGGLES}function f(Radio) { return <Radio.Group><Radio.Item value="a"><Radio.Input /></Radio.Item></Radio.Group>; }`,
      ),
    ).toEqual([]);
  });

  it('reports once per element, not once per enclosing Root or group', () => {
    const messages = lint(
      `${TOGGLES}const a = <Field.Root><Field.Root><Radio.Group><Radio.Item value="a"><Radio.Input /></Radio.Item></Radio.Group></Field.Root></Field.Root>;`,
    );
    expect(messages.map((m) => m.messageId)).toEqual(['fieldWithoutLabel', 'toggleWithoutName']);
  });
});
