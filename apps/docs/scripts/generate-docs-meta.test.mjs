// Fixture-based failure-mode tests for generate-docs-meta.mjs.
//
// generate-docs-meta.mjs is a plain Node ESM script with hardcoded
// `resolve(__dirname, ...)` paths (docsRoot = apps/docs, repoRoot = two
// levels up) — it can't be `import`ed and driven with mocked fs, because it
// runs its checks as top-level side effects and calls `process.exit(1)` on
// drift. Instead, each test spawns a *copy* of the real script inside a
// throwaway directory tree that mirrors the repo's relative layout
// (tmp/apps/docs/scripts/generate-docs-meta.mjs, tmp/apps/docs/lib/…,
// tmp/packages/react/src/…) so `__dirname`-relative resolution lands inside
// the fixture, never the real repo.
//
// This exists specifically to verify the drift-checker script FAILS the
// build for each of its four documented failure modes (see the script's own
// header comment), not just that it exits 0 against the current, already-
// correct repo state — a checker only ever exercised on green input isn't
// actually tested. `apps/docs`'s `test` script (package.json) still runs the
// real script against the real repo separately; that's the "does the repo
// currently pass" check. This file is the "does the checker actually catch
// drift" check.
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';

const __dirname = dirname(fileURLToPath(import.meta.url));
const realScriptSource = readFileSync(resolve(__dirname, 'generate-docs-meta.mjs'), 'utf8');

const tmpRoots = [];

/**
 * Builds a fresh fixture tree:
 *   <tmp>/apps/docs/scripts/generate-docs-meta.mjs   (copy of the real script)
 *   <tmp>/apps/docs/lib/component-registry.json
 *   <tmp>/apps/docs/content/docs/components/<slug>.mdx
 *   <tmp>/packages/react/src/<ComponentDir>/
 *
 * `registry`, `mdxPages`, and `componentDirs` all default to a mutually
 * consistent ("green") baseline; each test overrides only the one axis it's
 * probing for drift.
 */
function makeFixture({
  registry = [
    { slug: 'widget', name: 'Widget', category: 'Layout', description: 'A test widget.' },
  ],
  mdxPages = registry.map((entry) => ({ slug: entry.slug, description: entry.description })),
  componentDirs = registry.map((entry) => entry.name.replace(/\s+/g, '')),
} = {}) {
  const root = mkdtempSync(join(tmpdir(), 'panux-docs-meta-'));
  tmpRoots.push(root);

  const scriptsDir = join(root, 'apps', 'docs', 'scripts');
  const libDir = join(root, 'apps', 'docs', 'lib');
  const componentsContentDir = join(root, 'apps', 'docs', 'content', 'docs', 'components');
  const reactSrcDir = join(root, 'packages', 'react', 'src');

  mkdirSync(scriptsDir, { recursive: true });
  mkdirSync(libDir, { recursive: true });
  mkdirSync(componentsContentDir, { recursive: true });
  mkdirSync(reactSrcDir, { recursive: true });

  writeFileSync(join(scriptsDir, 'generate-docs-meta.mjs'), realScriptSource);
  // The script imports the shared helpers from ./lib: copy them beside it.
  mkdirSync(join(scriptsDir, 'lib'), { recursive: true });
  for (const file of readdirSync(join(__dirname, 'lib'))) {
    writeFileSync(join(scriptsDir, 'lib', file), readFileSync(join(__dirname, 'lib', file)));
  }
  writeFileSync(join(libDir, 'component-registry.json'), JSON.stringify(registry, null, 2));

  for (const page of mdxPages) {
    writeFileSync(
      join(componentsContentDir, `${page.slug}.mdx`),
      `---\ntitle: ${page.slug}\ndescription: ${page.description}\n---\n\nBody content.\n`,
    );
  }

  for (const dir of componentDirs) {
    mkdirSync(join(reactSrcDir, dir), { recursive: true });
    writeFileSync(join(reactSrcDir, dir, `${dir}.tsx`), 'export const x = 1;\n');
  }

  return { root, scriptPath: join(scriptsDir, 'generate-docs-meta.mjs'), componentsContentDir };
}

function run(scriptPath, args = []) {
  const result = spawnSync(process.execPath, [scriptPath, ...args], { encoding: 'utf8' });
  return result;
}

after(() => {
  for (const root of tmpRoots) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe('generate-docs-meta.mjs — baseline', () => {
  it('exits 0 and writes meta.json when registry/MDX/component-dirs are consistent', () => {
    const { scriptPath, componentsContentDir } = makeFixture();
    const result = run(scriptPath);
    assert.equal(
      result.status,
      0,
      `expected exit 0, got ${result.status}\nstderr: ${result.stderr}`,
    );
    const meta = JSON.parse(readFileSync(join(componentsContentDir, 'meta.json'), 'utf8'));
    assert.equal(meta.root, true);
    assert.deepEqual(meta.pages, ['index', '---Layout---', 'widget']);
  });

  it('writes a one-line tab description for the mobile section dropdown', () => {
    const { scriptPath, componentsContentDir } = makeFixture();
    assert.equal(run(scriptPath).status, 0);
    const meta = JSON.parse(readFileSync(join(componentsContentDir, 'meta.json'), 'utf8'));
    assert.equal(typeof meta.description, 'string');
    assert.ok(meta.description.length > 0 && !meta.description.includes('\n'));
  });
});

describe('generate-docs-meta.mjs — categories exist only through registry entries', () => {
  it('emits no separator for a category (Forms) no entry carries, and one after Layout once an entry does', () => {
    const none = makeFixture();
    assert.equal(run(none.scriptPath).status, 0);
    const noneMeta = JSON.parse(readFileSync(join(none.componentsContentDir, 'meta.json'), 'utf8'));
    assert.ok(!noneMeta.pages.includes('---Forms---'));

    const some = makeFixture({
      registry: [
        { slug: 'widget', name: 'Widget', category: 'Layout', description: 'A test widget.' },
        { slug: 'input', name: 'Input', category: 'Forms', description: 'A test input.' },
      ],
    });
    assert.equal(run(some.scriptPath).status, 0);
    const someMeta = JSON.parse(readFileSync(join(some.componentsContentDir, 'meta.json'), 'utf8'));
    assert.deepEqual(someMeta.pages, ['index', '---Layout---', 'widget', '---Forms---', 'input']);
  });
});

describe('generate-docs-meta.mjs — failure mode 1: registry entry with no MDX page', () => {
  it('exits non-zero and reports the missing page', () => {
    const { scriptPath } = makeFixture({ mdxPages: [] });
    const result = run(scriptPath);
    assert.notEqual(result.status, 0, 'expected a non-zero exit code');
    assert.match(result.stderr, /registry entry "widget" has no MDX page/);
  });
});

describe('generate-docs-meta.mjs — failure mode 2: MDX page with no registry entry', () => {
  it('exits non-zero and reports the orphan MDX page', () => {
    const { scriptPath } = makeFixture({
      registry: [],
      mdxPages: [{ slug: 'widget', description: 'A test widget.' }],
      componentDirs: [],
    });
    const result = run(scriptPath);
    assert.notEqual(result.status, 0, 'expected a non-zero exit code');
    assert.match(result.stderr, /content\/docs\/components\/widget\.mdx has no registry entry/);
  });

  it('does not flag index.mdx as an orphan (the components landing page itself)', () => {
    const { scriptPath, componentsContentDir } = makeFixture({
      registry: [],
      mdxPages: [],
      componentDirs: [],
    });
    writeFileSync(
      join(componentsContentDir, 'index.mdx'),
      '---\ntitle: Components\ndescription: Index\n---\n',
    );
    const result = run(scriptPath);
    assert.equal(
      result.status,
      0,
      `index.mdx must be exempt from the orphan check\nstderr: ${result.stderr}`,
    );
  });
});

describe('generate-docs-meta.mjs — failure mode 3: description drift', () => {
  it('exits non-zero when registry description differs from MDX frontmatter description', () => {
    const { scriptPath } = makeFixture({
      registry: [
        {
          slug: 'widget',
          name: 'Widget',
          category: 'Layout',
          description: 'Registry description.',
        },
      ],
      mdxPages: [
        { slug: 'widget', description: 'A completely different frontmatter description.' },
      ],
    });
    const result = run(scriptPath);
    assert.notEqual(result.status, 0, 'expected a non-zero exit code');
    assert.match(result.stderr, /description drifts/);
    assert.match(result.stderr, /widget/);
  });
});

describe('generate-docs-meta.mjs — failure mode 4: exported component dir with no registry entry', () => {
  it('exits non-zero and reports the un-registered component directory', () => {
    const { scriptPath } = makeFixture({
      registry: [],
      mdxPages: [],
      componentDirs: ['Widget'],
    });
    const result = run(scriptPath);
    assert.notEqual(result.status, 0, 'expected a non-zero exit code');
    assert.match(
      result.stderr,
      /packages\/react\/src\/Widget is exported .* but has no registry entry \(expected slug "widget"\)/,
    );
  });

  it('does not require registry entries for the excluded styles/ or ThemeProvider dirs', () => {
    const { scriptPath } = makeFixture({
      registry: [],
      mdxPages: [],
      componentDirs: ['styles', 'ThemeProvider'],
    });
    const result = run(scriptPath);
    assert.equal(
      result.status,
      0,
      `styles/ and ThemeProvider must stay exempt\nstderr: ${result.stderr}`,
    );
  });
});

describe('generate-docs-meta.mjs — the non-component Validation dir (SV-1)', () => {
  it('does not require a registry entry for the Validation dir (a re-export subpath, not a component)', () => {
    const { scriptPath } = makeFixture({
      registry: [],
      mdxPages: [],
      componentDirs: ['Validation'],
    });
    const result = run(scriptPath);
    assert.equal(result.status, 0, `Validation must stay exempt\nstderr: ${result.stderr}`);
  });

  it('still requires a registry entry for any other unregistered dir next to Validation', () => {
    const { scriptPath } = makeFixture({
      registry: [],
      mdxPages: [],
      componentDirs: ['Validation', 'Widget'],
    });
    const result = run(scriptPath);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /packages\/react\/src\/Widget is exported/);
    assert.doesNotMatch(result.stderr, /packages\/react\/src\/Validation/);
  });
});

describe('generate-docs-meta.mjs — slug shape guard', () => {
  it('rejects a slug that could traverse outside the components content dir', () => {
    const { scriptPath } = makeFixture({
      registry: [
        {
          slug: '../../../etc/passwd',
          name: 'Widget',
          category: 'Layout',
          description: 'A test widget.',
        },
      ],
      mdxPages: [],
      componentDirs: [],
    });
    const result = run(scriptPath);
    assert.notEqual(result.status, 0, 'expected a non-zero exit code');
    assert.match(result.stderr, /invalid slug/);
  });

  it('rejects a slug with disallowed characters without throwing', () => {
    const { scriptPath } = makeFixture({
      registry: [
        { slug: 'Widget_2', name: 'Widget', category: 'Layout', description: 'A test widget.' },
      ],
      mdxPages: [],
      componentDirs: [],
    });
    const result = run(scriptPath);
    assert.notEqual(result.status, 0, 'expected a non-zero exit code');
    assert.match(result.stderr, /invalid slug/);
  });
});

describe('generate-docs-meta.mjs — --check mode', () => {
  it('exits 0 without rewriting meta.json when it is already up to date', () => {
    const { scriptPath, componentsContentDir } = makeFixture();
    // Establish a correct, committed meta.json first (the non-check write path).
    const writeResult = run(scriptPath);
    assert.equal(writeResult.status, 0, `setup write failed\nstderr: ${writeResult.stderr}`);
    const before = readFileSync(join(componentsContentDir, 'meta.json'), 'utf8');

    const checkResult = run(scriptPath, ['--check']);
    assert.equal(
      checkResult.status,
      0,
      `expected --check to pass on an up-to-date file\nstderr: ${checkResult.stderr}`,
    );
    const after = readFileSync(join(componentsContentDir, 'meta.json'), 'utf8');
    assert.equal(after, before, '--check must not rewrite the file');
  });

  it('exits non-zero when the committed meta.json is stale, without rewriting it', () => {
    const { scriptPath, componentsContentDir } = makeFixture();
    const staleContent = '{\n  "title": "Stale",\n  "root": true,\n  "pages": []\n}\n';
    writeFileSync(join(componentsContentDir, 'meta.json'), staleContent);

    const checkResult = run(scriptPath, ['--check']);
    assert.notEqual(checkResult.status, 0, 'expected --check to fail on a stale committed file');
    assert.match(checkResult.stderr, /out of date/);
    const after = readFileSync(join(componentsContentDir, 'meta.json'), 'utf8');
    assert.equal(
      after,
      staleContent,
      '--check must not rewrite the stale file even though it failed',
    );
  });
});

describe('generate-docs-meta.mjs — multiple simultaneous drifts', () => {
  it('reports every drift error, not just the first one found', () => {
    const { scriptPath } = makeFixture({
      registry: [
        {
          slug: 'widget',
          name: 'Widget',
          category: 'Layout',
          description: 'Registry description.',
        },
      ],
      mdxPages: [],
      componentDirs: ['Gadget'],
    });
    const result = run(scriptPath);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /registry entry "widget" has no MDX page/);
    assert.match(
      result.stderr,
      /packages\/react\/src\/Gadget is exported .* but has no registry entry/,
    );
  });
});

describe('generate-docs-meta.mjs — the EXCLUDED_DIRS allowlist has no stale entry', () => {
  it('every listed directory exists in the real packages/react/src (a mistyped or removed name is caught)', () => {
    const match = /const EXCLUDED_DIRS = new Set\(\[([^\]]*)\]\)/.exec(realScriptSource);
    assert.ok(match, 'the EXCLUDED_DIRS set literal was not found in the script');
    const names = [...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
    assert.ok(names.length > 0, 'the allowlist parsed to nothing');
    const realSrc = resolve(__dirname, '..', '..', '..', 'packages', 'react', 'src');
    for (const name of names) {
      assert.ok(
        existsSync(join(realSrc, name)),
        `EXCLUDED_DIRS lists "${name}" but packages/react/src/${name} does not exist`,
      );
    }
  });
});
