import { resolve } from 'node:path';
import type { Options } from 'tsup';

// `esbuild` is not a direct dependency of this package (pnpm's strict
// node_modules layout doesn't expose it), so the plugin type is derived from
// tsup's own `esbuildPlugins` option instead of importing it from 'esbuild'.
type Plugin = NonNullable<Options['esbuildPlugins']>[number];

/**
 * Keeps the per-primitive subpath entries and the barrel from duplicating one
 * another. Every entry is built as its own esbuild bundle (`splitting: false`),
 * so without this plugin the barrel (`src/index.ts`) would inline a private
 * copy of every primitive, and `VisuallyHidden` would inline a private copy of
 * `Slot`. That is wrong for two reasons: module state such as `warnOnce`'s
 * `warned` set would exist once per copy, and the barrel would carry whichever
 * `"use client"` directive any inlined primitive declared (`Portal`'s), so the
 * barrel would be a client boundary even though only one of its exports is.
 *
 * An import that resolves to ANOTHER entry's source file is therefore marked
 * external and rewritten to that entry's sibling output (`./slot.js` for ESM,
 * `./slot.cjs` for CJS). The barrel becomes thin re-exports with no directive
 * of its own, and each primitive entry keeps exactly its own file's directive.
 * An entry's own resolution (`kind === 'entry-point'`) is never rewritten, and
 * files that are not an entry's source (`mergeProps`, `composeRefs`) are still
 * bundled in. `entries` maps a subpath name to its entry source file.
 */
export function entryExternalsPlugin(entries: Record<string, string>): Plugin {
  const subpathByFile = new Map<string, string>();
  for (const [subpath, file] of Object.entries(entries)) {
    if (subpath === 'index') continue; // the barrel is never imported by another entry
    subpathByFile.set(resolve(file), subpath);
  }

  return {
    name: 'entry-externals',
    setup(build) {
      const extension = build.initialOptions.format === 'cjs' ? 'cjs' : 'js';

      build.onResolve({ filter: /^\.\.?(\/|$)/ }, async (args) => {
        if (args.kind === 'entry-point' || args.pluginData?.entryExternals) return undefined;
        const resolved = await build.resolve(args.path, {
          kind: args.kind,
          importer: args.importer,
          namespace: args.namespace,
          resolveDir: args.resolveDir,
          pluginData: { entryExternals: true },
        });
        if (resolved.errors.length > 0) return undefined;
        const subpath = subpathByFile.get(resolve(resolved.path));
        if (!subpath) return undefined;
        // An entry that resolves to its own file (a self-import) stays bundled.
        if (args.importer && resolve(args.importer) === resolve(resolved.path)) return undefined;
        return { path: `./${subpath}.${extension}`, external: true };
      });
    },
  };
}
