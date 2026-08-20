import { readdirSync } from 'node:fs';
import { vanillaExtractPlugin } from '@vanilla-extract/esbuild-plugin';
import { defineConfig } from 'tsup';
import { preserveDirectivesPlugin } from './preserve-directives-plugin';
import { panuxUiIdentifiers } from './vanilla-extract-identifiers';

/**
 * PascalCase directory name -> kebab-case subpath name, e.g.
 * `AspectRatio` -> `aspect-ratio`, `ThemeProvider` -> `theme-provider`.
 * Duplicated (deliberately, not imported) in packages/react/src/index.test.ts's
 * subpath-export guard test — this file is a build-time script, not part of
 * the published package, so the two can't share a module without adding a
 * dev-only internal export surface just for this. Keep both in sync if this
 * ever changes; the guard test independently re-derives the same names and
 * fails loudly if package.json's exports map drifts from src/, which is the
 * property that actually matters (not that this one function is DRY).
 */
function kebabCase(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

// One subpath entry per component directory under src/ (e.g.
// `@panux-ui/react/container` -> dist/container.js), predictable output
// names driven by the directory name, not a hand-maintained list — adding a
// component directory is enough for it to get an entry here. `styles/` is
// deliberately excluded: it's internal-only (see
// .claude/context/coding-standards.md §File Structure), never a public
// subpath. `ThemeProvider` has its own `src/ThemeProvider/index.ts` barrel
// (it spans two files: ThemeProvider.tsx + ThemeScript.tsx) so it resolves
// the same way every other single-file component directory does.
const componentDirs = readdirSync('src', { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name !== 'styles')
  .map((entry) => entry.name);

const entry: Record<string, string> = { index: 'src/index.ts' };
for (const dir of componentDirs) {
  const subpath = kebabCase(dir);
  // ThemeProvider spans two files behind its own src/ThemeProvider/index.ts
  // barrel (see above); every other directory's public surface is its
  // single `<Dir>/<Dir>.tsx` file.
  entry[subpath] = dir === 'ThemeProvider' ? `src/${dir}/index.ts` : `src/${dir}/${dir}.tsx`;
}

/**
 * Two build decisions recorded here so they don't get silently "fixed" by a
 * future edit:
 *
 * 1. CSS: multi-entry esbuild emits one CSS file per entry, not a single
 *    shared stylesheet — importing two subpaths in the same app would
 *    duplicate every shared rule (e.g. the focus-ring/typography fragments
 *    in src/styles/) if each entry's CSS were treated as importable.
 *    Decision: `./styles.css` (dist/index.css, the barrel's CSS) stays the
 *    ONE documented stylesheet import (see api-conventions.md §Package
 *    Export Conventions) — every other dist/<subpath>.css is an internal
 *    build artifact, never referenced by package.json's exports map or any
 *    docs page, unreachable by any documented import path, and excluded from
 *    the published tarball by package.json's `files` array (which keeps only
 *    dist/index.css) so it doesn't ship as dead weight.
 * 2. `splitting: false` (esbuild's default for multi-entry + single format
 *    would otherwise pull shared code into separate chunk files) — with
 *    splitting on, `preserveDirectivesPlugin` would have to reason about
 *    which of several *shared* chunks a "use client" directive belongs to,
 *    since a chunk can now be an input to more than one entry. Duplicating
 *    small shared component code across entries (Box/Slot-sized modules,
 *    not megabytes) is a straightforward tradeoff against that complexity;
 *    revisit only if a real bundle-size regression shows up in size-limit
 *    once that's wired (tracked, not a Phase 2 blocker).
 *
 * "use client" placement: verified empirically after build — dist/container.js
 * (and every other non-interactive layout/typography subpath) has no
 * directive; dist/theme-provider.js does. Don't assume
 * preserveDirectivesPlugin's per-entry behavior without re-checking dist/
 * output after a config change here.
 *
 * Known caveat, not fixed by any of the above: dist/index.js and
 * dist/index.cjs (the barrel) still open with "use client" — because the
 * barrel entry (src/index.ts) re-exports theme-provider.tsx alongside every
 * other component, and a single-file entry gets a single directive verdict
 * for its whole output, not a per-export one. This is the
 * whole-barrel-is-client problem coding-standards.md §Forbidden Patterns
 * warns against, and it's real here, not just a lint nit: importing the
 * barrel (`@panux-ui/react`) pulls every consumer into the client boundary
 * even if they only use non-interactive components. There's no fix within
 * tsup's single-entry-per-file model short of dropping ThemeProvider from
 * the barrel or splitting client/server barrels, both out of scope for this
 * pass. Consumers that care about RSC should import the subpath
 * (`@panux-ui/react/container`, etc.), never the barrel — see
 * api-conventions.md §Package Export Conventions.
 */
export default defineConfig({
  entry,
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  clean: true,
  splitting: false,
  external: ['react', 'react-dom'],
  esbuildPlugins: [
    vanillaExtractPlugin({ identifiers: panuxUiIdentifiers }),
    preserveDirectivesPlugin(),
  ],
});
