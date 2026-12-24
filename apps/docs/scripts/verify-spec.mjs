// Post-build assertion for the machine-readable spec routes (FD0 plan D9, M1.10):
// GET /panux.spec.json, /panux.spec.schema.json and /llms.txt.
//
// The three routes are `force-static` with `revalidate = false`, so `next build`
// writes each prerendered body beside its route, as
// `.next/server/app/<route>.body` (path confirmed against a real Next 16 build
// and pinned by scripts/verify-spec.test.mjs, in the test titled:
// "reads the prerendered bodies from .next/server/app/<route>.body").
// Vercel's adapter relocates prerender output, so scripts/lib/next-output.mjs
// also scans .next/server and .vercel/output and, last, fetches from `next start`.
// If every lookup fails this script fails loudly instead of passing.
//
// What it proves about the bodies the site serves:
//   1. panux.spec.json parses, matches the STRICT schema the generator validates
//      against, also validates against the permissive SERVED schema, and every
//      category is null or one of the registry's categories (spec-schema.mjs);
//   2. the served JSON Schema equals the one built from the current zod schema,
//      carries its `$id`, and permits unknown keys (no additionalProperties:false);
//   3. every registry component is in the spec, and no spec component with a
//      category is missing from the registry; every docsUrl is SITE_URL plus a
//      docsPath that is a docs page; every `composes` slug of a component is
//      a component in the spec and there is no composition cycle (the inherited
//      entries themselves are not re-derived);
//   4. llms.txt has the llmstxt.org shape (H1, blockquote, H2 sections in order),
//      every registry component is linked exactly once, and EVERY Markdown link
//      in the file (not only the first on a line) targets a docs page url or one
//      of the two spec urls, all absolute on SITE_URL;
//   5. every cssVariables entry exists in the built stylesheet with the same
//      default, checked with an INDEPENDENT second extraction (a regex over the
//      comment-stripped, whitespace-squashed text), not the generator's scanner:
//      the component's own `--panux-<slug>-*` names equal the spec's, and no
//      name falls outside every component's namespace;
//   6. no string value is `undefined`, `NaN`, `null` or `[object Object]` (the one exception is a
//      prop's documented `default`, which may be the literal text `null`);
//   7. no local path leaked in: a Windows drive path with either slash, a UNC
//      path, `file:`, `/Users/`, `/home/`, `/root/`, `/tmp/`, `/var/`, `/private/`,
//      `/vercel/`, `/github/workspace`, `/runner/`, `node_modules` or a
//      TypeScript-printed `import("...")` type (the files are static and public:
//      no secrets, env values or user data);
//   8. the bodies stay inside the size ceilings below.
//
// Size ceilings: measured 63.8 KB raw / 11.4 KB gzip for the spec, 5.8 KB for
// llms.txt and 7.5 KB for the schema at 23 components (the first ceilings were
// 150000 B raw and 30000 B gzip). RAISED 2026-12-04 (F2-0, developer decision):
// spec 250000 B raw and 45000 B gzip, because F2, F3, F4 and the data
// components grow the spec and it stays ONE complete file (no split, no
// truncation); llms.txt stays 20000 B and the schema 30000 B. At the raise the
// built spec was about 130 KB raw. RAISED AGAIN 2026-12-11 (F4-0, developer
// approved OQ-F4-3): raw 250000 B -> 320000 B (gzip 45000 B and llms.txt 20000 B
// unchanged), because F4 projects 245-254 KB raw (the built spec was 209,593 B
// raw / 28,921 B gzip at the F3 gate) and the spec stays ONE complete file. A
// docs-only dedupe study (shared definitions for the repeated Forms attribute
// descriptions and the axis unions) is scheduled before Data Display; it must not
// change the spec schema contract. The ceilings still leave visible headroom
// and still fail a runaway body. MINIFIED in FB-0 (2026-12-23, OQ-FB-18): the spec is written as one
// line (`JSON.stringify(spec)`), 288,780 B raw / 38,207 B gzip pretty at the Data Display gate -> about
// 203,825 B raw / 35,242 B gzip, ceilings unchanged at 320,000 raw / 45,000 gzip. The gzip ceiling is
// expected to break around Overlay either way: re-baseline at the Overlay phase plan.
//
// Run after `next build` (the docs `build` script does). Exits non-zero with a
// message naming every failed expectation.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Buffer } from 'node:buffer';
import { gzipSync } from 'node:zlib';
import { fetchRoutesFromNextStart, findPrerenderedBody, plainBodyPath } from './lib/next-output.mjs';
import { SITE_URL } from './lib/site.mjs';
import {
  buildJsonSchema,
  categoryIssues,
  composesCycles,
  servedSpecSchema,
  specSchema,
} from './spec-schema.mjs';

export const MAX_SPEC_RAW_BYTES = 320_000;
export const MAX_SPEC_GZIP_BYTES = 45_000;
export const MAX_LLMS_BYTES = 20_000;
export const MAX_SCHEMA_BYTES = 30_000;

/** The llms.txt convention line stated exactly when Field is in the spec (generate-spec.mjs). */
export const VALIDATION_CONVENTION =
  "Validation state is `data-invalid` / `data-validating` (plus `aria-invalid` on controls), owned by Field for its control; a Fieldset's `data-invalid` is a group flag.";

/** The llms.txt convention line for `schemaValidator`, stated exactly when the react Validation entry exists. */
export const VALIDATION_ADAPTER_CONVENTION =
  "A Field `validate` function can be made with `schemaValidator` from `@panux-ui/react/validation` (a server-safe entry); it should work with any Standard Schema v1 library (tested with zod, valibot and yup).";

const BAD_VALUES = new Set(['undefined', 'NaN', 'null', '[object Object]']);
// Alternatives, in order: a drive path with either slash (the letter must stand
// alone, so `https://` and the JSON escape in `overflow:\n` are not drive paths);
// a UNC path, raw or JSON-escaped; a `file:` URL; /Users, /home, /root, /tmp,
// /var, /private, /vercel, /runner (any case, not glued to a word, so a docs path
// such as /docs/home/ is not one); /github/workspace; node_modules; and a
// TypeScript-printed import("...") type, raw or JSON-escaped.
export const LEAK_PATTERN = new RegExp(
  [
    String.raw`(?<![A-Za-z0-9])[A-Za-z]:[\\/]`,
    String.raw`(?<!\\)\\{2,4}[A-Za-z0-9_$-][A-Za-z0-9._$-]*\\{1,2}[A-Za-z0-9_$-]{2,}`,
    String.raw`\bfile:[/\\]`,
    String.raw`(?<![A-Za-z0-9.])/(?:Users|home|root|tmp|var|private|vercel|runner)/`,
    String.raw`/github/workspace`,
    'node_modules',
    String.raw`\bimport\(\\?["']`,
  ].join('|'),
  'i',
);
const SPEC_PATHS = ['/panux.spec.json', '/panux.spec.schema.json'];
const SPEC_LINKS = new Set(SPEC_PATHS.map((path) => `${SITE_URL}${path}`));
// A Markdown inline link; the text may contain backslash-escaped characters.
const LINK = /\[((?:[^\]\\]|\\.)*)\]\(([^)\s]*)\)/g;
const LINK_OPENER = /(?<!\\)\]\(/g;

function strings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) for (const item of value) strings(item, out);
  else if (value && typeof value === 'object')
    for (const item of Object.values(value)) strings(item, out);
  return out;
}

function hasAdditionalPropertiesFalse(node) {
  if (!node || typeof node !== 'object') return false;
  if (node.additionalProperties === false) return true;
  return Object.values(node).some(hasAdditionalPropertiesFalse);
}

// The second, deliberately simple extraction of CSS custom property names. It
// does NOT share code with generate-spec.mjs's scanner, so one bug cannot fool
// both: strip comments, then take every `--panux-name` that is followed by a
// colon. (A name inside a string would be a false positive here; the built CSS
// has none.)
function declaredNames(css) {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return new Set(
    [...plain.matchAll(/(?<![A-Za-z0-9_-])(--panux-[a-z0-9-]+)\s*:/g)].map((m) => m[1]),
  );
}

/**
 * The fallback of the first `var(<name>, <fallback>)` read in the stylesheet, or undefined when the CSS never
 * reads the name with a fallback. A second, independent scan (balanced one level of parentheses).
 */
function readFallback(css, name) {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const at = plain.indexOf(`var(${name},`);
  if (at === -1) return undefined;
  let depth = 1;
  let i = at + 4;
  const start = i + name.length + 1;
  for (i = start; i < plain.length && depth > 0; i += 1) {
    if (plain[i] === '(') depth += 1;
    else if (plain[i] === ')') depth -= 1;
  }
  return plain.slice(start, i - 1).trim() || undefined;
}

/** The CSS with comments and all whitespace removed, to compare a value without trusting a parser. */
const squashed = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, '');

/**
 * The default the spec must document for `name`, chosen again here from the stylesheet text alone (an independent
 * oracle: it does not import the generator): the first declaration of the variable in a rule that is not a
 * variant class (the recipe's base rule), else the first one in the class of the default variant of an axis (the
 * `axes` map holds each axis's default from the props' `@default`), else undefined (only non-default variants
 * declare it). A class is a variant class when its name carries `-<axis>-<value>-<hash>` for a known axis.
 */
export function expectedDefault(css, name, axes) {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const axisNames = Object.keys(axes).map((axis) => axis.toLowerCase());
  const isVariant = (selector) =>
    axisNames.some((axis) => new RegExp(`-${axis}-[a-z0-9]+-[a-z0-9]{5,}(?![\\w-])`).test(selector));
  const isDefaultVariant = (selector) =>
    Object.entries(axes).some(([axis, value]) =>
      new RegExp(`-${axis.toLowerCase()}-${String(value).toLowerCase()}-[a-z0-9]{5,}(?![\\w-])`).test(
        selector,
      ),
    );
  // A value ends at the first `;` or `}` outside parentheses and quotes (a url(...) may hold a `;`).
  const valueAfter = (body) => {
    const at = new RegExp(`(?:^|[\\s;])${name}\\s*:\\s*`).exec(body);
    if (!at) return undefined;
    let depth = 0;
    let quote = '';
    let end = at.index + at[0].length;
    const start = end;
    for (; end < body.length; end += 1) {
      const ch = body[end];
      if (quote) {
        if (ch === quote) quote = '';
      } else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === '(') depth += 1;
      else if (ch === ')') depth -= 1;
      else if ((ch === ';' || ch === '}') && depth <= 0) break;
    }
    return body.slice(start, end);
  };
  let fromDefault;
  for (const rule of plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const found = valueAfter(rule[2] ?? '');
    if (found === undefined) continue;
    const selector = rule[1] ?? '';
    if (!isVariant(selector)) return found.trim();
    if (fromDefault === undefined && isDefaultVariant(selector)) fromDefault = found.trim();
  }
  return fromDefault;
}

/** Each axis's default for a spec component, from its parts' props (a short alphabetic name with a one-word default). */
export function axisDefaultsOf(component) {
  const axes = {};
  for (const part of component.parts ?? []) {
    for (const [prop, p] of Object.entries(part.props ?? {})) {
      const value = typeof p?.default === 'string' ? p.default.replace(/^['"]|['"]$/g, '') : null;
      if (value && /^[a-z0-9]+$/i.test(value) && /^[a-z]+$/i.test(prop)) axes[prop] ??= value;
    }
  }
  return axes;
}

/** The slug that owns `--panux-<slug>-...`: the longest slug that prefixes the name. */
function ownerOf(name, slugs) {
  return (
    slugs
      .filter((slug) => name.startsWith(`--panux-${slug}-`))
      .sort((a, b) => b.length - a.length)[0] ?? null
  );
}

/**
 * Checks the three response bodies. `docsUrls` is the set of docs page paths
 * (`/docs/components/text`), `cssFor(subpath)` returns the built stylesheet text
 * or null. Returns the list of failures (empty when everything holds).
 */
export function checkBodies({
  specText,
  llmsText,
  schemaText,
  registry,
  docsUrls,
  cssFor,
  validationEntry,
}) {
  const failures = [];
  const fail = (message) => failures.push(message);

  let spec = null;
  try {
    spec = JSON.parse(specText);
  } catch {
    fail('/panux.spec.json body is not JSON');
  }
  if (spec) {
    const parsed = specSchema.safeParse(spec);
    if (!parsed.success) {
      for (const issue of parsed.error.issues.slice(0, 10)) {
        fail(`spec schema: ${issue.path.join('.') || '(root)'}: ${issue.message}`);
      }
    }
    if (!servedSpecSchema.safeParse(spec).success)
      fail('spec does not validate against the served (permissive) schema');
    for (const line of categoryIssues(
      spec,
      registry.map((entry) => entry.category),
    ))
      fail(`spec schema:${line.replace(/^ {2}-/, '')}`);
    const slugs = new Set((spec.components ?? []).map((c) => c.slug));
    for (const entry of registry)
      if (!slugs.has(entry.slug)) fail(`registry component ${entry.slug} is missing from the spec`);
    const registrySlugs = new Set(registry.map((c) => c.slug));
    const allSlugs = [...slugs];
    const composeGraph = new Map();
    for (const c of spec.components ?? []) {
      const direct = Array.isArray(c.composes)
        ? c.composes.filter((s) => typeof s === 'string')
        : [];
      for (const slug of direct) {
        if (!slugs.has(slug))
          fail(`spec component ${c.slug} composes ${slug}, which is not in the spec`);
      }
      composeGraph.set(c.slug, direct);
    }
    for (const cycle of composesCycles(composeGraph))
      fail(`spec composes cycle: ${cycle.join(' -> ')}`);
    for (const c of spec.components ?? []) {
      if (c.category && !registrySlugs.has(c.slug))
        fail(`spec component ${c.slug} has a category but is not in the registry`);
      if (!docsUrls.has(c.docsPath))
        fail(`spec component ${c.slug} links to ${c.docsPath}, which is not a docs page`);
      if (c.docsUrl !== `${SITE_URL}${c.docsPath}`)
        fail(`spec component ${c.slug} docsUrl ${c.docsUrl} is not ${SITE_URL} plus its docsPath`);
      const css = cssFor(c.subpath);
      const names = css === null ? new Set() : declaredNames(css);
      for (const variable of c.cssVariables ?? []) {
        if (!names.has(variable.name) && css !== null && readFallback(css, variable.name) !== undefined) {
          // A variable the CSS only reads (written inline): its documented default is the read fallback.
          if (squashed(readFallback(css, variable.name)) !== squashed(String(variable.default)))
            fail(
              `${c.slug}: ${variable.name} default ${JSON.stringify(variable.default)} differs from the read fallback ${JSON.stringify(readFallback(css, variable.name))} in dist/${c.subpath}.css`,
            );
        } else if (!names.has(variable.name))
          fail(`${c.slug}: cssVariables ${variable.name} is not declared in dist/${c.subpath}.css`);
        else {
          const wanted = expectedDefault(css, variable.name, axisDefaultsOf(c));
          if (wanted === undefined || squashed(wanted) !== squashed(String(variable.default))) {
            fail(
              `${c.slug}: ${variable.name} default ${JSON.stringify(variable.default)} differs from the built CSS (${
                wanted === undefined ? 'declared only by non-default variants' : `base or default-variant value ${JSON.stringify(wanted)}`
              })`,
            );
          }
        }
      }
      const listed = new Set((c.cssVariables ?? []).map((v) => v.name));
      for (const name of names) {
        const owner = ownerOf(name, allSlugs);
        if (owner === null)
          fail(`${c.slug}: dist/${c.subpath}.css declares ${name}, in no component's namespace`);
        else if (owner === c.slug && !listed.has(name))
          fail(`${c.slug}: dist/${c.subpath}.css declares ${name} but the spec does not list it`);
      }
    }
    // A prop whose TypeScript default is the literal `null` (the empty `defaultValue` of NumberInput)
    // is documented as the text "null" in `props.*.default`: that is a real default value, not a
    // generator leak, so only that one field is left out of the scan. A string "null" anywhere else
    // (a description, a CSS value, a key) still fails.
    const scanned = JSON.parse(JSON.stringify(spec));
    for (const c of scanned.components ?? []) {
      for (const part of c.parts ?? []) {
        for (const prop of Object.values(part.props ?? {})) {
          if (prop && prop.default === 'null') delete prop.default;
        }
      }
    }
    for (const text of strings(scanned)) {
      if (BAD_VALUES.has(text)) fail(`spec contains the string value ${JSON.stringify(text)}`);
    }
    if (LEAK_PATTERN.test(specText)) fail('spec contains a local path or node_modules string');
    const gzip = gzipSync(Buffer.from(specText)).length;
    if (Buffer.byteLength(specText) > MAX_SPEC_RAW_BYTES)
      fail(`spec raw size ${Buffer.byteLength(specText)} B exceeds ${MAX_SPEC_RAW_BYTES} B`);
    if (gzip > MAX_SPEC_GZIP_BYTES)
      fail(`spec gzip size ${gzip} B exceeds ${MAX_SPEC_GZIP_BYTES} B`);
  }

  let schema = null;
  try {
    schema = JSON.parse(schemaText);
  } catch {
    fail('/panux.spec.schema.json body is not JSON');
  }
  if (schema && JSON.stringify(schema) !== JSON.stringify(buildJsonSchema())) {
    fail('served JSON Schema differs from the schema built from spec-schema.mjs');
  }
  if (schema && schema.$id !== `${SITE_URL}/panux.spec.schema.json`)
    fail(`served JSON Schema $id is ${JSON.stringify(schema.$id)}`);
  if (schema && hasAdditionalPropertiesFalse(schema))
    fail(
      'served JSON Schema forbids unknown keys (additionalProperties: false); it must permit them',
    );
  if (Buffer.byteLength(schemaText) > MAX_SCHEMA_BYTES)
    fail(`schema size ${Buffer.byteLength(schemaText)} B exceeds ${MAX_SCHEMA_BYTES} B`);
  if (LEAK_PATTERN.test(schemaText)) fail('schema contains a local path or node_modules string');

  // llms.txt
  const lines = llmsText.split('\n');
  if (lines[0] !== '# Panux UI') fail('llms.txt must start with the H1 "# Panux UI"');
  if (!lines.some((l) => l.startsWith('> '))) fail('llms.txt has no blockquote summary');
  if (lines.findIndex((l) => l.startsWith('> ')) > lines.findIndex((l) => l.startsWith('## '))) {
    fail('llms.txt blockquote must come before the first H2');
  }
  const h2 = lines.filter((l) => l.startsWith('## '));
  const expected = ['## Components', '## Machine-readable', '## Conventions'];
  if (JSON.stringify(h2) !== JSON.stringify(expected))
    fail(`llms.txt H2 sections are ${JSON.stringify(h2)}, expected ${JSON.stringify(expected)}`);
  if (/\b(undefined|NaN)\b|\[object Object\]/.test(llmsText))
    fail('llms.txt contains undefined, NaN or [object Object]');
  if (LEAK_PATTERN.test(llmsText)) fail('llms.txt contains a local path or node_modules string');
  if (Buffer.byteLength(llmsText) > MAX_LLMS_BYTES)
    fail(`llms.txt size ${Buffer.byteLength(llmsText)} B exceeds ${MAX_LLMS_BYTES} B`);
  // EVERY link in the file, not only the first on a line: a description cannot smuggle one in.
  const links = [...llmsText.matchAll(LINK)].map((m) => m[2]);
  const allowed = new Set([...[...docsUrls].map((path) => `${SITE_URL}${path}`), ...SPEC_LINKS]);
  for (const link of links) {
    if (!allowed.has(link))
      fail(`llms.txt link ${link} is not a docs page url or a spec url on ${SITE_URL}`);
  }
  const openers = (llmsText.match(LINK_OPENER) ?? []).length;
  if (openers !== links.length)
    fail(`llms.txt has ${openers} link openers "](" but ${links.length} well-formed links`);
  for (const entry of registry) {
    const count = links.filter((l) => l === `${SITE_URL}/docs/components/${entry.slug}`).length;
    if (count !== 1) fail(`llms.txt links ${entry.slug} ${count} time(s), expected exactly once`);
  }
  for (const link of SPEC_LINKS) if (!links.includes(link)) fail(`llms.txt does not link ${link}`);
  // The validation convention is stated exactly when Field is in the spec (the generator's rule).
  if (spec) {
    const hasField = spec.components.some((c) => c.slug === 'field');
    const hasLine = llmsText.includes(VALIDATION_CONVENTION);
    if (hasField && !hasLine)
      fail('llms.txt must state the validation convention (data-invalid, owned by Field for its control) while Field is in the spec');
    if (!hasField && hasLine)
      fail('llms.txt states the validation convention but Field is not in the spec');
  }
  // The schema-adapter line is stated exactly when the react Validation entry exists (skipped when unknown).
  if (typeof validationEntry === 'boolean') {
    const count = llmsText.split(VALIDATION_ADAPTER_CONVENTION).length - 1;
    if (validationEntry && count !== 1)
      fail(`llms.txt must state the schemaValidator convention exactly once while the Validation entry exists (found ${count})`);
    if (!validationEntry && count > 0)
      fail('llms.txt states the schemaValidator convention but the Validation entry does not exist');
  }

  return failures;
}

function listMdx(dir) {
  const out = [];
  for (const entry of readdirSync(dir).sort()) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listMdx(full));
    else if (entry.endsWith('.mdx')) out.push(full);
  }
  return out;
}

/** `content/docs/components/text.mdx` -> `/docs/components/text`; `index.mdx` -> its directory. */
export function urlForFile(contentDir, file) {
  const parts = relative(contentDir, file).split(sep);
  const last = parts.pop().replace(/\.mdx$/, '');
  if (last !== 'index') parts.push(last);
  return ['/docs', ...parts].join('/');
}

async function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const repoRoot = join(root, '..', '..');
  const bodies = {};
  const routes = ['panux.spec.json', 'panux.spec.schema.json', 'llms.txt'];
  // A relocated copy (Vercel adapter layout) must at least be non-empty text that is not an HTML page.
  const looksLikeBody = (bytes) => bytes.length > 0 && bytes[0] !== 0x3c;
  const missing = [];
  for (const route of routes) {
    const found = findPrerenderedBody(root, route, looksLikeBody);
    if (found) bodies[route] = found.bytes.toString('utf8');
    else missing.push(route);
  }
  if (missing.length > 0) {
    const served = await fetchRoutesFromNextStart(root, missing);
    for (const route of missing) {
      if (served?.get(route)?.length) bodies[route] = served.get(route).toString('utf8');
    }
  }
  for (const route of routes) {
    if (bodies[route] === undefined) {
      // Repo-relative on purpose: build logs must not carry the checkout path.
      const shown = relative(repoRoot, plainBodyPath(root, route)).split(sep).join('/');
      console.error(
        `verify-spec: FAIL: ${shown} does not exist (nor a relocated copy under .next/server or .vercel/output, nor a \`next start\` response); run \`next build\` first (Next prerender output path changed?)`,
      );
      process.exit(1);
    }
  }
  const registry = JSON.parse(readFileSync(join(root, 'lib', 'component-registry.json'), 'utf8'));
  const contentDir = join(root, 'content', 'docs');
  const docsUrls = new Set(listMdx(contentDir).map((f) => urlForFile(contentDir, f)));
  const distDir = join(repoRoot, 'packages', 'react', 'dist');
  const cssFor = (subpath) => {
    const path = join(distDir, `${subpath}.css`);
    return existsSync(path) ? readFileSync(path, 'utf8') : null;
  };
  const failures = checkBodies({
    specText: bodies['panux.spec.json'],
    llmsText: bodies['llms.txt'],
    schemaText: bodies['panux.spec.schema.json'],
    registry,
    docsUrls,
    cssFor,
    validationEntry: existsSync(
      join(repoRoot, 'packages', 'react', 'src', 'Validation', 'Validation.tsx'),
    ),
  });
  if (failures.length > 0) {
    console.error('verify-spec: FAIL:');
    for (const message of failures) console.error(`  - ${message}`);
    process.exit(1);
  }
  const spec = JSON.parse(bodies['panux.spec.json']);
  process.stdout.write(
    `verify-spec: OK (${spec.components.length} components, spec ${Buffer.byteLength(bodies['panux.spec.json'])} B raw / ${gzipSync(Buffer.from(bodies['panux.spec.json'])).length} B gzip, llms.txt ${Buffer.byteLength(bodies['llms.txt'])} B)\n`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();
