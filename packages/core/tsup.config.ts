import { existsSync, readdirSync } from 'node:fs';
import { defineConfig } from 'tsup';
import { entryExternalsPlugin } from './entry-externals-plugin';
import { preserveDirectivesPlugin } from './preserve-directives-plugin';

/**
 * PascalCase / camelCase directory name -> kebab-case subpath name, e.g.
 * `VisuallyHidden` -> `visually-hidden`, `useControllableState` ->
 * `use-controllable-state`, `warn` -> `warn`. Duplicated (deliberately, not
 * imported) in src/index.test.ts's subpath-export guard and in
 * scripts/verify-build.test.ts, same reasoning as packages/react's copy: this
 * is a build-time script, not part of the published package. The guard
 * re-derives the names independently and fails if package.json's exports map
 * drifts from src/.
 */
function kebabCase(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

// One subpath entry per primitive directory under src/ (e.g.
// `@panux-ui/core/slot` -> dist/slot.js), predictable output names driven by
// the directory name, not a hand-maintained list. A directory's public surface
// is its single `<Dir>/<Dir>.ts` or `<Dir>/<Dir>.tsx` file.
const primitiveDirs = readdirSync('src', { withFileTypes: true })
  .filter((dirent) => dirent.isDirectory())
  .map((dirent) => dirent.name);

const entry: Record<string, string> = { index: 'src/index.ts' };
for (const dir of primitiveDirs) {
  const file = ['.tsx', '.ts'].map((ext) => `src/${dir}/${dir}${ext}`).find((candidate) => existsSync(candidate));
  if (!file) throw new Error(`packages/core/src/${dir} has no ${dir}.ts or ${dir}.tsx entry file`);
  entry[kebabCase(dir)] = file;
}

/**
 * Two build decisions recorded here so they don't get silently "fixed":
 *
 * 1. `"use client"` is preserved per entry (`preserveDirectivesPlugin`, an
 *    identical copy of packages/react's), because esbuild drops a directive
 *    once its file is bundled into the middle of an output. `splitting: false`
 *    keeps that decision simple: each output is one entry's own bundle.
 * 2. Entries do not inline one another (`entryExternalsPlugin`): an import of
 *    another entry's source file becomes an external import of that entry's
 *    sibling output. So the barrel (`dist/index.js`) is re-exports only and
 *    carries no directive of its own, `VisuallyHidden` imports `./slot.js`
 *    instead of copying `Slot`, and module state (`warnOnce`'s `warned` set)
 *    exists once. Verified against the real build output by
 *    scripts/verify-build.test.ts.
 */
export default defineConfig({
  entry,
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  clean: true,
  splitting: false,
  // `@floating-ui/dom` is a runtime dependency that stays an external import in dist (G2 pin in scripts/verify-build.test.ts).
  external: ['react', 'react-dom', '@floating-ui/dom'],
  esbuildPlugins: [entryExternalsPlugin(entry), preserveDirectivesPlugin()],
});
