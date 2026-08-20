// @vitest-environment node
//
// This test shells out to esbuild (via tsup) to produce real build output.
// esbuild's environment invariant check fails under jsdom (the package's
// default test environment, set in ../vitest.config.ts) because jsdom's
// patched globals (e.g. TextEncoder) don't satisfy esbuild's assumptions —
// this file needs the real Node environment instead.
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { vanillaExtractPlugin } from '@vanilla-extract/esbuild-plugin';
import { build } from 'tsup';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { panuxUiIdentifiers } from '../vanilla-extract-identifiers';

/**
 * Regression guard for the cross-component CSS class-name collision fixed in
 * ../vanilla-extract-identifiers.ts: `panuxUiIdentifiers` must always fold
 * `hash` into the emitted class name, even when a vanilla-extract `debugId`
 * is present, because `debugId` reflects a variant's *key path*
 * (e.g. `size-md`) which is NOT unique across recipes — Container, Text, and
 * Heading each have their own `size-md`/`size-lg` variant. Dropping `hash`
 * collapsed those into one literal class name, so the cascade resolved to
 * whichever component's stylesheet happened to load last.
 *
 * This test builds every component's real CSS output through the same
 * esbuild + vanilla-extract pipeline as the published package (skipping
 * `dts`/sourcemaps, which don't affect class names, to keep this test fast)
 * and asserts no `.panux-*` class name is emitted by more than one
 * component's stylesheet. This is the only kind of test that catches this
 * class of bug — component unit tests assert class-name *strings* in jsdom,
 * which has no CSS engine and can't see a cascade collision.
 *
 * `componentDirs`/`kebabCase`/the entry-map shape are duplicated (not
 * imported) from ../tsup.config.ts, matching the precedent already
 * documented there and in src/index.test.ts: this is a build-time script,
 * not part of the published package, so the two can't share a module
 * without adding a dev-only export surface just for this.
 */

function kebabCase(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

const packageRoot = join(__dirname, '..');
const srcDir = join(packageRoot, 'src');
const outDir = join(tmpdir(), `panux-ui-react-css-scoping-${process.pid}`);

const componentDirs = readdirSync(srcDir, { withFileTypes: true })
  .filter((dirent) => dirent.isDirectory() && dirent.name !== 'styles')
  .map((dirent) => dirent.name);

const entry: Record<string, string> = {};
for (const dir of componentDirs) {
  const subpath = kebabCase(dir);
  entry[subpath] = dir === 'ThemeProvider' ? `src/${dir}/index.ts` : `src/${dir}/${dir}.tsx`;
}

describe('CSS class-name scoping across components (build-output guard)', () => {
  beforeAll(async () => {
    process.chdir(packageRoot);
    await build({
      entry,
      format: ['esm'],
      dts: false,
      sourcemap: false,
      clean: true,
      splitting: false,
      external: ['react', 'react-dom'],
      outDir,
      silent: true,
      esbuildPlugins: [vanillaExtractPlugin({ identifiers: panuxUiIdentifiers })],
    });
  }, 60_000);

  afterAll(() => {
    rmSync(outDir, { recursive: true, force: true });
  });

  it('emits no .panux-* class name shared by more than one component', () => {
    const classNameOwners = new Map<string, Set<string>>();

    for (const dir of componentDirs) {
      const subpath = kebabCase(dir);
      const cssPath = join(outDir, `${subpath}.css`);
      let css: string;
      try {
        css = readFileSync(cssPath, 'utf-8');
      } catch {
        // A component whose recipe emits no CSS output has nothing to scope-check.
        continue;
      }
      for (const match of css.matchAll(/^\.([a-zA-Z0-9-]+)\s*\{/gm)) {
        const className = match[1];
        if (!classNameOwners.has(className)) classNameOwners.set(className, new Set());
        classNameOwners.get(className)?.add(dir);
      }
    }

    const collisions = Array.from(classNameOwners.entries())
      .filter(([, owners]) => owners.size > 1)
      .map(([className, owners]) => `"${className}" emitted by: ${Array.from(owners).join(', ')}`);

    expect(collisions).toEqual([]);
  });
});
