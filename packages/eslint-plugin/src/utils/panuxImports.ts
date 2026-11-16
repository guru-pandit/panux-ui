import { ASTUtils, AST_NODE_TYPES, type TSESLint, type TSESTree } from '@typescript-eslint/utils';
import {
  COMPOUND_NAME,
  PART_NAMES,
  flatExportName,
  isPartName,
  partIdOf,
  type PartId,
} from './compounds';

const PACKAGE = '@panux-ui/react';

/** The package entry and every subpath of it (`@panux-ui/react/blockquote`). */
export function isPanuxReactSource(source: string): boolean {
  return source === PACKAGE || source.startsWith(`${PACKAGE}/`);
}

type Binding = { kind: 'named'; imported: string } | { kind: 'namespace' };

export interface PanuxImports {
  /**
   * Resolves a JSX element name to a canonical part id, or undefined when the
   * name is not a Panux part: a component that only happens to be called
   * `Blockquote` but is not imported from `@panux-ui/react` (or a subpath), a
   * shadowing local binding, or any name that is not a Blockquote part.
   */
  resolveJsxName(name: TSESTree.JSXTagNameExpression): PartId | undefined;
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

function resolveSegments(binding: Binding, rest: string[]): PartId | undefined {
  // Segments after the binding. A namespace import adds one leading segment
  // (`P.Blockquote.Root`, `P.BlockquoteRoot`); a named one starts at the export.
  const segments = binding.kind === 'namespace' ? rest : [binding.imported, ...rest];
  const [exported, part, ...extra] = segments;
  if (exported === undefined || extra.length > 0) return undefined;
  if (exported === COMPOUND_NAME) {
    return part !== undefined && isPartName(part) ? partIdOf(part) : undefined;
  }
  if (part !== undefined) return undefined;
  const flat = PART_NAMES.find((name) => flatExportName(name) === exported);
  return flat ? partIdOf(flat) : undefined;
}

export function createPanuxImports(sourceCode: Readonly<TSESLint.SourceCode>): PanuxImports {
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
      return binding ? resolveSegments(binding, rest) : undefined;
    },
  };
}
