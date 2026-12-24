// Auto-generates props tables from TypeScript source — CLAUDE.md's hard
// rule "Props tables in docs are auto-generated from TypeScript — never
// hand-written" means this script's output is the *only* source for the
// <PropsTable> component; never hand-edit apps/docs/.generated/props-tables.json.
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { withCustomConfig } from 'react-docgen-typescript';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '../../..');
const reactPkgDir = resolve(repoRoot, 'packages/react');
const tsconfigPath = resolve(reactPkgDir, 'tsconfig.json');
const srcDir = resolve(reactPkgDir, 'src');

// Directories under packages/react/src/ that are published subpaths but not
// components, so they have no props table: `Validation` (SV-1) is a server-safe
// re-export of the schema-validation functions, not a rendered component, and
// `styles` holds shared style helpers and private glyph elements (F2-3's
// `toggleGlyphs.tsx` exports a const object whose keys docgen read as components).
const NON_COMPONENT_DIRS = new Set(['Validation', 'styles']);

function findComponentFiles(dir) {
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (dir === srcDir && NON_COMPONENT_DIRS.has(entry.name)) continue;
      results.push(...findComponentFiles(full));
    } else if (
      entry.name.endsWith('.tsx') &&
      !entry.name.endsWith('.test.tsx') &&
      !entry.name.endsWith('.stories.tsx')
    ) {
      results.push(full);
    }
  }
  return results;
}

// Filters out props whose declaration lives in node_modules (i.e. inherited
// straight from React's HTMLAttributes/AriaAttributes — 280+ entries for
// even a trivial component). Architecture.md wants inherited HTML props
// *acknowledged*, not literally enumerated one-by-one in a table that would
// be near-identical for every component; each generated entry instead notes
// "extends all standard <element> props" — see `hasInheritedDomProps` below.
const componentsWithDomProps = new Set();
const parser = withCustomConfig(tsconfigPath, {
  savePropValueAsString: true,
  shouldExtractLiteralValuesFromEnum: true,
  shouldRemoveUndefinedFromOptional: true,
  shouldIncludePropTagMap: true,
  propFilter: (prop, component) => {
    const inherited = prop.parent?.fileName.includes('node_modules');
    // A component that inherits anything from @types/react (its DOM attribute
    // interfaces) spreads DOM props; one that declares only its own props, such
    // as ThemeScript, does not, and its table must not claim it does.
    if (inherited && /[\\/]@types[\\/]react[\\/]/.test(prop.parent.fileName)) {
      componentsWithDomProps.add(component.name);
    }
    return !inherited;
  },
});

const sourceFiles = findComponentFiles(srcDir);
const table = {};
// The table is keyed by each component's `displayName` (its function name), so
// two components with the same name would silently overwrite one another's
// props table. A compound component therefore exports each part as its own
// named component (`BlockquoteRoot`, `BlockquoteContent`, ...) rather than
// reusing one name. Collisions are collected here and fail the run below.
const sourceByName = new Map();
const duplicateNames = [];

// `react-docgen-typescript` collapses any union type to the bare literal
// name "enum" on `prop.type.name`, putting the actual expanded union (e.g.
// `"xs" | "sm" | "md"`) on `prop.type.value` instead — an array of
// `{ value: string }` entries. Rendering `type.name` verbatim (the previous
// behavior) showed the literal word "enum" in every variant prop's Props
// table type cell, violating docs-page-pattern.md §3.6 ("full union expanded
// in the type cell"). This is general, not Text-specific — it fixes every
// existing enum-typed prop across every already-documented component too
// (e.g. Container's `size`).
function resolveTypeString(type) {
  if (type.name === 'enum' && Array.isArray(type.value)) {
    return type.value.map((entry) => entry.value).join(' | ');
  }
  return type.name;
}

// Component-level JSDoc block tags that feed the machine-readable spec
// (`generate-spec.mjs`; grammar in `spec-schema.mjs`): `@dataAttribute`,
// `@keyboard`, `@cssVariable` (read only to find a documented variable that the built
// CSS reads but never declares, see `readOnlyCssVariables` in generate-spec.mjs) and
// `@composes <slug>` (the component renders another registry
// component and inherits its data attributes and keyboard entries).
// react-docgen-typescript
// exposes them on `doc.tags` (confirmed by spike, FD0 M1.10) with repeated tags
// of one name joined by a newline, so each tag must be a single line. They are
// carried through verbatim in props-tables.json so the spec reads the one parse
// and cannot drift from the props tables. They are not part of `description`.
const SPEC_TAG_NAMES = ['dataAttribute', 'keyboard', 'composes', 'cssVariable'];

const driftedDefaults = [];

const stripQuotes = (text) => text.trim().replace(/^(['"`])(.*)\1$/s, '$2');

// A bare initializer value is rendered quoted when it is a string.
// react-docgen-typescript hands back a string-literal initializer without its
// quotes (`as = 'div'` -> `div`), so a numeric, boolean, null or undefined
// value, or an expression (`4 / 3`), is told apart from a string by its shape.
function quoteInitializer(value) {
  if (
    /^(-?\d+(\.\d+)?|true|false|null|undefined)$/.test(value) ||
    /[\s()[\]{}<>=+*/.,:?!&|]/.test(value)
  ) {
    return value;
  }
  return `'${value}'`;
}

/**
 * Default-value rule (R6 F5): the JSDoc `@default` tag wins, shown as written;
 * with no tag the destructuring initializer is used, string values quoted. When
 * both exist and disagree (quotes stripped) the entry is recorded in
 * `driftedDefaults` and the run fails, so a JSDoc default cannot drift from the
 * real one. react-docgen-typescript returns the initializer when one exists and
 * the tag itself otherwise, so with no initializer the comparison trivially
 * agrees. Initializer-only quoting is shape-based (the parser strips the quotes):
 * a string containing whitespace or punctuation, such as 'Close dialog' or
 * 'v1.0', stays unquoted, so give such a prop a JSDoc @default tag, which wins.
 */
function resolveDefault(componentName, propName, prop) {
  const tag = typeof prop.tags?.default === 'string' ? prop.tags.default.trim() : null;
  const initializer = prop.defaultValue?.value;
  const initializerText =
    initializer === undefined || initializer === null ? null : String(initializer);
  if (tag) {
    if (initializerText !== null && stripQuotes(initializerText) !== stripQuotes(tag)) {
      driftedDefaults.push(
        `${componentName}.${propName}: @default ${tag} but the initializer is ${initializerText}`,
      );
    }
    return tag;
  }
  return initializerText === null ? null : quoteInitializer(initializerText);
}

for (const file of sourceFiles) {
  const docs = parser.parse(file);
  for (const doc of docs) {
    const props = Object.fromEntries(
      Object.entries(doc.props).map(([name, prop]) => [
        name,
        {
          type: resolveTypeString(prop.type),
          required: prop.required,
          defaultValue: resolveDefault(doc.displayName, name, prop),
          description: prop.description || null,
        },
      ]),
    );
    if (sourceByName.has(doc.displayName)) {
      duplicateNames.push(
        `"${doc.displayName}" is produced by both ${sourceByName.get(doc.displayName)} and ${file}`,
      );
    }
    sourceByName.set(doc.displayName, file);
    table[doc.displayName] = {
      props,
      description: doc.description || null,
      tags: Object.fromEntries(
        SPEC_TAG_NAMES.filter((tag) => typeof doc.tags?.[tag] === 'string').map((tag) => [
          tag,
          doc.tags[tag],
        ]),
      ),
      // Derived per component (see `propFilter` above): true when any prop it
      // exposes is inherited from @types/react's DOM attribute interfaces. The
      // props table renders it as a single footer note instead of enumerating
      // React's ~280 HTMLAttributes/AriaAttributes per component.
      extendsDomProps: componentsWithDomProps.has(doc.displayName),
    };
  }
}

if (duplicateNames.length > 0) {
  const lines = duplicateNames.map((d) => `  - ${d}`).join('\n');
  console.error(
    `[props-tables] ${duplicateNames.length} duplicate component name(s); each would overwrite the other's props table:\n\n${lines}\n\n` +
      'Give each compound part its own named export (for example BlockquoteRoot), never the same function name twice.',
  );
  process.exit(1);
}

if (driftedDefaults.length > 0) {
  const lines = driftedDefaults.map((d) => `  - ${d}`).join('\n');
  console.error(
    `[props-tables] ${driftedDefaults.length} prop(s) whose JSDoc @default disagrees with the initializer:\n\n${lines}\n\n` +
      'Fix the JSDoc @default tag (the initializer is the real behaviour).',
  );
  process.exit(1);
}

const outDir = resolve(__dirname, '../.generated');
mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, 'props-tables.json'), JSON.stringify(table, null, 2));

// eslint-disable-next-line no-console
console.log(
  `[props-tables] generated ${Object.keys(table).length} component(s): ${Object.keys(table).join(', ')}`,
);
