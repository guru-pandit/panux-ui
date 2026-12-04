// Generates the data the derived reference pages and the search boost read (EX-1a):
//   .generated/reference-data.json   data attributes, CSS variables and keyboard maps by
//                                    component, the token table (light, dark, contrast),
//                                    lint rules with their docs, size budgets, client
//                                    entries and the contrast ratios
//   .generated/search-aliases.json   compact export-name key to page URL, read by
//                                    lib/search-boost.ts (about 50 entries, under 1 KB gzip)
//
// Nothing here is typed by hand: every number comes from a build artefact or a repo
// file that already exists. The inputs, all read-only:
//   .generated/panux.spec.json                     the spec (generate-spec.mjs runs first in every chain)
//   packages/tokens/dist/index.css + index.cjs     the BUILT token sheet (values per theme) and the built
//                                                  contract (the TypeScript path of each variable)
//   packages/eslint-plugin/dist/index.cjs          the BUILT plugin: rule meta and messages
//   packages/eslint-plugin/docs/rules/<rule>.md    each rule's documentation, verbatim
//   packages/react/size-budgets.json               the size budgets (budgets, never measured sizes)
//   packages/react/dist/*.js                       the client entries: a file whose first line is
//                                                  the "use client" directive
//   lib/contrast-pairs.json                        the docs-owned list of pairings to measure
//
// Reading builds (not sources) means a stale or missing build fails here, loudly,
// instead of describing what is not shipped; the docs task depends on `^build`.
// Every problem is collected and reported together (repo-relative paths only), and the
// run exits non-zero without writing anything.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCHEMA_VERSION = 1;
const THEMES = ['light', 'dark', 'contrast'];
/** The only two contrast thresholds a pair may carry (WCAG 2.2 AA text, and AA non-text and large text). */
const ALLOWED_THRESHOLDS = [4.5, 3];

function repoRelative(repoRoot, file) {
  return relative(repoRoot, file).split(sep).join('/');
}

// ---------------------------------------------------------------------------
// CSS parsing (just enough for the vanilla-extract output of @panux-ui/tokens)
// ---------------------------------------------------------------------------

/**
 * Parses CSS into a tree: `{ prelude, items }` for a rule or at-rule block and
 * `{ decl }` for a declaration. Comments are dropped first. Values may span
 * lines (font stacks); they are whitespace-collapsed by the caller. No `url()`
 * or string value in the token sheet contains `;`, `{` or `}`.
 */
export function parseCssTree(css) {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let i = 0;
  function parseList() {
    const out = [];
    while (i < src.length) {
      const start = i;
      while (i < src.length && src[i] !== '{' && src[i] !== '}' && src[i] !== ';') i += 1;
      const text = src.slice(start, i).trim();
      if (i >= src.length) {
        if (text) out.push({ decl: text });
        break;
      }
      const ch = src[i];
      i += 1;
      if (ch === '}') {
        if (text) out.push({ decl: text });
        return out;
      }
      if (ch === ';') {
        if (text) out.push({ decl: text });
        continue;
      }
      out.push({ prelude: text.replace(/\s+/g, ' '), items: parseList() });
    }
    return out;
  }
  return parseList();
}

/** The `--name: value` declarations of a block's own items, value whitespace-collapsed, in order. */
function customProperties(items) {
  const out = [];
  for (const item of items) {
    if (!item.decl) continue;
    const colon = item.decl.indexOf(':');
    if (colon === -1) continue;
    const name = item.decl.slice(0, colon).trim();
    if (!name.startsWith('--panux-')) continue;
    out.push({ name, value: item.decl.slice(colon + 1).trim().replace(/\s+/g, ' ') });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Tokens
// ---------------------------------------------------------------------------

/** `{ '--panux-bg-canvas': 'colorVars.bg.canvas' }` from a built contract object (leaf values are `var(--name)`). */
export function contractPaths(contract, root) {
  const out = new Map();
  const walk = (node, path) => {
    for (const [key, value] of Object.entries(node)) {
      if (typeof value === 'string') {
        const match = /^var\((--panux-[a-z0-9-]+)\)$/.exec(value);
        if (match) out.set(match[1], `${root}.${[...path, key].join('.')}`);
      } else if (value && typeof value === 'object') {
        walk(value, [...path, key]);
      }
    }
  };
  walk(contract, []);
  return out;
}

/** The first TypeScript path segment after the root: `colorVars.fg.onAccent` is group `fg`. */
function groupOf(path) {
  return path.split('.')[1];
}

/**
 * Reads the built token sheet into three lists: `colors` (one entry per semantic
 * variable with its value in light, dark and contrast), `static` (the
 * mode-independent variables, with the `@media` overrides that change them) and
 * `density` (the `--panux-density` factor per `data-density` value). `paths`
 * maps each variable to its TypeScript path in the built contract; a variable
 * with no path is a problem (the sheet and the contract must agree).
 */
export function parseTokenSheet(css, paths, problems) {
  const tree = parseCssTree(css);
  const byTheme = { light: new Map(), dark: new Map(), contrast: new Map() };
  const staticValues = new Map();
  const overrides = new Map();
  const density = [];

  for (const rule of tree) {
    if (!rule.prelude) continue;
    const prelude = rule.prelude;
    const theme = THEMES.find((name) => prelude.includes(`[data-theme=${name}]`));
    if (theme) {
      for (const { name, value } of customProperties(rule.items)) byTheme[theme].set(name, value);
      continue;
    }
    if (prelude === '.panux-ui-theme') {
      for (const { name, value } of customProperties(rule.items)) staticValues.set(name, value);
      continue;
    }
    const mode = /\[data-density=([a-z]+)\]/.exec(prelude)?.[1];
    if (mode) {
      const factor = customProperties(rule.items).find((p) => p.name === '--panux-density');
      if (factor) density.push({ mode, value: factor.value });
      continue;
    }
    if (prelude.startsWith('@media')) {
      const when = prelude.replace(/^@media\s*/, '');
      for (const inner of rule.items) {
        if (inner.prelude !== '.panux-ui-theme') continue;
        for (const { name, value } of customProperties(inner.items)) {
          overrides.set(name, [...(overrides.get(name) ?? []), { when, value }]);
        }
      }
    }
  }

  const names = [...byTheme.light.keys()];
  for (const theme of THEMES) {
    const have = new Set(byTheme[theme].keys());
    for (const name of names) if (!have.has(name)) problems.push(`token ${name} is missing from the ${theme} theme in packages/tokens/dist/index.css`);
    for (const name of have) if (!byTheme.light.has(name)) problems.push(`token ${name} exists in the ${theme} theme but not in light`);
  }
  if (names.length === 0) problems.push('packages/tokens/dist/index.css holds no semantic color variables (light theme block not found)');

  const pathOf = (name) => {
    const path = paths.get(name);
    if (!path) problems.push(`token ${name} has no path in the built @panux-ui/tokens contract`);
    return path ?? null;
  };

  const colors = names.map((name) => {
    const path = pathOf(name);
    return {
      name,
      path,
      group: path ? groupOf(path) : null,
      values: { light: byTheme.light.get(name), dark: byTheme.dark.get(name), contrast: byTheme.contrast.get(name) },
    };
  });
  const statics = [...staticValues].map(([name, value]) => {
    const path = pathOf(name);
    const entry = { name, path, group: path ? groupOf(path) : null, value };
    if (overrides.has(name)) entry.overrides = overrides.get(name);
    return entry;
  });
  if (statics.length === 0) problems.push('packages/tokens/dist/index.css holds no static variables (.panux-ui-theme block not found)');
  for (const name of overrides.keys()) {
    if (!staticValues.has(name)) problems.push(`an @media override sets ${name}, which no .panux-ui-theme block declares`);
  }
  return { colors, static: statics, density };
}

// ---------------------------------------------------------------------------
// Contrast
// ---------------------------------------------------------------------------

function srgbToLinear(channel) {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG 2.x relative luminance of a `#rrggbb` (or `#rgb`) colour; null when the value is not a hex colour. */
export function relativeLuminance(hex) {
  let n = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim())?.[1];
  if (!n) return null;
  if (n.length === 3) n = [...n].map((c) => c + c).join('');
  const r = parseInt(n.slice(0, 2), 16);
  const g = parseInt(n.slice(2, 4), 16);
  const b = parseInt(n.slice(4, 6), 16);
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

/** WCAG contrast ratio of two hex colours, or null when either is not a hex colour. */
export function contrastRatio(a, b) {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  if (la === null || lb === null) return null;
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Truncates (never rounds up) to two decimals, so a 4.499 can never be shown as a passing 4.50. */
function floor2(value) {
  return Math.floor(value * 100 + 1e-9) / 100;
}

/**
 * Measures every pairing of lib/contrast-pairs.json in every theme. A pair names
 * its two colours by TypeScript path under `colorVars` (for example `fg.default`);
 * `threshold` is 4.5 or 3; the optional `themes` limits a pair to some themes.
 * A ratio under its threshold, an unknown path, a non-hex value or a duplicate id
 * is a problem: the page must never publish a failing pair as a passing one.
 */
export function computeContrast(pairsFile, colors, problems) {
  const byPath = new Map(colors.filter((c) => c.path).map((c) => [c.path.replace(/^colorVars\./, ''), c]));
  const rows = [];
  const seen = new Set();
  for (const pair of pairsFile.pairs ?? []) {
    const id = pair.id;
    if (typeof id !== 'string' || id === '') {
      problems.push('a contrast pair has no id');
      continue;
    }
    if (seen.has(id)) problems.push(`contrast pair id ${id} is listed twice`);
    seen.add(id);
    if (!ALLOWED_THRESHOLDS.includes(pair.threshold)) {
      problems.push(`contrast pair ${id}: threshold must be one of ${ALLOWED_THRESHOLDS.join(', ')}, got ${JSON.stringify(pair.threshold)}`);
      continue;
    }
    const fg = byPath.get(pair.foreground);
    const bg = byPath.get(pair.background);
    if (!fg) problems.push(`contrast pair ${id}: foreground ${JSON.stringify(pair.foreground)} is not a colorVars path`);
    if (!bg) problems.push(`contrast pair ${id}: background ${JSON.stringify(pair.background)} is not a colorVars path`);
    if (!fg || !bg) continue;
    const themes = pair.themes ?? THEMES;
    const ratios = {};
    for (const theme of themes) {
      if (!THEMES.includes(theme)) {
        problems.push(`contrast pair ${id}: unknown theme ${JSON.stringify(theme)}`);
        continue;
      }
      const ratio = contrastRatio(fg.values[theme], bg.values[theme]);
      if (ratio === null) {
        problems.push(`contrast pair ${id}: ${theme} values ${fg.values[theme]} on ${bg.values[theme]} are not hex colours`);
        continue;
      }
      const shown = floor2(ratio);
      if (shown < pair.threshold) {
        problems.push(`contrast pair ${id}: ${theme} ratio ${shown} is under its threshold ${pair.threshold} (${fg.values[theme]} on ${bg.values[theme]})`);
      }
      ratios[theme] = { ratio: shown, foreground: fg.values[theme], background: bg.values[theme], passes: shown >= pair.threshold };
    }
    rows.push({
      id,
      label: pair.label,
      foreground: { path: pair.foreground, name: fg.name },
      background: { path: pair.background, name: bg.name },
      threshold: pair.threshold,
      themes: ratios,
    });
  }
  if (rows.length === 0) problems.push('lib/contrast-pairs.json lists no pairs');
  return rows;
}

// ---------------------------------------------------------------------------
// Lint rules, size budgets, client entries
// ---------------------------------------------------------------------------

/** The BUILT plugin's rules with their meta, messages and the verbatim docs file; both directions are checked. */
export function loadLintRules(repoRoot, problems) {
  const file = join(repoRoot, 'packages', 'eslint-plugin', 'dist', 'index.cjs');
  if (!existsSync(file)) {
    problems.push(`${repoRelative(repoRoot, file)} is missing; build @panux-ui/eslint-plugin first (pnpm build)`);
    return [];
  }
  const exported = createRequire(import.meta.url)(file);
  const plugin = exported.default ?? exported;
  const rules = plugin.rules;
  if (!rules || typeof rules !== 'object') {
    problems.push(`${repoRelative(repoRoot, file)} does not export a rules object`);
    return [];
  }
  const recommended = plugin.configs?.recommended?.rules ?? {};
  const docsDir = join(repoRoot, 'packages', 'eslint-plugin', 'docs', 'rules');
  const docFiles = existsSync(docsDir) ? readdirSync(docsDir).filter((f) => f.endsWith('.md')) : [];
  for (const docFile of docFiles) {
    const name = docFile.replace(/\.md$/, '');
    if (!(name in rules)) problems.push(`packages/eslint-plugin/docs/rules/${docFile} documents a rule the built plugin does not export`);
  }
  return Object.keys(rules)
    .sort()
    .map((name) => {
      const meta = rules[name].meta ?? {};
      const docPath = join(docsDir, `${name}.md`);
      let markdown = null;
      if (existsSync(docPath)) markdown = readFileSync(docPath, 'utf8').replace(/\r\n/g, '\n');
      else problems.push(`lint rule panux/${name} has no docs file at packages/eslint-plugin/docs/rules/${name}.md`);
      if (typeof meta.docs?.description !== 'string' || meta.docs.description === '') {
        problems.push(`lint rule panux/${name} has no meta.docs.description`);
      }
      return {
        id: `panux/${name}`,
        name,
        description: meta.docs?.description ?? '',
        components: meta.docs?.components ?? [],
        type: meta.type ?? null,
        messageIds: Object.keys(meta.messages ?? {}),
        recommended: recommended[`panux/${name}`] ?? null,
        markdown,
      };
    });
}

/** `packages/react/size-budgets.json` grouped by entry: `{ name, js, cjs, css }` in bytes (budgets, not sizes). */
export function loadSizeBudgets(repoRoot, problems) {
  const file = join(repoRoot, 'packages', 'react', 'size-budgets.json');
  if (!existsSync(file)) {
    problems.push(`${repoRelative(repoRoot, file)} is missing`);
    return [];
  }
  const raw = JSON.parse(readFileSync(file, 'utf8'));
  const entries = new Map();
  for (const [key, bytes] of Object.entries(raw)) {
    const match = /^dist\/([a-z0-9-]+)\.(js|cjs|css)$/.exec(key);
    if (!match) {
      problems.push(`size-budgets.json key ${JSON.stringify(key)} is not dist/<entry>.(js|cjs|css)`);
      continue;
    }
    if (!Number.isInteger(bytes) || bytes <= 0) {
      problems.push(`size-budgets.json ${key}: ${JSON.stringify(bytes)} is not a positive integer`);
      continue;
    }
    const entry = entries.get(match[1]) ?? { name: match[1], js: null, cjs: null, css: null };
    entry[match[2]] = bytes;
    entries.set(match[1], entry);
  }
  return [...entries.values()].sort((a, b) => (a.name === 'index' ? -1 : b.name === 'index' ? 1 : a.name.localeCompare(b.name)));
}

/** Entry names under `packages/react/dist/*.js` whose first line is the `"use client"` directive. */
export function loadClientEntries(repoRoot, problems) {
  const dir = join(repoRoot, 'packages', 'react', 'dist');
  if (!existsSync(dir)) {
    problems.push(`${repoRelative(repoRoot, dir)} is missing; build @panux-ui/react first (pnpm build)`);
    return [];
  }
  const out = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.js')).sort()) {
    const first = readFileSync(join(dir, file), 'utf8').split('\n', 1)[0].trim();
    if (/^(["'])use client\1;?$/.test(first)) out.push(file.replace(/\.js$/, ''));
  }
  return out;
}

// ---------------------------------------------------------------------------
// Spec-derived reference lists and search aliases
// ---------------------------------------------------------------------------

/** `Form.Submit`, `FormSubmit` and `form submit` all compact to `formsubmit` (same rule as lib/search-boost.ts). */
export function compactKey(text) {
  return text
    .replace(/<\/?mark>/g, '')
    .toLowerCase()
    .replace(/[.\s_-]+/g, '');
}

/** `aspect-ratio` to `AspectRatio`. */
function pascal(slug) {
  return slug
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

/**
 * The search aliases: for every component of the spec, its name, every part's
 * export name and, for a multi-part component, each `Base.Part` spelling, all as
 * compact keys mapped to the component's docs path. Two different pages claiming
 * one key is a problem (the boost could not know which to put first).
 */
export function buildAliases(spec, problems) {
  const out = new Map();
  const claim = (text, url, who) => {
    const key = compactKey(text);
    if (key === '') return;
    const existing = out.get(key);
    if (existing) {
      if (existing.url !== url) {
        problems.push(`search alias "${key}" is claimed by ${existing.who} (${existing.url}) and ${who} (${url})`);
      }
      return;
    }
    out.set(key, { url, who });
  };
  for (const component of spec.components) {
    const url = component.docsPath;
    claim(component.name, url, component.slug);
    for (const part of component.parts) {
      claim(part.exportName, url, `${component.slug}/${part.exportName}`);
      if (component.parts.length > 1) claim(`${pascal(component.slug)}.${part.name}`, url, `${component.slug}/${part.name}`);
    }
  }
  return Object.fromEntries([...out].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([key, { url }]) => [key, url]));
}

/**
 * Per-component reference data for the three spec-derived reference pages, plus
 * the registry-ordered category lists that have any data for each page (a page's
 * `##` headings are exactly those lists). Components without a registry category
 * (ThemeProvider, ThemeScript) are filed under the group `Theming` (their docs live
 * on the Theming pages), listed after the registry categories, so every attribute of
 * the spec appears on a page and the counts the pages state are the rows they show.
 */
export const UNCATEGORISED_GROUP = 'Theming';

/**
 * The values of an attribute whose spec entry has no `values` list but whose
 * description names them: "Always present: stacked, floating, inline or inside, the
 * resolved label placement." (Field's `data-label-placement`). Only that sentence
 * shape counts (an always-present attribute followed by a comma list closed by "or"),
 * so ordinary prose never becomes a value list. The spec itself is not changed.
 */
export function valuesFromDescription(description) {
  const match = /^Always present: ([a-z][a-z-]*(?:, [a-z][a-z-]*)*) or ([a-z][a-z-]*)(?:[,.]|$)/.exec(description);
  if (!match) return undefined;
  return [...match[1].split(', '), match[2]];
}

function withValues(attribute) {
  if (attribute.values && attribute.values.length > 0) return attribute;
  const values = valuesFromDescription(attribute.description ?? '');
  return values ? { ...attribute, values } : attribute;
}

export function buildComponentReference(spec) {
  const components = spec.components
    .filter((c) => c.dataAttributes.length > 0 || c.cssVariables.length > 0 || c.keyboard.length > 0)
    .map((c) => ({
      slug: c.slug,
      name: c.name,
      category: c.category ?? UNCATEGORISED_GROUP,
      docsPath: c.docsPath,
      parts: c.parts.map((p) => ({ name: p.name, exportName: p.exportName })),
      dataAttributes: c.dataAttributes.map(withValues),
      cssVariables: c.cssVariables,
      keyboard: c.keyboard,
    }));
  const categoriesWith = (field) => {
    const seen = [];
    for (const c of spec.components) {
      if (c.category && c[field].length > 0 && !seen.includes(c.category)) seen.push(c.category);
    }
    if (spec.components.some((c) => !c.category && c[field].length > 0)) seen.push(UNCATEGORISED_GROUP);
    return seen;
  };
  return {
    components,
    categories: {
      dataAttributes: categoriesWith('dataAttributes'),
      cssVariables: categoriesWith('cssVariables'),
      keyboard: categoriesWith('keyboard'),
    },
  };
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------

export function buildReferenceData({ docsRoot, repoRoot }) {
  const problems = [];
  const specFile = join(docsRoot, '.generated', 'panux.spec.json');
  if (!existsSync(specFile)) {
    throw new Error(`generate-reference-data: ${repoRelative(repoRoot, specFile)} is missing; run generate-spec.mjs first`);
  }
  const spec = JSON.parse(readFileSync(specFile, 'utf8'));

  const tokenCss = join(repoRoot, 'packages', 'tokens', 'dist', 'index.css');
  const tokenCjs = join(repoRoot, 'packages', 'tokens', 'dist', 'index.cjs');
  for (const file of [tokenCss, tokenCjs]) {
    if (!existsSync(file)) throw new Error(`generate-reference-data: ${repoRelative(repoRoot, file)} is missing; build @panux-ui/tokens first (pnpm build)`);
  }
  const tokensExport = createRequire(import.meta.url)(tokenCjs);
  const paths = new Map([
    ...contractPaths(tokensExport.colorVars, 'colorVars'),
    ...contractPaths(tokensExport.staticVars, 'staticVars'),
    ...contractPaths(tokensExport.densityVars, 'densityVars'),
  ]);
  const tokens = parseTokenSheet(readFileSync(tokenCss, 'utf8'), paths, problems);

  const pairsFile = JSON.parse(readFileSync(join(docsRoot, 'lib', 'contrast-pairs.json'), 'utf8'));
  const contrast = computeContrast(pairsFile, tokens.colors, problems);

  const lintRules = loadLintRules(repoRoot, problems);
  const sizeBudgets = loadSizeBudgets(repoRoot, problems);
  const clientEntries = loadClientEntries(repoRoot, problems);
  const reference = buildComponentReference(spec);
  const aliases = buildAliases(spec, problems);

  if (problems.length > 0) {
    throw new Error(
      `generate-reference-data: ${problems.length} problem(s):\n${problems.map((p) => `  - ${p}`).join('\n')}`,
    );
  }

  const data = {
    schema: SCHEMA_VERSION,
    generatedFrom: {
      spec: 'apps/docs/.generated/panux.spec.json',
      tokens: 'packages/tokens/dist/index.css',
      lintRules: 'packages/eslint-plugin/dist/index.cjs and docs/rules/*.md',
      sizeBudgets: 'packages/react/size-budgets.json (budgets, not measured sizes)',
      clientEntries: 'packages/react/dist/*.js (first line "use client")',
      contrastPairs: 'apps/docs/lib/contrast-pairs.json',
    },
    counts: {
      components: spec.components.length,
      dataAttributes: reference.components.reduce((n, c) => n + c.dataAttributes.length, 0),
      cssVariables: reference.components.reduce((n, c) => n + c.cssVariables.length, 0),
      keyboardEntries: reference.components.reduce((n, c) => n + c.keyboard.length, 0),
      colorTokens: tokens.colors.length,
      staticTokens: tokens.static.length,
      lintRules: lintRules.length,
      sizeBudgetEntries: sizeBudgets.length,
      clientEntries: clientEntries.length,
      contrastPairs: contrast.length,
      searchAliases: Object.keys(aliases).length,
    },
    themes: THEMES,
    ...reference,
    tokens,
    contrast: { thresholds: ALLOWED_THRESHOLDS, note: pairsFile.comment ?? null, rows: contrast },
    lintRules,
    sizeBudgets,
    clientEntries,
  };
  return { data, aliases };
}

export function writeReferenceFiles(docsRoot, { data, aliases }) {
  const outDir = join(docsRoot, '.generated');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'reference-data.json'), `${JSON.stringify(data, null, 2)}\n`);
  writeFileSync(join(outDir, 'search-aliases.json'), `${JSON.stringify(aliases, null, 2)}\n`);
}

const here = dirname(fileURLToPath(import.meta.url));
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const docsRoot = resolve(here, '..');
  const repoRoot = resolve(docsRoot, '..', '..');
  try {
    const result = buildReferenceData({ docsRoot, repoRoot });
    writeReferenceFiles(docsRoot, result);
    const c = result.data.counts;
    // eslint-disable-next-line no-console
    console.log(
      `[reference] generated reference-data.json (${c.dataAttributes} data attributes, ${c.colorTokens + c.staticTokens} tokens, ${c.lintRules} lint rules, ${c.contrastPairs} contrast pairs) and search-aliases.json (${c.searchAliases} aliases)`,
    );
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
