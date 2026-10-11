// @vitest-environment node
//
// This test shells out to esbuild (via tsup) to produce real build output.
// esbuild's environment invariant check fails under jsdom (the package's
// default test environment, set in ../vitest.config.ts), so this file needs
// the real Node environment instead.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { build } from 'tsup';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * Dist import-graph guard for Server Component use (G3 of the BQ-8 guard
 * family, see .claude/context/testing-strategy.md §RSC guard family). Unit
 * tests and react-dom/server (Fizz) cannot catch this: Fizz runs hooks and
 * ignores refs, so a component whose built entry transitively imports a hook
 * module from a Server Component only fails in Next's real build.
 *
 * It builds @panux-ui/react with the package's REAL tsup.config.ts into a tmp
 * dir (so a source change is picked up without a stale `dist/`), then for
 * every entry that does NOT open with "use client":
 *
 * - asserts it never imports the bare `@panux-ui/core` barrel (ESM and CJS);
 * - follows each `@panux-ui/core/<subpath>` through core's package.json
 *   `exports` map into core's own built `dist/` (stopping at any module that
 *   opens with "use client", which Next turns into a client reference), and
 *   relative imports between built files, and
 * - asserts every module reached imports only `react` names that React's
 *   server build exports, read from the installed `react` at test time.
 *
 * Core is resolved from its built `dist/` (`pnpm test` builds it first via
 * turbo's `^build`), so a missing core build fails with a clear message rather
 * than passing vacuously.
 *
 * kebabCase and the entry-map shape are not needed here: the real
 * tsup.config.ts is used as is.
 */

const packageRoot = join(__dirname, '..');
const coreRoot = resolve(packageRoot, '..', 'core');
const outDir = mkdtempSync(join(tmpdir(), 'panux-ui-react-rsc-graph-'));

type Format = 'esm' | 'cjs';
const EXT: Record<Format, string> = { esm: 'js', cjs: 'cjs' };

function hasDirective(code: string): boolean {
  return code.startsWith('"use client"') || code.startsWith("'use client'");
}

/** Names exported by React's server build (react-server condition), parsed from the installed package. */
function readReactServerExports(): Set<string> {
  const require = createRequire(join(packageRoot, 'package.json'));
  const reactDir = dirname(require.resolve('react/package.json'));
  const source = readFileSync(join(reactDir, 'cjs', 'react.react-server.production.js'), 'utf8');
  return new Set([...source.matchAll(/^exports\.(\w+)\s*=/gm)].map((match) => match[1] as string));
}

/** Every named import from the bare `react` specifier in a built file. */
function namedReactImports(code: string, format: Format): string[] {
  const names = new Set<string>();
  if (format === 'esm') {
    for (const match of code.matchAll(/import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*["']react["']/g)) {
      for (const part of (match[1] as string).split(',')) {
        const name = part
          .trim()
          .split(/\s+as\s+/)[0]
          ?.trim();
        if (name) names.add(name);
      }
    }
    if (
      /import\s+\*\s+as\s+\w+\s+from\s*["']react["']/.test(code) ||
      /import\s+\w+\s+from\s*["']react["']/.test(code)
    ) {
      names.add('<namespace-or-default import>');
    }
  } else {
    for (const match of code.matchAll(
      /var\s+(\w+)\s*=\s*(?:__toESM\()?require\(["']react["']\)/g,
    )) {
      const local = match[1] as string;
      for (const use of code.matchAll(new RegExp(`\\b${local}\\.(\\w+)`, 'g')))
        names.add(use[1] as string);
    }
  }
  return [...names];
}

/** All module specifiers a built file imports or requires. */
function specifiers(code: string, format: Format): string[] {
  const pattern =
    format === 'esm'
      ? /(?:import|export)[^;]*?from\s*["']([^"']+)["']/g
      : /require\(["']([^"']+)["']\)/g;
  return [...new Set([...code.matchAll(pattern)].map((match) => match[1] as string))];
}

const coreExports = (
  JSON.parse(readFileSync(join(coreRoot, 'package.json'), 'utf8')) as {
    exports: Record<string, { import?: string; require?: string } | string>;
  }
).exports;

/** Resolves `@panux-ui/core/<sub>` to core's built file via its `exports` map. */
function resolveCoreSpecifier(specifier: string, format: Format): string {
  const key = specifier.replace('@panux-ui/core', '.');
  const target = coreExports[key];
  if (!target || typeof target === 'string') {
    throw new Error(`${specifier} is not in @panux-ui/core's package.json exports`);
  }
  const relative = format === 'esm' ? target.import : target.require;
  if (!relative) throw new Error(`${specifier} has no ${format} condition`);
  const file = resolve(coreRoot, relative);
  if (!existsSync(file)) {
    throw new Error(
      `${file} does not exist; build @panux-ui/core first (turbo's ^build does this for pnpm test)`,
    );
  }
  return file;
}

interface Reached {
  file: string;
  code: string;
}

/**
 * Walks the import graph from one built file. Stops at (and does not read the
 * contents of) any module that opens with "use client". Returns every
 * server-evaluated module reached, the start file included.
 */
function walkServerGraph(startFile: string, format: Format): Reached[] {
  const seen = new Set<string>();
  const reached: Reached[] = [];
  const visit = (file: string): void => {
    if (seen.has(file)) return;
    seen.add(file);
    const code = readFileSync(file, 'utf8');
    // Next evaluates a "use client" module on the client; the server sees a reference.
    if (hasDirective(code) && file !== startFile) return;
    reached.push({ file, code });
    for (const specifier of specifiers(code, format)) {
      if (specifier.startsWith('@panux-ui/core/')) {
        visit(resolveCoreSpecifier(specifier, format));
      } else if (specifier.startsWith('.')) {
        visit(resolve(dirname(file), specifier));
      }
    }
  };
  visit(startFile);
  return reached;
}

describe('@panux-ui/react built entries: Server Component import graph (G3)', () => {
  // Captured rather than thrown from `beforeAll`: a throwing `beforeAll` makes
  // vitest skip every test below with no named failure. See
  // verify-css-scoping.test.ts for the same pattern.
  let buildError: unknown;
  let entries: string[] = [];

  beforeAll(async () => {
    try {
      process.chdir(packageRoot);
      await build({
        config: join(packageRoot, 'tsup.config.ts'),
        dts: false,
        sourcemap: false,
        clean: true,
        outDir,
        silent: true,
      });
      entries = readdirSync(outDir)
        .filter((name) => name.endsWith('.js'))
        .map((name) => name.replace(/\.js$/, ''))
        .sort();
    } catch (error) {
      buildError = error;
    }
  }, 120_000);

  afterAll(() => {
    rmSync(outDir, { recursive: true, force: true });
  });

  it('the real tsup build completes (every guard below reads its output)', () => {
    expect(buildError, `build threw: ${String(buildError)}`).toBeUndefined();
    expect(entries.length).toBeGreaterThan(10);
  });

  it('only the barrel and theme-provider are client entries; every other entry is server-importable', () => {
    for (const format of ['esm', 'cjs'] as const) {
      const clientEntries = entries.filter((name) =>
        hasDirective(readFileSync(join(outDir, `${name}.${EXT[format]}`), 'utf8')),
      );
      expect(clientEntries, `${format} client entries`).toEqual(['index', 'theme-provider']);
    }
  });

  // Named assertion for `Prose` (the whole-graph walks below cover it too, but
  // this one fails by name if the entry disappears from the list or gains a
  // directive or a second core import).
  it('prose is server-importable: it is an entry, carries no "use client", and its only core import is @panux-ui/core/slot', () => {
    expect(entries).toContain('prose');
    for (const format of ['esm', 'cjs'] as const) {
      const code = readFileSync(join(outDir, `prose.${EXT[format]}`), 'utf8');
      expect(hasDirective(code), `prose.${EXT[format]} has a directive`).toBe(false);
      expect(
        specifiers(code, format).filter((specifier) => specifier.startsWith('@panux-ui/core')),
        `${format} core imports`,
      ).toEqual(['@panux-ui/core/slot']);
    }
  });

  describe.each(['esm', 'cjs'] as const)('%s output', (format) => {
    it('every entry without "use client" never imports the bare @panux-ui/core barrel', () => {
      const offenders: string[] = [];
      for (const name of entries) {
        const code = readFileSync(join(outDir, `${name}.${EXT[format]}`), 'utf8');
        if (hasDirective(code)) continue;
        if (specifiers(code, format).includes('@panux-ui/core')) offenders.push(name);
      }
      expect(offenders).toEqual([]);
    });

    it('every entry without "use client" reaches only server-available react imports through core subpaths', () => {
      const serverExports = readReactServerExports();
      expect(serverExports.has('cloneElement')).toBe(true);
      expect(serverExports.has('useState')).toBe(false);

      const problems: string[] = [];
      let serverEntries = 0;
      let coreModulesVisited = 0;
      for (const name of entries) {
        const startFile = join(outDir, `${name}.${EXT[format]}`);
        if (hasDirective(readFileSync(startFile, 'utf8'))) continue;
        serverEntries += 1;
        for (const { file, code } of walkServerGraph(startFile, format)) {
          if (file.startsWith(coreRoot)) coreModulesVisited += 1;
          for (const imported of namedReactImports(code, format)) {
            if (!serverExports.has(imported)) {
              problems.push(
                `${name} -> ${file.replace(/\\/g, '/').split('/').slice(-3).join('/')} imports ${imported} from react`,
              );
            }
          }
        }
      }
      expect(problems).toEqual([]);
      // Not vacuous: the walk really did reach core's built modules.
      expect(serverEntries).toBeGreaterThan(15);
      expect(coreModulesVisited).toBeGreaterThan(15);
    });

    // Gap test (BQ-8 test review). The walk above stops at a "use client"
    // module, so a server entry importing a core hook module (client reference)
    // passes it, yet Next rejects calling a client hook from a Server Component.
    it('no entry without "use client" reaches a core client hook module (use-*) through its imports', () => {
      const problems: string[] = [];
      for (const name of entries) {
        const startFile = join(outDir, `${name}.${EXT[format]}`);
        if (hasDirective(readFileSync(startFile, 'utf8'))) continue;
        const seen = new Set<string>();
        const visit = (file: string): void => {
          if (seen.has(file)) return;
          seen.add(file);
          const code = readFileSync(file, 'utf8');
          if (hasDirective(code) && file !== startFile) return;
          for (const specifier of specifiers(code, format)) {
            // `use-merged-refs` is server-safe (no directive); only a directive-carrying use-* is a client hook.
            if (
              /^@panux-ui\/core\/use-/.test(specifier) &&
              hasDirective(readFileSync(resolveCoreSpecifier(specifier, format), 'utf8'))
            ) {
              problems.push(`${name} imports ${specifier}`);
            } else if (specifier.startsWith('@panux-ui/core/')) {
              visit(resolveCoreSpecifier(specifier, format));
            } else if (specifier.startsWith('.')) {
              visit(resolve(dirname(file), specifier));
            }
          }
        };
        visit(startFile);
      }
      expect(problems).toEqual([]);
    });
  });
});
