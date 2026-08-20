// Generates content/docs/components/meta.json from apps/docs/lib/component-registry.json
// — the single source of truth for the Components sidebar AND the
// /docs/components index card grid (ComponentsIndex.tsx reads the registry
// directly; this script only derives the sidebar's meta.json from it). See
// .claude/context/architecture.md §Where New Code Goes ("Docs component
// registry entry").
//
// This is a plain Node ESM script (like generate-props-tables.mjs), so it
// reads apps/docs/lib/component-registry.json directly via JSON.parse rather
// than importing apps/docs/lib/component-registry.ts — Node's default ESM
// loader has no TypeScript support and this repo doesn't carry a
// tsx/ts-node/jiti devDependency to add one (CLAUDE.md: "Do NOT add packages
// without flagging"). component-registry.ts is a thin typed wrapper around
// the same JSON for the React/Next side — see its own header comment.
//
// FAILS THE BUILD (non-zero exit) if:
//  1. a registry entry has no matching content/docs/components/<slug>.mdx page
//  2. an MDX page under content/docs/components/ (other than index.mdx) has no registry entry
//  3. a registry entry's `description` drifts from its MDX page's frontmatter `description`
//  4. a component directory under packages/react/src/ (proxy for "exported from index.ts" —
//     every directory there is re-exported from src/index.ts per this codebase's convention,
//     verified independently by packages/react/src/index.test.ts's own guard test) has no
//     registry entry. `ThemeProvider` is deliberately excluded: it's a provider, not a
//     documented component in architecture.md's Component Scope table — it gets its own
//     coverage on the Theming tab instead (content/docs/theming/index.mdx).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const docsRoot = resolve(__dirname, '..');
const repoRoot = resolve(docsRoot, '../..');

const registry = JSON.parse(
  readFileSync(resolve(docsRoot, 'lib/component-registry.json'), 'utf8'),
);

const componentsContentDir = resolve(docsRoot, 'content/docs/components');
const reactSrcDir = resolve(repoRoot, 'packages/react/src');

const errors = [];

// --- Minimal frontmatter parser (no gray-matter dependency) --------------
// Every existing MDX page uses a flat `key: value` YAML frontmatter block —
// no nesting, no multiline values — so a line-based parser is sufficient and
// avoids adding a new dependency for this build-time-only script.
function parseFrontmatter(source) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source);
  if (!match) return {};
  const fields = {};
  for (const line of match[1].split(/\r?\n/)) {
    const fieldMatch = /^(\w+):\s*(.*)$/.exec(line);
    if (!fieldMatch) continue;
    const [, key, rawValue] = fieldMatch;
    fields[key] = rawValue.trim().replace(/^["']|["']$/g, '');
  }
  return fields;
}

function kebabCase(name) {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

// slug shape guard: `entry.slug` is interpolated straight into a
// content/docs/components/<slug>.mdx path below (and, in the Fumadocs source
// dir, resolved against the filesystem again downstream) — a value like
// `"../../../etc/passwd"` would otherwise traverse outside the components
// content dir. Accumulate into `errors[]` like every other drift check here
// (fail-closed, not a thrown exception) rather than resolving the path first.
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// 1 + 3: every registry entry has a page, and its description matches.
for (const entry of registry) {
  if (!SLUG_PATTERN.test(entry.slug)) {
    errors.push(`registry entry has an invalid slug ${JSON.stringify(entry.slug)} (must match ${SLUG_PATTERN})`);
    continue;
  }
  const mdxPath = resolve(componentsContentDir, `${entry.slug}.mdx`);
  let source;
  try {
    source = readFileSync(mdxPath, 'utf8');
  } catch {
    errors.push(`registry entry "${entry.slug}" has no MDX page at content/docs/components/${entry.slug}.mdx`);
    continue;
  }
  const frontmatter = parseFrontmatter(source);
  if (frontmatter.description !== entry.description) {
    errors.push(
      `registry entry "${entry.slug}" description drifts from its MDX page frontmatter:\n` +
        `  registry:    ${JSON.stringify(entry.description)}\n` +
        `  frontmatter: ${JSON.stringify(frontmatter.description ?? null)}`,
    );
  }
}

// 2. every MDX page (other than index.mdx, the /docs/components landing page
// itself) has a registry entry.
const registrySlugs = new Set(registry.map((entry) => entry.slug));
const mdxFiles = readdirSync(componentsContentDir, { withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.mdx') && entry.name !== 'index.mdx')
  .map((entry) => entry.name.replace(/\.mdx$/, ''));
for (const slug of mdxFiles) {
  if (!registrySlugs.has(slug)) {
    errors.push(`content/docs/components/${slug}.mdx has no registry entry in lib/component-registry.json`);
  }
}

// 4. every component directory under packages/react/src/ has a registry entry.
const EXCLUDED_DIRS = new Set(['styles', 'ThemeProvider']);
const componentDirs = readdirSync(reactSrcDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !EXCLUDED_DIRS.has(entry.name))
  .map((entry) => entry.name);
for (const dir of componentDirs) {
  const slug = kebabCase(dir);
  if (!registrySlugs.has(slug)) {
    errors.push(`packages/react/src/${dir} is exported from packages/react/src/index.ts but has no registry entry (expected slug "${slug}")`);
  }
}

if (errors.length > 0) {
  console.error(`[generate-docs-meta] ${errors.length} drift error(s):\n\n${errors.map((e) => `  - ${e}`).join('\n')}\n`);
  process.exit(1);
}

// --- Generate content/docs/components/meta.json ---------------------------
// Group headings are Fumadocs separator syntax (`---Name---` in `pages`),
// derived by walking the registry in its authored order and starting a new
// group whenever `category` changes — see component-registry.ts's header
// comment. `root: true` marks this folder as a tab root (Components tab),
// consumed by DocsLayout's default tab derivation in app/docs/layout.tsx.
// "index" is prepended first, matching every other hand-authored tab-root
// meta.json (get-started, styling, theming) — this is what makes Fumadocs
// treat content/docs/components/index.mdx as the tab's clickable
// landing/root page instead of falling through to the first component page.
const pages = ['index'];
let currentCategory = null;
for (const entry of registry) {
  if (entry.category !== currentCategory) {
    pages.push(`---${entry.category}---`);
    currentCategory = entry.category;
  }
  pages.push(entry.slug);
}

const meta = {
  title: 'Components',
  root: true,
  pages,
};

const metaJson = `${JSON.stringify(meta, null, 2)}\n`;
const metaPath = resolve(componentsContentDir, 'meta.json');

// --check (used by `pnpm test`, see package.json): compute in memory and
// diff against the committed file instead of writing — a stale committed
// meta.json should fail the test, not get silently rewritten as a side
// effect of running tests, which is how a dirty tree used to slip through
// CI. The writing invocation (no flag) stays reserved for predev/prebuild.
if (process.argv.includes('--check')) {
  let committed;
  try {
    committed = readFileSync(metaPath, 'utf8');
  } catch {
    committed = null;
  }
  if (committed !== metaJson) {
    console.error(
      '[generate-docs-meta] content/docs/components/meta.json is out of date with lib/component-registry.json.\n' +
        '  Run `node scripts/generate-docs-meta.mjs` (no --check) and commit the result.',
    );
    process.exit(1);
  }
  // eslint-disable-next-line no-console
  console.log('[generate-docs-meta] content/docs/components/meta.json is up to date.');
} else {
  writeFileSync(metaPath, metaJson);
  // eslint-disable-next-line no-console
  console.log(`[generate-docs-meta] generated content/docs/components/meta.json (${registry.length} component(s), ${new Set(registry.map((e) => e.category)).size} categor${new Set(registry.map((e) => e.category)).size === 1 ? 'y' : 'ies'})`);
}
