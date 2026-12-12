import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import type { Options } from 'tsup';

// `esbuild` is not a direct dependency of this package (pnpm's strict
// node_modules layout doesn't expose it), so the plugin type is derived from
// tsup's own `esbuildPlugins` option instead of importing it from 'esbuild'.
type Plugin = NonNullable<Options['esbuildPlugins']>[number];

/**
 * Normalised absolute path used as a map key and for every comparison: forward
 * slashes, and lower-cased on win32 (a case-insensitive file system), so a path
 * that differs only in case still matches instead of silently being treated as
 * "not a client entry" (BQ8-3).
 */
function normalize(path: string): string {
  const key = resolve(path).split(sep).join('/');
  return process.platform === 'win32' ? key.toLowerCase() : key;
}

function declaresUseClient(file: string): boolean {
  let source: string;
  try {
    source = readFileSync(file, 'utf8').trimStart();
  } catch {
    return false;
  }
  return source.startsWith('"use client"') || source.startsWith("'use client'");
}

const SOURCE_SUFFIXES = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'];

function resolveSourceImport(fromFile: string, specifier: string): string | null {
  const base = resolve(dirname(fromFile), specifier);
  for (const suffix of SOURCE_SUFFIXES) {
    const candidate = base + suffix;
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

/**
 * True when the entry's relative-import source graph contains a file that
 * opens with "use client". Package and `@panux-ui/core/*` imports are not
 * followed: they are external to every entry, so they never end up inlined.
 */
function graphDeclaresUseClient(entryFile: string): boolean {
  const seen = new Set<string>();
  const visit = (file: string): boolean => {
    const key = normalize(file);
    if (seen.has(key)) return false;
    seen.add(key);
    if (declaresUseClient(file)) return true;
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(/(?:from|import|require)\s*\(?\s*['"](\.[^'"]*)['"]/g)) {
      const next = resolveSourceImport(file, match[1] as string);
      if (next && visit(next)) return true;
    }
    return false;
  };
  return visit(entryFile);
}

/**
 * Keeps CLIENT ENTRIES out of the barrel, so the barrel is a Server Component
 * safe module (R5, .claude/PROGRESS.md). A client entry is an entry whose
 * source graph contains a file that opens with "use client" (today `announce`:
 * `Announce.tsx`, `form`: `Form.tsx`, and `theme-provider`: `ThemeProvider.tsx`). Every entry is its own esbuild
 * bundle (`splitting: false`), and `preserveDirectivesPlugin` prepends
 * "use client" to any output whose inputs include such a file, so a barrel that
 * inlines `ThemeProvider` becomes a client boundary for every component it
 * exports, and carries a second private `ThemeContext` besides the one in
 * `dist/theme-provider.js` (`ThemeProvider` from one path plus `useTheme` from
 * the other would throw).
 *
 * An import that resolves to the source file of a client entry is therefore
 * rewritten to the external sibling output (`./theme-provider.js` for ESM,
 * `./theme-provider.cjs` for CJS), unless the importer lives inside that
 * entry's own directory (`ThemeProvider.tsx` importing `./ThemeScript`). An
 * import from OUTSIDE the entry's directory that resolves to another file
 * inside it (for example `../ThemeProvider/ThemeProvider`) fails the build with
 * a specific error, because it would inline that file and re-create the
 * directive and the duplicate context; import the entry instead.
 * Server entries are deliberately still bundled into the barrel, which keeps
 * `dist/index.css` (the one documented `./styles.css`) a superset of every
 * entry's CSS; see the CSS note in tsup.config.ts.
 *
 * Client entries are found by reading directives, never by name. If the build
 * has client entries and a barrel but this plugin rewrote nothing, the build
 * fails: a silently inert plugin would put the directive and the duplicate
 * context back (the BQ8-3 lesson, an inert guard is worse than none). The
 * counter is reset on every build start, so this also holds under
 * `tsup --watch`. `entries` maps a subpath name to its entry source file.
 *
 * Limits, each with the guard that catches it:
 *
 * - Directive detection reads relative `import`/`export ... from`/`require`
 *   specifiers with a regular expression and maps them to `.ts`, `.tsx` and
 *   `/index.ts(x)` files. Dynamic `import()` and `require` with a literal
 *   specifier are followed; computed specifiers are not. A graph that reaches a
 *   client file only through such an import is missed, so the barrel would
 *   inline it: the directive then lands on `dist/index.js` and
 *   verify-rsc-import-graph.test.ts ("only announce, form and theme-provider are client
 *   entries; the barrel and every other entry is server-importable") fails.
 * - The regular expression also matches an `import type` and a specifier inside
 *   a comment. A type-only or commented import of a client file marks the entry
 *   client although nothing is bundled from it. The extra client entry is then
 *   rewritten to an external sibling output and the same G3 test fails
 *   ("only announce, form and theme-provider are client entries ...") because the client
 *   set is not exactly `announce`, `form` and `theme-provider`.
 * - There is no `.js`/`.jsx`/`.mts` specifier mapping (`./Foo.js` for `Foo.ts`).
 *   The source uses extensionless specifiers; an unresolved specifier is not
 *   followed, with the same G3 consequence as the first case.
 * - Only a leading "use client" is recognised, as in preserve-directives-plugin.ts.
 *   "use server" is not tracked here; verify-rsc-import-graph.test.ts asserts no
 *   built entry opens with "use server" ("no built entry carries a "use server"
 *   directive").
 */
export function clientEntryExternalsPlugin(entries: Record<string, string>): Plugin {
  const clientEntryByFile = new Map<string, { subpath: string; dir: string }>();
  for (const [subpath, file] of Object.entries(entries)) {
    if (subpath === 'index') continue; // the barrel is never imported by another entry
    if (!graphDeclaresUseClient(resolve(file))) continue;
    clientEntryByFile.set(normalize(file), { subpath, dir: normalize(dirname(file)) });
  }

  return {
    name: 'client-entry-externals',
    setup(build) {
      const extension = build.initialOptions.format === 'cjs' ? 'cjs' : 'js';
      let rewrites = 0;

      build.onStart(() => {
        rewrites = 0;
      });

      build.onResolve({ filter: /^\.\.?(\/|$)/ }, async (args) => {
        if (args.kind === 'entry-point' || args.pluginData?.clientEntryExternals) return undefined;
        if (clientEntryByFile.size === 0) return undefined;
        const resolved = await build.resolve(args.path, {
          kind: args.kind,
          importer: args.importer,
          namespace: args.namespace,
          resolveDir: args.resolveDir,
          pluginData: { clientEntryExternals: true },
        });
        if (resolved.errors.length > 0) return undefined;
        const resolvedPath = normalize(resolved.path);
        const importer = args.importer ? normalize(args.importer) : '';
        const client = clientEntryByFile.get(resolvedPath);
        if (client) {
          // The client entry's own files keep importing each other.
          if (importer.startsWith(`${client.dir}/`)) return undefined;
          rewrites += 1;
          return { path: `./${client.subpath}.${extension}`, external: true };
        }
        for (const [entryFile, other] of clientEntryByFile) {
          if (resolvedPath.startsWith(`${other.dir}/`) && !importer.startsWith(`${other.dir}/`)) {
            return {
              errors: [
                {
                  text:
                    `client-entry-externals: ${importer} imports ${resolvedPath} from inside the client entry ` +
                    `"${other.subpath}" directory; import the entry (${entryFile}) instead`,
                },
              ],
            };
          }
        }
        return undefined;
      });

      build.onEnd(() => {
        if (clientEntryByFile.size > 0 && 'index' in entries && rewrites === 0) {
          throw new Error(
            `client-entry-externals: ${[...clientEntryByFile.values()].map((c) => c.subpath).join(', ')} ` +
              `declare "use client" but no import of them was rewritten to an external sibling output; ` +
              `the barrel would inline them and become a client boundary again`,
          );
        }
      });
    },
  };
}
