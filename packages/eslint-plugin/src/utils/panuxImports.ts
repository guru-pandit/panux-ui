import { ASTUtils, AST_NODE_TYPES, type TSESLint, type TSESTree } from '@typescript-eslint/utils';
const PACKAGE = '@panux-ui/react';

/** The package entry and every subpath of it (`@panux-ui/react/blockquote`). */
export function isPanuxReactSource(source: string): boolean {
  return source === PACKAGE || source.startsWith(`${PACKAGE}/`);
}

type Binding = { kind: 'named'; imported: string } | { kind: 'namespace' };

/**
 * What a rule knows about the package's exports. `resolve` receives the
 * segments of a name read from `@panux-ui/react`: the exported name followed by
 * the member names written after it (`['Blockquote', 'Root']` for
 * `<Blockquote.Root>`, `['IconButton']` for `<IconButton>`; a namespace import
 * contributes no segment of its own). It returns the rule's canonical id for
 * that export, or undefined when it is not one the rule is about. The table is
 * the only part that differs between rules: the compound table lives in
 * `compounds.ts`, the plain component table in `components.ts`.
 */
export interface ImportTable<Id extends string> {
  resolve(segments: readonly string[]): Id | undefined;
}

export interface PanuxImports<Id extends string> {
  /**
   * Resolves a JSX element name to the table's canonical id, or undefined when
   * the name is not one the table lists: a component that only happens to share
   * a name but is not imported from `@panux-ui/react` (or a subpath), a
   * shadowing local binding, or any name the table does not know.
   */
  resolveJsxName(name: TSESTree.JSXTagNameExpression): Id | undefined;
}

function flattenName(name: TSESTree.JSXTagNameExpression): string[] | undefined {
  if (name.type === AST_NODE_TYPES.JSXIdentifier) return [name.name];
  if (name.type === AST_NODE_TYPES.JSXMemberExpression) {
    const object = flattenName(name.object);
    return object ? [...object, name.property.name] : undefined;
  }
  return undefined;
}

function collectBindings(program: TSESTree.Program): Map<TSESTree.Node, Binding> {
  const bindings = new Map<TSESTree.Node, Binding>();
  for (const statement of program.body) {
    if (statement.type !== AST_NODE_TYPES.ImportDeclaration) continue;
    if (statement.importKind === 'type' || !isPanuxReactSource(statement.source.value)) continue;
    for (const specifier of statement.specifiers) {
      if (specifier.type === AST_NODE_TYPES.ImportNamespaceSpecifier) {
        bindings.set(specifier, { kind: 'namespace' });
      } else if (specifier.type === AST_NODE_TYPES.ImportSpecifier) {
        if (specifier.importKind === 'type') continue;
        const imported =
          specifier.imported.type === AST_NODE_TYPES.Identifier
            ? specifier.imported.name
            : specifier.imported.value;
        bindings.set(specifier, { kind: 'named', imported });
      }
      // A default import is not applicable: the package has no default export.
    }
  }
  return bindings;
}

export function createPanuxImports<Id extends string>(
  sourceCode: Readonly<TSESLint.SourceCode>,
  table: ImportTable<Id>,
): PanuxImports<Id> {
  const bindings = collectBindings(sourceCode.ast);

  return {
    resolveJsxName(name) {
      if (bindings.size === 0) return undefined;
      const segments = flattenName(name);
      const [root, ...rest] = segments ?? [];
      if (root === undefined) return undefined;
      const variable = ASTUtils.findVariable(sourceCode.getScope(name), root);
      const definition = variable?.defs[0];
      if (!definition || definition.type !== 'ImportBinding') return undefined;
      const binding = bindings.get(definition.node);
      if (!binding) return undefined;
      // A namespace import adds one leading segment (`P.Blockquote.Root`,
      // `P.IconButton`); a named one starts at the export.
      return table.resolve(binding.kind === 'namespace' ? rest : [binding.imported, ...rest]);
    },
  };
}
