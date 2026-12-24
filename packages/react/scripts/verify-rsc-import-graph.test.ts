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
 * dir (so a source change is picked up without a stale `dist/`). The client
 * entries must be exactly `announce`, `form` and `theme-provider`: the barrel (`index`)
 * carries no directive, imports only `./announce.{js,cjs}`, `./form.{js,cjs}` and
 * `./theme-provider.{js,cjs}` from its own output and contains none of
 * ThemeProvider's implementation (R5, so there is one
 * ThemeContext), and `highlight` still imports no `./mark` output. Then for
 * every entry that does NOT open with "use client" (the barrel included):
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
 * Mutation-tested (2026-10-12, when theme-provider was the only client entry; the
 * titles quoted in this paragraph are those of that time and of 2026-11-13, when `announce`
 * became the second client entry; the tests were renamed again 2026-12-03 when `form`
 * became the third; real results, each restore hash-verified):
 * making clientEntryExternalsPlugin detect no client entries, and removing it
 * from tsup.config.ts, each failed "only announce and theme-provider are client
 * entries; the barrel and every other entry is server-importable" (index and the
 * client entries were client entries) and "the barrel re-exports the announce and
 * theme-provider outputs and contains none of ThemeProvider's implementation"
 * (index.js has a directive); making the plugin's lookup never match turned the
 * build itself red with "client-entry-externals: ... declare "use client" but no
 * import of them was rewritten ..." (the fail-loud check), so every guard in
 * the file failed by name; wrapping Highlight in ThemeProvider failed "the
 * barrel re-exports the announce and theme-provider outputs and contains none of
 * ThemeProvider's implementation" (highlight.js then imports ./theme-provider.js).
 *
 * kebabCase and the entry-map shape are not needed here: the real
 * tsup.config.ts is used as is.
 */

const packageRoot = join(__dirname, '..');
const coreRoot = resolve(packageRoot, '..', 'core');
const outDir = mkdtempSync(join(tmpdir(), 'panux-ui-react-rsc-graph-'));
const originalCwd = process.cwd();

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
    exports: Record<string, { import?: { default?: string }; require?: { default?: string } } | string>;
  }
).exports;

/** Resolves `@panux-ui/core/<sub>` to core's built file via its `exports` map. */
function resolveCoreSpecifier(specifier: string, format: Format): string {
  const key = specifier.replace('@panux-ui/core', '.');
  const target = coreExports[key];
  if (!target || typeof target === 'string') {
    throw new Error(`${specifier} is not in @panux-ui/core's package.json exports`);
  }
  const relative = format === 'esm' ? target.import?.default : target.require?.default;
  if (!relative) throw new Error(`${specifier} has no ${format} condition`);
  const file = resolve(coreRoot, relative);
  if (!existsSync(file)) {
    throw new Error(
      `${file} does not exist; build @panux-ui/core first (turbo's ^build does this for pnpm test)`,
    );
  }
  return file;
}

/**
 * The toggle entries (F2-3, built F2-4..6): each is a server entry over a core client entry, like Input and
 * the other Forms controls. The registry says which core subpath each must render and the guard is
 * skipped until the component directory exists; `toggleEntryProblems` is a pure function over built text so
 * the guard itself is proven on fixtures below.
 */
const TOGGLE_ENTRIES: Record<string, { dir: string; core: string }> = {
  checkbox: { dir: 'Checkbox', core: '@panux-ui/core/checkbox' },
  radio: { dir: 'Radio', core: '@panux-ui/core/radio-group' },
  switch: { dir: 'Switch', core: '@panux-ui/core/switch' },
};
/** The core entries a toggle may also import: the hook-free slot and warn entries. */
const TOGGLE_CORE_EXTRAS = ['@panux-ui/core/slot', '@panux-ui/core/warn'];

function toggleEntryProblems(
  name: string,
  code: string,
  format: Format,
  coreEntry: string,
  coreEntryCode: string,
): string[] {
  const problems: string[] = [];
  if (hasDirective(code)) problems.push(`${name} has a "use client" directive`);
  const own = specifiers(code, format).filter((specifier) => specifier.startsWith('.'));
  if (own.length > 0) problems.push(`${name} imports its own outputs: ${own.join(', ')}`);
  const core = specifiers(code, format).filter((specifier) =>
    specifier.startsWith('@panux-ui/core'),
  );
  if (core.includes('@panux-ui/core'))
    problems.push(`${name} imports the bare @panux-ui/core barrel`);
  if (!core.includes(coreEntry)) problems.push(`${name} does not import ${coreEntry}`);
  for (const specifier of core) {
    if (specifier !== coreEntry && !TOGGLE_CORE_EXTRAS.includes(specifier)) {
      problems.push(`${name} imports ${specifier}`);
    }
  }
  // The primitive really is a client module: the walk stops there as a client reference.
  if (!hasDirective(coreEntryCode)) problems.push(`${coreEntry} is not a "use client" module`);
  return problems;
}

const presentToggles = Object.entries(TOGGLE_ENTRIES).filter(([, { dir }]) =>
  existsSync(join(packageRoot, 'src', dir, `${dir}.tsx`)),
);

/**
 * The F3 policy (F3-5, built F3-6..8; D1 and D2 of the F3 plan): core gains `number` (server-safe: no
 * directive, no react import), `number-input` and `slider` (client modules). The react parts carry no
 * directive of their own and are server entries over their core client entry, exactly as the toggles are, so
 * the client list stays `announce`, `form`, `theme-provider`. The react entries are skipped until their
 * directory exists (pending marker); `f3CoreEntryProblems` and `f3EntryProblems` are pure over built text so
 * the guards are proven on fixtures below.
 */
const F3_ENTRIES: Record<string, { dir: string; core: string }> = {
  'native-select': { dir: 'NativeSelect', core: '@panux-ui/core/field' },
  'number-input': { dir: 'NumberInput', core: '@panux-ui/core/number-input' },
  slider: { dir: 'Slider', core: '@panux-ui/core/slider' },
};
/** The core entries an F3 react entry may import besides its own client entry (slot and warn, as the toggles, plus the server-safe number entry). */
const F3_CORE_EXTRAS = [...TOGGLE_CORE_EXTRAS, '@panux-ui/core/number'];

const F3_CORE_POLICY: Record<string, 'server' | 'client'> = {
  '@panux-ui/core/number': 'server',
  '@panux-ui/core/number-input': 'client',
  '@panux-ui/core/slider': 'client',
};

/** What is wrong with a built core F3 entry against its policy: a server-safe entry has no directive and no react import; a client entry opens with the directive. */
function f3CoreEntryProblems(
  specifier: string,
  code: string,
  format: Format,
  policy: 'server' | 'client',
): string[] {
  const problems: string[] = [];
  if (policy === 'server') {
    if (hasDirective(code)) problems.push(`${specifier} has a "use client" directive`);
    const react = specifiers(code, format).filter((item) => /^react(\/|$)/.test(item));
    if (react.length > 0) problems.push(`${specifier} imports react: ${react.join(', ')}`);
  } else if (!hasDirective(code)) {
    problems.push(`${specifier} is not a "use client" module`);
  }
  return problems;
}

/** `toggleEntryProblems` with the F3 extras allowed: the same server-entry contract over one core client entry. */
function f3EntryProblems(
  name: string,
  code: string,
  format: Format,
  coreEntry: string,
  coreEntryCode: string,
): string[] {
  return toggleEntryProblems(name, code, format, coreEntry, coreEntryCode).filter(
    (problem) => !F3_CORE_EXTRAS.some((extra) => problem === `${name} imports ${extra}`),
  );
}

const presentF3 = Object.entries(F3_ENTRIES).filter(([, { dir }]) =>
  existsSync(join(packageRoot, 'src', dir, `${dir}.tsx`)),
);

/**
 * The F4 policy (F4-4, built F4-5 and F4-6; the F4 plan, boundary A1 as F2 and F3): core gains `segmented-control`
 * and `select`, both client modules (`select` also carries the private `@floating-ui/dom` wrapper, an
 * external import of core's own, G2). The react parts carry no directive and are server entries over their
 * core client entry, exactly as the toggles and F3 are, so the client list stays `announce`, `form`,
 * `theme-provider`. `@floating-ui/dom` is core's runtime dependency and is never imported, listed or bundled
 * by `@panux-ui/react`. The react rows are skipped until their directory exists (PENDING marker);
 * `f4EntryProblems` is `toggleEntryProblems` (the same server-entry contract: no directive, no own-output
 * import, no barrel, the core client entry imported, at most slot and warn besides) and is proven on fixtures
 * below.
 */
const F4_ENTRIES: Record<string, { dir: string; core: string }> = {
  'segmented-control': { dir: 'SegmentedControl', core: '@panux-ui/core/segmented-control' },
  select: { dir: 'Select', core: '@panux-ui/core/select' },
};

const F4_CORE_POLICY: Record<string, 'server' | 'client'> = {
  '@panux-ui/core/segmented-control': 'client',
  '@panux-ui/core/select': 'client',
};

const presentF4 = Object.entries(F4_ENTRIES).filter(([, { dir }]) =>
  existsSync(join(packageRoot, 'src', dir, `${dir}.tsx`)),
);

/**
 * The D1 policy (D1-0c, built D1-1..D1-4; api-conventions.md "D1 Family Decisions"): Kbd, List, Data List and
 * Card are presentational compounds in `@panux-ui/react` only. No core entry, no hook, no context, no
 * directive: each is a server entry whose ONLY core import is `@panux-ui/core/slot` (Kbd also
 * `@panux-ui/core/visually-hidden`, for its `label`), so the client list stays `announce`, `form`,
 * `theme-provider`. Rows are skipped until the component directory exists (PENDING marker);
 * `d1EntryProblems` is a pure function over built text and is proven on fixtures below. Each entry also owes
 * an SSR harness file (`<Dir>.ssr.test.tsx`), checked by `d1SsrProblems`.
 */
const D1_ENTRIES: Record<string, { dir: string; core: string[] }> = {
  kbd: { dir: 'Kbd', core: ['@panux-ui/core/slot', '@panux-ui/core/visually-hidden'] },
  list: { dir: 'List', core: ['@panux-ui/core/slot'] },
  'data-list': { dir: 'DataList', core: ['@panux-ui/core/slot'] },
  card: { dir: 'Card', core: ['@panux-ui/core/slot'] },
};

function d1EntryProblems(name: string, code: string, format: Format, allowedCore: string[]): string[] {
  const problems: string[] = [];
  if (hasDirective(code)) problems.push(`${name} has a "use client" directive`);
  const all = specifiers(code, format);
  const own = all.filter((specifier) => specifier.startsWith('.'));
  if (own.length > 0) problems.push(`${name} imports its own outputs: ${own.join(', ')}`);
  const core = all.filter((specifier) => specifier.startsWith('@panux-ui/core'));
  if (core.includes('@panux-ui/core')) problems.push(`${name} imports the bare @panux-ui/core barrel`);
  for (const specifier of core) {
    if (!allowedCore.includes(specifier)) problems.push(`${name} imports ${specifier}`);
  }
  for (const specifier of allowedCore) {
    if (!core.includes(specifier)) problems.push(`${name} does not import ${specifier}`);
  }
  return problems;
}

/** Whether an SSR harness file really renders on the server (renderToString or renderToReadableStream). */
const SSR_RENDER_CALL = /\brenderTo(?:String|ReadableStream)\s*\(/;

/**
 * What is wrong between the D1 directories that exist and their SSR harness files; silent while none exists.
 * The harness must exist AND call `renderToString` or `renderToReadableStream`, so an empty file fails.
 */
function d1SsrProblems(exists: (path: string) => boolean, read: (path: string) => string = (path) => readFileSync(path, 'utf8')): string[] {
  const problems: string[] = [];
  for (const { dir } of Object.values(D1_ENTRIES)) {
    if (!exists(join(packageRoot, 'src', dir, `${dir}.tsx`))) continue;
    const harness = join(packageRoot, 'src', dir, `${dir}.ssr.test.tsx`);
    if (!exists(harness)) problems.push(`${dir} has a component file but no ${dir}.ssr.test.tsx SSR harness`);
    else if (!SSR_RENDER_CALL.test(read(harness)))
      problems.push(`${dir}.ssr.test.tsx never calls renderToString or renderToReadableStream`);
  }
  return problems;
}

const presentD1 = Object.entries(D1_ENTRIES).filter(([, { dir }]) =>
  existsSync(join(packageRoot, 'src', dir, `${dir}.tsx`)),
);

/**
 * The D2 policy (D2-0, built D2-1 and D2-2; api-conventions.md "D2 Family Decisions"): Icon and Tag are
 * server entries (no directive, no hook, no context). Their ONLY core imports are `@panux-ui/core/slot` and
 * `@panux-ui/core/warn` (development warnings: `Icon:label-hidden-child`, `Icon:empty-label`,
 * `Tag:remove-empty-label`), never the barrel. The client list stays `announce`, `form`, `theme-provider`.
 * Rows are skipped (PENDING) until the component directory exists; `d1EntryProblems` is the same pure check.
 */
const D2_ENTRIES: Record<string, { dir: string; core: string[] }> = {
  icon: { dir: 'Icon', core: ['@panux-ui/core/slot', '@panux-ui/core/warn'] },
  tag: { dir: 'Tag', core: ['@panux-ui/core/slot', '@panux-ui/core/warn'] },
};

const presentD2 = Object.entries(D2_ENTRIES).filter(([, { dir }]) =>
  existsSync(join(packageRoot, 'src', dir, `${dir}.tsx`)),
);

/** What is wrong between the D2 directories that exist and their SSR harness files; silent while none exists. */
function d2SsrProblems(exists: (path: string) => boolean, read: (path: string) => string = (path) => readFileSync(path, 'utf8')): string[] {
  const problems: string[] = [];
  for (const { dir } of Object.values(D2_ENTRIES)) {
    if (!exists(join(packageRoot, 'src', dir, `${dir}.tsx`))) continue;
    const harness = join(packageRoot, 'src', dir, `${dir}.ssr.test.tsx`);
    if (!exists(harness)) problems.push(`${dir} has a component file but no ${dir}.ssr.test.tsx SSR harness`);
    else if (!SSR_RENDER_CALL.test(read(harness)))
      problems.push(`${dir}.ssr.test.tsx never calls renderToString or renderToReadableStream`);
  }
  return problems;
}

/**
 * The D3 policy (D3-0, built D3-1; api-conventions.md "D3 Family Decisions"): Table is a server entry (no
 * directive, no hook, no context). Its ONLY core imports are `@panux-ui/core/slot` and `@panux-ui/core/warn`
 * (development warnings `Table:unknown-status`, `Table:scroll-area-unnamed`, `Table:sort-button-unnamed`),
 * never the barrel. The client list stays `announce`, `form`, `theme-provider`. PENDING until `src/Table` exists.
 */
const D3_ENTRIES: Record<string, { dir: string; core: string[] }> = {
  table: { dir: 'Table', core: ['@panux-ui/core/slot', '@panux-ui/core/warn'] },
};

const presentD3 = Object.entries(D3_ENTRIES).filter(([, { dir }]) =>
  existsSync(join(packageRoot, 'src', dir, `${dir}.tsx`)),
);

/** What is wrong between the D3 directories that exist and their SSR harness files; silent while none exists. */
function d3SsrProblems(exists: (path: string) => boolean, read: (path: string) => string = (path) => readFileSync(path, 'utf8')): string[] {
  const problems: string[] = [];
  for (const { dir } of Object.values(D3_ENTRIES)) {
    if (!exists(join(packageRoot, 'src', dir, `${dir}.tsx`))) continue;
    const harness = join(packageRoot, 'src', dir, `${dir}.ssr.test.tsx`);
    if (!exists(harness)) problems.push(`${dir} has a component file but no ${dir}.ssr.test.tsx SSR harness`);
    else if (!SSR_RENDER_CALL.test(read(harness)))
      problems.push(`${dir}.ssr.test.tsx never calls renderToString or renderToReadableStream`);
  }
  return problems;
}

/**
 * The FB1 policy (FB-0, built FB1-1..FB1-4; api-conventions.md "FB1 Family Decisions"): Spinner, Skeleton, Progress
 * and Alert are server entries (no directive, no hook, no context). Spinner and Skeleton import only
 * `@panux-ui/core/slot`; Progress and Alert import `@panux-ui/core/slot` and `@panux-ui/core/warn` (development
 * warnings), never the barrel. The client list stays `announce`, `form`, `theme-provider`. PENDING (skipped) until
 * each `src/<Dir>` exists.
 */
const FB1_ENTRIES: Record<string, { dir: string; core: string[] }> = {
  spinner: { dir: 'Spinner', core: ['@panux-ui/core/slot'] },
  skeleton: { dir: 'Skeleton', core: ['@panux-ui/core/slot'] },
  progress: { dir: 'Progress', core: ['@panux-ui/core/slot', '@panux-ui/core/warn'] },
  alert: { dir: 'Alert', core: ['@panux-ui/core/slot', '@panux-ui/core/warn'] },
};

const presentFb1 = Object.entries(FB1_ENTRIES).filter(([, { dir }]) =>
  existsSync(join(packageRoot, 'src', dir, `${dir}.tsx`)),
);

/** What is wrong between the FB1 directories that exist and their SSR harness files; silent while none exists. */
function fb1SsrProblems(exists: (path: string) => boolean, read: (path: string) => string = (path) => readFileSync(path, 'utf8')): string[] {
  const problems: string[] = [];
  for (const { dir } of Object.values(FB1_ENTRIES)) {
    if (!exists(join(packageRoot, 'src', dir, `${dir}.tsx`))) continue;
    const harness = join(packageRoot, 'src', dir, `${dir}.ssr.test.tsx`);
    if (!exists(harness)) problems.push(`${dir} has a component file but no ${dir}.ssr.test.tsx SSR harness`);
    else if (!SSR_RENDER_CALL.test(read(harness)))
      problems.push(`${dir}.ssr.test.tsx never calls renderToString or renderToReadableStream`);
  }
  return problems;
}

/** The non-test source files under a directory, recursively. */
function sourceFiles(root: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const full = join(root, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(full));
    else if (/\.(?:ts|tsx)$/.test(entry.name) && !/\.(?:test|stories|a11y\.test)\.tsx?$/.test(entry.name))
      out.push(full);
  }
  return out;
}

/** The files, among the given ones, that name `@floating-ui` (an import, a require or a re-export). */
function floatingUiMentions(files: Array<{ file: string; code: string }>): string[] {
  return files.filter(({ code }) => /@floating-ui\//.test(code)).map(({ file }) => file);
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
    process.chdir(originalCwd);
    rmSync(outDir, { recursive: true, force: true });
  });

  it('the real tsup build completes (every guard below reads its output)', () => {
    expect(buildError, `build threw: ${String(buildError)}`).toBeUndefined();
    expect(entries.length).toBeGreaterThan(10);
  });

  it('only announce, form and theme-provider are client entries; the barrel and every other entry is server-importable', () => {
    for (const format of ['esm', 'cjs'] as const) {
      const clientEntries = entries.filter((name) =>
        hasDirective(readFileSync(join(outDir, `${name}.${EXT[format]}`), 'utf8')),
      );
      expect(clientEntries, `${format} client entries`).toEqual([
        'announce',
        'form',
        'theme-provider',
      ]);
    }
  });

  // R5. The barrel must not inline the client entry: no directive, one own-output
  // import (./theme-provider), and none of ThemeProvider's implementation (a
  // second ThemeContext would make useTheme from one path throw under
  // ThemeProvider from the other). Also pins that Highlight still owns Mark
  // (no ./mark output import) so the discipline in Highlight.tsx stays true.
  it("the barrel re-exports the announce, form and theme-provider outputs and contains none of ThemeProvider's implementation", () => {
    expect(entries).toContain('index');
    for (const format of ['esm', 'cjs'] as const) {
      const code = readFileSync(join(outDir, `index.${EXT[format]}`), 'utf8');
      expect(hasDirective(code), `index.${EXT[format]} has a directive`).toBe(false);
      expect(
        specifiers(code, format).filter((specifier) => specifier.startsWith('.')),
        `${format} own-output imports`,
      ).toEqual([
        `./theme-provider.${EXT[format]}`,
        `./announce.${EXT[format]}`,
        `./form.${EXT[format]}`,
      ]);
      for (const implementation of ['createContext', 'localStorage', 'panux-ui-theme']) {
        expect(code, `index.${EXT[format]} contains "${implementation}"`).not.toContain(
          implementation,
        );
      }
      const highlight = readFileSync(join(outDir, `highlight.${EXT[format]}`), 'utf8');
      expect(
        specifiers(highlight, format).filter((specifier) => specifier.startsWith('.')),
        `highlight.${EXT[format]} own-output imports`,
      ).toEqual([]);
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

  // Button is a server entry that renders a client primitive: it imports
  // `@panux-ui/core/action-button` (a "use client" module in another package)
  // and so reaches it as a client reference, plus the server-safe
  // `@panux-ui/core/button-state` and `slot`, while it has no directive itself
  // and is not a client entry. The list of client entries stays exactly
  // ['announce', 'form', 'theme-provider'] (asserted above).
  it('button is server-importable: no "use client", and it imports the client primitive @panux-ui/core/action-button (a client reference), not the barrel', () => {
    expect(entries).toContain('button');
    for (const format of ['esm', 'cjs'] as const) {
      const file = join(outDir, `button.${EXT[format]}`);
      const code = readFileSync(file, 'utf8');
      expect(hasDirective(code), `button.${EXT[format]} has a directive`).toBe(false);
      const core = specifiers(code, format).filter((specifier) =>
        specifier.startsWith('@panux-ui/core'),
      );
      expect(core.sort(), `${format} core imports`).toEqual([
        '@panux-ui/core/action-button',
        '@panux-ui/core/button-state',
        '@panux-ui/core/slot',
      ]);
      // The server-safe state module is not a client module (no directive), so
      // the plain path runs on the server; only the primitive is a reference.
      expect(
        hasDirective(
          readFileSync(resolveCoreSpecifier('@panux-ui/core/button-state', format), 'utf8'),
        ),
      ).toBe(false);
      // The primitive really is a client module: the walk stops there as a reference.
      expect(
        hasDirective(
          readFileSync(resolveCoreSpecifier('@panux-ui/core/action-button', format), 'utf8'),
        ),
      ).toBe(true);
    }
  });

  // Input is a server entry over the headless field control: it imports exactly
  // `@panux-ui/core/field` (a "use client" module in another package, reached as
  // a client reference) and nothing else from core, has no directive of its own,
  // and is not a client entry (the client list above stays exactly
  // ['announce', 'form', 'theme-provider']).
  it('input is server-importable: no "use client", and its only core import is @panux-ui/core/field (a client reference), not the barrel', () => {
    expect(entries).toContain('input');
    for (const format of ['esm', 'cjs'] as const) {
      const code = readFileSync(join(outDir, `input.${EXT[format]}`), 'utf8');
      expect(hasDirective(code), `input.${EXT[format]} has a directive`).toBe(false);
      expect(
        specifiers(code, format).filter((specifier) => specifier.startsWith('.')),
        `${format} own-output imports`,
      ).toEqual([]);
      expect(
        specifiers(code, format).filter((specifier) => specifier.startsWith('@panux-ui/core')),
        `${format} core imports`,
      ).toEqual(['@panux-ui/core/field']);
      // The primitive really is a client module: the walk stops there as a reference.
      expect(
        hasDirective(readFileSync(resolveCoreSpecifier('@panux-ui/core/field', format), 'utf8')),
      ).toBe(true);
    }
  });

  // Field is a server entry over the headless field parts: it imports exactly
  // `@panux-ui/core/field` (a "use client" module in another package, reached as a client
  // reference) and nothing else from core, has no directive of its own (the required marker is
  // drawn by CSS, so no hook is needed in this file), and is not a client entry.
  it('field is server-importable: no "use client", and its only core import is @panux-ui/core/field (a client reference), not the barrel', () => {
    expect(entries).toContain('field');
    for (const format of ['esm', 'cjs'] as const) {
      const code = readFileSync(join(outDir, `field.${EXT[format]}`), 'utf8');
      expect(hasDirective(code), `field.${EXT[format]} has a directive`).toBe(false);
      expect(
        specifiers(code, format).filter((specifier) => specifier.startsWith('.')),
        `${format} own-output imports`,
      ).toEqual([]);
      expect(
        specifiers(code, format).filter((specifier) => specifier.startsWith('@panux-ui/core')),
        `${format} core imports`,
      ).toEqual(['@panux-ui/core/field']);
      expect(
        hasDirective(readFileSync(resolveCoreSpecifier('@panux-ui/core/field', format), 'utf8')),
      ).toBe(true);
    }
  });

  // Fieldset is a server entry over the headless fieldset parts, which core exports from the same
  // `@panux-ui/core/field` client entry: it imports exactly that and nothing else from core, has no
  // directive of its own (no hook in this file; the group state reaches the parts by context in
  // core), and is not a client entry.
  it('fieldset is server-importable: no "use client", and its only core import is @panux-ui/core/field (a client reference), not the barrel', () => {
    expect(entries).toContain('fieldset');
    for (const format of ['esm', 'cjs'] as const) {
      const code = readFileSync(join(outDir, `fieldset.${EXT[format]}`), 'utf8');
      expect(hasDirective(code), `fieldset.${EXT[format]} has a directive`).toBe(false);
      expect(
        specifiers(code, format).filter((specifier) => specifier.startsWith('.')),
        `${format} own-output imports`,
      ).toEqual([]);
      expect(
        specifiers(code, format).filter((specifier) => specifier.startsWith('@panux-ui/core')),
        `${format} core imports`,
      ).toEqual(['@panux-ui/core/field']);
      expect(
        hasDirective(readFileSync(resolveCoreSpecifier('@panux-ui/core/field', format), 'utf8')),
      ).toBe(true);
    }
  });

  // Textarea is a server entry over the same headless field control as Input (rendered
  // `as="textarea"`): it imports exactly `@panux-ui/core/field` (a "use client" module in another
  // package, reached as a client reference) and nothing else from core, has no directive of its
  // own (autoGrow is pure CSS: no measuring hook), and is not a client entry.
  it('textarea is server-importable: no "use client", and its only core import is @panux-ui/core/field (a client reference), not the barrel', () => {
    expect(entries).toContain('textarea');
    for (const format of ['esm', 'cjs'] as const) {
      const code = readFileSync(join(outDir, `textarea.${EXT[format]}`), 'utf8');
      expect(hasDirective(code), `textarea.${EXT[format]} has a directive`).toBe(false);
      expect(
        specifiers(code, format).filter((specifier) => specifier.startsWith('.')),
        `${format} own-output imports`,
      ).toEqual([]);
      expect(
        specifiers(code, format).filter((specifier) => specifier.startsWith('@panux-ui/core')),
        `${format} core imports`,
      ).toEqual(['@panux-ui/core/field']);
      expect(
        hasDirective(readFileSync(resolveCoreSpecifier('@panux-ui/core/field', format), 'utf8')),
      ).toBe(true);
    }
  });

  // IconButton composes Button through a direct sibling-module import (not the
  // barrel), so Button is inlined into icon-button.* like Mark into highlight.*:
  // no own-output import, no directive, and the same core subpaths as Button
  // plus warn. It is not a client entry (the client list above is unchanged).
  it('icon-button is server-importable: no "use client", no own-output import (Button is inlined), and only the Button core subpaths plus warn', () => {
    expect(entries).toContain('icon-button');
    for (const format of ['esm', 'cjs'] as const) {
      const code = readFileSync(join(outDir, `icon-button.${EXT[format]}`), 'utf8');
      expect(hasDirective(code), `icon-button.${EXT[format]} has a directive`).toBe(false);
      expect(
        specifiers(code, format).filter((specifier) => specifier.startsWith('.')),
        `${format} own-output imports`,
      ).toEqual([]);
      expect(
        specifiers(code, format)
          .filter((specifier) => specifier.startsWith('@panux-ui/core'))
          .sort(),
        `${format} core imports`,
      ).toEqual([
        '@panux-ui/core/action-button',
        '@panux-ui/core/button-state',
        '@panux-ui/core/slot',
        '@panux-ui/core/warn',
      ]);
    }
  });

  // CloseButton composes IconButton the same way (a direct sibling-module
  // import, so IconButton and Button are inlined into close-button.*): no own-
  // output import, no directive, and the same core subpaths as icon-button. It
  // is not a client entry (the client list above is unchanged).
  it('close-button is server-importable: no "use client", no own-output import (IconButton and Button are inlined), and only the IconButton core subpaths', () => {
    expect(entries).toContain('close-button');
    for (const format of ['esm', 'cjs'] as const) {
      const code = readFileSync(join(outDir, `close-button.${EXT[format]}`), 'utf8');
      expect(hasDirective(code), `close-button.${EXT[format]} has a directive`).toBe(false);
      expect(
        specifiers(code, format).filter((specifier) => specifier.startsWith('.')),
        `${format} own-output imports`,
      ).toEqual([]);
      expect(
        specifiers(code, format)
          .filter((specifier) => specifier.startsWith('@panux-ui/core'))
          .sort(),
        `${format} core imports`,
      ).toEqual([
        '@panux-ui/core/action-button',
        '@panux-ui/core/button-state',
        '@panux-ui/core/slot',
        '@panux-ui/core/warn',
      ]);
    }
  });

  // The SV-1 validation entry: a non-component, re-exports-only subpath. It
  // is server-importable (a Server Component or Server Action may import it),
  // its whole graph is `@panux-ui/core/validation` plus that entry's own
  // `warn` sibling, and it adds no client entry (the list above is unchanged).
  it('validation is server-importable and imports exactly [@panux-ui/core/validation]', () => {
    expect(entries).toContain('validation');
    for (const format of ['esm', 'cjs'] as const) {
      const file = join(outDir, `validation.${EXT[format]}`);
      const code = readFileSync(file, 'utf8');
      expect(hasDirective(code), `validation.${EXT[format]} has a directive`).toBe(false);
      expect(specifiers(code, format), `${format} imports`).toEqual(['@panux-ui/core/validation']);
      // No styles and no own-output import: re-exports only.
      expect(code, `validation.${EXT[format]} has no react import`).not.toMatch(
        /["']react(\/[\w-]+)?["']/,
      );
      // Its server graph is the core entry and the core `warn` entry, none of them a client module.
      const graph = walkServerGraph(file, format).map(
        ({ file: reached }) =>
          `${reached.startsWith(coreRoot) ? 'core' : 'react'}:${reached.replace(/\\/g, '/').split('/').pop()}`,
      );
      expect(graph.sort(), `${format} server graph`).toEqual([
        `core:validation.${EXT[format]}`,
        `core:warn.${EXT[format]}`,
        `react:validation.${EXT[format]}`,
      ]);
    }
  });

  // clientEntryExternalsPlugin tracks "use client" only (like its Limits note says),
  // so no built output may open with "use server" either.
  it('no built entry carries a "use server" directive', () => {
    expect(entries.length).toBeGreaterThan(10);
    for (const format of ['esm', 'cjs'] as const) {
      const offenders = entries.filter((name) =>
        /^\s*["']use server["']/.test(readFileSync(join(outDir, `${name}.${EXT[format]}`), 'utf8')),
      );
      expect(offenders, `${format} entries with "use server"`).toEqual([]);
    }
  });

  // F2-3: the toggle entries, skipped until the component exists (then they run for ESM and CJS).
  for (const [name, { core }] of Object.entries(TOGGLE_ENTRIES)) {
    const present = presentToggles.some(([key]) => key === name);
    it.skipIf(!present)(
      `${name} is server-importable: no "use client", and its core imports are @panux-ui/core/${core.split('/').pop()} (a client reference) plus at most slot and warn, never the barrel`,
      () => {
        expect(entries).toContain(name);
        for (const format of ['esm', 'cjs'] as const) {
          const code = readFileSync(join(outDir, `${name}.${EXT[format]}`), 'utf8');
          expect(
            toggleEntryProblems(
              name,
              code,
              format,
              core,
              readFileSync(resolveCoreSpecifier(core, format), 'utf8'),
            ),
            `${format} problems`,
          ).toEqual([]);
        }
      },
    );
  }

  it('every toggle component directory that exists became a built entry (the guard above is not silently skipped)', () => {
    for (const [name] of presentToggles) expect(entries, name).toContain(name);
  });

  // F3-5: the core entries follow the policy, the react entries are server entries over them (skipped until present).
  describe.each(['esm', 'cjs'] as const)('F3 core entries, %s', (format) => {
    it.each(Object.entries(F3_CORE_POLICY))('%s is %s (G2/G3 policy)', (specifier, policy) => {
      const code = readFileSync(resolveCoreSpecifier(specifier, format), 'utf8');
      expect(f3CoreEntryProblems(specifier, code, format, policy)).toEqual([]);
    });
  });

  it('the F3 components add no client entry: the client list stays announce, form and theme-provider (the client entries are asserted exactly above; this pins the F3 names)', () => {
    for (const format of ['esm', 'cjs'] as const) {
      for (const name of Object.keys(F3_ENTRIES)) {
        if (!entries.includes(name)) continue;
        expect(
          hasDirective(readFileSync(join(outDir, `${name}.${EXT[format]}`), 'utf8')),
          `${name}.${EXT[format]}`,
        ).toBe(false);
      }
    }
  });

  for (const [name, { core }] of Object.entries(F3_ENTRIES)) {
    const present = presentF3.some(([key]) => key === name);
    it.skipIf(!present)(
      `${name} is server-importable (PENDING until src/${F3_ENTRIES[name]?.dir} exists): no "use client", its core imports are ${core} (a client reference) plus at most slot, warn and number, never the barrel`,
      () => {
        expect(entries).toContain(name);
        for (const format of ['esm', 'cjs'] as const) {
          const code = readFileSync(join(outDir, `${name}.${EXT[format]}`), 'utf8');
          expect(
            f3EntryProblems(
              name,
              code,
              format,
              core,
              readFileSync(resolveCoreSpecifier(core, format), 'utf8'),
            ),
            `${format} problems`,
          ).toEqual([]);
        }
      },
    );
  }

  it('every F3 component directory that exists became a built entry (the guard above is not silently skipped)', () => {
    for (const [name] of presentF3) expect(entries, name).toContain(name);
  });

  it('the F3 core entry guard goes red on fixtures: a server-safe entry with a directive or a react import, a client entry without the directive', () => {
    const LF = String.fromCharCode(10);
    const esm = (...lines: string[]) => lines.join(LF);
    expect(f3CoreEntryProblems('x/number', esm('export const a = 1;'), 'esm', 'server')).toEqual([]);
    expect(
      f3CoreEntryProblems('x/number', esm('"use client";', 'export const a = 1;'), 'esm', 'server'),
    ).toEqual(['x/number has a "use client" directive']);
    expect(
      f3CoreEntryProblems('x/number', esm('import { useState } from "react";'), 'esm', 'server'),
    ).toEqual(['x/number imports react: react']);
    expect(
      f3CoreEntryProblems('x/number', 'var r = require("react/jsx-runtime");', 'cjs', 'server'),
    ).toEqual(['x/number imports react: react/jsx-runtime']);
    expect(
      f3CoreEntryProblems('x/slider', esm('"use client";', 'export const a = 1;'), 'esm', 'client'),
    ).toEqual([]);
    expect(f3CoreEntryProblems('x/slider', esm('export const a = 1;'), 'esm', 'client')).toEqual([
      'x/slider is not a "use client" module',
    ]);
  });

  it('the F3 react entry guard goes red on fixtures: a directive, the barrel, a stray core import, a non-client core entry; and allows slot, warn and number', () => {
    const LF = String.fromCharCode(10);
    const core = '@panux-ui/core/slider';
    const clean = [
      'import { jsx } from "react/jsx-runtime";',
      `import { SliderRoot } from "${core}";`,
      'import { Slot } from "@panux-ui/core/slot";',
      'import { clamp } from "@panux-ui/core/number";',
      'export { SliderRoot, Slot, clamp, jsx };',
      '',
    ].join(LF);
    const client = ['"use client";', 'export const x = 1;', ''].join(LF);
    expect(f3EntryProblems('slider', clean, 'esm', core, client)).toEqual([]);
    expect(f3EntryProblems('slider', `"use client";${LF}${clean}`, 'esm', core, client)).toEqual([
      'slider has a "use client" directive',
    ]);
    expect(
      f3EntryProblems('slider', `${clean}import { q } from "@panux-ui/core";${LF}`, 'esm', core, client),
    ).toEqual([
      'slider imports the bare @panux-ui/core barrel',
      'slider imports @panux-ui/core',
    ]);
    expect(
      f3EntryProblems(
        'slider',
        `${clean}import { q } from "@panux-ui/core/use-controllable-state";${LF}`,
        'esm',
        core,
        client,
      ),
    ).toEqual(['slider imports @panux-ui/core/use-controllable-state']);
    expect(f3EntryProblems('slider', clean, 'esm', core, `export const x = 1;${LF}`)).toEqual([
      `${core} is not a "use client" module`,
    ]);
  });

  // F4-4: the two new core entries are client modules; the react entries are server entries over them
  // (skipped until present). The generic walk in the `%s output` blocks below covers their server graph.
  describe.each(['esm', 'cjs'] as const)('F4 core entries, %s', (format) => {
    it.each(Object.entries(F4_CORE_POLICY))('%s is %s (G2/G3 policy)', (specifier, policy) => {
      const code = readFileSync(resolveCoreSpecifier(specifier, format), 'utf8');
      expect(f3CoreEntryProblems(specifier, code, format, policy)).toEqual([]);
    });
  });

  it('the F4 components add no client entry: the client list stays announce, form and theme-provider (the client entries are asserted exactly above; this pins the F4 names)', () => {
    for (const format of ['esm', 'cjs'] as const) {
      for (const name of Object.keys(F4_ENTRIES)) {
        if (!entries.includes(name)) continue;
        expect(
          hasDirective(readFileSync(join(outDir, `${name}.${EXT[format]}`), 'utf8')),
          `${name}.${EXT[format]}`,
        ).toBe(false);
      }
    }
    expect(Object.keys(F4_ENTRIES).filter((name) => ['announce', 'form', 'theme-provider'].includes(name))).toEqual([]);
  });

  for (const [name, { core, dir }] of Object.entries(F4_ENTRIES)) {
    const present = presentF4.some(([key]) => key === name);
    it.skipIf(!present)(
      `${name} is server-importable (PENDING until src/${dir} exists): no "use client", it renders the core client entry ${core} (a client reference), plus at most slot and warn, never the barrel`,
      () => {
        expect(entries).toContain(name);
        for (const format of ['esm', 'cjs'] as const) {
          const code = readFileSync(join(outDir, `${name}.${EXT[format]}`), 'utf8');
          expect(
            toggleEntryProblems(
              name,
              code,
              format,
              core,
              readFileSync(resolveCoreSpecifier(core, format), 'utf8'),
            ),
            `${format} problems`,
          ).toEqual([]);
          // The part never reaches @floating-ui itself: positioning is core's, behind the client entry.
          expect(specifiers(code, format).filter((item) => item.startsWith('@floating-ui')), `${format} floating-ui`).toEqual([]);
        }
      },
    );
  }

  it('every F4 component directory that exists became a built entry (the guard above is not silently skipped)', () => {
    for (const [name] of presentF4) expect(entries, name).toContain(name);
  });

  // D1-0c: the four Data Display entries, skipped until present (PENDING marker, then ESM and CJS).
  it('the D1 components add no client entry: the client list stays announce, form and theme-provider (the client entries are asserted exactly above; this pins the D1 names)', () => {
    for (const format of ['esm', 'cjs'] as const) {
      for (const name of Object.keys(D1_ENTRIES)) {
        if (!entries.includes(name)) continue;
        expect(
          hasDirective(readFileSync(join(outDir, `${name}.${EXT[format]}`), 'utf8')),
          `${name}.${EXT[format]}`,
        ).toBe(false);
      }
    }
    for (const format of ['esm', 'cjs'] as const) {
      const clientEntries = entries.filter((name) =>
        hasDirective(readFileSync(join(outDir, `${name}.${EXT[format]}`), 'utf8')),
      );
      expect(clientEntries.filter((name) => name in D1_ENTRIES), `${format} D1 client entries`).toEqual([]);
    }
  });

  for (const [name, { dir, core }] of Object.entries(D1_ENTRIES)) {
    const present = presentD1.some(([key]) => key === name);
    it.skipIf(!present)(
      `${name} is server-importable (PENDING until src/${dir} exists): no "use client", and its only core imports are ${core.join(' and ')}, never the barrel`,
      () => {
        expect(entries).toContain(name);
        for (const format of ['esm', 'cjs'] as const) {
          const code = readFileSync(join(outDir, `${name}.${EXT[format]}`), 'utf8');
          expect(d1EntryProblems(name, code, format, core), `${format} problems`).toEqual([]);
        }
      },
    );
  }

  it('every D1 component directory that exists became a built entry (the guard above is not silently skipped)', () => {
    for (const [name] of presentD1) expect(entries, name).toContain(name);
  });

  it('every D1 component directory that exists has its SSR harness file (PENDING until the component exists)', () => {
    expect(d1SsrProblems(existsSync)).toEqual([]);
  });

  it('the D1 guards go red on fixtures: a directive, an own-output import, the barrel, a stray core entry, a missing slot, a missing SSR harness, an SSR harness that never renders', () => {
    const LF = '\n';
    const esm = (...imports: string[]) => imports.map((spec) => `import { x } from "${spec}";`).join(LF) + LF;
    const slot = '@panux-ui/core/slot';
    expect(d1EntryProblems('card', esm(slot), 'esm', [slot])).toEqual([]);
    expect(d1EntryProblems('kbd', esm(slot, '@panux-ui/core/visually-hidden'), 'esm', [slot, '@panux-ui/core/visually-hidden'])).toEqual([]);
    expect(d1EntryProblems('card', `"use client";${LF}${esm(slot)}`, 'esm', [slot])).toEqual([
      'card has a "use client" directive',
    ]);
    expect(d1EntryProblems('card', esm(slot, './list.js'), 'esm', [slot])).toEqual([
      'card imports its own outputs: ./list.js',
    ]);
    expect(d1EntryProblems('card', esm(slot, '@panux-ui/core'), 'esm', [slot])).toEqual([
      'card imports the bare @panux-ui/core barrel',
      'card imports @panux-ui/core',
    ]);
    expect(d1EntryProblems('card', esm(slot, '@panux-ui/core/use-controllable-state'), 'esm', [slot])).toEqual([
      'card imports @panux-ui/core/use-controllable-state',
    ]);
    expect(d1EntryProblems('card', esm('react'), 'esm', [slot])).toEqual([
      `card does not import ${slot}`,
    ]);
    expect(d1EntryProblems('kbd', esm(slot), 'esm', [slot, '@panux-ui/core/visually-hidden'])).toEqual([
      'kbd does not import @panux-ui/core/visually-hidden',
    ]);
    const tsx = join(packageRoot, 'src', 'Card', 'Card.tsx');
    expect(d1SsrProblems((path) => path === tsx)).toEqual([
      'Card has a component file but no Card.ssr.test.tsx SSR harness',
    ]);
    expect(d1SsrProblems(() => false)).toEqual([]);
    expect(d1SsrProblems(() => true, () => '')).toEqual(
      Object.values(D1_ENTRIES).map(({ dir }) => `${dir}.ssr.test.tsx never calls renderToString or renderToReadableStream`),
    );
    expect(d1SsrProblems(() => true, () => 'const html = renderToString(<Card />);')).toEqual([]);
    expect(d1SsrProblems(() => true, () => 'await renderToReadableStream(<Card />);')).toEqual([]);
  });

  // D2-0: the Icon and Tag entries, skipped until present (PENDING marker, then ESM and CJS).
  it('the D2 components add no client entry: the client list stays announce, form and theme-provider (pins the D2 names)', () => {
    for (const format of ['esm', 'cjs'] as const) {
      for (const name of Object.keys(D2_ENTRIES)) {
        if (!entries.includes(name)) continue;
        expect(
          hasDirective(readFileSync(join(outDir, `${name}.${EXT[format]}`), 'utf8')),
          `${name}.${EXT[format]}`,
        ).toBe(false);
      }
      const clientEntries = entries.filter((name) =>
        hasDirective(readFileSync(join(outDir, `${name}.${EXT[format]}`), 'utf8')),
      );
      expect(clientEntries.filter((name) => name in D2_ENTRIES), `${format} D2 client entries`).toEqual([]);
    }
  });

  for (const [name, { dir, core }] of Object.entries(D2_ENTRIES)) {
    const present = presentD2.some(([key]) => key === name);
    it.skipIf(!present)(
      `${name} is server-importable (PENDING until src/${dir} exists): no "use client", and its only core imports are ${core.join(' and ')}, never the barrel`,
      () => {
        expect(entries).toContain(name);
        for (const format of ['esm', 'cjs'] as const) {
          const code = readFileSync(join(outDir, `${name}.${EXT[format]}`), 'utf8');
          expect(d1EntryProblems(name, code, format, core), `${format} problems`).toEqual([]);
        }
      },
    );
  }

  it('every D2 component directory that exists became a built entry (the guard above is not silently skipped)', () => {
    for (const [name] of presentD2) expect(entries, name).toContain(name);
  });

  it('every D2 component directory that exists has its SSR harness file (PENDING until the component exists)', () => {
    expect(d2SsrProblems(existsSync)).toEqual([]);
  });

  it('the D2 guards go red on fixtures: a missing slot or warn import, a stray core entry, a directive, a missing SSR harness, an SSR harness that never renders', () => {
    const LF = '\n';
    const esm = (...imports: string[]) => imports.map((spec) => `import { x } from "${spec}";`).join(LF) + LF;
    const slot = '@panux-ui/core/slot';
    const warn = '@panux-ui/core/warn';
    expect(d1EntryProblems('tag', esm(slot, warn), 'esm', [slot, warn])).toEqual([]);
    expect(d1EntryProblems('tag', esm(slot), 'esm', [slot, warn])).toEqual([`tag does not import ${warn}`]);
    expect(d1EntryProblems('icon', esm(slot, warn, '@panux-ui/core/use-controllable-state'), 'esm', [slot, warn])).toEqual([
      'icon imports @panux-ui/core/use-controllable-state',
    ]);
    expect(d1EntryProblems('icon', `"use client";${LF}${esm(slot, warn)}`, 'esm', [slot, warn])).toEqual([
      'icon has a "use client" directive',
    ]);
    const tsx = join(packageRoot, 'src', 'Tag', 'Tag.tsx');
    expect(d2SsrProblems((path) => path === tsx)).toEqual([
      'Tag has a component file but no Tag.ssr.test.tsx SSR harness',
    ]);
    expect(d2SsrProblems(() => false)).toEqual([]);
    expect(d2SsrProblems(() => true, () => '')).toEqual(
      Object.values(D2_ENTRIES).map(({ dir }) => `${dir}.ssr.test.tsx never calls renderToString or renderToReadableStream`),
    );
    expect(d2SsrProblems(() => true, () => 'const html = renderToString(<Tag />);')).toEqual([]);
  });

  // D3-0: the Table entry, skipped until present (PENDING marker, then ESM and CJS).
  it('Table adds no client entry: the client list stays announce, form and theme-provider (pins the D3 name)', () => {
    for (const format of ['esm', 'cjs'] as const) {
      for (const name of Object.keys(D3_ENTRIES)) {
        if (!entries.includes(name)) continue;
        expect(
          hasDirective(readFileSync(join(outDir, `${name}.${EXT[format]}`), 'utf8')),
          `${name}.${EXT[format]}`,
        ).toBe(false);
      }
    }
  });

  for (const [name, { dir, core }] of Object.entries(D3_ENTRIES)) {
    const present = presentD3.some(([key]) => key === name);
    it.skipIf(!present)(
      `${name} is server-importable (PENDING until src/${dir} exists): no "use client", and its only core imports are ${core.join(' and ')}, never the barrel`,
      () => {
        expect(entries).toContain(name);
        for (const format of ['esm', 'cjs'] as const) {
          const code = readFileSync(join(outDir, `${name}.${EXT[format]}`), 'utf8');
          expect(d1EntryProblems(name, code, format, core), `${format} problems`).toEqual([]);
        }
      },
    );
  }

  it('every D3 component directory that exists became a built entry (the guard above is not silently skipped)', () => {
    for (const [name] of presentD3) expect(entries, name).toContain(name);
  });

  it('every D3 component directory that exists has its SSR harness file (PENDING until the component exists)', () => {
    expect(d3SsrProblems(existsSync)).toEqual([]);
  });

  it('the D3 guards go red on fixtures: a missing import, a stray core entry, a directive, a missing SSR harness, an SSR harness that never renders', () => {
    const LF = '\n';
    const esm = (...imports: string[]) => imports.map((spec) => `import { x } from "${spec}";`).join(LF) + LF;
    const slot = '@panux-ui/core/slot';
    const warn = '@panux-ui/core/warn';
    expect(d1EntryProblems('table', esm(slot, warn), 'esm', [slot, warn])).toEqual([]);
    expect(d1EntryProblems('table', esm(slot), 'esm', [slot, warn])).toEqual([`table does not import ${warn}`]);
    expect(d1EntryProblems('table', esm(slot, warn, '@panux-ui/core/use-controllable-state'), 'esm', [slot, warn])).toEqual([
      'table imports @panux-ui/core/use-controllable-state',
    ]);
    expect(d1EntryProblems('table', `"use client";${LF}${esm(slot, warn)}`, 'esm', [slot, warn])).toEqual([
      'table has a "use client" directive',
    ]);
    const tsx = join(packageRoot, 'src', 'Table', 'Table.tsx');
    expect(d3SsrProblems((path) => path === tsx)).toEqual([
      'Table has a component file but no Table.ssr.test.tsx SSR harness',
    ]);
    expect(d3SsrProblems(() => false)).toEqual([]);
    expect(d3SsrProblems(() => true, () => '')).toEqual([
      'Table.ssr.test.tsx never calls renderToString or renderToReadableStream',
    ]);
    expect(d3SsrProblems(() => true, () => 'const html = renderToString(<Table />);')).toEqual([]);
  });

  // FB-0: the four Feedback entries, skipped until present (PENDING marker, then ESM and CJS).
  it('no built FB1 entry carries a "use client" directive (vacuous until the entries exist; the client list itself is pinned by the only-announce-form-theme-provider row above)', () => {
    for (const format of ['esm', 'cjs'] as const) {
      for (const name of Object.keys(FB1_ENTRIES)) {
        if (!entries.includes(name)) continue;
        expect(
          hasDirective(readFileSync(join(outDir, `${name}.${EXT[format]}`), 'utf8')),
          `${name}.${EXT[format]}`,
        ).toBe(false);
      }
    }
  });

  for (const [name, { dir, core }] of Object.entries(FB1_ENTRIES)) {
    const present = presentFb1.some(([key]) => key === name);
    it.skipIf(!present)(
      `${name} is server-importable (PENDING until src/${dir} exists): no "use client", and its only core imports are ${core.join(' and ')}, never the barrel`,
      () => {
        expect(entries).toContain(name);
        for (const format of ['esm', 'cjs'] as const) {
          const code = readFileSync(join(outDir, `${name}.${EXT[format]}`), 'utf8');
          expect(d1EntryProblems(name, code, format, core), `${format} problems`).toEqual([]);
        }
      },
    );
  }

  it('every FB1 component directory that exists became a built entry (the guard above is not silently skipped)', () => {
    for (const [name] of presentFb1) expect(entries, name).toContain(name);
  });

  it('every FB1 component directory that exists has its SSR harness file (PENDING until the component exists)', () => {
    expect(fb1SsrProblems(existsSync)).toEqual([]);
  });

  it('the FB1 guards go red on fixtures: a missing import, a stray core entry, a directive, a missing SSR harness, an SSR harness that never renders', () => {
    const LF = '\n';
    const esm = (...imports: string[]) => imports.map((spec) => `import { x } from "${spec}";`).join(LF) + LF;
    const slot = '@panux-ui/core/slot';
    const warn = '@panux-ui/core/warn';
    expect(d1EntryProblems('alert', esm(slot, warn), 'esm', [slot, warn])).toEqual([]);
    expect(d1EntryProblems('spinner', esm(slot), 'esm', [slot])).toEqual([]);
    expect(d1EntryProblems('progress', esm(slot), 'esm', [slot, warn])).toEqual([`progress does not import ${warn}`]);
    expect(d1EntryProblems('spinner', esm(slot, warn), 'esm', [slot])).toEqual([`spinner imports ${warn}`]);
    expect(d1EntryProblems('alert', esm(slot, warn, '@panux-ui/core/use-controllable-state'), 'esm', [slot, warn])).toEqual([
      'alert imports @panux-ui/core/use-controllable-state',
    ]);
    expect(d1EntryProblems('skeleton', `"use client";${LF}${esm(slot)}`, 'esm', [slot])).toEqual([
      'skeleton has a "use client" directive',
    ]);
    const tsx = join(packageRoot, 'src', 'Alert', 'Alert.tsx');
    expect(fb1SsrProblems((path) => path === tsx)).toEqual([
      'Alert has a component file but no Alert.ssr.test.tsx SSR harness',
    ]);
    expect(fb1SsrProblems(() => false)).toEqual([]);
    expect(fb1SsrProblems(() => true, () => '')).toEqual(
      Object.values(FB1_ENTRIES).map(({ dir }) => `${dir}.ssr.test.tsx never calls renderToString or renderToReadableStream`),
    );
    expect(fb1SsrProblems(() => true, () => 'const html = renderToString(<Alert />);')).toEqual([]);
  });

  it('@floating-ui/dom is core\'s alone: no built react entry (esm or cjs) imports it, no react source names it, and react\'s package.json lists no @floating-ui package', () => {
    for (const format of ['esm', 'cjs'] as const) {
      const offenders = entries.filter((name) =>
        specifiers(readFileSync(join(outDir, `${name}.${EXT[format]}`), 'utf8'), format).some((item) =>
          item.startsWith('@floating-ui'),
        ),
      );
      expect(offenders, `${format} entries importing @floating-ui`).toEqual([]);
    }
    const sources = sourceFiles(join(packageRoot, 'src')).map((file) => ({
      file: file.replace(packageRoot, ''),
      code: readFileSync(file, 'utf8'),
    }));
    expect(sources.length).toBeGreaterThan(50);
    expect(floatingUiMentions(sources)).toEqual([]);
    const manifest = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8')) as Record<string, unknown>;
    for (const field of ['dependencies', 'peerDependencies', 'optionalDependencies', 'devDependencies']) {
      expect(Object.keys((manifest[field] as Record<string, string> | undefined) ?? {}).filter((item) => item.startsWith('@floating-ui')), field).toEqual([]);
    }
  });

  it('the F4 guards go red on fixtures: a floating-ui mention is found, a core client entry without the directive is rejected, and a part that imports a stray core entry or carries a directive is rejected', () => {
    const LF = String.fromCharCode(10);
    expect(floatingUiMentions([{ file: 'a', code: 'import { x } from "@floating-ui/dom";' }, { file: 'b', code: 'import { y } from "@panux-ui/core/select";' }])).toEqual(['a']);
    expect(specifiers('import { x } from "@floating-ui/dom";', 'esm').some((item) => item.startsWith('@floating-ui'))).toBe(true);
    expect(specifiers('var a = require("@floating-ui/dom");', 'cjs').some((item) => item.startsWith('@floating-ui'))).toBe(true);
    expect(f3CoreEntryProblems('x/select', `export const a = 1;${LF}`, 'esm', 'client')).toEqual(['x/select is not a "use client" module']);
    const core = '@panux-ui/core/select';
    const client = ['"use client";', 'export const x = 1;', ''].join(LF);
    const clean = [
      'import { jsx } from "react/jsx-runtime";',
      `import { SelectRoot } from "${core}";`,
      'import { Slot } from "@panux-ui/core/slot";',
      'export { SelectRoot, Slot, jsx };',
      '',
    ].join(LF);
    expect(toggleEntryProblems('select', clean, 'esm', core, client)).toEqual([]);
    expect(toggleEntryProblems('select', `"use client";${LF}${clean}`, 'esm', core, client)).toEqual([
      'select has a "use client" directive',
    ]);
    expect(
      toggleEntryProblems('select', `${clean}import { q } from "@panux-ui/core/anchor-position";${LF}`, 'esm', core, client),
    ).toEqual(['select imports @panux-ui/core/anchor-position']);
    expect(toggleEntryProblems('select', clean, 'esm', core, `export const x = 1;${LF}`)).toEqual([
      `${core} is not a "use client" module`,
    ]);
    expect(toggleEntryProblems('select', clean.replace(core, '@panux-ui/core/field'), 'esm', core, client)).toEqual([
      `select does not import ${core}`,
      'select imports @panux-ui/core/field',
    ]);
  });

  it('the toggle entry guard goes red on fixtures: a directive, an own-output import, the barrel, a stray core import, a missing core entry, a non-client core entry', () => {
    const coreEntry = '@panux-ui/core/checkbox';
    const LF = String.fromCharCode(10);
    const clean = {
      esm: [
        'import { jsx } from "react/jsx-runtime";',
        `import { CheckboxRoot } from "${coreEntry}";`,
        'import { Slot } from "@panux-ui/core/slot";',
        'export { CheckboxRoot, Slot, jsx };',
        '',
      ].join(LF),
      cjs: [
        'var a = require("react/jsx-runtime");',
        `var b = require("${coreEntry}");`,
        'var c = require("@panux-ui/core/slot");',
        '',
      ].join(LF),
    } satisfies Record<Format, string>;
    const client = ['"use client";', 'export const x = 1;', ''].join(LF);
    for (const format of ['esm', 'cjs'] as const) {
      const code = clean[format];
      const withLine = (line: string) =>
        format === 'esm'
          ? `${code}import { q } from "${line}";${LF}`
          : `${code}require("${line}");${LF}`;
      const problems = (text: string, coreCode = client) =>
        toggleEntryProblems('checkbox', text, format, coreEntry, coreCode);
      expect(problems(code), `${format} clean`).toEqual([]);
      expect(problems(`"use client";${LF}${code}`)).toEqual([
        'checkbox has a "use client" directive',
      ]);
      expect(problems(withLine('./theme-provider.js'))).toEqual([
        'checkbox imports its own outputs: ./theme-provider.js',
      ]);
      expect(problems(withLine('@panux-ui/core'))).toEqual([
        'checkbox imports the bare @panux-ui/core barrel',
        'checkbox imports @panux-ui/core',
      ]);
      expect(problems(withLine('@panux-ui/core/use-controllable-state'))).toEqual([
        'checkbox imports @panux-ui/core/use-controllable-state',
      ]);
      expect(problems(code.replace(coreEntry, '@panux-ui/core/switch'))).toEqual([
        `checkbox does not import ${coreEntry}`,
        'checkbox imports @panux-ui/core/switch',
      ]);
      expect(problems(code, `export const x = 1;${LF}`)).toEqual([
        `${coreEntry} is not a "use client" module`,
      ]);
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
