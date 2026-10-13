// @vitest-environment node
//
// Shells out to esbuild (via tsup); needs the real Node environment, see the
// header of verify-css-scoping.test.ts.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'tsup';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { clientEntryExternalsPlugin } from '../client-entry-externals-plugin';
import { preserveDirectivesPlugin } from '../preserve-directives-plugin';

/**
 * Fixture-based unit test of clientEntryExternalsPlugin (R5). The real-build
 * guards (verify-rsc-import-graph.test.ts, verify-css-scoping.test.ts) only ever
 * see the one client entry that exists today, `theme-provider`, so on their own
 * they cannot tell "detects client entries by reading directives" from "special
 * cases the name theme-provider". Here the client entries are named `widget`
 * (own directive, entry is a directory barrel like ThemeProvider/index.ts) and
 * `gadget` (the entry file has NO directive of its own; a transitively imported
 * file has a single-quoted one), and nothing is called theme-provider.
 *
 * Fixture layout (src/):
 *   index.ts            barrel: imports Widget, Gadget, Plain
 *   Widget/index.ts     entry `widget`; Widget.tsx opens with "use client"
 *   Widget/helper.ts    imports ./index (a cycle inside the client entry's own dir)
 *   Gadget/Gadget.ts    entry `gadget`; ./inner.ts opens with 'use client'
 *   Plain/Plain.tsx     entry `plain`, a server entry
 */

const packageRoot = join(__dirname, '..');
// Inside packages/react/node_modules (git-ignored, same drive as the package):
// preserveDirectivesPlugin matches esbuild metafile keys relative to cwd, which
// only lines up for an output dir under the package, not for one in the OS tmp dir.
mkdirSync(join(packageRoot, 'node_modules', '.cache'), { recursive: true });
const root = mkdtempSync(
  join(packageRoot, 'node_modules', '.cache', 'panux-ui-client-entry-plugin-'),
);
const srcDir = join(root, 'src');
const originalCwd = process.cwd();

function write(relative: string, contents: string): void {
  const file = join(srcDir, relative);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, contents);
}

const entries = (overrides: Record<string, string> = {}): Record<string, string> => ({
  index: join(srcDir, 'index.ts'),
  widget: join(srcDir, 'Widget', 'index.ts'),
  gadget: join(srcDir, 'Gadget', 'Gadget.ts'),
  plain: join(srcDir, 'Plain', 'Plain.tsx'),
  ...overrides,
});

let buildCounter = 0;

/** Builds the fixture; returns the output dir. `formats` default to both. */
async function buildFixture(
  entryMap: Record<string, string>,
  formats: Array<'esm' | 'cjs'> = ['esm', 'cjs'],
): Promise<string> {
  const outDir = join(root, `out-${(buildCounter += 1)}`);
  await build({
    config: false,
    entry: entryMap,
    format: formats,
    dts: false,
    sourcemap: false,
    clean: true,
    splitting: false,
    outDir,
    silent: true,
    esbuildPlugins: [clientEntryExternalsPlugin(entryMap), preserveDirectivesPlugin()],
  });
  return outDir;
}

const read = (outDir: string, file: string): string => readFileSync(join(outDir, file), 'utf8');
const hasDirective = (code: string): boolean => /^\s*(["'])use client\1/.test(code);

beforeAll(() => {
  process.chdir(packageRoot);
  write(
    'index.ts',
    [
      "export { Widget } from './Widget';",
      "export { Gadget } from './Gadget/Gadget';",
      "export { Plain } from './Plain/Plain';",
      '',
    ].join('\n'),
  );
  write('Widget/index.ts', "export { Widget } from './Widget';\n");
  write(
    'Widget/Widget.tsx',
    "'use client';\nimport { helperMarker, getEntry } from './helper';\nexport const Widget = { marker: 'WIDGET_IMPL_MARKER', helperMarker, getEntry };\n",
  );
  write(
    'Widget/helper.ts',
    "import * as entry from './index';\nexport const helperMarker = 'WIDGET_HELPER_MARKER';\nexport const getEntry = () => entry;\n",
  );
  write(
    'Gadget/Gadget.ts',
    "import { inner } from './inner';\nexport const Gadget = { marker: 'GADGET_IMPL_MARKER', inner };\n",
  );
  write('Gadget/inner.ts', "'use client';\nexport const inner = 'GADGET_INNER_MARKER';\n");
  write('Plain/Plain.tsx', "export const Plain = 'PLAIN_IMPL_MARKER';\n");
});

afterAll(() => {
  process.chdir(originalCwd);
  rmSync(root, { recursive: true, force: true });
});

describe('clientEntryExternalsPlugin (fixture build, no entry is named theme-provider)', () => {
  let outDir: string;

  beforeAll(async () => {
    outDir = await buildFixture(entries());
  }, 60_000);

  it('detects client entries by reading directives: the barrel re-exports ./widget and ./gadget instead of inlining them (ESM)', () => {
    const index = read(outDir, 'index.js');
    expect(index).toMatch(/from\s*["']\.\/widget\.js["']/);
    expect(index).toMatch(/from\s*["']\.\/gadget\.js["']/);
    expect(index).not.toContain('WIDGET_IMPL_MARKER');
    expect(index).not.toContain('WIDGET_HELPER_MARKER');
    expect(index).not.toContain('GADGET_IMPL_MARKER');
    expect(index).not.toContain('GADGET_INNER_MARKER');
  });

  it('rewrites to the .cjs sibling in the CJS build', () => {
    const index = read(outDir, 'index.cjs');
    expect(index).toMatch(/require\(["']\.\/widget\.cjs["']\)/);
    expect(index).toMatch(/require\(["']\.\/gadget\.cjs["']\)/);
    expect(index).not.toMatch(/["']\.\/(widget|gadget)\.js["']/);
    expect(index).not.toContain('WIDGET_IMPL_MARKER');
    expect(index).not.toContain('GADGET_INNER_MARKER');
  });

  it('leaves the barrel without a directive and keeps server entries inlined (so index.css stays a superset)', () => {
    for (const file of ['index.js', 'index.cjs']) {
      const index = read(outDir, file);
      expect(hasDirective(index), `${file} directive`).toBe(false);
      expect(index, `${file} inlines the server entry`).toContain('PLAIN_IMPL_MARKER');
      expect(index, `${file} does not import the server entry`).not.toMatch(
        /["']\.\/plain\.(js|cjs)["']/,
      );
    }
  });

  it('keeps the directive on each client entry itself (also when it comes from a transitively imported file)', () => {
    for (const file of ['widget.js', 'widget.cjs', 'gadget.js', 'gadget.cjs']) {
      expect(hasDirective(read(outDir, file)), file).toBe(true);
    }
    for (const file of ['plain.js', 'plain.cjs', 'index.js', 'index.cjs']) {
      expect(hasDirective(read(outDir, file)), file).toBe(false);
    }
  });

  it("does not rewrite an import made from inside the client entry's own directory", () => {
    // Widget/helper.ts imports ./index (the entry file itself). Rewriting that
    // would make widget.js import ./widget.js, i.e. itself.
    for (const file of ['widget.js', 'widget.cjs']) {
      const widget = read(outDir, file);
      expect(widget, file).not.toMatch(/["']\.\/widget\.(js|cjs)["']/);
      expect(widget, file).toContain('WIDGET_HELPER_MARKER');
      expect(widget, file).toContain('WIDGET_IMPL_MARKER');
    }
    for (const file of ['gadget.js', 'gadget.cjs']) {
      const gadget = read(outDir, file);
      expect(gadget, file).not.toMatch(/["']\.\/gadget\.(js|cjs)["']/);
      expect(gadget, file).toContain('GADGET_INNER_MARKER');
    }
  });

  it('barrel and client-entry subpath are the same module instance (CJS require)', () => {
    const require = createRequire(join(outDir, 'noop.cjs'));
    const barrel = require(join(outDir, 'index.cjs'));
    const widget = require(join(outDir, 'widget.cjs'));
    const gadget = require(join(outDir, 'gadget.cjs'));
    expect(barrel.Widget).toBe(widget.Widget);
    expect(barrel.Gadget).toBe(gadget.Gadget);
    expect(barrel.Plain).toBe('PLAIN_IMPL_MARKER');
  });

  it('barrel and client-entry subpath are the same module instance (native ESM import)', () => {
    // Native Node in a child process (vitest's own import() goes through vite-node).
    const url = (file: string) => JSON.stringify(pathToFileURL(join(outDir, file)).href);
    const script = [
      `const b = await import(${url('index.js')});`,
      `const w = await import(${url('widget.js')});`,
      `const g = await import(${url('gadget.js')});`,
      'console.log(JSON.stringify([b.Widget === w.Widget, b.Gadget === g.Gadget, typeof w.Widget]));',
    ].join('\n');
    const result = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
      encoding: 'utf8',
    });
    expect(JSON.parse(result.trim())).toEqual([true, true, 'object']);
  });
});

describe('clientEntryExternalsPlugin edge cases', () => {
  it('is inert when no entry declares "use client" (the barrel inlines everything, no failure)', async () => {
    write('NoClient/index.ts', "export { Plain } from '../Plain/Plain';\n");
    const outDir = await buildFixture(
      { index: join(srcDir, 'NoClient', 'index.ts'), plain: join(srcDir, 'Plain', 'Plain.tsx') },
      ['esm'],
    );
    const index = read(outDir, 'index.js');
    expect(index).toContain('PLAIN_IMPL_MARKER');
    expect(hasDirective(index)).toBe(false);
  }, 60_000);

  it('fails the build loudly when client entries exist but the barrel imports none of them (inert plugin)', async () => {
    write('Lonely/index.ts', "export { Plain } from '../Plain/Plain';\n");
    await expect(
      buildFixture(
        {
          index: join(srcDir, 'Lonely', 'index.ts'),
          widget: join(srcDir, 'Widget', 'index.ts'),
          plain: join(srcDir, 'Plain', 'Plain.tsx'),
        },
        ['esm'],
      ),
    ).rejects.toThrow(
      /client-entry-externals: widget declare "use client" but no import of them was rewritten/,
    );
  }, 60_000);

  it("fails the build with a specific error when an outside file imports a file inside a client entry's directory instead of the entry", async () => {
    write('Sneaky/index.ts', "export { Widget } from '../Widget/Widget';\n");
    await expect(
      buildFixture(
        { index: join(srcDir, 'Sneaky', 'index.ts'), widget: join(srcDir, 'Widget', 'index.ts') },
        ['esm'],
      ),
    ).rejects.toThrow(/from inside the client entry "widget" directory; import the entry/);
  }, 60_000);

  it('follows a dynamic import() with a literal specifier when looking for "use client"', async () => {
    write('Dyn/Dyn.ts', "export const Dyn = () => import('../Gadget/inner');\n");
    write('DynBarrel/index.ts', "export { Dyn } from '../Dyn/Dyn';\n");
    const outDir = await buildFixture(
      { index: join(srcDir, 'DynBarrel', 'index.ts'), dyn: join(srcDir, 'Dyn', 'Dyn.ts') },
      ['esm'],
    );
    // `dyn` is a client entry (reached through the dynamic import), so the barrel
    // imports ./dyn.js instead of inlining it.
    expect(read(outDir, 'index.js')).toMatch(/from\s*["']\.\/dyn\.js["']/);
  }, 60_000);

  it('does not require a barrel entry: client entries without an `index` entry build without the loud failure', async () => {
    const outDir = await buildFixture(
      { widget: join(srcDir, 'Widget', 'index.ts'), plain: join(srcDir, 'Plain', 'Plain.tsx') },
      ['esm'],
    );
    expect(hasDirective(read(outDir, 'widget.js'))).toBe(true);
  }, 60_000);

  // Windows: esbuild resolves to backslash paths whose drive-letter casing can
  // differ from the entry map's (process.cwd() vs tsup's own normalisation).
  // The plugin lower-cases the drive letter and forward-slashes both sides.
  it.skipIf(process.platform !== 'win32')(
    'matches client entries however the entry map spells the path (flipped drive-letter case, forward slashes)',
    async () => {
      const flip = (path: string): string =>
        path.replace(/^[A-Za-z]:/, (drive) =>
          drive === drive.toLowerCase() ? drive.toUpperCase() : drive.toLowerCase(),
        );
      const entryMap = entries();
      const spelled = Object.fromEntries(
        // Every entry except the barrel is respelled (flipped drive-letter case, forward
        // slashes); the barrel keeps esbuild's own spelling, so the resolved import path and
        // the map key disagree unless both are normalised.
        Object.entries(entryMap).map(([name, file]) => [
          name,
          name === 'index' ? file : flip(file).replace(/\\/g, '/'),
        ]),
      );
      const outDir = await buildFixture(spelled, ['esm']);
      const index = read(outDir, 'index.js');
      expect(index).toMatch(/from\s*["']\.\/widget\.js["']/);
      expect(index).not.toContain('WIDGET_IMPL_MARKER');
      expect(read(outDir, 'widget.js')).not.toMatch(/["']\.\/widget\.js["']/);
    },
    60_000,
  );
});
