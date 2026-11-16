import { Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import { asChildValue, intrinsicTag, walkJsxAncestors } from './jsx';
import type { TSESLint, TSESTree } from '@typescript-eslint/utils';

/**
 * Drives the helpers through a probe rule: for every `<Probe>` element it
 * reports the walk (`boundary:ancestor,ancestor`) or the asChild / tag values.
 */
function run(code: string, pick: (element: TSESTree.JSXElement) => string): string[] {
  const probe: TSESLint.RuleModule<'r', []> = {
    meta: { type: 'problem', messages: { r: '{{text}}' }, schema: [] },
    defaultOptions: [],
    create(context) {
      return {
        JSXElement(element) {
          const name = element.openingElement.name;
          if (name.type !== 'JSXIdentifier' || name.name !== 'Probe') return;
          context.report({ node: element, messageId: 'r', data: { text: pick(element) } });
        },
      };
    },
  };
  const messages = new Linter({ configType: 'flat' }).verify(
    code,
    [
      {
        files: ['**/*.tsx'],
        languageOptions: {
          parser: tseslint.parser as Linter.Parser,
          parserOptions: { ecmaFeatures: { jsx: true } },
        },
        plugins: { t: { rules: { probe } } as never },
        rules: { 't/probe': 'error' },
      },
    ],
    { filename: 'a.tsx' },
  );
  return messages.map((m) => (m.fatal ? `FATAL: ${m.message}` : m.message));
}

const walk = (code: string): string[] =>
  run(code, (element) => {
    const { ancestors, boundary } = walkJsxAncestors(element);
    return `${boundary}:${ancestors.map((a) => intrinsicTag(a) ?? 'C').join(',')}`;
  });

describe('walkJsxAncestors', () => {
  it.each<[string, string, string]>([
    ['a direct child', 'const a = <div><Probe /></div>;', 'handed-off:div'],
    ['through Fragments', 'const a = <div><><Probe /></></div>;', 'handed-off:div'],
    [
      'through React.Fragment',
      'const a = <div><React.Fragment><Probe /></React.Fragment></div>;',
      'handed-off:div',
    ],
    [
      'through conditionals and logical expressions',
      'const a = <div>{x ? <Probe /> : null}</div>;',
      'handed-off:div',
    ],
    ['a logical expression', 'const a = <div>{x && <Probe />}</div>;', 'handed-off:div'],
    [
      'through an array and a type assertion',
      'const a = <ul>{[(<Probe />) as never]}</ul>;',
      'handed-off:ul',
    ],
    ['through a map callback', 'const a = <ul>{xs.map(() => <Probe />)}</ul>;', 'handed-off:ul'],
    ['an attribute value', 'const a = <C slot={<Probe />} />;', 'attribute:'],
    ['a function in an attribute', 'const a = <C slot={() => <Probe />} />;', 'attribute:'],
    ['a ternary test', 'const a = <div>{(<Probe />) ? 1 : 2}</div>;', 'handed-off:'],
    ['a call argument', 'render(<Probe />);', 'handed-off:'],
    ['an object property', 'const o = { p: <Probe /> };', 'handed-off:'],
    ['a yield', 'function* g() { yield <Probe />; }', 'handed-off:'],
    ['an unbraced if return', 'function f() { if (x) return <Probe />; }', 'handed-off:'],
    [
      'a switch case return',
      'function f() { switch (x) { case 1: return <Probe />; } }',
      'handed-off:',
    ],
    ['a labelled return', 'function f() { l: { return <Probe />; } }', 'handed-off:'],
    [
      'a return inside a map callback with an if',
      'const a = <ul>{xs.map((x) => { if (x) return <Probe />; return null; })}</ul>;',
      'handed-off:ul',
    ],
    ['a call argument inside a div', 'const a = <div>{render(<Probe />)}</div>;', 'handed-off:'],
    [
      'an object property inside a div',
      'const a = <div>{fn({ c: <Probe /> })}</div>;',
      'handed-off:',
    ],
    [
      'a variable inside a div',
      'const a = <div>{(() => { const el = <Probe />; return el; })()}</div>;',
      'handed-off:',
    ],
    [
      'a yield inside a div',
      'const a = <div>{(function* () { yield <Probe />; })()}</div>;',
      'handed-off:',
    ],
    [
      'an unbraced if return inside a div',
      'const a = <div>{(() => { if (x) return <Probe />; return null; })()}</div>;',
      'handed-off:',
    ],
    ['a filter callback', 'const a = <ul>{xs.filter(() => <Probe />)}</ul>;', 'handed-off:'],
  ])('%s', (_title, code, expected) => {
    expect(walk(code)).toEqual([expected]);
  });

  it('lists enclosing elements nearest first', () => {
    expect(walk('const a = <section><C><p><Probe /></p></C></section>;')).toEqual([
      'handed-off:p,C,section',
    ]);
  });
});

describe('asChildValue', () => {
  const value = (code: string): string[] => run(code, (e) => String(asChildValue(e)));
  it.each<[string, string, string]>([
    ['absent', '<Probe />', 'false'],
    ['bare', '<Probe asChild />', 'true'],
    ['true literal', '<Probe asChild={true} />', 'true'],
    ['false literal', '<Probe asChild={false} />', 'false'],
    ['an expression', '<Probe asChild={flag} />', 'undefined'],
    ['asChild then a spread', '<Probe asChild {...p} />', 'undefined'],
    ['a spread alone', '<Probe {...p} />', 'undefined'],
    ['a spread then asChild', '<Probe {...p} asChild />', 'true'],
    ['asChild, a spread, asChild={false}', '<Probe asChild {...p} asChild={false} />', 'false'],
    ['an unrelated attribute after a spread', '<Probe asChild {...p} id="a" />', 'undefined'],
  ])('%s', (_title, code, expected) => {
    expect(value(`const a = ${code};`)).toEqual([expected]);
  });
});

describe('intrinsicTag (an enclosing element shows as its tag, or C when unknown)', () => {
  it.each<[string, string, string]>([
    ['a lowercase tag', '<section><Probe /></section>', 'section'],
    ['a tag with a digit', '<h2><Probe /></h2>', 'h2'],
    ['a hyphenated custom element', '<my-figure><Probe /></my-figure>', 'C'],
    ['a namespaced name', '<svg:g><Probe /></svg:g>', 'C'],
    ['a member expression', '<ui.Box><Probe /></ui.Box>', 'C'],
    ['a capitalised component', '<Box><Probe /></Box>', 'C'],
  ])('%s', (_title, code, expected) => {
    expect(walk(`const a = ${code};`)).toEqual([`handed-off:${expected}`]);
  });
});
