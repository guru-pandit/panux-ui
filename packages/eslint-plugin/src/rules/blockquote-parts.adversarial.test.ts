import { Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import panux from '../index';

/**
 * Adversarial cases for `panux/blockquote-parts`, driven through the public
 * flat config (`panux.configs.recommended`) so the plugin wiring is exercised
 * too. Each row is `[title, code, expected message ids in source order]`.
 *
 * The policy under test is OQ11: report only what is provable from the one
 * file, stay silent otherwise. A row that expects `[]` pins a deliberate
 * silence (a false negative the policy accepts); a row that expects ids pins a
 * report a caller cannot legitimately fix.
 */
const IMPORT = "import { Blockquote } from '@panux-ui/react';\n";

function lint(code: string, filename = 'file.tsx'): Linter.LintMessage[] {
  const linter = new Linter({ configType: 'flat' });
  return linter.verify(
    code,
    [
      {
        files: ['**/*.{ts,tsx,jsx,js}'],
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

const ids = (code: string, filename?: string): (string | null)[] =>
  lint(code, filename).map((m) => m.messageId ?? `FATAL: ${m.message}`);

type Row = [title: string, code: string, expected: string[]];

describe('blockquote-parts: names that are not provably the Panux parts stay silent', () => {
  const rows: Row[] = [
    [
      'a const alias of a part (const Cap = Blockquote.Caption)',
      `${IMPORT}const Cap = Blockquote.Caption;\nconst a = <div><Cap>A</Cap></div>;`,
      [],
    ],
    [
      'a destructured part (const { Caption } = Blockquote)',
      `${IMPORT}const { Caption } = Blockquote;\nconst a = <div><Caption>A</Caption></div>;`,
      [],
    ],
    [
      'a const alias of a flat export',
      `import { BlockquoteCaption } from '@panux-ui/react';\nconst Cap = BlockquoteCaption;\nconst a = <div><Cap /></div>;`,
      [],
    ],
    [
      'a re-export from a local module has no local binding',
      `export { Blockquote } from '@panux-ui/react';\nexport * from '@panux-ui/react';\nconst a = <div><Blockquote.Caption /></div>;`,
      [],
    ],
    [
      'an import of a re-exporting local module (policy: silent)',
      `import { Blockquote } from './ui';\nconst a = <div><Blockquote.Caption /><Blockquote.Content /></div>;`,
      [],
    ],
    [
      'a default import (the package has no default export)',
      `import Blockquote from '@panux-ui/react';\nconst a = <div><Blockquote.Caption /></div>;`,
      [],
    ],
    [
      "an import of the name 'default'",
      `import { default as Blockquote } from '@panux-ui/react';\nconst a = <div><Blockquote.Caption /></div>;`,
      [],
    ],
    [
      'a dynamic import',
      `async function f() { const { Blockquote } = await import('@panux-ui/react'); return <div><Blockquote.Caption /></div>; }`,
      [],
    ],
    [
      'an inline type specifier',
      `import { type Blockquote } from '@panux-ui/react';\nconst a = <div><Blockquote.Caption /></div>;`,
      [],
    ],
    [
      'a look-alike package name',
      `import { Blockquote } from '@panux-ui/react-native';\nimport { Blockquote as B2 } from '@panux-ui/reactive';\nimport { Blockquote as B3 } from '@panux-ui/core';\nconst a = <div><Blockquote.Caption /><B2.Caption /><B3.Caption /></div>;`,
      [],
    ],
    [
      'an unknown member of the compound (Blockquote.Footer) and a too-deep path',
      `${IMPORT}const a = <div><Blockquote.Footer /><Blockquote.Caption.Inner /></div>;`,
      [],
    ],
    [
      'an unrelated flat name',
      `import { BlockquoteRoots, Text } from '@panux-ui/react';\nconst a = <div><BlockquoteRoots /><Text /></div>;`,
      [],
    ],
    [
      'an inner scope that shadows the import (reports outside it, not inside)',
      `${IMPORT}function f(Blockquote: any) { return <div><Blockquote.Caption /></div>; }\nfunction g() { const Blockquote = { Caption: 'i' } as any; return <div><Blockquote.Caption /></div>; }`,
      [],
    ],
    [
      'a JSX namespaced name (svg:g) is neither a part nor intrinsic',
      `${IMPORT}const a = <a:b><Blockquote.Caption /></a:b>;\nconst b = <Blockquote.Content asChild><svg:g /></Blockquote.Content>;`,
      [],
    ],
  ];
  it.each(rows)('%s', (_title, code, expected) => {
    expect(ids(code)).toEqual(expected);
  });

  it('still reports the unshadowed use in the same file', () => {
    const code = `${IMPORT}function f(Blockquote: any) { return <div><Blockquote.Caption /></div>; }\nconst a = <div><Blockquote.Caption /></div>;`;
    expect(ids(code)).toEqual(['captionOutsideRoot']);
  });
});

describe('blockquote-parts: Fragments, nesting and the walk', () => {
  const rows: Row[] = [
    [
      'React.Fragment is transparent like <>: the Caption is judged by the div',
      `import React from 'react';\n${IMPORT}const a = <div><React.Fragment><Blockquote.Caption /></React.Fragment></div>;`,
      ['captionOutsideRoot'],
    ],
    [
      'React.Fragment under a Root is transparent too',
      `import React from 'react';\n${IMPORT}const a = <Blockquote.Root><React.Fragment><Blockquote.Caption /></React.Fragment></Blockquote.Root>;`,
      [],
    ],
    [
      'a capitalised Fragment import is an unknown component, silent',
      `import { Fragment } from 'react';\n${IMPORT}const a = <div><Fragment><Blockquote.Caption /></Fragment></div>;`,
      [],
    ],
    [
      'a Caption inside a Content inside a Root has Content as parent, which is reported',
      `${IMPORT}const a = <Blockquote.Root><Blockquote.Content><Blockquote.Caption /></Blockquote.Content></Blockquote.Root>;`,
      ['captionOutsideRoot'],
    ],
    [
      'a Content inside a Caption inside a Root has a Root above it: silent',
      `${IMPORT}const a = <Blockquote.Root><Blockquote.Caption><Blockquote.Content /></Blockquote.Caption></Blockquote.Root>;`,
      [],
    ],
    [
      'a Caption and a Content nested in each other under a plain div: only the Caption is reported',
      `${IMPORT}const a = <div><Blockquote.Caption><Blockquote.Content /></Blockquote.Caption></div>;`,
      ['captionOutsideRoot'],
    ],
    [
      'a Root inside a Caption: nothing about the Root is reported',
      `${IMPORT}const a = <Blockquote.Root><Blockquote.Caption><Blockquote.Root><Blockquote.Content /></Blockquote.Root></Blockquote.Caption></Blockquote.Root>;`,
      [],
    ],
    [
      'a Content in the value position of a ternary inside a Root',
      `${IMPORT}const a = (x: boolean) => <Blockquote.Root>{x ? <div><Blockquote.Content /></div> : <Blockquote.Content />}</Blockquote.Root>;`,
      [],
    ],
    [
      'a Caption in the test position of a ternary is never rendered there: silent',
      `${IMPORT}const a = (b: boolean) => <div>{(<Blockquote.Caption />) ? b : null}</div>;`,
      [],
    ],
    [
      'a Caption under a nullish and a logical-or chain in a section',
      `${IMPORT}const a = (x?: string) => <section>{x ?? <Blockquote.Caption />}{x || <Blockquote.Caption />}</section>;`,
      ['captionOutsideRoot', 'captionOutsideRoot'],
    ],
    [
      'a Caption in an array literal child of a ul',
      `${IMPORT}const a = <ul>{[<Blockquote.Caption key="a" />, <Blockquote.Caption key="b" />]}</ul>;`,
      ['captionOutsideRoot', 'captionOutsideRoot'],
    ],
    [
      'flatMap callback is a map callback',
      `${IMPORT}const a = (xs: string[]) => <ul>{xs.flatMap((x) => [<Blockquote.Caption key={x} />])}</ul>;`,
      ['captionOutsideRoot'],
    ],
    [
      'filter and forEach callbacks are not map callbacks: the placement is unknown, silent',
      `${IMPORT}const a = (xs: string[]) => <ul>{xs.filter(() => <Blockquote.Caption />)}{xs.forEach(() => <Blockquote.Caption />)}</ul>;`,
      [],
    ],
    [
      'a map callback that is not the first argument is not a map callback',
      `${IMPORT}const a = (xs: string[]) => <ul>{xs.map(String, () => <Blockquote.Caption />)}</ul>;`,
      [],
    ],
    [
      'a computed .map is not recognised: silent',
      `${IMPORT}const a = (xs: string[]) => <ul>{xs['map'](() => <Blockquote.Caption />)}</ul>;`,
      [],
    ],
    [
      'as, non-null and satisfies are transparent for a returned tree (Content stays silent)',
      `${IMPORT}function A() { return (<div><Blockquote.Content /></div>) as JSX.Element; }
       function B() { return (<div><Blockquote.Content /></div>)!; }
       function C() { return (<div><Blockquote.Content /></div>) satisfies JSX.Element; }
       const D = <T,>() => <div><Blockquote.Content /></div>;`,
      [],
    ],
    [
      'as is transparent for a Caption in a div',
      `${IMPORT}const a = (<div>{(<Blockquote.Caption />) as JSX.Element}</div>);`,
      ['captionOutsideRoot'],
    ],
  ];
  it.each(rows)('%s', (_title, code, expected) => {
    expect(ids(code)).toEqual(expected);
  });
});

describe('blockquote-parts: a Caption inside a Content or Caption parent is judged only when asChild is provably off', () => {
  const rows: Row[] = [
    [
      'asChild={flag} on the parent Content: the element is unknown, silent',
      `${IMPORT}const a = (flag: boolean) => <Blockquote.Root><Blockquote.Content asChild={flag}><Blockquote.Caption /></Blockquote.Content></Blockquote.Root>;`,
      [],
    ],
    [
      'asChild on the parent Content swaps the element: silent',
      `${IMPORT}const a = <Blockquote.Root><Blockquote.Content asChild><Blockquote.Caption /></Blockquote.Content></Blockquote.Root>;`,
      [],
    ],
    [
      'asChild={false} on the parent Content is provably a blockquote: reported with the part label',
      `${IMPORT}const a = <Blockquote.Root><Blockquote.Content asChild={false}><Blockquote.Caption /></Blockquote.Content></Blockquote.Root>;`,
      ['captionOutsideRoot'],
    ],
    [
      'a Caption inside a Caption (no asChild) is reported',
      `${IMPORT}const a = <Blockquote.Root><Blockquote.Caption><Blockquote.Caption /></Blockquote.Caption></Blockquote.Root>;`,
      ['captionOutsideRoot'],
    ],
  ];
  it.each(rows)('%s', (_title, code, expected) => {
    expect(ids(code)).toEqual(expected);
  });

  it('names the parent part and its element in the message', () => {
    const [m] = lint(
      `${IMPORT}const a = <Blockquote.Root><Blockquote.Content><Blockquote.Caption /></Blockquote.Content></Blockquote.Root>;`,
    );
    expect(m?.message).toContain('<blockquote> (Blockquote.Content)');
  });
});

describe('blockquote-parts: a tree handed off to code the rule cannot see is silent', () => {
  const silent: Row[] = [
    [
      'a class render method',
      `${IMPORT}class A { render() { return <div><Blockquote.Content /></div>; } }`,
      [],
    ],
    [
      'an object method',
      `${IMPORT}const o = { render() { return <div><Blockquote.Content /></div>; } };`,
      [],
    ],
    [
      'a useMemo callback with a block body',
      `${IMPORT}function A() { const x = useMemo(() => { return <div><Blockquote.Content /></div>; }, []); return x; }`,
      [],
    ],
    [
      'a useMemo callback with an expression body',
      `${IMPORT}function A() { const x = useMemo(() => <div><Blockquote.Content /></div>, []); return x; }`,
      [],
    ],
    [
      'an async function and an async arrow',
      `${IMPORT}async function A() { return <div><Blockquote.Content /></div>; }\nconst B = async () => <div><Blockquote.Content /></div>;`,
      [],
    ],
    ['an IIFE', `${IMPORT}const x = (() => <div><Blockquote.Content /></div>)();`, []],
    [
      'a render prop given as children',
      `${IMPORT}const a = <List>{() => <div><Blockquote.Content /></div>}</List>;`,
      [],
    ],
    [
      'a function nested in a JSX attribute of a returned tree',
      `${IMPORT}function A() { return <List render={() => { return <div><Blockquote.Content /></div>; }} />; }`,
      [],
    ],
    [
      'a conditional return with braces, in a try block and a for loop',
      `${IMPORT}function A(ok: boolean) { try { if (ok) { return <div><Blockquote.Content /></div>; } } catch { return null; } for (;;) { return <div><Blockquote.Content /></div>; } }`,
      [],
    ],
    [
      'a map inside a returned tree',
      `${IMPORT}function A(xs: string[]) { return <div>{xs.map((x) => <div key={x}><Blockquote.Content /></div>)}</div>; }`,
      [],
    ],
    [
      'an unbraced `if (x) return <div><Content/></div>`',
      `${IMPORT}function A(ok: boolean) { if (!ok) return <div><Blockquote.Content /></div>; return null; }`,
      [],
    ],
    [
      'a return inside a switch case without braces',
      `${IMPORT}function A(k: string) { switch (k) { case 'q': return <div><Blockquote.Content /></div>; default: return null; } }`,
      [],
    ],
    [
      'an unbraced else return',
      `${IMPORT}function A(ok: boolean) { if (ok) { return null; } else return <div><Blockquote.Content /></div>; }`,
      [],
    ],
    [
      'an unbraced return in a for-of, a while loop and a labelled block',
      `${IMPORT}function A(xs: string[]) { for (const x of xs) return <div><Blockquote.Content />{x}</div>; while (xs) return <div><Blockquote.Content /></div>; out: { return <div><Blockquote.Content /></div>; } }`,
      [],
    ],
    [
      'a tree held in a variable that is later placed inside a Root',
      `${IMPORT}function A() { const body = <div><Blockquote.Content>Q</Blockquote.Content></div>; return <Blockquote.Root>{body}</Blockquote.Root>; }`,
      [],
    ],
    [
      'a tree held in a variable and returned',
      `${IMPORT}function f() { const el = <div><Blockquote.Content>Q</Blockquote.Content></div>; return el; }`,
      [],
    ],
    [
      'a tree stored as an object property, to be rendered inside a Root elsewhere',
      `${IMPORT}const items = [{ id: 1, body: <div><Blockquote.Content>Q</Blockquote.Content></div> }];`,
      [],
    ],
    [
      'a tree yielded from a generator',
      `${IMPORT}function* A() { yield <div><Blockquote.Content /></div>; }`,
      [],
    ],
    [
      'a tree passed as an argument to a function the rule cannot see (useState)',
      `${IMPORT}function A() { const [s] = useState(<div><Blockquote.Content /></div>); return s; }`,
      [],
    ],
    ['a statement-level render call', `${IMPORT}render(<div><Blockquote.Content /></div>);`, []],
    [
      'a map callback inside a call argument',
      `${IMPORT}render(<div>{xs.map((x) => <Blockquote.Content key={x}>{x}</Blockquote.Content>)}</div>);`,
      [],
    ],
    ['an assignment', `${IMPORT}let el: unknown; el = <div><Blockquote.Content /></div>;`, []],
    [
      'a Caption handed off inside a div: a call argument, an object property, a variable, a yield, an assignment',
      `${IMPORT}const a = <div>{render(<Blockquote.Caption />)}{fn({ c: <Blockquote.Caption /> })}{(() => { const el = <Blockquote.Caption />; return el; })()}{(function* () { yield <Blockquote.Caption />; })()}{(() => { let el: unknown; el = <Blockquote.Caption />; return el; })()}</div>;`,
      [],
    ],
  ];
  it.each(silent)('is silent for %s', (_title, code, expected) => {
    expect(ids(code)).toEqual(expected);
  });
});

describe('blockquote-parts: asChild is unknown after a spread, and only plain lowercase tags are intrinsic', () => {
  const rows: Row[] = [
    [
      'asChild followed by a spread that may set it to false',
      `${IMPORT}const a = (p: object) => <Blockquote.Root><Blockquote.Content asChild {...p}><div>Q</div></Blockquote.Content></Blockquote.Root>;`,
      [],
    ],
    [
      'a spread alone is unknown',
      `${IMPORT}const a = (p: object) => <Blockquote.Root><Blockquote.Content {...p}><div>Q</div></Blockquote.Content></Blockquote.Root>;`,
      [],
    ],
    [
      'a spread before asChild: asChild is true again',
      `${IMPORT}const a = (p: object) => <Blockquote.Root><Blockquote.Content {...p} asChild><div>Q</div></Blockquote.Content></Blockquote.Root>;`,
      ['asChildTagMismatch'],
    ],
    [
      'asChild, a spread, then asChild={false}: false wins',
      `${IMPORT}const a = (p: object) => <Blockquote.Root><Blockquote.Content asChild {...p} asChild={false}><div>Q</div></Blockquote.Content></Blockquote.Root>;`,
      [],
    ],
    [
      'asChild={false}, a spread, then asChild: true wins',
      `${IMPORT}const a = (p: object) => <Blockquote.Root><Blockquote.Content asChild={false} {...p} asChild><div>Q</div></Blockquote.Content></Blockquote.Root>;`,
      ['asChildTagMismatch'],
    ],
    [
      'a spread on a parent Content may set asChild: a Caption inside it is not judged',
      `${IMPORT}const a = (p: object) => <Blockquote.Root><Blockquote.Content {...p}><Blockquote.Caption /></Blockquote.Content></Blockquote.Root>;`,
      [],
    ],
    [
      'a spread on a Root that is the grandparent of a Caption in a div is still a plain div parent',
      `${IMPORT}const a = (p: object) => <Blockquote.Root {...p}><div><Blockquote.Caption /></div></Blockquote.Root>;`,
      ['captionOutsideRoot'],
    ],
    [
      'a Caption under a hyphenated custom element, which may render a figure around its slot',
      `${IMPORT}const a = <my-figure><Blockquote.Caption /></my-figure>;`,
      [],
    ],
    [
      'a Caption under a custom element is silent even inside a div',
      `${IMPORT}const a = <div><my-figure><Blockquote.Caption /></my-figure></div>;`,
      [],
    ],
    [
      'a hyphenated child of an asChild part is unknown, not a wrong tag',
      `${IMPORT}const a = <Blockquote.Root><Blockquote.Content asChild><my-quote>Q</my-quote></Blockquote.Content></Blockquote.Root>;`,
      [],
    ],
    [
      'a plain lowercase tag with a digit is still intrinsic (h2 under a Caption asChild)',
      `${IMPORT}const a = <Blockquote.Root><Blockquote.Caption asChild><h2>A</h2></Blockquote.Caption></Blockquote.Root>;`,
      ['asChildTagMismatch'],
    ],
  ];
  it.each(rows)('%s', (_title, code, expected) => {
    expect(ids(code)).toEqual(expected);
  });
});

describe('blockquote-parts: file types and configuration as a consumer sees them', () => {
  const bad = `${IMPORT}const a = <div><Blockquote.Caption /></div>;`;

  it('reports in .tsx, .ts-parsed JSX and .jsx files', () => {
    expect(ids(bad, 'a.tsx')).toEqual(['captionOutsideRoot']);
    expect(
      ids(
        `import { Blockquote } from '@panux-ui/react';\nconst a = <div><Blockquote.Caption /></div>;`,
        'a.jsx',
      ),
    ).toEqual(['captionOutsideRoot']);
  });

  it('reports at severity 2 under the rule id panux/blockquote-parts via the recommended config', () => {
    const [message] = lint(bad);
    expect(message?.ruleId).toBe('panux/blockquote-parts');
    expect(message?.severity).toBe(2);
  });

  it('does not lint .mdx: no configuration applies to it, so no panux message appears', () => {
    const messages = lint(bad, 'page.mdx');
    expect(messages.filter((m) => m.ruleId?.startsWith('panux/'))).toEqual([]);
  });

  it('works when the config is composed through tseslint.config, as the README shows', () => {
    const composed = tseslint.config(panux.configs.recommended as never) as Linter.Config[];
    const linter = new Linter({ configType: 'flat' });
    const messages = linter.verify(
      bad,
      [
        {
          files: ['**/*.tsx'],
          languageOptions: {
            parser: tseslint.parser as Linter.Parser,
            parserOptions: { ecmaFeatures: { jsx: true } },
          },
        },
        ...composed,
      ],
      { filename: 'a.tsx' },
    );
    expect(messages.map((m) => m.ruleId)).toEqual(['panux/blockquote-parts']);
  });

  it('sets no languageOptions, so the consumer keeps their own parser', () => {
    expect(panux.configs.recommended.languageOptions).toBeUndefined();
    expect(panux.configs.recommended.files).toBeUndefined();
  });

  it('every rule reports a docs url and declares a message for every id it can emit', () => {
    // Keyed by rule: the ids a rule can emit are its own, so a second rule in the
    // plugin has its own entry here instead of being held to the Blockquote ids.
    const messageIds: Record<string, string[]> = {
      'blockquote-parts': ['asChildTagMismatch', 'captionOutsideRoot'],
      'control-name': [
        'emptyFieldLabel',
        'emptyToggleLabel',
        'fieldWithoutLabel',
        'toggleWithoutName',
      ],
      'field-parts': [
        'asChildTagMismatch',
        'duplicateItemValue',
        'itemOutsideRoot',
        'labelHtmlFor',
        'legendOutsideFieldset',
        'multipleControls',
        'nativeSelectAsChildNotSelect',
        'numberInputRootLookProp',
        'selectRootLookProp',
        'selectRootWithoutPart',
        'selectTriggerAsChildNotButton',
        'toggleLabelHtmlFor',
        'toggleLabelTwice',
        'toggleWithoutInput',
        'valueControlWithoutPart',
      ],
      'icon-button-label': [
        'emptyLabel',
        'iconOnlyButtonNoName',
        'iconOnlySegmentNoName',
        'iconOnlySubmitNoName',
        'labelNotText',
        'missingLabel',
      ],
    };
    expect(Object.keys(panux.rules).sort()).toEqual(Object.keys(messageIds).sort());
    for (const [name, rule] of Object.entries(panux.rules)) {
      expect(rule.meta.docs?.url).toMatch(/^https:\/\/panux-ui\.vercel\.app\/docs\/rules\//);
      expect(Object.keys(rule.meta.messages).sort()).toEqual(messageIds[name]);
    }
  });

  it('reports the message text with the part name and parent filled in (no raw placeholders)', () => {
    const [caption] = lint(bad);
    expect(caption?.message).toContain('Blockquote.Caption');
    expect(caption?.message).toContain('<div>');
    expect(caption?.message).not.toMatch(/\{\{/);
    const [asChild] = lint(
      `${IMPORT}const a = <Blockquote.Root asChild><section /></Blockquote.Root>;`,
    );
    expect(asChild?.message).toContain('<figure>');
    expect(asChild?.message).toContain('<section>');
    expect(asChild?.message).not.toMatch(/\{\{/);
  });
});
