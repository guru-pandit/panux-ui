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
      lint(`${IMPORT}const a = <Field.Root><label>Notes <div><Textarea /></div></label></Field.Root>;`),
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
