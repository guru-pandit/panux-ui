// @vitest-environment node
//
// Shells out to esbuild (via tsup) and loads real build output; needs the real
// Node environment, see the header of verify-css-scoping.test.ts.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'tsup';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * R5 dist-level same-module-instance guard. The source-level identity test in
 * src/index.test.ts cannot see the build; verify-rsc-import-graph.test.ts reads
 * the barrel text but never executes it (its tmp dir cannot resolve `react`).
 * This builds the package's REAL tsup.config.ts into a directory inside
 * packages/react/node_modules/.cache (so `react` and `@panux-ui/core` resolve by
 * normal Node resolution; node_modules is git-ignored and the directory is
 * removed afterwards) and then EXECUTES both outputs:
 *
 * - `ThemeProvider`, `useTheme` and `ThemeScript` from `dist/index.{js,cjs}` are
 *   `===` to the ones from `dist/theme-provider.{js,cjs}`;
 * - behaviourally: `useTheme` from the subpath inside a `ThemeProvider` from the
 *   barrel (and the reverse) renders, instead of throwing "useTheme must be used
 *   within ThemeProvider" because each path carried a private ThemeContext.
 *
 * Requires @panux-ui/core's dist (the same prerequisite as the G3 test).
 */

const packageRoot = join(__dirname, '..');
const cacheDir = join(packageRoot, 'node_modules', '.cache');
const originalCwd = process.cwd();
let outDir = '';
let buildError: unknown;

type ThemeModule = {
  ThemeProvider: (props: Record<string, unknown>) => unknown;
  useTheme: () => { theme: string };
  ThemeScript: () => unknown;
};

beforeAll(async () => {
  mkdirSync(cacheDir, { recursive: true });
  outDir = mkdtempSync(join(cacheDir, 'panux-ui-react-identity-'));
  try {
    process.chdir(packageRoot);
    await build({
      config: join(packageRoot, 'tsup.config.ts'),
      format: ['esm', 'cjs'],
      dts: false,
      sourcemap: false,
      clean: true,
      outDir,
      silent: true,
    });
  } catch (error) {
    buildError = error;
  }
}, 120_000);

afterAll(() => {
  process.chdir(originalCwd);
  if (outDir) rmSync(outDir, { recursive: true, force: true });
});

function requireBoth(): {
  barrel: ThemeModule;
  sub: ThemeModule;
  React: typeof import('react');
  server: typeof import('react-dom/server');
} {
  const require = createRequire(join(outDir, 'noop.cjs'));
  return {
    barrel: require(join(outDir, 'index.cjs')),
    sub: require(join(outDir, 'theme-provider.cjs')),
    React: require('react'),
    server: require('react-dom/server'),
  };
}

describe('@panux-ui/react dist: barrel and ./theme-provider share one module instance (R5)', () => {
  it('the build succeeded and wrote the entries', () => {
    expect(buildError).toBeUndefined();
    expect(existsSync(join(outDir, 'index.cjs'))).toBe(true);
    expect(existsSync(join(outDir, 'theme-provider.cjs'))).toBe(true);
  });

  it('re-exports the identical ThemeProvider, useTheme and ThemeScript (CJS)', () => {
    const { barrel, sub } = requireBoth();
    for (const name of ['ThemeProvider', 'useTheme', 'ThemeScript'] as const) {
      expect(typeof sub[name], name).toBe('function');
      expect(barrel[name], name).toBe(sub[name]);
    }
  });

  it('re-exports the identical ThemeProvider, useTheme and ThemeScript (native ESM)', () => {
    // Native Node in a child process (vitest's own import() goes through vite-node).
    const url = (file: string) => JSON.stringify(pathToFileURL(join(outDir, file)).href);
    const script = [
      `const b = await import(${url('index.js')});`,
      `const s = await import(${url('theme-provider.js')});`,
      "console.log(JSON.stringify(['ThemeProvider', 'useTheme', 'ThemeScript'].map((n) => typeof s[n] === 'function' && b[n] === s[n])));",
    ].join('\n');
    const result = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
      encoding: 'utf8',
    });
    expect(JSON.parse(result.trim())).toEqual([true, true, true]);
  });

  it('useTheme from one path works under ThemeProvider from the other (one ThemeContext)', () => {
    const { barrel, sub, React, server } = requireBoth();
    const probe = (useTheme: () => { theme: string }) =>
      function Probe() {
        return React.createElement('i', null, `theme:${useTheme().theme}`);
      };
    const render = (Provider: ThemeModule['ThemeProvider'], useTheme: () => { theme: string }) =>
      server.renderToStaticMarkup(
        React.createElement(
          Provider as never,
          { defaultTheme: 'dark' },
          React.createElement(probe(useTheme)),
        ),
      );
    expect(render(barrel.ThemeProvider, sub.useTheme)).toContain('theme:dark');
    expect(render(sub.ThemeProvider, barrel.useTheme)).toContain('theme:dark');
  });

  it('the barrel output has no directive and its sibling imports are the announce, form and theme-provider outputs', () => {
    const esm = readFileSync(join(outDir, 'index.js'), 'utf8');
    const cjs = readFileSync(join(outDir, 'index.cjs'), 'utf8');
    expect(esm).not.toMatch(/^\s*["']use client["']/);
    expect(cjs).not.toMatch(/^\s*["']use client["']/);
    const relativeImports = (code: string, pattern: RegExp): string[] =>
      [...new Set([...code.matchAll(pattern)].map((match) => match[1] as string))].filter(
        (specifier) => specifier.startsWith('.'),
      );
    expect(relativeImports(esm, /(?:import|export)[^;]*?from\s*["']([^"']+)["']/g)).toEqual([
      './theme-provider.js',
      './announce.js',
      './form.js',
    ]);
    expect(relativeImports(cjs, /require\(["']([^"']+)["']\)/g)).toEqual([
      './theme-provider.cjs',
      './announce.cjs',
      './form.cjs',
    ]);
  });
});

/**
 * F2-3, built F2-4..6: the toggles' context lives in the core client entries
 * (`@panux-ui/core/checkbox`, `radio-group`, `switch`), which the barrel and each
 * subpath both import as external modules, so a part from one path works inside a
 * Root from the other. These rows are skipped until the component exists; each one
 * also asserts a part outside its Root throws (so a silent no-op cannot pass), and a
 * source check fails as soon as a toggle directory exists that the barrel does not export.
 */
const TOGGLES = [
  { dir: 'Checkbox', sub: 'checkbox', root: 'Root', part: 'Input' },
  { dir: 'Radio', sub: 'radio', root: 'Group', part: 'Item' },
  { dir: 'Switch', sub: 'switch', root: 'Root', part: 'Input' },
] as const;

type Namespace = Record<string, unknown>;

const toggleExists = (dir: string) => existsSync(join(packageRoot, 'src', dir, `${dir}.tsx`));

describe('@panux-ui/react dist: the toggles share one core context across the barrel and the subpaths (F2)', () => {
  it('every toggle directory that exists is exported from the barrel source', () => {
    const index = readFileSync(join(packageRoot, 'src', 'index.ts'), 'utf8');
    for (const { dir } of TOGGLES) {
      if (!toggleExists(dir)) continue;
      expect(index, `${dir} is not exported from src/index.ts`).toContain(`'./${dir}/${dir}'`);
    }
  });

  for (const { dir, sub, root, part } of TOGGLES) {
    it.skipIf(!toggleExists(dir))(
      `${dir}: ${root} from the barrel renders a ${part} from ./${sub} (CJS), and a part outside its root throws`,
      () => {
        const { barrel, sub: subModule, React, server } = requireToggleModules(sub);
        const fromBarrel = barrel[dir] as Namespace;
        const fromSub = subModule[dir] as Namespace;
        expect(typeof fromBarrel[root], `barrel ${dir}.${root}`).not.toBe('undefined');
        expect(typeof fromSub[part], `subpath ${dir}.${part}`).not.toBe('undefined');
        const element = (Root: unknown, Part: unknown) =>
          React.createElement(
            Root as never,
            dir === 'Radio' ? { name: 'g' } : null,
            dir === 'Radio'
              ? React.createElement(Part as never, { value: 'a' }, React.createElement('i'))
              : React.createElement(Part as never, null),
          );
        // Radio: an Item needs its own Input, so only the throw outside a Group is asserted for it.
        if (dir !== 'Radio') {
          expect(() =>
            server.renderToStaticMarkup(element(fromBarrel[root], fromSub[part])),
          ).not.toThrow();
          expect(() =>
            server.renderToStaticMarkup(element(fromSub[root], fromBarrel[part])),
          ).not.toThrow();
        }
        const spy = console.error;
        console.error = () => {};
        try {
          expect(() =>
            server.renderToStaticMarkup(React.createElement(fromSub[part] as never)),
          ).toThrow();
        } finally {
          console.error = spy;
        }
      },
    );
  }
});

function requireToggleModules(sub: string): {
  barrel: Namespace;
  sub: Namespace;
  React: typeof import('react');
  server: typeof import('react-dom/server');
} {
  const require = createRequire(join(outDir, 'noop.cjs'));
  return {
    barrel: require(join(outDir, 'index.cjs')),
    sub: require(join(outDir, `${sub}.cjs`)),
    React: require('react'),
    server: require('react-dom/server'),
  };
}
