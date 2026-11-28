// What a core primitive emits, for the two-way data-attribute guard of generate-spec.mjs.
//
// A styled component that renders a core primitive (`<FieldControl>` from
// `@panux-ui/core/field`) never writes the primitive's `data-*` attributes in its
// own source, so the guard that compares "emitted" with "tagged" would call them
// undocumented-yet-absent. This module computes, for every export of
// packages/core/src, the set of `data-*` names it emits:
//   - its own declaration: JSX attributes named data-*, `setAttribute('data-...')`
//     calls and string-literal object keys that start with `data-` (the shape of
//     `getFieldStateProps`);
//   - UNIONED, to a fixed point, with the sets of the core declarations it
//     references through an identifier (a call `getFieldStateProps(...)` or a JSX
//     element `<Inner />`). An identifier resolves through the file's own
//     top-level declarations, then its relative imports and re-exports; anything
//     that resolves outside packages/core/src (react, a package) contributes
//     nothing. Declarations the primitive never references contribute nothing
//     (precision: an untagged helper that is not on its call path is not blamed on it).
// `data-panux-*` is the reserved internal namespace and is never part of the set.
//
// `renderedCoreExports` is the other half: which core exports a react source file
// RENDERS, i.e. uses as a JSX tag after importing it from `@panux-ui/core/<sub>`
// (importing alone is not rendering). A named import (with or without an `as`
// alias) and a namespace import (`import * as F from '@panux-ui/core/field'`,
// rendered as `<F.FieldControl />`) both count.
//
// KNOWN BLIND SPOTS (each is deliberate, the guard is a scan, not a type checker):
//   - `export * from './x'` and default exports are not followed: only named
//     exports and named re-exports resolve, so a primitive exposed through
//     `export *` has an empty set;
//   - a computed key (`{ [name]: '' }`) and a key built at runtime are invisible:
//     only string-literal property names that start with `data-` count;
//   - an object of `data-*` keys that a primitive references by IDENTIFIER
//     (`const STATE = { 'data-x': '' }; ... {...STATE}`) is not followed, since
//     only calls and JSX tags are edges; keep the keys inline in the emitting
//     function (or in a function the primitive calls);
//   - a dynamic tag (`const Comp = asChild ? Slot : 'div'; <Comp ... />`)
//     resolves to the local `Comp`, not to what it holds, so a component rendered
//     only through such a variable is not seen as rendered (the attributes
//     written on the `<Comp>` element itself are still counted for the enclosing
//     declaration);
//   - only the top-level react source directories and `.tsx` files are scanned
//     by the asChild and parity guards that use `renderedCoreExports` and
//     `coreElementsRendered` (a `.ts` file or a nested directory is not);
//   - `canReceiveAsChild` (react test-utils) is a syntactic check: an
//     `asChild={false}` and any JSX spread count as "can receive", so it
//     over-approximates (it never misses a part that can, it may over-list one
//     that cannot).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, posix, relative, sep } from 'node:path';
import ts from 'typescript';

const CORE_SOURCE = /\.tsx?$/;
const CORE_SKIP = /(\.test|\.stories|\.a11y\.test|TestUtils)\.tsx?$|\.d\.ts$/;
const EXTENSIONS = ['.ts', '.tsx', '/index.ts', '/index.tsx'];

const isExported = (node) =>
  ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ?? false;

/** The `data-*` names written inside `root` plus the identifiers it calls or renders. */
function scanDeclaration(root) {
  const direct = new Set();
  const refs = new Set();
  const visit = (node) => {
    if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name)) {
      if (node.name.text.startsWith('data-')) direct.add(node.name.text);
    } else if (ts.isPropertyAssignment(node) && ts.isStringLiteralLike(node.name)) {
      if (node.name.text.startsWith('data-')) direct.add(node.name.text);
    } else if (ts.isCallExpression(node)) {
      if (ts.isIdentifier(node.expression)) refs.add(node.expression.text);
      else if (
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 'setAttribute'
      ) {
        const [first] = node.arguments;
        if (first && ts.isStringLiteralLike(first) && first.text.startsWith('data-'))
          direct.add(first.text);
      }
    } else if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      ts.isIdentifier(node.tagName)
    ) {
      refs.add(node.tagName.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(root);
  return { direct, refs };
}

function parseCoreFile(file, text) {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
  const decls = new Map(); // local name -> { direct, refs }
  const imports = new Map(); // local name -> { from, imported }
  const exports = new Map(); // exported name -> local name
  const reexports = new Map(); // exported name -> { from, imported }
  const addDecl = (name, node, exported) => {
    decls.set(name, scanDeclaration(node));
    if (exported) exports.set(name, name);
  };
  for (const statement of sf.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name) {
      addDecl(statement.name.text, statement, isExported(statement));
    } else if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name))
          addDecl(declaration.name.text, declaration, isExported(statement));
      }
    } else if (
      ts.isImportDeclaration(statement) &&
      ts.isStringLiteralLike(statement.moduleSpecifier)
    ) {
      const bindings = statement.importClause?.namedBindings;
      if (bindings && ts.isNamedImports(bindings)) {
        for (const element of bindings.elements) {
          imports.set(element.name.text, {
            from: statement.moduleSpecifier.text,
            imported: (element.propertyName ?? element.name).text,
          });
        }
      }
    } else if (
      ts.isExportDeclaration(statement) &&
      statement.exportClause &&
      ts.isNamedExports(statement.exportClause)
    ) {
      const from =
        statement.moduleSpecifier && ts.isStringLiteralLike(statement.moduleSpecifier)
          ? statement.moduleSpecifier.text
          : null;
      for (const element of statement.exportClause.elements) {
        const local = (element.propertyName ?? element.name).text;
        if (from) reexports.set(element.name.text, { from, imported: local });
        else exports.set(element.name.text, local);
      }
    }
  }
  return { decls, imports, exports, reexports };
}

/**
 * The `data-*` set per export name, from core sources `[{ file, text }]` (file
 * paths with forward slashes, only their relative layout matters). Returns
 * `Map<exportName, Set<string>>`. `followCalls: false` skips the fixed-point
 * union (own declaration only); it exists so the mutation proof can show the
 * transitive step is load-bearing.
 */
export function buildCoreEmission(sources, { followCalls = true } = {}) {
  const files = new Map(sources.map(({ file, text }) => [file, parseCoreFile(file, text)]));
  const targetOf = (fromFile, specifier) => {
    if (!specifier.startsWith('.')) return null;
    const base = posix.normalize(posix.join(posix.dirname(fromFile), specifier));
    return (
      EXTENSIONS.map((ext) => `${base}${ext}`).find((candidate) => files.has(candidate)) ?? null
    );
  };
  const resolveExport = (file, name, seen = new Set()) => {
    const id = `${file}#${name}`;
    if (seen.has(id)) return null;
    seen.add(id);
    const parsed = files.get(file);
    if (!parsed) return null;
    if (parsed.exports.has(name)) return resolveLocal(file, parsed.exports.get(name), seen);
    const reexport = parsed.reexports.get(name);
    if (reexport) {
      const target = targetOf(file, reexport.from);
      return target ? resolveExport(target, reexport.imported, seen) : null;
    }
    return null;
  };
  const resolveLocal = (file, name, seen = new Set()) => {
    const parsed = files.get(file);
    if (parsed.decls.has(name)) return `${file}#${name}`;
    const imported = parsed.imports.get(name);
    if (!imported) return null;
    const target = targetOf(file, imported.from);
    return target ? resolveExport(target, imported.imported, seen) : null;
  };

  const sets = new Map();
  const edges = new Map();
  for (const [file, parsed] of files) {
    for (const [name, { direct, refs }] of parsed.decls) {
      const key = `${file}#${name}`;
      sets.set(key, new Set([...direct].filter((n) => !n.startsWith('data-panux-'))));
      const targets = new Set();
      for (const ref of refs) {
        const target = resolveLocal(file, ref);
        if (target && target !== key) targets.add(target);
      }
      edges.set(key, targets);
    }
  }
  if (followCalls) {
    for (let changed = true; changed;) {
      changed = false;
      for (const [key, targets] of edges) {
        const own = sets.get(key);
        for (const target of targets) {
          for (const name of sets.get(target)) {
            if (!own.has(name)) {
              own.add(name);
              changed = true;
            }
          }
        }
      }
    }
  }
  const byExport = new Map();
  for (const [file, parsed] of files) {
    for (const name of [...parsed.exports.keys(), ...parsed.reexports.keys()]) {
      const key = resolveExport(file, name);
      if (!key) continue;
      const merged = byExport.get(name) ?? new Set();
      for (const attribute of sets.get(key)) merged.add(attribute);
      byExport.set(name, merged);
    }
  }
  return byExport;
}

/** Reads packages/core/src into `buildCoreEmission`. An absent directory is an empty map. */
export function loadCoreEmission(coreSrcDir, options) {
  if (!existsSync(coreSrcDir)) return new Map();
  const sources = [];
  const walkDir = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
    )) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walkDir(full);
      else if (CORE_SOURCE.test(entry.name) && !CORE_SKIP.test(entry.name)) {
        sources.push({
          file: relative(coreSrcDir, full).split(sep).join('/'),
          text: readFileSync(full, 'utf8'),
        });
      }
    }
  };
  walkDir(coreSrcDir);
  return buildCoreEmission(sources, options);
}

/**
 * The core exports a react source file renders: every JSX tag whose identifier
 * was imported from `@panux-ui/core/<sub>` (an `as` alias resolves to the
 * imported name). Importing without using the name as a tag renders nothing.
 */
export function renderedCoreExports(text, file = 'source.tsx') {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
  const aliasToCore = new Map();
  // `import * as F from '@panux-ui/core/field'`: the tag is then `<F.FieldControl>`.
  const namespaces = new Set();
  for (const statement of sf.statements) {
    if (
      ts.isImportDeclaration(statement) &&
      ts.isStringLiteralLike(statement.moduleSpecifier) &&
      statement.moduleSpecifier.text.startsWith('@panux-ui/core/')
    ) {
      const bindings = statement.importClause?.namedBindings;
      if (bindings && ts.isNamedImports(bindings)) {
        for (const element of bindings.elements) {
          aliasToCore.set(element.name.text, (element.propertyName ?? element.name).text);
        }
      } else if (bindings && ts.isNamespaceImport(bindings)) {
        namespaces.add(bindings.name.text);
      }
    }
  }
  const coreNameOf = (tag) => {
    if (ts.isIdentifier(tag)) return aliasToCore.get(tag.text);
    if (
      ts.isPropertyAccessExpression(tag) &&
      ts.isIdentifier(tag.expression) &&
      namespaces.has(tag.expression.text)
    )
      return tag.name.text;
    return undefined;
  };
  const rendered = new Set();
  const visit = (node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const name = coreNameOf(node.tagName);
      if (name !== undefined) rendered.add(name);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return rendered;
}

/** The union of `data-*` names a react source file gets from the core exports it renders. */
export function coreAttributesRendered(text, coreEmission, file) {
  const names = new Set();
  for (const exportName of renderedCoreExports(text, file)) {
    for (const attribute of coreEmission.get(exportName) ?? []) names.add(attribute);
  }
  return names;
}
