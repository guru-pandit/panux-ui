import ts from 'typescript';
import { expect } from 'vitest';

/**
 * vanilla-extract recipe variant class names carry a hash suffix
 * (`panux-size-md-<hash>`) so that same-named variant keys in different
 * recipes/components never collide across the built stylesheet — see the
 * identifier fix in ../vanilla-extract-identifiers.ts and the CSS-scoping
 * guard test in ./scripts/verify-css-scoping.test.ts. Component tests assert against the stable
 * `panux-<axis>-<value>` prefix, not the trailing hash, which changes
 * whenever a recipe's source changes and is not itself meaningful.
 *
 * Not a directory under src/, so tsup's directory-driven entry map
 * (tsup.config.ts) never picks this up as a component subpath.
 */
export function expectClassPrefix(el: Element, prefix: string): void {
  const hasMatch = Array.from(el.classList).some(
    (className) => className === prefix || className.startsWith(`${prefix}-`),
  );
  expect(
    hasMatch,
    `expected element to have a class matching "${prefix}" or "${prefix}-<hash>" (got: "${el.className}")`,
  ).toBe(true);
}

/**
 * One JSX element of a react source file that renders a `@panux-ui/core/<sub>` export. The scan is
 * syntactic and shares its blind spots with apps/docs/scripts/lib/core-emission.mjs (see its header):
 * `canReceiveAsChild` is true for an `asChild={false}` and for any JSX spread (an over-approximation),
 * a dynamic tag is not followed, and only named and namespace imports are read.
 */
export interface CoreElement {
  /** The export's name in core, whatever alias the file imported it as. */
  name: string;
  /** Whether the element carries an `asChild` attribute or a spread attribute, so an `asChild` can reach it. */
  canReceiveAsChild: boolean;
}

/**
 * The JSX elements in `text` whose tag was imported from `@panux-ui/core/<sub>`
 * (an `as` alias resolves to the exported name; an import that is never rendered
 * is not listed). The scan behind the asChild completeness guard
 * (asChild.contract.test.tsx) and the Forms parity guard (forms.parity.test.tsx).
 */
export function coreElementsRendered(text: string): CoreElement[] {
  if (!text.includes('@panux-ui/core/')) return [];
  const sf = ts.createSourceFile(
    'react.tsx',
    text,
    ts.ScriptTarget.ES2022,
    true,
    ts.ScriptKind.TSX,
  );
  const aliasToCore = new Map<string, string>();
  // `import * as Field from '@panux-ui/core/field'`: the tag is then `<Field.Control>`.
  const namespaces = new Set<string>();
  for (const statement of sf.statements) {
    if (
      ts.isImportDeclaration(statement) &&
      ts.isStringLiteralLike(statement.moduleSpecifier) &&
      statement.moduleSpecifier.text.startsWith('@panux-ui/core/')
    ) {
      const bindings = statement.importClause?.namedBindings;
      if (bindings && ts.isNamedImports(bindings)) {
        for (const element of bindings.elements)
          aliasToCore.set(element.name.text, (element.propertyName ?? element.name).text);
      } else if (bindings && ts.isNamespaceImport(bindings)) {
        namespaces.add(bindings.name.text);
      }
    }
  }
  const found: CoreElement[] = [];
  const coreNameOf = (tag: ts.JsxTagNameExpression): string | undefined => {
    if (ts.isIdentifier(tag)) return aliasToCore.get(tag.text);
    if (
      ts.isPropertyAccessExpression(tag) &&
      ts.isIdentifier(tag.expression) &&
      namespaces.has(tag.expression.text)
    )
      return tag.name.text;
    return undefined;
  };
  const visit = (node: ts.Node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const coreName = coreNameOf(node.tagName);
      if (coreName !== undefined) {
        found.push({
          name: coreName,
          canReceiveAsChild: node.attributes.properties.some(
            (attribute) =>
              ts.isJsxSpreadAttribute(attribute) ||
              (ts.isJsxAttribute(attribute) &&
                ts.isIdentifier(attribute.name) &&
                attribute.name.text === 'asChild'),
          ),
        });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}
