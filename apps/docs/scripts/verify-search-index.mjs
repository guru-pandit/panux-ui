// Post-build assertion for the docs search backend (see .claude/PROGRESS.md,
// "Docs search backend", and .claude/context/api-conventions.md, `GET /api/search`).
//
// `app/api/search/route.ts` exports `revalidate = false` plus a `GET` returning the slimmed export, so
// `next build` prerenders the Orama index export as a static asset. Next 16.4.3
// writes the body of a prerendered route handler beside its route as
// `.next/server/app/api/search.body` (and the headers as `search.meta`); that
// path was confirmed by inspecting a real build and is pinned by
// scripts/verify-search-index.test.mjs, in the test titled:
// "reads the prerendered body from .next/server/app/api/search.body"
// Vercel's Next adapter relocates prerender output, so scripts/lib/next-output.mjs
// also looks under .next/server and .vercel/output and, last, fetches the route
// from `next start`. If every lookup fails this script fails loudly instead of passing.
//
// What it proves about the exported JSON (it is the contract the browser loads):
//   1. it is an Orama "advanced" export;
//   2. there is one page document per MDX page, derived from content/docs (every
//      .mdx file) and cross-checked against the components meta.json page list;
//   3. known headings are searchable documents (a heading-level index exists);
//   4. no code-fence text leaked in (Q3: code fences are not indexed);
//   5. component prop names are searchable under the page's Props heading;
//   6. the export stays inside the size ceilings below;
//   7. no page document exists for a URL with no MDX file (a stale page);
//   8. the built CSS (.next/static/chunks/*.css) carries the search dialog's
//      prefers-reduced-motion rule, the active-result contrast rule and the
//      forced-colors active-result outline.
//
// Size ceilings (deviation from the plan's 400 KB raw, recorded in PROGRESS):
// Orama's term-frequency and radix-tree data dominate the export, so no content
// choice gets the raw body under 400 KB. The 400 KB limit is therefore applied to
// the gzipped size, which is what a browser downloads, and a raw ceiling with
// headroom catches runaway growth. The index is slimmed in lib/search-index.ts
// (see PROGRESS, "Docs search index slimming"): the build of 2026-11-28 measured
// 1,098,602 B raw and 208,147 B gzip for 31 pages (it was 2,293,015 B and 407,725 B
// before the slimming), so the gzip ceiling then left about
// 200 KB and the raw ceiling about 1.4 MB. Both were raised on 2026-12-17 (see the constants).
//
// Run after `next build` (the docs `build` script does). Exits non-zero with a
// message naming every failed expectation.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import {
  fetchRoutesFromNextStart,
  fetchStylesheetsFromNextStart,
  findBuiltCssFiles,
  findPrerenderedBody,
} from './lib/next-output.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ROUTE = 'api/search';
const contentDir = join(root, 'content', 'docs');
const cssDirs = [
  join(root, '.next', 'static', 'chunks'),
  join(root, '.vercel', 'output', 'static', '_next', 'static', 'chunks'),
];

// Raised 2026-12-17 (developer decision, before Data Display): the index reached 405,365 B gzip
// against 409,600 B, and the remaining phases add about 25 pages. Revisit at the v1 gate.
export const MAX_RAW_BYTES = 3_500_000;
export const MAX_GZIP_BYTES = 640_000;

const KNOWN_HEADINGS = ['/docs/components/text#sizes', '/docs/components/text#props'];
const SAMPLE_PROPS = { url: '/docs/components/text#props', names: ['lineClamp', 'colorScheme'] };
// Text copied from a real fenced block on /docs/components/text; it must never
// appear in any indexed document.
const CODE_FENCE_TEXT = "import { Text } from '@panux-ui/react'";
const CODE_FENCE_PATTERN = /\bfrom ['"]@panux-ui\//;

const failures = [];
const fail = (message) => failures.push(message);

function listMdx(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listMdx(full));
    else if (entry.endsWith('.mdx')) out.push(full);
  }
  return out;
}

/** `content/docs/components/text.mdx` -> `/docs/components/text`; `index.mdx` -> its directory. */
function urlForFile(file) {
  const parts = relative(contentDir, file).split(sep);
  const last = parts.pop().replace(/\.mdx$/, '');
  if (last !== 'index') parts.push(last);
  return ['/docs', ...parts].join('/');
}

/** True for bytes that parse to an Orama export (used to pick a relocated body; the plain path is never filtered). */
function looksLikeSearchExport(bytes) {
  try {
    const parsed = JSON.parse(bytes.toString('utf8'));
    return typeof parsed === 'object' && parsed !== null && parsed.type === 'advanced';
  } catch {
    return false;
  }
}

let raw;
const found = findPrerenderedBody(root, ROUTE, looksLikeSearchExport);
if (found) {
  raw = found.bytes;
  if (found.how !== 'plain Next output') {
    process.stdout.write(`verify-search-index: body found in ${found.how}: ${relative(root, found.path).split(sep).join('/')}\n`);
  }
} else {
  const served = await fetchRoutesFromNextStart(root, [ROUTE]);
  if (served?.get(ROUTE)?.length) {
    raw = served.get(ROUTE);
    process.stdout.write('verify-search-index: body fetched from `next start` (no prerender file on disk)\n');
  }
}
if (!raw) {
  console.error(
    'verify-search-index: FAIL: .next/server/app/api/search.body does not exist, and no relocated copy ' +
      'under .next/server or .vercel/output and no `next start` response could be found; run `next build` first ' +
      '(Next prerender output path changed?)',
  );
  process.exit(1);
}

let body;
try {
  body = JSON.parse(raw.toString('utf8'));
} catch {
  console.error('verify-search-index: FAIL: /api/search body is not JSON');
  process.exit(1);
}

if (typeof body !== 'object' || body === null) {
  console.error('verify-search-index: FAIL: /api/search body is not a JSON object');
  process.exit(1);
}

if (body.type !== 'advanced') {
  fail(`export type is ${JSON.stringify(body.type)}, expected "advanced"`);
}

const documents = Object.values(body?.docs?.docs ?? {});
if (documents.length === 0) fail('no documents in the export (Orama export format changed?)');
const pageUrls = new Set(documents.filter((d) => d.type === 'page').map((d) => d.url));

const expectedUrls = new Set(listMdx(contentDir).map(urlForFile));
// Cross-check: every page the components meta.json lists must exist as a file
// (and so as an expected index page); an entry with no file is a docs bug.
const componentsMeta = JSON.parse(readFileSync(join(contentDir, 'components', 'meta.json'), 'utf8'));
for (const entry of componentsMeta.pages ?? []) {
  if (entry.startsWith('---')) continue;
  expectedUrls.add(entry === 'index' ? '/docs/components' : `/docs/components/${entry}`);
}
for (const url of expectedUrls) {
  if (!pageUrls.has(url)) fail(`no page document for ${url}`);
}

for (const url of pageUrls) {
  if (!expectedUrls.has(url)) fail(`stale page document for ${url} (no MDX file)`);
}

for (const url of KNOWN_HEADINGS) {
  if (!documents.some((d) => d.type === 'heading' && d.url === url)) {
    fail(`known heading ${url} is not indexed`);
  }
}

for (const d of documents) {
  const content = typeof d.content === 'string' ? d.content : '';
  if (content.includes(CODE_FENCE_TEXT) || CODE_FENCE_PATTERN.test(content)) {
    fail(`code-fence text leaked into the index (${d.url}): ${JSON.stringify(content.slice(0, 80))}`);
    break;
  }
}

// Defence in depth for the search dialog's result renderer (PanuxSearchDialog
// renders content as inert text and maps only <mark>): the index itself must
// carry no markup-looking text outside inline-code spans, and every result URL
// must be a same-site docs path with no `external` flag (the dialog would open
// an external result with window.open). Inline-code spans are removed first
// because prose legitimately documents tags such as `<Text>` inside backticks.
const MARKUP_PATTERN = /<[A-Za-z!/]|&lt;|\\</;
const DOCS_URL_PATTERN = /^\/docs(\/[a-z0-9-]+)*(#[a-z0-9-]+)?$/;
let markupReported = false;
let urlReported = false;
for (const d of documents) {
  const content = typeof d.content === 'string' ? d.content : '';
  if (!markupReported && MARKUP_PATTERN.test(content.replace(/`[^`]*`/g, ''))) {
    markupReported = true;
    fail(`markup-looking text outside inline code in the index (${d.url}): ${JSON.stringify(content.slice(0, 80))}`);
  }
  if (!urlReported && (typeof d.url !== 'string' || !DOCS_URL_PATTERN.test(d.url) || d.external !== undefined)) {
    urlReported = true;
    fail(`document has a url outside the same-site docs paths or an external flag: ${JSON.stringify(d.url)}`);
  }
}

const propsDocs = documents.filter((d) => d.url === SAMPLE_PROPS.url);
for (const name of SAMPLE_PROPS.names) {
  if (!propsDocs.some((d) => typeof d.content === 'string' && d.content.split(/\s+/).includes(name))) {
    fail(`prop name ${name} is not indexed under ${SAMPLE_PROPS.url}`);
  }
}

const SEARCH_CSS_RULES = [
  /prefers-reduced-motion:\s*reduce\)\s*\{\s*\[data-docs-search\]\s*\{[^}]*animation:\s*none/,
  /\[data-docs-search=['"]?list['"]?\]\s*\[role=['"]?option['"]?\]\[aria-selected=['"]?true['"]?\]/,
];
const readCss = () =>
  [...cssDirs
    .filter((dir) => existsSync(dir))
    .flatMap((dir) => readdirSync(dir).filter((file) => file.endsWith('.css')).map((file) => join(dir, file))),
  ...findBuiltCssFiles(root)]
    .filter((file, index, all) => all.indexOf(file) === index)
    .map((file) => readFileSync(file, 'utf8'))
    .join('\n');
let builtCss = readCss();
// A host that moves or drops the CSS files (the Vercel adapter) still serves them: read
// the stylesheets the finished build links from `next start` before calling them missing.
if (!SEARCH_CSS_RULES.every((rule) => rule.test(builtCss))) {
  const served = await fetchStylesheetsFromNextStart(root);
  if (served) builtCss += '\n' + served;
}
if (!SEARCH_CSS_RULES.every((rule) => rule.test(builtCss))) {
  const seen = findBuiltCssFiles(root).map((file) => relative(root, file).split(sep).join('/'));
  console.error(
    `verify-search-index: built CSS files seen (${seen.length}, ${builtCss.length} chars read): ${seen.slice(0, 12).join(', ') || 'none'}`,
  );
}
if (!/prefers-reduced-motion:\s*reduce\)\s*\{\s*\[data-docs-search\]\s*\{[^}]*animation:\s*none/.test(builtCss)) {
  fail('built CSS has no prefers-reduced-motion rule for [data-docs-search] (app/fumadocs-theme.css)');
}
if (!/\[data-docs-search=['"]?list['"]?\]\s*\[role=['"]?option['"]?\]\[aria-selected=['"]?true['"]?\]/.test(builtCss)) {
  fail('built CSS has no active-result contrast rule for [data-docs-search=list] (app/fumadocs-theme.css)');
}
if (
  !/forced-colors:\s*active\)\s*\{\s*\[data-docs-search=['"]?list['"]?\]\s*\[role=['"]?option['"]?\]\[aria-selected=['"]?true['"]?\]\s*\{[^}]*outline:/.test(
    builtCss,
  )
) {
  fail('built CSS has no forced-colors outline rule for the active result (app/fumadocs-theme.css)');
}

const gzipBytes = gzipSync(raw).length;
if (raw.length > MAX_RAW_BYTES) fail(`raw size ${raw.length} B exceeds ${MAX_RAW_BYTES} B`);
if (gzipBytes > MAX_GZIP_BYTES) fail(`gzip size ${gzipBytes} B exceeds ${MAX_GZIP_BYTES} B`);

if (failures.length > 0) {
  console.error('verify-search-index: FAIL:');
  for (const message of failures) console.error(`  - ${message}`);
  process.exit(1);
}
process.stdout.write(
  `verify-search-index: OK (${expectedUrls.size} pages, ${documents.length} documents, ${raw.length} B raw, ${gzipBytes} B gzip)\n`,
);
