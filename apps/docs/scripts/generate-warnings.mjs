// Generates .generated/warnings.json, the data of the Warnings reference page
// (/docs/contract/warnings).
//
// Every id is read from the source: each `warnOnce(<id>, <message>)` call in
// packages/core/src and packages/react/src (test, story and recipe files are not
// scanned). The human text of an id (when it fires, why it matters, how to fix it,
// which component page it belongs to) is in scripts/warnings-curated.json. The run
// fails, naming every problem at once and writing nothing, when
//   - the code emits an id the curated file has no entry for,
//   - the curated file has an entry for an id the code no longer emits,
//   - an entry names a group the file does not declare, or a group is empty,
//   - an id is built from an expression this script has no resolver for (a new dynamic
//     id needs a resolver here, so its variants are still listed), or
//   - a call site cannot be read (the id is not a string or template literal).
//
// Three ids are built from a template. The script lists the real values from the same
// source: `FieldControl:own-${prop}` from the `stray` list in Field.tsx,
// `useControllableState:${name}` from every `name:` given to the hook, and
// `${caller}:version` from the `standardOf(schema, '<caller>')` calls.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE_DIRS = ['packages/core/src', 'packages/react/src'];
const SKIP_FILE = /\.(test|a11y\.test|ssr\.test|css\.test|stories|css)\.(tsx?|ts)$|\.css\.ts$|\.test-d\.ts$/;

const here = dirname(fileURLToPath(import.meta.url));
const docsRoot = resolve(here, '..');
const defaultRepoRoot = resolve(docsRoot, '..', '..');

/** Source files under the scanned directories, test and story files left out, sorted by path. */
export function listSourceFiles(repoRoot) {
  const out = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === '__tests__') continue;
        walk(full);
      } else if (/\.tsx?$/.test(entry.name) && !SKIP_FILE.test(entry.name)) out.push(full);
    }
  };
  for (const dir of SOURCE_DIRS) if (existsSync(join(repoRoot, dir))) walk(join(repoRoot, dir));
  return out.sort();
}

/** Blanks whole-line comments (`//`, `/*`, `*`) so a call quoted in a doc comment is not a call site. */
function stripCommentLines(text) {
  return text
    .split(/\r?\n/)
    .map((line) => (/^\s*(\/\/|\/\*|\*)/.test(line) ? '' : line))
    .join('\n');
}

const CALL = /\bwarnOnce\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g;

/** Every warnOnce call site in one file's text: `{ raw, quote }`, the id as written. Also counts `warnOnce(` openings. */
export function scanText(text) {
  const code = stripCommentLines(text);
  const calls = [];
  for (const match of code.matchAll(CALL)) calls.push({ quote: match[1], raw: match[2] });
  const openings = [...code.matchAll(/(?<!function )\bwarnOnce\(/g)].length;
  return { calls, openings };
}

/** Values of a template expression, read from the same source files. Returns null when there is no resolver. */
function resolveExpression(expression, file, sources) {
  const text = sources.get(file);
  file = file.split(sep).join('/');
  if (expression === 'prop' && file.endsWith('Field/Field.tsx')) {
    const values = [...stripCommentLines(text).matchAll(/\[\s*'(\w+)'\s*,\s*own\w+\s*,\s*field\.\w+\s*\]/g)].map((m) => m[1]);
    return values.length > 0 ? values : null;
  }
  if (expression === 'name' && file.endsWith('useControllableState/useControllableState.ts')) {
    const values = [];
    for (const body of sources.values()) {
      for (const call of stripCommentLines(body).matchAll(/useControllableState(?:<[^(]*?>)?\(\{([\s\S]*?)\n\s*\}\)/g)) {
        const named = /\bname:\s*'([^']+)'/.exec(call[1]);
        values.push(named ? named[1] : 'component');
      }
    }
    return values.length > 0 ? values : null;
  }
  if (expression === 'caller' && file.endsWith('validation/validation.ts')) {
    const values = [...stripCommentLines(text).matchAll(/standardOf\(\s*\w+\s*,\s*'(\w+)'\s*\)/g)].map((m) => m[1]);
    return values.length > 0 ? values : null;
  }
  return null;
}

/** Builds the id list from the sources, collecting every problem. `sources` maps absolute path to text. */
export function collectIds(sources, repoRoot, problems) {
  const byId = new Map();
  let callSites = 0;
  let openings = 0;
  const add = (id, file, pattern) => {
    const rel = relative(repoRoot, file).split(sep).join('/');
    const existing = byId.get(id);
    if (existing) {
      if (!existing.files.includes(rel)) existing.files.push(rel);
      return existing;
    }
    const entry = { id, files: [rel], variants: pattern ? [] : undefined };
    byId.set(id, entry);
    return entry;
  };
  for (const [file, text] of sources) {
    const rel = relative(repoRoot, file).split(sep).join('/');
    const scan = scanText(text);
    openings += scan.openings;
    callSites += scan.calls.length;
    if (scan.calls.length !== scan.openings) {
      problems.push(`${rel}: ${scan.openings} warnOnce( call(s) but ${scan.calls.length} readable id(s); the id must be a string or template literal`);
    }
    for (const { quote, raw } of scan.calls) {
      const expressions = [...raw.matchAll(/\$\{([^}]*)\}/g)].map((m) => m[1].trim());
      if (quote !== '`' || expressions.length === 0) {
        add(raw, file, false);
        continue;
      }
      if (expressions.length > 1) {
        problems.push(`${rel}: the id \`${raw}\` has more than one template expression; add a resolver`);
        continue;
      }
      const values = resolveExpression(expressions[0], file, sources);
      const patternId = raw.replace(/\$\{([^}]*)\}/, (_m, e) => `{${e.trim()}}`);
      if (!values) {
        problems.push(`${rel}: the id \`${raw}\` is built from \${${expressions[0]}} and generate-warnings.mjs has no resolver for it`);
        continue;
      }
      const entry = add(patternId, file, true);
      for (const value of values) {
        const variant = raw.replace(/\$\{[^}]*\}/, value);
        if (!entry.variants.includes(variant)) entry.variants.push(variant);
      }
    }
  }
  // A literal id that a pattern also lists is one id, not two.
  const literals = new Set([...byId.values()].filter((e) => !e.variants).map((e) => e.id));
  for (const entry of byId.values()) {
    for (const variant of entry.variants ?? []) {
      if (literals.has(variant)) problems.push(`the id ${variant} is both a literal call and a variant of ${entry.id}`);
    }
    entry.variants?.sort();
  }
  return { entries: [...byId.values()], callSites, openings };
}

/** Joins the ids to the curated text. Pure; every mismatch is a problem. */
export function buildWarnings({ entries, callSites }, curated, problems) {
  const groupNames = curated.groups.map((g) => g.name);
  if (new Set(groupNames).size !== groupNames.length) problems.push('warnings-curated.json: a group name is declared twice');
  const emitted = new Set(entries.map((e) => e.id));
  for (const entry of entries) {
    if (!curated.ids[entry.id]) problems.push(`the code emits ${entry.id} (${entry.files[0]}) and warnings-curated.json has no entry for it`);
  }
  for (const id of Object.keys(curated.ids)) {
    if (!emitted.has(id)) problems.push(`warnings-curated.json describes ${id} but no warnOnce call emits it`);
  }
  for (const [id, text] of Object.entries(curated.ids)) {
    if (!groupNames.includes(text.group)) problems.push(`${id}: group "${text.group}" is not declared in warnings-curated.json`);
    for (const key of ['when', 'why', 'fix']) {
      if (typeof text[key] !== 'string' || text[key].trim() === '') problems.push(`${id}: "${key}" is empty`);
    }
  }
  const groups = curated.groups.map((group) => ({
    name: group.name,
    links: group.links,
    ...(group.note ? { note: group.note } : {}),
    warnings: entries
      .filter((e) => curated.ids[e.id]?.group === group.name)
      .map((e) => ({
        id: e.id,
        ...(e.variants ? { variants: e.variants } : {}),
        file: e.files[0],
        when: curated.ids[e.id].when,
        why: curated.ids[e.id].why,
        fix: curated.ids[e.id].fix,
      }))
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
  }));
  for (const group of groups) if (group.warnings.length === 0) problems.push(`group "${group.name}" has no warning`);
  const ids = groups.flatMap((g) => g.warnings.flatMap((w) => (w.variants ? w.variants : [w.id])));
  return {
    schema: 1,
    generatedFrom: {
      sources: SOURCE_DIRS.map((d) => `${d}/**/*.{ts,tsx} (not tests, stories or recipes)`),
      text: 'apps/docs/scripts/warnings-curated.json',
    },
    counts: { warnings: groups.reduce((n, g) => n + g.warnings.length, 0), ids: ids.length, callSites, groups: groups.length },
    groups,
  };
}

export function buildWarningsData({ repoRoot = defaultRepoRoot, curatedPath = join(here, 'warnings-curated.json') } = {}) {
  const problems = [];
  const sources = new Map(listSourceFiles(repoRoot).map((file) => [file, readFileSync(file, 'utf8')]));
  const curated = JSON.parse(readFileSync(curatedPath, 'utf8'));
  const collected = collectIds(sources, repoRoot, problems);
  const data = buildWarnings(collected, curated, problems);
  if (problems.length > 0) {
    throw new Error(`generate-warnings: ${problems.length} problem(s):\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  }
  return data;
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  try {
    const data = buildWarningsData();
    const out = join(docsRoot, '.generated', 'warnings.json');
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, `${JSON.stringify(data, null, 2)}\n`);
    console.warn(`[warnings] generated warnings.json (${data.counts.warnings} entries, ${data.counts.ids} ids, ${data.counts.groups} groups)`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
