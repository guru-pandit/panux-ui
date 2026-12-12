import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import pkg from '../package.json';
import { version } from './index';

describe('@panux-ui/react', () => {
  it('exposes a version placeholder', () => {
    expect(version).toBe('0.0.0');
  });
});

/**
 * Bidirectional guard for the subpath-export convention documented in
 * .claude/context/api-conventions.md §Package Export Conventions: every
 * component directory under src/ must have a matching `exports` subpath in
 * package.json, and every subpath in package.json must resolve back to a
 * real source file. This is what makes the convention enforced by CI rather
 * than just documented — see CLAUDE.md §Per-Component Deliverable Checklist
 * item 6.
 *
 * kebabCase is duplicated (deliberately, not imported) from
 * tsup.config.ts's own copy — see the comment there for why the two aren't
 * shared via a module.
 */
function kebabCase(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

const srcDir = resolve(__dirname);

describe('package.json exports <-> src/ subpath convention', () => {
  const componentDirs = readdirSync(srcDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== 'styles')
    .map((entry) => entry.name);

  const exportsMap = (pkg as { exports: Record<string, unknown> }).exports;

  it.each(componentDirs)('src/%s has a matching package.json exports subpath', (dir) => {
    const subpath = `./${kebabCase(dir)}`;
    expect(exportsMap).toHaveProperty(subpath);
  });

  const subpathEntries = Object.entries(exportsMap).filter(
    ([key]) => key !== '.' && key !== './styles.css' && key !== './package.json',
  );

  it('has no subpath entries beyond the component directories (no orphans)', () => {
    const expectedSubpaths = componentDirs.map((dir) => `./${kebabCase(dir)}`).sort();
    const actualSubpaths = subpathEntries.map(([key]) => key).sort();
    expect(actualSubpaths).toEqual(expectedSubpaths);
  });

  it.each(subpathEntries)('exports[%s] resolves to a real source file', (subpath, value) => {
    // ThemeProvider spans two files behind its own src/ThemeProvider/index.ts
    // barrel; every other directory's public surface is its single
    // `<Dir>/<Dir>.tsx` file — mirrors tsup.config.ts's entry map.
    const dir = componentDirs.find((d) => `./${kebabCase(d)}` === subpath);
    if (!dir) throw new Error(`no src/ directory maps to ${subpath}`);
    const sourceFile =
      dir === 'ThemeProvider'
        ? resolve(srcDir, dir, 'index.ts')
        : resolve(srcDir, dir, `${dir}.tsx`);
    expect(existsSync(sourceFile), `${sourceFile} does not exist`).toBe(true);

    // Nested conditions, so a CJS consumer resolves `.d.cts` and an ESM consumer `.d.ts`
    // (attw "Masquerading as ESM" otherwise); `scripts/check-packages.mjs` runs attw and publint.
    const name = subpath.replace('./', '');
    expect(value).toEqual({
      import: { types: `./dist/${name}.d.ts`, default: `./dist/${name}.js` },
      require: { types: `./dist/${name}.d.cts`, default: `./dist/${name}.cjs` },
    });
    expect(Object.keys(value as object)).toEqual(['import', 'require']);
  });
});

/**
 * R5 identity guard (source level). The barrel and the `./theme-provider`
 * subpath must hand out the SAME ThemeProvider/useTheme/ThemeScript, because a
 * second copy would carry a second ThemeContext and `useTheme` from one path
 * would throw under `ThemeProvider` from the other. The built-output half of
 * this is pinned by "re-exports the identical ThemeProvider, useTheme and
 * ThemeScript (CJS)" and "re-exports the identical ThemeProvider, useTheme and
 * ThemeScript (native ESM)" in scripts/verify-barrel-identity.test.ts, which
 * execute the real build, and by "the barrel re-exports the theme-provider
 * output and contains none of ThemeProvider's implementation" in
 * scripts/verify-rsc-import-graph.test.ts, which reads it.
 */
describe('barrel and ./theme-provider share one module instance', () => {
  it('re-exports the identical ThemeProvider, useTheme and ThemeScript', async () => {
    const barrel = await import('./index');
    const subpath = await import('./ThemeProvider');
    expect(barrel.ThemeProvider).toBe(subpath.ThemeProvider);
    expect(barrel.useTheme).toBe(subpath.useTheme);
    expect(barrel.ThemeScript).toBe(subpath.ThemeScript);
  });
});
