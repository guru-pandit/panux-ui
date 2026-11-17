import { Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import type { TSESLint, TSESTree } from '@typescript-eslint/utils';
import { blockquoteImportTable } from './compounds';
import { buttonImportTable } from './components';
import { createPanuxImports, isPanuxReactSource, type ImportTable } from './panuxImports';

/**
 * Runs the import tracker over every JSX opening element of `code` and returns
 * `[written name, resolved id | undefined]` per element, in source order.
 */
function resolveAll<Id extends string>(
  code: string,
  table: ImportTable<Id>,
): [string, Id | undefined][] {
  const found: [string, Id | undefined][] = [];
  const probe = {
    meta: { schema: [] },
    create(context: { sourceCode: Readonly<TSESLint.SourceCode> }) {
      const imports = createPanuxImports(context.sourceCode, table);
      return {
        JSXOpeningElement(node: TSESTree.JSXOpeningElement) {
          found.push([context.sourceCode.getText(node.name), imports.resolveJsxName(node.name)]);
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
        plugins: { t: { rules: { probe } } } as unknown as Linter.Config['plugins'],
        rules: { 't/probe': 'error' },
      },
    ],
    { filename: 'file.tsx' },
  );
  expect(messages.filter((m) => m.fatal)).toEqual([]);
  return found;
}

describe('isPanuxReactSource', () => {
  it('accepts the package and its subpaths only', () => {
    expect(isPanuxReactSource('@panux-ui/react')).toBe(true);
    expect(isPanuxReactSource('@panux-ui/react/icon-button')).toBe(true);
    expect(isPanuxReactSource('@panux-ui/reactive')).toBe(false);
    expect(isPanuxReactSource('@panux-ui/core')).toBe(false);
    expect(isPanuxReactSource('react')).toBe(false);
  });
});

describe('createPanuxImports with the plain component table', () => {
  const table = buttonImportTable;

  it('resolves named, aliased, namespace and subpath imports', () => {
    const found = resolveAll(
      `import { IconButton, Button as B } from '@panux-ui/react';
       import { CloseButton } from '@panux-ui/react/close-button';
       import * as P from '@panux-ui/react';
       const a = <><IconButton /><B /><CloseButton /><P.IconButton /><P.Button /></>;`,
      table,
    );
    expect(found).toEqual([
      ['IconButton', 'IconButton'],
      ['B', 'Button'],
      ['CloseButton', 'CloseButton'],
      ['P.IconButton', 'IconButton'],
      ['P.Button', 'Button'],
    ]);
  });

  it('ignores a same-named component from another package, a local one and a type import', () => {
    const found = resolveAll(
      `import { IconButton } from 'some-other-ui';
       import type { Button } from '@panux-ui/react';
       const CloseButton = () => null;
       const a = <><IconButton /><Button /><CloseButton /></>;`,
      table,
    );
    expect(found.map(([, id]) => id)).toEqual([undefined, undefined, undefined]);
  });

  it('ignores a parameter that shadows the import', () => {
    const found = resolveAll(
      `import { IconButton } from '@panux-ui/react';
       const a = <IconButton />;
       function f(IconButton: () => null) { return <IconButton />; }`,
      table,
    );
    expect(found).toEqual([
      ['IconButton', 'IconButton'],
      ['IconButton', undefined],
    ]);
  });

  it('ignores exports and member paths the table does not list', () => {
    const found = resolveAll(
      `import { Blockquote, Text, IconButton } from '@panux-ui/react';
       const a = <><Blockquote.Root /><Text /><IconButton.Foo /></>;`,
      table,
    );
    expect(found.map(([, id]) => id)).toEqual([undefined, undefined, undefined]);
  });

  it('resolves nothing without an import from the package', () => {
    expect(resolveAll(`const a = <IconButton />;`, table)).toEqual([['IconButton', undefined]]);
  });
});

describe('createPanuxImports with the Blockquote compound table', () => {
  it('still resolves parts through the same tracker', () => {
    const found = resolveAll(
      `import { Blockquote as Q, BlockquoteCaption } from '@panux-ui/react/blockquote';
       import * as P from '@panux-ui/react';
       const a = <><Q.Root /><BlockquoteCaption /><P.Blockquote.Content /><P.BlockquoteRoot /><Q.Nope /></>;`,
      blockquoteImportTable,
    );
    expect(found).toEqual([
      ['Q.Root', 'Blockquote.Root'],
      ['BlockquoteCaption', 'Blockquote.Caption'],
      ['P.Blockquote.Content', 'Blockquote.Content'],
      ['P.BlockquoteRoot', 'Blockquote.Root'],
      ['Q.Nope', undefined],
    ]);
  });

  it('does not resolve a plain component name through the compound table', () => {
    const found = resolveAll(
      `import { IconButton } from '@panux-ui/react'; const a = <IconButton />;`,
      blockquoteImportTable,
    );
    expect(found).toEqual([['IconButton', undefined]]);
  });
});
