import tseslint from 'typescript-eslint';
import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils';
import { describe, expect, it } from 'vitest';
import {
  asChildValue,
  findAttribute,
  hasSpread,
  spreadAfter,
  staticNonTextKind,
  staticStringValue,
} from './attributes';

interface TsParser {
  parseForESLint(code: string, options: object): { ast: TSESTree.Program };
}

function element(jsx: string): TSESTree.JSXElement {
  const { ast: program } = (tseslint.parser as unknown as TsParser).parseForESLint(
    `const a = ${jsx};`,
    { ecmaFeatures: { jsx: true } },
  );
  const [declaration] = program.body;
  if (declaration?.type !== AST_NODE_TYPES.VariableDeclaration) throw new Error('no declaration');
  const init = declaration.declarations[0]?.init;
  if (init?.type !== AST_NODE_TYPES.JSXElement) throw new Error('not a JSX element');
  return init;
}

function valueOf(jsx: string): string | undefined {
  const attribute = findAttribute(element(jsx), 'label');
  if (!attribute) throw new Error('no label attribute');
  return staticStringValue(attribute);
}

describe('attribute helpers', () => {
  it('finds the last attribute with a name, ignoring namespaced names', () => {
    const el = element('<X label="a" label="b" xlink:label="c" />');
    expect(staticStringValue(findAttribute(el, 'label')!)).toBe('b');
    expect(findAttribute(el, 'nope')).toBeUndefined();
  });

  it('detects spread attributes and spreads after an attribute', () => {
    expect(hasSpread(element('<X a="1" />'))).toBe(false);
    expect(hasSpread(element('<X {...p} />'))).toBe(true);
    const before = element('<X {...p} label="a" />');
    const after = element('<X label="a" {...p} />');
    expect(spreadAfter(before, findAttribute(before, 'label')!)).toBe(false);
    expect(spreadAfter(after, findAttribute(after, 'label')!)).toBe(true);
  });

  it('reads the string an attribute is provably set to', () => {
    expect(valueOf('<X label="" />')).toBe('');
    expect(valueOf('<X label="  a " />')).toBe('  a ');
    expect(valueOf("<X label={''} />")).toBe('');
    expect(valueOf('<X label={`  `} />')).toBe('  ');
    expect(valueOf("<X label={'' as string} />")).toBe('');
    expect(valueOf("<X label={'x'!} />")).toBe('x');
  });

  it('returns undefined for anything that is not provably a string', () => {
    expect(valueOf('<X label />')).toBeUndefined();
    expect(valueOf('<X label={name} />')).toBeUndefined();
    expect(valueOf("<X label={c ? 'a' : ''} />")).toBeUndefined();
    expect(valueOf('<X label={`${n}`} />')).toBeUndefined();
    expect(valueOf('<X label={1} />')).toBeUndefined();
    expect(valueOf('<X label={null} />')).toBeUndefined();
    expect(valueOf('<X label={<b />} />')).toBeUndefined();
    expect(valueOf('<X label=<b /> />')).toBeUndefined();
  });
});

describe('staticNonTextKind', () => {
  const kind = (jsx: string, globalUndefined = true) => {
    const attribute = findAttribute(element(jsx), 'label');
    if (!attribute) throw new Error('no label attribute');
    return staticNonTextKind(attribute, () => globalUndefined);
  };

  it.each<[string, string, string | undefined]>([
    ['a bare attribute', '<X label />', 'a boolean'],
    ['true', '<X label={true} />', 'a boolean'],
    ['false', '<X label={false} />', 'a boolean'],
    ['null', '<X label={null} />', 'null'],
    ['a number', '<X label={0} />', 'a number'],
    ['a number asserted to a type', '<X label={1 as never} />', 'a number'],
    ['undefined', '<X label={undefined} />', 'undefined'],
    ['a string', '<X label="" />', undefined],
    ['a string in an expression', "<X label={'a'} />", undefined],
    ['a template literal', '<X label={`a`} />', undefined],
    ['a variable', '<X label={name} />', undefined],
    ['a conditional', '<X label={c ? 1 : 2} />', undefined],
    ['an element', '<X label=<b /> />', undefined],
    ['a call', '<X label={f()} />', undefined],
  ])('%s', (_title, jsx, expected) => {
    expect(kind(jsx)).toBe(expected);
  });

  it('asks the caller whether `undefined` is the global, and is silent for a local binding', () => {
    expect(kind('<X label={undefined} />', false)).toBeUndefined();
  });
});

describe('asChildValue', () => {
  it.each<[string, string, boolean | undefined]>([
    ['absent', '<Probe />', false],
    ['bare', '<Probe asChild />', true],
    ['true literal', '<Probe asChild={true} />', true],
    ['false literal', '<Probe asChild={false} />', false],
    ['an expression', '<Probe asChild={flag} />', undefined],
    ['a string value', '<Probe asChild="true" />', undefined],
    ['true asserted to a type', '<Probe asChild={true as boolean} />', true],
    ['false with satisfies', '<Probe asChild={false satisfies boolean} />', false],
    ['true with a non-null assertion', '<Probe asChild={true!} />', true],
    ['true with a type assertion in .ts form', '<Probe asChild={true as const} />', true],
    ['asChild then a spread', '<Probe asChild {...p} />', undefined],
    ['a spread alone', '<Probe {...p} />', undefined],
    ['a spread then asChild', '<Probe {...p} asChild />', true],
    ['asChild, a spread, asChild={false}', '<Probe asChild {...p} asChild={false} />', false],
    ['an unrelated attribute after a spread', '<Probe asChild {...p} id="a" />', undefined],
  ])('%s', (_title, jsx, expected) => {
    expect(asChildValue(element(jsx))).toBe(expected);
  });
});
