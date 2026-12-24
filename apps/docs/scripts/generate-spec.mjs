// Generates the machine-readable contract of @panux-ui/react (FD0 plan D9, M1.10):
//   .generated/panux.spec.json         the spec (schema v1, see spec-schema.mjs), minified to one line
//   .generated/panux.spec.schema.json  its JSON Schema (zod's toJSONSchema, permissive)
//   .generated/llms.txt                the llmstxt.org index of the docs
// Served by the docs site only (app/llms.txt, app/panux.spec.json,
// app/panux.spec.schema.json), never shipped in the npm tarball (plan OQ14).
//
// One parse, no drift: it READS `.generated/props-tables.json` (written by
// generate-props-tables.mjs, which runs first in every chain) instead of running
// react-docgen-typescript again. That file also carries each component's
// `@dataAttribute` / `@keyboard` JSDoc tags (docgen exposes them on `doc.tags`;
// grammar in spec-schema.mjs). Other inputs: lib/component-registry.json and the
// MDX frontmatter (name, category, description, status), packages/react
// package.json (version, subpath exports), the BUILT stylesheets
// packages/react/dist/<subpath>.css (the real source of component-tier
// `--panux-*` declarations), the BUILT eslint plugin (packages/eslint-plugin/dist,
// loaded with require, so the docs task depends on the plugin's build: the docs
// package lists @panux-ui/eslint-plugin as a devDependency for exactly that), and
// the component sources (TypeScript compiler API, parse only, nothing executed).
//
// WHICH COMPONENTS: every registry component, plus the explicit EXTRA_COMPONENTS
// below (ThemeProvider and ThemeScript have a props table and a package subpath
// but no registry card; they are included with `category: null` and a docs link
// to the Theming page rather than dropped, because the spec is meant to be the
// whole public surface). A props-table entry that belongs to neither fails the
// run, so a new component cannot be silently left out of the spec.
//
// WHO OWNS A PROPS TABLE: the component whose source directory declares the
// export. `packages/react/src/<Dir>/` (Dir kebab-cased is the package subpath and
// the registry slug) owns every props-table export declared in a file under it,
// so Text can never claim TextArea, nor Checkbox a CheckboxGroup, whatever the
// export names. Each table is claimed by exactly one entry; a second claim fails
// the run naming both owners. EXTRA_COMPONENTS list their parts explicitly (two
// of them share the `theme-provider` directory) and are checked against it.
//
// CSS VARIABLES: a component lists the `--panux-<slug>-*` declarations (the
// component-tier convention) found in its own `dist/<subpath>.css`. A declaration
// in another registry component's namespace is composed CSS (Highlight's
// stylesheet bundles Mark's `--panux-mark-*`) and is ignored for this component;
// where several slugs share a prefix the longest slug owns the name
// (`--panux-text-area-x` is TextArea's, not Text's). Any other `--panux-`
// declaration in a component's CSS fails the run with the name and the file.
// Checked against the real build: every component stylesheet declares only its own
// prefix except highlight.css, which carries `--panux-mark-*` (composed).
//
// ABSOLUTE URLS: llms.txt links and each component's `docsUrl` are absolute on
// SITE_URL (lib/site.mjs); the site-relative `docsPath` is kept beside it. The
// origin is the deployed docs address (Vercel).
//
// CORE EMISSION: a react file emits the `data-*` names of its own JSX PLUS those of
// every `@panux-ui/core` export it renders as a JSX element (lib/core-emission.mjs:
// the export's own declaration unioned, to a fixed point, with the core functions it
// calls), so a styled Field part is held to the attributes of the primitive under it.
// The two-way guard below runs on that union, unchanged.
//
// COMPOSITION: a `@composes <slug>` tag on a component (grammar in spec-schema.mjs)
// says it renders another registry component, so the spec entry INHERITS that
// component's `dataAttributes` and `keyboard` entries (not `cssVariables`, whose
// attribution rule above ignores composed variables, and not `props`) and lists
// the direct slugs under the optional `composes` key. `resolveComposes` applies it
// after every component is built, transitively; an own entry wins, inherited
// entries follow and carry the name of the part whose export has the tag (the root
// part when none is known). Inherited
// entries never enter the two-way data-attribute guard below, which runs on the
// tags written on each component itself: a composing component must still tag
// exactly the attributes its own source emits. A root part with no element of its
// own that composes exactly one component also inherits that component's root
// element, and each composed slug's root export must appear as a JSX tag in the
// composing component's source (a stale tag is a problem naming both).
//
// Fails loudly (non-zero exit, EVERY problem named, repo-relative paths only)
// instead of falling back: dist missing, malformed JSDoc tag, a tag that does not
// match the data attributes the source emits (two-way guard), a duplicate
// attribute or key, a lint rule that names no or an unknown component, a missing
// docs page, an invalid slug, an export subpath that does not exist.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import { coreAttributesRendered, loadCoreEmission } from './lib/core-emission.mjs';
import { parseFrontmatter } from './lib/frontmatter.mjs';
import { SITE_URL, SUBLINE, TAGLINE } from './lib/site.mjs';
import { DOCS_PAGE_PATTERN, isSlug, kebabCase } from './lib/slug.mjs';
import {
  DATA_ATTRIBUTE_NAME,
  buildJsonSchema,
  composesCycles,
  parseComposesLine,
  parseDataAttributeLine,
  parseKeyboardLine,
  splitTagLines,
  validateSpec,
} from './spec-schema.mjs';

export { SUBLINE, TAGLINE };

/**
 * Public components that have a props table but no registry card. Each lists its
 * parts explicitly (export names) and the Theming page as its docs page. ThemeScript
 * is its own entry, not a part of ThemeProvider: there is no `ThemeProvider.ThemeScript`,
 * it is a separate named export of the same subpath.
 *
 * `status` is stated here, not read from the page: the Theming page is a guide, and
 * its frontmatter `status` would also draw a status badge on it (source.config.ts),
 * which a guide page does not carry. A frontmatter status, if one is ever added,
 * is ignored for these entries.
 */
export const EXTRA_COMPONENTS = [
  {
    name: 'ThemeProvider',
    slug: 'theme-provider',
    subpath: 'theme-provider',
    category: null,
    docsPath: '/docs/theming',
    docsPage: 'theming/index.mdx',
    status: 'stable',
    parts: ['ThemeProvider'],
  },
  {
    name: 'ThemeScript',
    slug: 'theme-script',
    subpath: 'theme-provider',
    category: null,
    docsPath: '/docs/theming',
    docsPage: 'theming/index.mdx',
    status: 'stable',
    description:
      'The static inline script ThemeProvider renders first: it sets data-theme from the stored preference before paint, so a reload does not flash the wrong theme.',
    parts: ['ThemeScript'],
  },
];

const SOURCE_FILE = /\.tsx$/;
const NOT_SOURCE = /\.(test|stories|a11y\.test)\.tsx$/;
const LOWER_TAG = /^[a-z][a-z0-9]*$/;

const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

/** Every accepted file under `dir`, in sorted (stable) order. */
function walk(dir, accept, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort(byName)) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, accept, out);
    else if (accept(entry.name)) out.push(full);
  }
  return out;
}

/** `path` relative to the repo root with forward slashes; never an absolute path. */
function repoRelative(repoRoot, path) {
  return relative(repoRoot, path).split(sep).join('/');
}

/**
 * The element a declaration renders with `asChild` off, read from its AST: the
 * `as` default (`as: As = 'section'`), else the `asChild ? Slot : 'tag'`
 * conditional, else the first lowercase JSX tag. A generic argument
 * (`useState<boolean>(`) is not a JSX node, so it can never be read as a tag.
 * Null when the part does not render one fixed tag.
 */
function elementOfNode(root) {
  let viaAs = null;
  let viaSlot = null;
  let viaJsx = null;
  const visit = (node) => {
    if (
      !viaAs &&
      ts.isBindingElement(node) &&
      node.propertyName &&
      ts.isIdentifier(node.propertyName) &&
      node.propertyName.text === 'as' &&
      node.initializer &&
      ts.isStringLiteralLike(node.initializer) &&
      LOWER_TAG.test(node.initializer.text)
    ) {
      viaAs = node.initializer.text;
    } else if (
      !viaSlot &&
      ts.isConditionalExpression(node) &&
      ts.isIdentifier(node.condition) &&
      node.condition.text === 'asChild' &&
      ts.isIdentifier(node.whenTrue) &&
      node.whenTrue.text === 'Slot' &&
      ts.isStringLiteralLike(node.whenFalse) &&
      LOWER_TAG.test(node.whenFalse.text)
    ) {
      viaSlot = node.whenFalse.text;
    } else if (
      !viaJsx &&
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      ts.isIdentifier(node.tagName) &&
      LOWER_TAG.test(node.tagName.text)
    ) {
      viaJsx = node.tagName.text;
    }
    ts.forEachChild(node, visit);
  };
  visit(root);
  return viaAs ?? viaSlot ?? viaJsx;
}

/** Every JSX tag name (`Button`, `Dialog.Root`, `svg`) used inside `root`. */
function jsxTagNames(root, sf) {
  const tags = new Set();
  const visit = (node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      tags.add(node.tagName.getText(sf));
    }
    ts.forEachChild(node, visit);
  };
  visit(root);
  return tags;
}

/** The element a declaration's source text renders with `asChild` off, or null (see `elementOfNode`). */
export function resolveElement(declarationText) {
  const sf = ts.createSourceFile(
    'declaration.tsx',
    declarationText,
    ts.ScriptTarget.ES2022,
    true,
    ts.ScriptKind.TSX,
  );
  return elementOfNode(sf);
}

/**
 * `data-*` attributes a source file emits (JSX attribute names and
 * `setAttribute('data-...')` calls) and its exported functions and consts, each
 * with its declaration text and the element it renders.
 */
export function scanSourceFile(file, text = readFileSync(file, 'utf8')) {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
  const emitted = new Set();
  const exports = new Map();
  const visit = (node) => {
    if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name)) {
      const name = node.name.text;
      if (name.startsWith('data-')) emitted.add(name);
    } else if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'setAttribute'
    ) {
      const [first] = node.arguments;
      if (first && ts.isStringLiteralLike(first) && first.text.startsWith('data-'))
        emitted.add(first.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  const isExported = (node) =>
    ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
  const record = (name, node) =>
    exports.set(name, {
      text: node.getText(sf),
      element: elementOfNode(node),
      tags: jsxTagNames(node, sf),
    });
  for (const statement of sf.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name && isExported(statement)) {
      record(statement.name.text, statement);
    } else if (ts.isVariableStatement(statement) && isExported(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name)) record(declaration.name.text, declaration);
      }
    }
  }
  // `data-panux-*` is the reserved internal namespace: never part of the contract.
  return { emitted: new Set([...emitted].filter((n) => !n.startsWith('data-panux-'))), exports };
}

// ---------------------------------------------------------------------------
// CSS custom properties
// ---------------------------------------------------------------------------

/** Index just past the string literal that opens at `start` (a quote), honouring `\` escapes. */
function skipString(css, start) {
  const quote = css[start];
  let i = start + 1;
  while (i < css.length && css[i] !== quote) i += css[i] === '\\' ? 2 : 1;
  return i + 1;
}

/**
 * Reads a declaration value from `start` (just after the colon) to the `;` or `}`
 * that ends it. A `;` or `}` inside parentheses or a quoted string does not end
 * it (`url("data:image/svg+xml;utf8,...")`); comments are dropped; whitespace
 * outside strings collapses to one space. Returns `[value, indexOfTheTerminator]`.
 */
function readDeclarationValue(css, start) {
  let i = start;
  let depth = 0;
  let value = '';
  let pendingSpace = false;
  const push = (text) => {
    if (pendingSpace && value !== '') value += ' ';
    pendingSpace = false;
    value += text;
  };
  while (i < css.length) {
    const c = css[i];
    if (c === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      i = end === -1 ? css.length : end + 2;
    } else if (c === '"' || c === "'") {
      const end = skipString(css, i);
      push(css.slice(i, end));
      i = end;
    } else if (/\s/.test(c)) {
      pendingSpace = true;
      i += 1;
    } else if (depth === 0 && (c === ';' || c === '}')) {
      break;
    } else {
      if (c === '(') depth += 1;
      else if (c === ')') depth = Math.max(0, depth - 1);
      push(c);
      i += 1;
    }
  }
  return [value, i];
}

/**
 * The spec entry value of one component CSS variable: its chosen default, or a problem naming the component and the
 * variable when none was chosen (only non-default variants declare it). The spec never carries a null default.
 *
 * @param {string} slug
 * @param {string} name
 * @param {string | null} value
 * @param {string} cssFile
 * @returns {{ value: string } | { problem: string }}
 */
export function documentedCssVariable(slug, name, value, cssFile) {
  if (value === null)
    return {
      problem: `${slug}: ${name} has no documented default: only non-default variants of ${cssFile} declare it (declare it in the base rule or in the default variant)`,
    };
  return { value };
}

/**
 * The names of the `@cssVariable` tag lines (`--name description`) that are a public read hook the
 * component writes itself (`--panux-progress-value`, written inline by Root). FINAL RULE: a tag whose
 * description starts with "Read only" (case-insensitive) is a variable a positioning layer writes
 * (Select's `--panux-select-trigger-width` and siblings, "not part of the contract: do not set them"),
 * so it is excluded and a component's machine contract never gains it; every other tag is kept.
 *
 * @param {string[]} lines the `@cssVariable` tag lines
 * @returns {string[]}
 */
export function writableReadHookNames(lines) {
  return lines
    .map((line) => line.trim().split(/\s+/))
    .filter(([, ...description]) => !/^read only\b/i.test(description.join(' ')))
    .map(([name]) => name);
}

/**
 * The tagged `@cssVariable` variables that a stylesheet only READS, never declares (a value the
 * component writes inline or a positioning layer writes, such as `--panux-progress-value`). Each
 * one that the CSS reads as `var(--panux-x, <fallback>)` is returned with that fallback as its
 * documented default; one read with no fallback has no honest default and is left out, so the
 * spec never invents a value. A name the stylesheet declares is not returned (the declaration
 * pass owns it).
 *
 * @param {string} css
 * @param {string[]} taggedNames the names from the component's `@cssVariable` tags
 * @returns {Map<string, string>}
 */
export function readOnlyCssVariables(css, taggedNames) {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const declared = parseCssVariables(stripped);
  const found = new Map();
  for (const name of taggedNames) {
    if (declared.has(name) || found.has(name)) continue;
    const read = new RegExp(`var\\(${name}\\s*,\\s*([^()]*(?:\\([^()]*\\)[^()]*)*)\\)`).exec(
      stripped,
    );
    const fallback = read?.[1]?.trim();
    if (fallback) found.set(name, fallback);
  }
  return found;
}

/**
 * The documented default of each `--panux-*` variable of a component stylesheet, chosen
 * by WHICH rule declares it rather than by file order (a variable first declared in a
 * variant class, such as the accent colour scheme, would otherwise report that variant's
 * value as the default). Per variable, in order: the declaration of a rule that is not a
 * variant class (the recipe's base rule); else the declaration of the default-variant
 * class, found through `defaults` (axis name to default value, from the props' `@default`
 * tags: a class `.panux-<...>-<axis>-<value>-<hash>` is that variant's class); else null
 * when only non-default variants declare it. When no variant class is involved at all
 * (a stylesheet with no axis classes) the first declaration stands, as before.
 *
 * @param {string} css
 * @param {Record<string, string>} [defaults]
 * @returns {Map<string, string | null>}
 */
export function cssVariableDefaults(css, defaults = {}) {
  const axes = Object.keys(defaults).map((axis) => axis.toLowerCase());
  const variantClass = (selector) =>
    axes.length > 0 &&
    new RegExp(`\\.[\\w-]*-(?:${axes.join('|')})-[a-z0-9]+-[a-z0-9]{5,}(?![\\w-])`).test(selector);
  const isDefaultClass = (selector) =>
    Object.entries(defaults).some(([axis, value]) =>
      new RegExp(`-${axis.toLowerCase()}-${String(value).toLowerCase()}-[a-z0-9]{5,}(?![\\w-])`).test(selector),
    );
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const declarations = new Map();
  for (const m of stripped.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = (m[1] ?? '').trim();
    for (const [name, value] of parseCssVariables(m[2] ?? '')) {
      if (!declarations.has(name)) declarations.set(name, []);
      declarations.get(name).push({ selector, value });
    }
  }
  const result = new Map();
  for (const [name, list] of declarations) {
    const base = list.find((d) => !variantClass(d.selector));
    if (base) result.set(name, base.value);
    else result.set(name, list.find((d) => isDefaultClass(d.selector))?.value ?? null);
  }
  return result;
}

/**
 * `--panux-*` custom property DECLARATIONS of a stylesheet: first value per name,
 * in file order. Reads (`var(--panux-x)`), declarations inside comments or quoted
 * strings, other prefixes (`--rule-color__1abc`) and uppercase `--Panux-` are not
 * declarations. A small scanner, not a regex, so a `;` inside `url(...)` or a
 * string does not cut a value short.
 */
export function parseCssVariables(css) {
  const found = new Map();
  let i = 0;
  let depth = 0;
  while (i < css.length) {
    const c = css[i];
    if (c === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      i = end === -1 ? css.length : end + 2;
    } else if (c === '"' || c === "'") {
      i = skipString(css, i);
    } else if (c === '(') {
      depth += 1;
      i += 1;
    } else if (c === ')') {
      depth = Math.max(0, depth - 1);
      i += 1;
    } else if (
      depth === 0 &&
      c === '-' &&
      css.startsWith('--panux-', i) &&
      (i === 0 || /[\s{;]/.test(css[i - 1]))
    ) {
      let end = i + '--panux-'.length;
      while (end < css.length && /[A-Za-z0-9-]/.test(css[end])) end += 1;
      let colon = end;
      while (colon < css.length && /\s/.test(css[colon])) colon += 1;
      if (css[colon] === ':') {
        const name = css.slice(i, end);
        const [value, next] = readDeclarationValue(css, colon + 1);
        if (value !== '' && !found.has(name)) found.set(name, value);
        i = next;
      } else {
        i = end;
      }
    } else {
      i += 1;
    }
  }
  return found;
}

/**
 * Which registry slug a `--panux-<slug>-...` name belongs to: the longest slug
 * that prefixes it, or null. `slugs` are the registry (and extra) slugs.
 */
export function cssVariableOwner(name, slugs) {
  const owners = slugs.filter((slug) => name.startsWith(`--panux-${slug}-`));
  return owners.sort((a, b) => b.length - a.length)[0] ?? null;
}

// ---------------------------------------------------------------------------
// ESLint plugin
// ---------------------------------------------------------------------------

/**
 * The rules of the BUILT eslint plugin (packages/eslint-plugin/dist/index.cjs):
 * `[{ name, components }]` sorted by name, `components` being the rule's
 * `meta.docs.components`. Reading the build, not the source, means a stale or
 * missing build fails here instead of describing rules that are not shipped.
 */
export function loadPluginRules(repoRoot) {
  const file = join(repoRoot, 'packages', 'eslint-plugin', 'dist', 'index.cjs');
  if (!existsSync(file)) {
    throw new Error(
      `generate-spec: ${repoRelative(repoRoot, file)} is missing; build @panux-ui/eslint-plugin first (pnpm build)`,
    );
  }
  const exported = createRequire(import.meta.url)(file);
  const rules = (exported.default ?? exported).rules ?? exported.rules;
  if (!rules || typeof rules !== 'object') {
    throw new Error(
      `generate-spec: ${repoRelative(repoRoot, file)} does not export a rules object`,
    );
  }
  return Object.keys(rules)
    .sort()
    .map((name) => ({ name, components: rules[name]?.meta?.docs?.components }));
}

/**
 * Maps rules to component slugs through each rule's declared `components`. A
 * rule that declares none, or names a slug that is not a known component, is a
 * problem (two-way guard: no rule is left unattributed, none points nowhere).
 */
export function mapLintRules(pluginRules, knownSlugs, problems) {
  const known = new Set(knownSlugs);
  const bySlug = new Map();
  for (const { name, components } of pluginRules) {
    if (!Array.isArray(components) || components.length === 0) {
      problems.push(
        `lint rule panux/${name} declares no meta.docs.components; list the component slugs it covers`,
      );
      continue;
    }
    for (const slug of components) {
      if (!known.has(slug)) {
        problems.push(
          `lint rule panux/${name} covers unknown component "${slug}" in meta.docs.components`,
        );
        continue;
      }
      bySlug.set(slug, [...(bySlug.get(slug) ?? []), `panux/${name}`]);
    }
  }
  return bySlug;
}

// ---------------------------------------------------------------------------
// Spec
// ---------------------------------------------------------------------------

function partNameOf(componentName, exportName) {
  if (exportName === componentName) return 'Root';
  if (!exportName.startsWith(componentName)) return exportName;
  return exportName.slice(componentName.length);
}

function oneLine(text) {
  return String(text).replace(/\s+/g, ' ').trim();
}

/** A description that contains inline Markdown link syntax would become a live link in llms.txt. */
const MARKDOWN_LINK = /\]\(/;

function duplicateValues(values) {
  return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))];
}

/**
 * Applies `@composes` to built component entries (each with its direct `composes`
 * slugs, own `dataAttributes` and `keyboard`): returns new entries whose
 * `dataAttributes` and `keyboard` are the component's own followed by what the
 * components it composes carry (themselves already resolved, so composition is
 * transitive). Collisions keep the earlier entry: own over inherited, then the
 * composed components in slug order. A data attribute collides on its name, a
 * keyboard entry on keys and part. An inherited entry takes the name of the part
 * whose export carries the `@composes` tag (the internal `composesParts` map, slug to
 * part name, which is removed from the output), falling back to the root part: Form
 * composes Button on Form.Submit, so the Button entries describe Submit, not the
 * form. A composing component whose own root part has no
 * fixed element (`element` is null) and that composes exactly one component takes
 * that component's resolved root element, so IconButton and CloseButton report
 * `button`. An unknown slug and a cycle are pushed to `problems` (naming the
 * components involved) and contribute nothing.
 */
export function resolveComposes(components, problems) {
  const bySlug = new Map(components.map((c) => [c.slug, c]));
  const graph = new Map();
  for (const c of components) {
    const known = [];
    for (const slug of c.composes ?? []) {
      if (bySlug.has(slug)) known.push(slug);
      else problems.push(`${c.slug}: @composes ${slug}, which is not a component in the spec`);
    }
    graph.set(c.slug, known);
  }
  for (const cycle of composesCycles(graph)) {
    problems.push(`@composes cycle: ${cycle.join(' -> ')}`);
  }
  const resolved = new Map();
  const active = new Set();
  const resolve = (slug) => {
    if (resolved.has(slug)) return resolved.get(slug);
    const component = bySlug.get(slug);
    // Only reached again through a cycle, which is already a problem: stop there.
    if (active.has(slug)) return { dataAttributes: [], keyboard: [], element: null };
    active.add(slug);
    const rootPart = component.parts[0]?.name ?? 'Root';
    const dataAttributes = [...component.dataAttributes];
    const keyboard = [...component.keyboard];
    const attributeNames = new Set(dataAttributes.map((a) => `${a.name}\0${a.part}`));
    const keySeen = new Set(keyboard.map((k) => `${k.keys}\0${k.part}`));
    const composedSlugs = [...graph.get(slug)].sort();
    let element = component.parts[0]?.element ?? null;
    if (element === null && composedSlugs.length === 1) element = resolve(composedSlugs[0]).element;
    for (const composed of composedSlugs) {
      const inherited = resolve(composed);
      const target = component.composesParts?.[composed] ?? rootPart;
      for (const attribute of inherited.dataAttributes) {
        const key = `${attribute.name}\0${target}`;
        if (attributeNames.has(key)) continue;
        attributeNames.add(key);
        dataAttributes.push({ ...attribute, part: target });
      }
      for (const entry of inherited.keyboard) {
        const key = `${entry.keys}\0${target}`;
        if (keySeen.has(key)) continue;
        keySeen.add(key);
        keyboard.push({ ...entry, part: target });
      }
    }
    active.delete(slug);
    const result = { dataAttributes, keyboard, element };
    resolved.set(slug, result);
    return result;
  };
  return components.map((c) => {
    const { element, ...inherited } = resolve(c.slug);
    const entry = { ...c };
    delete entry.composesParts;
    const [root, ...rest] = c.parts;
    const parts =
      root && root.element === null && element !== null ? [{ ...root, element }, ...rest] : c.parts;
    return { ...entry, ...inherited, parts };
  });
}

/**
 * Builds the spec, llms.txt and JSON Schema. `pluginRules` defaults to the built
 * plugin's rules (`loadPluginRules`). Paths in messages are repo-relative.
 */
export function buildSpec({ docsRoot, repoRoot, extras = EXTRA_COMPONENTS, pluginRules }) {
  const problems = [];
  const rel = (path) => repoRelative(repoRoot, path);
  const reactDir = join(repoRoot, 'packages', 'react');
  const distDir = join(reactDir, 'dist');
  if (!existsSync(join(distDir, 'index.css'))) {
    throw new Error(
      `generate-spec: ${rel(distDir)} has no built CSS (index.css); build @panux-ui/react first (pnpm build)`,
    );
  }
  const propsTablesPath = join(docsRoot, '.generated', 'props-tables.json');
  if (!existsSync(propsTablesPath)) {
    throw new Error(
      'generate-spec: .generated/props-tables.json is missing; run generate-props-tables.mjs first',
    );
  }
  const propsTables = JSON.parse(readFileSync(propsTablesPath, 'utf8'));
  const registry = JSON.parse(
    readFileSync(join(docsRoot, 'lib', 'component-registry.json'), 'utf8'),
  );
  const reactPkg = JSON.parse(readFileSync(join(reactDir, 'package.json'), 'utf8'));
  const contentDir = join(docsRoot, 'content', 'docs');
  const srcDir = join(reactDir, 'src');
  const rules = pluginRules ?? loadPluginRules(repoRoot);

  // Source scan: exports per file (to find each part's declaration and directory)
  // and the emitted data attributes. Directory walk is sorted, so output is stable.
  const coreEmission = loadCoreEmission(join(repoRoot, 'packages', 'core', 'src'));
  const files = walk(srcDir, (n) => SOURCE_FILE.test(n) && !NOT_SOURCE.test(n)).map((file) => {
    const text = readFileSync(file, 'utf8');
    const scanned = scanSourceFile(file, text);
    // A file also emits what the core primitives it RENDERS emit (lib/core-emission.mjs).
    for (const name of coreAttributesRendered(text, coreEmission, file)) scanned.emitted.add(name);
    return { file, ...scanned };
  });
  const declarationOf = new Map();
  const fileOf = new Map();
  for (const entry of files) {
    for (const [name, declaration] of entry.exports) {
      if (Object.hasOwn(propsTables, name) && fileOf.has(name)) {
        problems.push(
          `export ${name} is declared in both ${rel(fileOf.get(name).file)} and ${rel(entry.file)}`,
        );
        continue;
      }
      declarationOf.set(name, declaration);
      fileOf.set(name, entry);
    }
  }
  const dirSlugOf = (exportName) => {
    const entry = fileOf.get(exportName);
    if (!entry) return null;
    const first = relative(srcDir, entry.file).split(sep)[0];
    return kebabCase(first);
  };

  // Tags -> data attributes / keyboard maps per part, parsed strictly.
  const attributesOf = new Map();
  const keyboardOf = new Map();
  const composesOf = new Map();
  for (const [exportName, table] of Object.entries(propsTables)) {
    const tags = table.tags ?? {};
    try {
      attributesOf.set(
        exportName,
        splitTagLines(exportName, 'dataAttribute', tags.dataAttribute).map((line) =>
          parseDataAttributeLine(exportName, line),
        ),
      );
      keyboardOf.set(
        exportName,
        splitTagLines(exportName, 'keyboard', tags.keyboard).map((line) =>
          parseKeyboardLine(exportName, line),
        ),
      );
    } catch (error) {
      problems.push(error.message);
    }
    try {
      composesOf.set(
        exportName,
        splitTagLines(exportName, 'composes', tags.composes).map((line) =>
          parseComposesLine(exportName, line),
        ),
      );
    } catch (error) {
      problems.push(error.message);
    }
    for (const attribute of attributesOf.get(exportName) ?? []) {
      if (!DATA_ATTRIBUTE_NAME.test(attribute.name))
        problems.push(`${exportName}: invalid attribute ${attribute.name}`);
    }
    for (const name of duplicateValues((attributesOf.get(exportName) ?? []).map((a) => a.name)))
      problems.push(`${exportName}: duplicate @dataAttribute ${name}`);
    for (const keys of duplicateValues((keyboardOf.get(exportName) ?? []).map((k) => k.keys)))
      problems.push(`${exportName}: duplicate @keyboard key ${keys}`);
  }

  // Two-way guard: per source file, the emitted data-* set (its own JSX plus the core
  // primitives it renders) equals the tagged set.
  for (const entry of files) {
    const partsHere = Object.keys(propsTables).filter((name) => entry.exports.has(name));
    const tagged = new Set(
      partsHere.flatMap((name) => (attributesOf.get(name) ?? []).map((a) => a.name)),
    );
    const where = rel(entry.file);
    for (const name of entry.emitted) {
      if (!tagged.has(name))
        problems.push(`${where} emits ${name} but no @dataAttribute tag documents it`);
    }
    for (const name of tagged) {
      if (!entry.emitted.has(name))
        problems.push(`${where} has a @dataAttribute tag for ${name} but never emits it`);
    }
  }
  for (const exportName of Object.keys(propsTables)) {
    if (!declarationOf.has(exportName))
      problems.push(`props table ${exportName} has no exported declaration in packages/react/src`);
  }

  // Definitions. Every slug, subpath and docs page path is validated BEFORE it is
  // joined into a path (a "../" value must never reach the filesystem).
  const definitions = [];
  for (const entry of registry) {
    if (!isSlug(entry.slug)) {
      problems.push(`registry entry has an invalid slug ${JSON.stringify(entry.slug)}`);
      continue;
    }
    const name = entry.name.replace(/\s+/g, '');
    const docsPath = `/docs/components/${entry.slug}`;
    definitions.push({
      componentName: name,
      displayName: entry.name,
      slug: entry.slug,
      subpath: entry.slug,
      category: entry.category,
      description: entry.description,
      docsPath,
      mdx: join(contentDir, 'components', `${entry.slug}.mdx`),
      partNames: Object.keys(propsTables).filter((key) => dirSlugOf(key) === entry.slug),
    });
  }
  for (const extra of extras) {
    if (!isSlug(extra.slug) || !isSlug(extra.subpath) || !DOCS_PAGE_PATTERN.test(extra.docsPage)) {
      problems.push(
        `extra component ${JSON.stringify(extra.name)} has an invalid slug, subpath or docs page`,
      );
      continue;
    }
    const mdx = join(contentDir, extra.docsPage);
    definitions.push({
      componentName: extra.name,
      displayName: extra.name,
      slug: extra.slug,
      subpath: extra.subpath,
      category: extra.category,
      description: extra.description,
      docsPath: extra.docsPath,
      mdx,
      status: extra.status,
      partNames: extra.parts,
      explicit: true,
    });
  }

  const allSlugs = definitions.map((d) => d.slug);
  const lintBySlug = mapLintRules(rules, allSlugs, problems);

  const claimedBy = new Map();
  const components = definitions.map((def) => {
    const docsPageExists = existsSync(def.mdx);
    if (!docsPageExists) problems.push(`${def.slug}: docs page ${rel(def.mdx)} does not exist`);
    const frontmatter = docsPageExists ? parseFrontmatter(readFileSync(def.mdx, 'utf8')) : {};
    if (!reactPkg.exports?.[`./${def.subpath}`])
      problems.push(`${def.slug}: @panux-ui/react has no "./${def.subpath}" export`);
    const status = def.status ?? frontmatter.status ?? null;
    const description = def.description ?? frontmatter.description ?? '';
    if (MARKDOWN_LINK.test(description)) {
      problems.push(
        `${def.slug}: the description contains Markdown link syntax (the sequence "]("); write plain text`,
      );
    }
    if (def.partNames.length === 0)
      problems.push(`${def.slug}: no props table matches component ${def.componentName}`);
    const parts = def.partNames.map((exportName) => {
      const table = propsTables[exportName];
      if (!table) {
        problems.push(`${def.slug}: part ${exportName} has no props table`);
        return null;
      }
      if (claimedBy.has(exportName)) {
        problems.push(
          `props table ${exportName} is claimed by both ${claimedBy.get(exportName)} and ${def.slug}`,
        );
      }
      claimedBy.set(exportName, def.slug);
      if (def.explicit && dirSlugOf(exportName) !== def.subpath) {
        problems.push(
          `${def.slug}: part ${exportName} is declared under packages/react/src/ in "${dirSlugOf(exportName)}", not "${def.subpath}"`,
        );
      }
      return {
        name: def.partNames.length === 1 ? 'Root' : partNameOf(def.componentName, exportName),
        exportName,
        element: declarationOf.get(exportName)?.element ?? null,
        props: Object.fromEntries(
          Object.entries(table.props).map(([prop, p]) => [
            prop,
            {
              type: p.type,
              default: p.defaultValue ?? null,
              required: p.required,
              description: p.description ?? null,
            },
          ]),
        ),
        extendsDomProps: table.extendsDomProps,
      };
    });
    const live = parts.filter(Boolean);
    const rootPart = live[0]?.name ?? 'Root';
    const partOf = (exportName) => live.find((p) => p.exportName === exportName)?.name ?? rootPart;

    const cssPath = join(distDir, `${def.subpath}.css`);
    const cssVariables = [];
    if (existsSync(cssPath)) {
      const axisDefaults = {};
      for (const part of live)
        for (const [prop, p] of Object.entries(part.props)) {
          const value = typeof p.default === 'string' ? p.default.replace(/^['"]|['"]$/g, '') : null;
          if (value && /^[a-z0-9]+$/i.test(value) && /^[a-z]+$/i.test(prop)) axisDefaults[prop] ??= value;
        }
      for (const [name, value] of cssVariableDefaults(readFileSync(cssPath, 'utf8'), axisDefaults)) {
        const owner = cssVariableOwner(name, allSlugs);
        if (owner === def.slug) {
          const documented = documentedCssVariable(def.slug, name, value, rel(cssPath));
          if (documented.problem) problems.push(documented.problem);
          else cssVariables.push({ name, part: rootPart, default: documented.value });
        } else if (owner === null) {
          problems.push(
            `${def.slug}: ${rel(cssPath)} declares ${name}, which is in no component's --panux-<slug>-* namespace`,
          );
        }
        // Another registry component's namespace: composed CSS (Highlight bundles Mark's), not ours.
      }
      // Tagged variables the CSS only reads (written inline): listed with the read fallback as the default.
      const tagged = writableReadHookNames(
        def.partNames.flatMap((exportName) =>
          splitTagLines(exportName, 'cssVariable', propsTables[exportName]?.tags?.cssVariable),
        ),
      );
      for (const [name, fallback] of readOnlyCssVariables(readFileSync(cssPath, 'utf8'), tagged)) {
        if (cssVariableOwner(name, allSlugs) === def.slug)
          cssVariables.push({ name, part: rootPart, default: fallback });
      }
    }

    // Direct `@composes` slugs from every part's tags (validated one by one above).
    const composed = def.partNames.flatMap((exportName) => composesOf.get(exportName) ?? []);
    for (const slug of duplicateValues(composed))
      problems.push(`${def.slug}: duplicate @composes ${slug}`);
    if (composed.includes(def.slug)) problems.push(`${def.slug}: @composes itself`);
    const composes = [...new Set(composed)].filter((slug) => slug !== def.slug).sort();
    // The part whose export carries each tag: inherited entries describe that part (internal, see resolveComposes).
    const composesParts = {};
    for (const exportName of def.partNames) {
      for (const slug of composesOf.get(exportName) ?? []) composesParts[slug] ??= partOf(exportName);
    }

    return {
      name: def.displayName,
      slug: def.slug,
      category: def.category,
      subpath: def.subpath,
      status,
      docsUrl: `${SITE_URL}${def.docsPath}`,
      docsPath: def.docsPath,
      description: oneLine(description),
      parts: live,
      dataAttributes: def.partNames.flatMap((exportName) =>
        (attributesOf.get(exportName) ?? []).map((a) => ({
          name: a.name,
          part: partOf(exportName),
          ...(a.values ? { values: a.values } : {}),
          description: a.description,
        })),
      ),
      cssVariables,
      keyboard: def.partNames.flatMap((exportName) =>
        (keyboardOf.get(exportName) ?? []).map((k) => ({
          keys: k.keys,
          part: partOf(exportName),
          action: k.action,
        })),
      ),
      lintRules: lintBySlug.get(def.slug) ?? [],
      ...(composes.length > 0 ? { composes, composesParts } : {}),
    };
  });
  // Every @composes slug must still be rendered: the composed component's root
  // export has to appear as a JSX tag in the composing component's source, or the
  // tag is stale (the component stopped rendering it) and would inherit for nothing.
  for (const component of components) {
    const def = definitions.find((d) => d.slug === component.slug);
    const tags = new Set(
      (def?.partNames ?? []).flatMap((exportName) => [
        ...(declarationOf.get(exportName)?.tags ?? []),
      ]),
    );
    for (const slug of component.composes ?? []) {
      const rootExport = components.find((c) => c.slug === slug)?.parts[0]?.exportName;
      if (rootExport && !tags.has(rootExport)) {
        problems.push(
          `${component.slug}: @composes ${slug}, but no <${rootExport}> element appears in its source (a stale tag)`,
        );
      }
    }
  }
  const resolvedComponents = resolveComposes(components, problems);

  for (const exportName of Object.keys(propsTables)) {
    if (!claimedBy.has(exportName)) {
      problems.push(
        `props table ${exportName} belongs to no registry component or EXTRA_COMPONENTS entry in generate-spec.mjs`,
      );
    }
  }
  if (problems.length > 0) {
    throw new Error(
      `generate-spec: ${problems.length} problem(s):\n  - ${problems.join('\n  - ')}`,
    );
  }

  const spec = validateSpec(
    {
      specVersion: 1,
      package: '@panux-ui/react',
      version: reactPkg.version,
      generatedFrom: 'docs build',
      components: resolvedComponents,
    },
    { categories: registry.map((entry) => entry.category) },
  );
  return { spec, llms: buildLlmsTxt(spec, { validationEntry: hasValidationEntry(repoRoot) }), jsonSchema: buildJsonSchema() };
}

// ---------------------------------------------------------------------------
// llms.txt
// ---------------------------------------------------------------------------

/** Escapes the characters that would end or nest a Markdown link's text: `[ ] ( )` and the backtick. */
export function escapeLinkText(text) {
  return text.replace(/[[\]()`\\]/g, '\\$&');
}

function lintLines(spec) {
  const owners = spec.components.filter((c) => c.lintRules.length > 0);
  return owners.map((c) => {
    const rules = c.lintRules.map((rule) => '`' + rule + '`').join(', ');
    return `- \`@panux-ui/eslint-plugin\` (alpha release on npm) provides ${rules} for ${oneLine(c.name)}.`;
  });
}

/**
 * The llms.txt convention line stated exactly when the react `Validation` entry exists
 * (see `hasValidationEntry`); verify-spec.mjs requires and forbids it by the same rule.
 */
export const VALIDATION_ADAPTER_CONVENTION =
  "A Field `validate` function can be made with `schemaValidator` from `@panux-ui/react/validation` (a server-safe entry); it should work with any Standard Schema v1 library (tested with zod, valibot and yup).";

/** Whether the react package has the `Validation` entry (a build-time file check, no network). */
export function hasValidationEntry(repoRoot) {
  return existsSync(join(repoRoot, 'packages', 'react', 'src', 'Validation', 'Validation.tsx'));
}

/** The llmstxt.org document: H1, blockquote summary, then H2 sections of link lists. */
export function buildLlmsTxt(spec, { validationEntry = false } = {}) {
  const line = (c) => {
    if (MARKDOWN_LINK.test(c.description)) {
      throw new Error(`llms.txt: the description of ${c.slug} contains a Markdown link`);
    }
    return `- [${escapeLinkText(oneLine(c.name))}](${c.docsUrl}): ${oneLine(c.description)} (import: ${spec.package}/${c.subpath})`;
  };
  const lines = ['# Panux UI', '', `> ${TAGLINE} ${SUBLINE}`, ''];
  lines.push(
    `Panux UI is a React 19 component library (${spec.package}). Every documented component below has a docs page and an entry in the machine-readable spec. Links are absolute URLs on ${SITE_URL}.`,
    '',
    '## Components',
    '',
  );
  const categories = [...new Set(spec.components.filter((c) => c.category).map((c) => c.category))];
  for (const category of categories) {
    lines.push(
      `### ${oneLine(category)}`,
      '',
      ...spec.components.filter((c) => c.category === category).map(line),
      '',
    );
  }
  const foundations = spec.components.filter((c) => !c.category);
  if (foundations.length > 0) lines.push('### Foundations', '', ...foundations.map(line), '');
  lines.push(
    '## Machine-readable',
    '',
    `- [panux.spec.json](${SITE_URL}/panux.spec.json): every component with its parts, props, data attributes, CSS variables, keyboard map and lint rules, generated from the source and the built CSS`,
    `- [panux.spec.schema.json](${SITE_URL}/panux.spec.schema.json): the JSON Schema of panux.spec.json; unknown keys are allowed, so ignore a key you do not know`,
    '',
    '## Conventions',
    '',
    '- A component with sub-parts is a compound: `Blockquote.Root`, `Blockquote.Content` and `Blockquote.Caption`, each also exported flat (for example `BlockquoteRoot`). The entries under Foundations are standalone exports of one subpath (`ThemeProvider` and `ThemeScript` from `theme-provider`), not compound parts.',
    '- Most components accept `asChild` to render onto their single child, forward their `ref`, and spread remaining props onto the element; the props in the spec show whether `asChild` is accepted.',
    '- Styling reads design tokens: CSS custom properties named `--panux-*` on a `.panux-ui-theme` root, which `ThemeProvider` renders. The mode is the `data-theme` attribute (`light`, `dark` or `contrast`).',
    '- `colorScheme` picks a semantic color role (for example `neutral`, `accent`, `danger`) that resolves to a token, so it follows the active theme.',
    '- Component state that needs a styling hook is exposed as a `data-*` attribute (listed per component under dataAttributes in the spec), not as a class name.',
    ...(spec.components.some((c) => c.composes)
      ? [
          "- A component that renders another one (listed under `composes` in the spec) also lists that component's data attributes and keyboard entries, as they apply to the part that renders it.",
        ]
      : []),
    ...(spec.components.some((c) => c.slug === 'field')
      ? [
          "- Validation state is `data-invalid` / `data-validating` (plus `aria-invalid` on controls), owned by Field for its control; a Fieldset's `data-invalid` is a group flag.",
        ]
      : []),
    ...(validationEntry ? [`- ${VALIDATION_ADAPTER_CONVENTION}`] : []),
    '- Import a component from its subpath (for example `@panux-ui/react/text`) and load `@panux-ui/react/styles.css` once.',
    ...lintLines(spec),
    '',
  );
  return lines.join('\n');
}

export function writeSpecFiles(docsRoot, { spec, llms, jsonSchema }) {
  const outDir = join(docsRoot, '.generated');
  mkdirSync(outDir, { recursive: true });
  // The spec is written MINIFIED (one line plus the trailing newline; FB-0, OQ-FB-18): it is a machine
  // contract, served as-is, and the pretty form cost 41 percent more raw bytes. The schema file stays pretty.
  writeFileSync(join(outDir, 'panux.spec.json'), `${JSON.stringify(spec)}\n`);
  writeFileSync(join(outDir, 'panux.spec.schema.json'), `${JSON.stringify(jsonSchema, null, 2)}\n`);
  writeFileSync(join(outDir, 'llms.txt'), llms);
}

const here = dirname(fileURLToPath(import.meta.url));
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const docsRoot = resolve(here, '..');
  const repoRoot = resolve(docsRoot, '..', '..');
  try {
    const result = buildSpec({ docsRoot, repoRoot });
    writeSpecFiles(docsRoot, result);
    const count = result.spec.components.length;
    // eslint-disable-next-line no-console
    console.log(
      `[spec] generated panux.spec.json (${count} components), panux.spec.schema.json and llms.txt`,
    );
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
