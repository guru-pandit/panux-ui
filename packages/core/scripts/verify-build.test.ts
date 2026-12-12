// @vitest-environment node
//
// This test shells out to esbuild (via tsup) to produce real build output.
// esbuild's environment invariant check fails under jsdom (the package's
// default test environment, set in ../vitest.config.ts), so this file needs
// the real Node environment instead.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'tsup';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * Real-build guard for the Server Component contract of @panux-ui/core (G2 of
 * the BQ-8 guard family, see .claude/context/testing-strategy.md §RSC guard
 * family). Unit tests run against source and cannot see any of this:
 *
 * - which build entries carry "use client" and which do not (esbuild drops a
 *   directive once its file is bundled into the middle of an output, so the
 *   build needs `preserve-directives-plugin.ts`);
 * - that no entry inlines another (the barrel is re-exports only, and
 *   `VisuallyHidden` imports `./slot.js` instead of copying `Slot`);
 * - that every entry WITHOUT the directive imports only `react` names that
 *   React's server build exports. The set is read from the installed `react`
 *   at test time, never hard-coded, so a React upgrade that changes it is
 *   picked up.
 *
 * It builds with the package's REAL tsup.config.ts (so a change to the plugin
 * list is exercised), only overriding the output directory and skipping `dts`
 * and sourcemaps for speed.
 *
 * kebabCase is duplicated (deliberately, not imported) from ../tsup.config.ts,
 * same precedent as src/index.test.ts.
 */
function kebabCase(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

const packageRoot = join(__dirname, '..');
const srcDir = join(packageRoot, 'src');
const outDir = mkdtempSync(join(tmpdir(), 'panux-ui-core-verify-build-'));

const primitiveDirs = readdirSync(srcDir, { withFileTypes: true })
  .filter((dirent) => dirent.isDirectory())
  .map((dirent) => dirent.name);
const subpaths = primitiveDirs.map(kebabCase);
const entries = ['index', ...subpaths];

/** Entries whose single source file declares "use client" (they use state, effects or refs-to-DOM). */
const CLIENT_ENTRIES = ['action-button', 'checkbox', 'field', 'form', 'number-input', 'portal', 'radio-group', 'segmented-control', 'select', 'slider', 'switch', 'use-action', 'use-controllable-state', 'use-dismissable', 'use-focus-trap', 'use-scroll-lock'];
const SERVER_SAFE_ENTRIES = ['announce', 'button-state', 'field-state', 'layer-stack', 'number', 'slot', 'visually-hidden', 'use-merged-refs', 'validation', 'warn', 'index'];

function read(name: string, format: 'esm' | 'cjs'): string {
  return readFileSync(join(outDir, `${name}.${format === 'esm' ? 'js' : 'cjs'}`), 'utf8');
}

function hasDirective(code: string): boolean {
  return code.startsWith('"use client"') || code.startsWith("'use client'");
}

/** Names exported by React's server build (react-server condition), parsed from the installed package. */
function readReactServerExports(): Set<string> {
  const require = createRequire(join(packageRoot, 'package.json'));
  const reactDir = dirname(require.resolve('react/package.json'));
  const file = join(reactDir, 'cjs', 'react.react-server.production.js');
  const source = readFileSync(file, 'utf8');
  return new Set([...source.matchAll(/^exports\.(\w+)\s*=/gm)].map((match) => match[1] as string));
}

/** Every named import from the bare `react` specifier in a built file (ESM `import {…}` or CJS `import_react.X`). */
function namedReactImports(code: string, format: 'esm' | 'cjs'): string[] {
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
    // A default or namespace import of react cannot be checked name by name.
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

/** Sibling entries a built file imports, as subpath names (`./slot.js` -> `slot`). */
function siblingImports(code: string, format: 'esm' | 'cjs'): string[] {
  const pattern =
    format === 'esm'
      ? /(?:import|export)[^;]*?from\s*["']\.\/([\w-]+)\.js["']/g
      : /require\(["']\.\/([\w-]+)\.cjs["']\)/g;
  return [...new Set([...code.matchAll(pattern)].map((match) => match[1] as string))].sort();
}

describe('@panux-ui/core real build output (G2)', () => {
  // Captured rather than thrown from `beforeAll`: a throwing `beforeAll` makes
  // vitest skip every test below with no named failure. See
  // packages/react/scripts/verify-css-scoping.test.ts for the same pattern.
  let buildError: unknown;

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
    } catch (error) {
      buildError = error;
    }
  }, 60_000);

  afterAll(() => {
    rmSync(outDir, { recursive: true, force: true });
  });

  it('the real tsup build completes (every guard below reads its output)', () => {
    expect(buildError, `build threw: ${String(buildError)}`).toBeUndefined();
  });

  it('emits exactly one ESM and one CJS file per entry and no shared chunk', () => {
    const files = readdirSync(outDir).sort();
    const expected = entries.flatMap((name) => [`${name}.cjs`, `${name}.js`]).sort();
    expect(files).toEqual(expected);
  });

  describe.each(['esm', 'cjs'] as const)('%s output', (format) => {
    it.each(CLIENT_ENTRIES)('%s opens with "use client"', (name) => {
      expect(hasDirective(read(name, format))).toBe(true);
    });

    it.each(SERVER_SAFE_ENTRIES)('%s has no "use client" directive', (name) => {
      expect(hasDirective(read(name, format))).toBe(false);
    });

    it('the client / server-safe lists cover every entry', () => {
      expect([...CLIENT_ENTRIES, ...SERVER_SAFE_ENTRIES].sort()).toEqual([...entries].sort());
    });

    it('visually-hidden imports the shared slot entry instead of inlining Slot', () => {
      const code = read('visually-hidden', format);
      expect(siblingImports(code, format)).toContain('slot');
      expect(code).not.toMatch(/composeRefs|isValidElement|cloneElement|mergeProps/);
    });

    it('slot imports the shared warn entry instead of inlining warnOnce (one warned-set)', () => {
      const code = read('slot', format);
      expect(siblingImports(code, format)).toContain('warn');
      expect(code).not.toMatch(/new Set\(/);
    });

    it('use-dismissable imports ./layer-stack instead of inlining it (one stack)', () => {
      const code = read('use-dismissable', format);
      expect(siblingImports(code, format)).toContain('layer-stack');
      expect(code).not.toContain('@panux-ui/core/layer-stack@1');
      expect(code).not.toMatch(/addEventListener/);
    });

    it('action-button imports the shared entries instead of inlining them (one warned-set via button-state, one announcer, one controllable-state)', () => {
      const code = read('action-button', format);
      expect(siblingImports(code, format)).toEqual(
        ['announce', 'button-state', 'slot', 'use-action', 'use-controllable-state'].sort(),
      );
      expect(code).not.toContain('@panux-ui/core/announce@1');
      expect(code).not.toMatch(/composeRefs|cloneElement|new Set\(|setTimeout/);
    });

    it('field imports the shared entries instead of inlining them (one warned-set, one announcer, one controllable-state, one field-state)', () => {
      const code = read('field', format);
      expect(siblingImports(code, format)).toEqual(
        ['announce', 'field-state', 'slot', 'use-controllable-state', 'use-merged-refs', 'warn'].sort(),
      );
      expect(code).not.toContain('@panux-ui/core/announce@1');
      // The Slot is imported, never inlined (its markers are composeRefs and mergeProps; this entry's own cloneElement is the asChild lift helper).
      expect(code).not.toMatch(/composeRefs|mergeProps|new Set\(/);
      // The shared announcer is called, never copied: no live-region DOM work in this entry.
      expect(code).not.toMatch(/data-panux-announcer|aria-live/);
    });

    it('form imports the shared entries instead of inlining them (one Field seam context, one announcer, one controllable-state, one warned-set)', () => {
      const code = read('form', format);
      expect(siblingImports(code, format)).toEqual(
        [
          'announce',
          'field',
          'field-state',
          'slot',
          'use-action',
          'use-controllable-state',
          'use-merged-refs',
          'warn',
        ].sort(),
      );
      // The seam context lives in ./field.js and is imported, never recreated: a second createContext here would split Fields from their Form.
      const contexts = code.match(/createContext\)?\(/g) ?? [];
      expect(contexts).toHaveLength(1);
      expect(code).not.toContain('@panux-ui/core/announce@1');
      expect(code).not.toMatch(/composeRefs|mergeProps|data-panux-announcer|aria-live/);
    });

    it('checkbox, radio-group and switch import the shared entries instead of inlining them (one Field seam context, one warned-set, one controllable-state)', () => {
      for (const name of ['checkbox', 'radio-group', 'switch']) {
        const code = read(name, format);
        const siblings = siblingImports(code, format);
        // The Field seam lives in ./field.js and is imported, never recreated.
        expect(siblings, `${name} siblings`).toContain('field');
        expect(siblings, `${name} siblings`).toContain('field-state');
        expect(siblings, `${name} siblings`).toContain('slot');
        expect(siblings, `${name} siblings`).toContain('use-controllable-state');
        expect(siblings, `${name} siblings`).toContain('use-merged-refs');
        expect(siblings, `${name} siblings`).toContain('warn');
        // No copy of the Field's registration, the Slot or the warned-set.
        expect(code, `${name} inlined code`).not.toMatch(/registerControl|composeRefs|mergeProps|new Set\(/);
        expect(code, `${name} inlined code`).not.toContain('@panux-ui/core/announce@1');
      }
    });

    it('each toggle entry creates only its own contexts, never the Field context', () => {
      const expected: Record<string, number> = { checkbox: 2, 'radio-group': 2, switch: 1 };
      for (const [name, count] of Object.entries(expected)) {
        const contexts = read(name, format).match(/createContext\)?\(/g) ?? [];
        expect(contexts, `${name} createContext calls`).toHaveLength(count);
      }
    });

    it('number-input imports number, field and the shared entries instead of inlining them (one Field seam context, one warned-set, one controllable-state, one number parser)', () => {
      const code = read('number-input', format);
      expect(siblingImports(code, format)).toEqual(
        ['field', 'field-state', 'number', 'slot', 'use-controllable-state', 'use-merged-refs', 'warn'].sort(),
      );
      // Its own context only: the Field seam lives in ./field.js and is imported, never recreated.
      expect(code.match(/createContext\)?\(/g) ?? []).toHaveLength(1);
      // The shared toggle input is tree-shaken away: no Field registration, no Slot, no warned-set and no announcer copy.
      expect(code).not.toMatch(/registerControl|composeRefs|mergeProps|ToggleInput|data-panux-announcer|aria-live/);
      // Exactly one Set: the Root's own stepper registry (aria-controls follows the Input's id). A second one would be a copied warned-set.
      expect(code.match(/new Set\(/g) ?? []).toHaveLength(1);
      // The parser and formatter live in ./number.js: no Intl work and no locale table here beyond the formatter call.
      expect(code).not.toMatch(/formatToParts|normalize\("NFKC"\)/);
    });

    it('slider imports number, field and the shared entries instead of inlining them (one Field seam context, one warned-set, one controllable-state, one number helper set)', () => {
      const code = read('slider', format);
      expect(siblingImports(code, format)).toEqual(
        ['field', 'field-state', 'number', 'slot', 'use-controllable-state', 'use-merged-refs', 'warn'].sort(),
      );
      // Its own context only: the Field seam lives in ./field.js and is imported, never recreated.
      expect(code.match(/createContext\)?\(/g) ?? []).toHaveLength(1);
      // The shared toggle input is tree-shaken away: no Field registration, no Slot, no warned-set and no announcer copy.
      expect(code).not.toMatch(/registerControl|composeRefs|mergeProps|ToggleInput|data-panux-announcer|aria-live|console\.warn/);
      // The number helpers live in ./number.js: no Intl symbol work or parser copied here.
      expect(code).not.toMatch(/formatToParts|normalize\("NFKC"\)/);
    });

    it('segmented-control imports radio-group as a sibling instead of inlining it (one RadioGroup context instance, one warned-set, one merged-refs)', () => {
      const code = read('segmented-control', format);
      expect(siblingImports(code, format)).toEqual(['radio-group', 'use-merged-refs', 'warn'].sort());
      // It owns no context: the group and item contexts live in ./radio-group.js, so a second createContext here would split the items from their group.
      expect(code.match(/createContext\)?\(/g) ?? []).toHaveLength(0);
      // The native input, the Field seam, the Slot and the warned-set are imported, never copied.
      expect(code).not.toMatch(/registerControl|composeRefs|mergeProps|ToggleInput|new Set\(|data-panux-announcer|aria-live/);
      // The measuring runs through the DOM: no state hook, and the two variables are written by name.
      expect(code).not.toMatch(/useState|useReducer/);
      expect(code).toContain('--panux-segmented-control-indicator-start');
      expect(code).toContain('--panux-segmented-control-indicator-size');
    });

    it('select imports field, portal, use-dismissable and the shared entries instead of inlining them (one Field seam context, one portal, one layer stack through use-dismissable, one warned-set), keeps floating-ui external and owns exactly its three contexts', () => {
      const code = read('select', format);
      expect(siblingImports(code, format)).toEqual(
        ['field', 'field-state', 'portal', 'slot', 'use-controllable-state', 'use-dismissable', 'use-merged-refs', 'warn'].sort(),
      );
      // Three contexts of its own (the select, a group, an item); the Field seam lives in ./field.js and is imported, never recreated.
      expect(code.match(/createContext\)?\(/g) ?? []).toHaveLength(3);
      // The Field registration, the Slot, the layer stack, the portal and the warned-set are imported, never copied.
      expect(code).not.toMatch(/registerControl|composeRefs|mergeProps|ToggleInput|createPortal|pushLayer|STATE_KEY|data-panux-announcer|aria-live|console\.warn/);
      // The private helpers are bundled in: the positioning wrapper and the list helpers.
      expect(code).toContain('-trigger-width');
      expect(code).toContain('referenceHidden');
      // No warned-set copy: the only Sets are the two function-local ones (duplicate-value detection and the hidden-option dedupe), never a module-level one.
      expect(code.match(/new Set\(/g) ?? []).toHaveLength(2);
      expect(code).not.toMatch(/^(?:var|const|let)\s+\w+\s*=\s*new Set\(/m);
    });

    it('only switch imports the action lifecycle and the announcer; checkbox and radio-group bundle neither', () => {
      expect(siblingImports(read('switch', format), format)).toEqual(
        expect.arrayContaining(['announce', 'use-action']),
      );
      for (const name of ['checkbox', 'radio-group']) {
        const siblings = siblingImports(read(name, format), format);
        expect(siblings, `${name} siblings`).not.toContain('use-action');
        expect(siblings, `${name} siblings`).not.toContain('announce');
        expect(read(name, format), `${name} code`).not.toMatch(/useAction|runIdRef|setTimeout\([^)]*resetAfter/);
      }
    });

    it('field-state is server-safe and self-contained: it imports no sibling and no react', () => {
      const code = read('field-state', format);
      expect(siblingImports(code, format)).toEqual([]);
      expect(code).not.toMatch(/["']react(\/[\w-]+)?["']/);
    });

    it('button-state imports ./warn instead of inlining warnOnce (one warned-set, shared by both Button render paths)', () => {
      const code = read('button-state', format);
      expect(siblingImports(code, format)).toEqual(['warn']);
      expect(code).not.toMatch(/new Set\(/);
    });

    it('use-focus-trap imports ./layer-stack instead of inlining it (one stack)', () => {
      const code = read('use-focus-trap', format);
      expect(siblingImports(code, format)).toContain('layer-stack');
      expect(code).not.toContain('@panux-ui/core/layer-stack@1');
    });

    it('the barrel is re-exports only: it imports every sibling entry and inlines no primitive', () => {
      const code = read('index', format);
      expect(siblingImports(code, format)).toEqual(
        subpaths.filter((name) => name !== 'index').sort(),
      );
      expect(code).not.toMatch(
        /forwardRef|cloneElement|createPortal|useEffect|useState|useCallback|new Set\(/,
      );
      if (format === 'esm') {
        // Nothing but import / export statements and comments.
        const withoutStatements = code
          .replace(/\/\/[^\n]*/g, '')
          .replace(/import\s*\{[^}]*\}\s*from\s*["'][^"']+["'];?/g, '')
          .replace(/export\s*\{[^}]*\};?/g, '');
        expect(withoutStatements.trim()).toBe('');
      }
    });

    it.each(SERVER_SAFE_ENTRIES.filter((name) => name !== 'index'))(
      '%s does not import a client entry (a server-safe entry stays loadable in a Server Component)',
      (name) => {
        const clientSiblings = siblingImports(read(name, format), format).filter((s) =>
          CLIENT_ENTRIES.includes(s),
        );
        expect(clientSiblings).toEqual([]);
      },
    );

    it.each(SERVER_SAFE_ENTRIES)(
      '%s imports only react names that React’s server build exports',
      (name) => {
        const serverExports = readReactServerExports();
        // Sanity-check the parse itself so an empty set cannot make this vacuous.
        expect(serverExports.has('cloneElement')).toBe(true);
        expect(serverExports.has('useState')).toBe(false);
        const notAvailable = namedReactImports(read(name, format), format).filter(
          (n) => !serverExports.has(n),
        );
        expect(
          notAvailable,
          `${name}.${format === 'esm' ? 'js' : 'cjs'} imports ${notAvailable.join(', ')} from react`,
        ).toEqual([]);
      },
    );
  });

  it('CJS mirrors ESM: same directive and the same sibling imports for every entry', () => {
    for (const name of entries) {
      const esm = read(name, 'esm');
      const cjs = read(name, 'cjs');
      expect(hasDirective(cjs), `${name} directive`).toBe(hasDirective(esm));
      expect(siblingImports(cjs, 'cjs'), `${name} siblings`).toEqual(siblingImports(esm, 'esm'));
    }
  });

  it('core and react ship byte-identical copies of preserve-directives-plugin.ts', () => {
    const corePlugin = join(packageRoot, 'preserve-directives-plugin.ts');
    const reactPlugin = join(packageRoot, '..', 'react', 'preserve-directives-plugin.ts');
    expect(existsSync(corePlugin)).toBe(true);
    expect(existsSync(reactPlugin)).toBe(true);
    expect(readFileSync(corePlugin).equals(readFileSync(reactPlugin))).toBe(true);
  });

  // Gap tests (BQ-8 test review). The react-name scan above only sees static
  // `import {…} from "react"` / `import_react.X`. It cannot see `import("react")`,
  // `__require("react")`, or an import of `react-dom` (whose server build has no
  // `createPortal`). Pinning the full set of external specifiers closes those.
  describe.each(['esm', 'cjs'] as const)(
    '%s: external specifiers of server-safe entries (gap)',
    (format) => {
      const ALLOWED = new Set(['react', 'react/jsx-runtime']);
      const ext = format === 'esm' ? 'js' : 'cjs';

      function allSpecifiers(code: string): string[] {
        const found = new Set<string>();
        const patterns =
          format === 'esm'
            ? [
                /(?:import|export)[^;]*?from\s*["']([^"']+)["']/g,
                /\bimport\s*["']([^"']+)["']/g,
                /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
                /\b__require\(\s*["']([^"']+)["']\s*\)/g,
              ]
            : [/\brequire\(\s*["']([^"']+)["']\s*\)/g, /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g];
        for (const pattern of patterns)
          for (const match of code.matchAll(pattern)) found.add(match[1] as string);
        return [...found].sort();
      }

      it.each(SERVER_SAFE_ENTRIES)(
        '%s imports nothing but react, react/jsx-runtime and its sibling entries',
        (name) => {
          const unexpected = allSpecifiers(read(name, format)).filter(
            (specifier) =>
              !ALLOWED.has(specifier) && !new RegExp(`^\\./[\\w-]+\\.${ext}$`).test(specifier),
          );
          expect(unexpected, `${name}.${ext} has unexpected specifiers`).toEqual([]);
          // A dynamic import (or ESM `__require`) of an allowed name still hides which react exports are used.
          expect(read(name, format), `${name}.${ext} uses a dynamic import`).not.toMatch(
            /\bimport\s*\(|\b__require\(/,
          );
          if (format === 'cjs') {
            // The react-name scan only follows `var x = require("react")`; an inline `require("react").useState` is invisible to it.
            const code = read(name, format);
            const all = [...code.matchAll(/\brequire\(["']react["']\)/g)].length;
            const bound = [
              ...code.matchAll(/var\s+\w+\s*=\s*(?:__toESM\()?require\(["']react["']\)/g),
            ].length;
            expect(all, `${name}.cjs has a require("react") the name scan cannot follow`).toBe(
              bound,
            );
          }
        },
      );

      it('the specifier scan sees a dynamic import, a require and a bare side-effect import (it is not blind)', () => {
        const sample =
          format === 'esm'
            ? 'import "side";\nconst x = () => import("dyn");\nconst y = __require("req");\nexport * from "star";'
            : 'const a = require("req");\nconst b = () => import("dyn");';
        const seen = allSpecifiers(sample);
        expect(seen).toContain(format === 'esm' ? 'side' : 'req');
        expect(seen).toContain('dyn');
      });
    },
  );

  it.each(['esm', 'cjs'] as const)(
    'announce.%s is server-safe: no directive, no react import, document only behind a guard',
    (format) => {
      const code = read('announce', format);
      expect(hasDirective(code)).toBe(false);
      expect(code).not.toMatch(/["']react(\/[\w-]+)?["']/);
      expect(code).toMatch(/typeof document === ["']undefined["']/);
      expect(code).toContain('@panux-ui/core/announce@1');
    },
  );

  it.each(['esm', 'cjs'] as const)(
    'field-state.%s is server-safe: no directive, no react import, no hook',
    (format) => {
      const code = read('field-state', format);
      expect(hasDirective(code)).toBe(false);
      expect(code).not.toMatch(/["']react(\/[\w-]+)?["']/);
      expect(code).not.toMatch(/\buse[A-Z]\w*\(/);
    },
  );

  it.each(['esm', 'cjs'] as const)(
    'number.%s is server-safe and self-contained: no directive, no react import, no hook, no sibling, no browser global',
    (format) => {
      const code = read('number', format);
      expect(hasDirective(code)).toBe(false);
      expect(code).not.toMatch(/["']react(\/[\w-]+)?["']/);
      expect(code).not.toMatch(/\buse[A-Z]\w*\(/);
      expect(siblingImports(code, format)).toEqual([]);
      expect(code).not.toMatch(/\b(window|document|navigator|localStorage|sessionStorage)\b/);
    },
  );

  it.each(['esm', 'cjs'] as const)(
    'button-state.%s is server-safe: no directive and no react import',
    (format) => {
      const code = read('button-state', format);
      expect(hasDirective(code)).toBe(false);
      expect(code).not.toMatch(/["']react(\/[\w-]+)?["']/);
    },
  );

  it.each(['esm', 'cjs'] as const)(
    'validation.%s is server-safe and self-contained: no directive, no react import, no hook, its only sibling is ./warn (never ./field)',
    (format) => {
      const code = read('validation', format);
      expect(hasDirective(code)).toBe(false);
      expect(code).not.toMatch(/["']react(\/[\w-]+)?["']/);
      expect(code).not.toMatch(/\buse[A-Z]\w*\(/);
      expect(siblingImports(code, format)).toEqual(['warn']);
      expect(siblingImports(code, format)).not.toContain('field');
      // One warned-set: warnOnce is imported, never copied.
      expect(code).not.toMatch(/new Set\(/);
      // The adapter is a plain function: an async function would stop a synchronous schema from cancelling a native submit.
      expect(code).not.toMatch(/\basync\s+function\b|\basync\s*\(|\basync\s+\w+\s*=>/);
    },
  );

  it.each(['esm', 'cjs'] as const)(
    'validation.%s touches no browser global and imports no react',
    (format) => {
      const code = read('validation', format);
      expect(code).not.toMatch(/\b(window|document|navigator|localStorage|sessionStorage)\b/);
      expect(code).not.toMatch(/["']react(\/[\w-]+)?["']/);
    },
  );

  it('the built validation.js exports exactly the five validation functions, and runs in plain node', async () => {
    const built = (await import(pathToFileURL(join(outDir, 'validation.js')).href)) as Record<string, unknown>;
    expect(Object.keys(built).sort()).toEqual(['composeValidators', 'formDataToObject', 'issuesToErrors', 'schemaFormValidator', 'schemaValidator']);
    const validate = (built.schemaValidator as typeof import('../src/validation/validation').schemaValidator)({
      '~standard': { version: 1, vendor: 'dist', validate: () => ({ issues: [{ message: 'From dist' }] }) },
    } as never);
    expect(validate('a', { signal: new AbortController().signal })).toBe('From dist');
  });

  it('the built validation.js runs the form helpers in plain node (a Server Action can import them)', async () => {
    const built = (await import(pathToFileURL(join(outDir, 'validation.js')).href)) as typeof import('../src/validation/validation');
    const data = new FormData();
    data.append('a', '1');
    data.append('a', '2');
    data.append('__proto__', 'x');
    const object = built.formDataToObject(data);
    expect(Object.getPrototypeOf(object)).toBeNull();
    expect(object.a).toEqual(['1', '2']);
    expect(built.issuesToErrors([{ message: 'Bad', path: ['items', 0, 'name'] }])).toEqual({ 'items.0.name': 'Bad' });
    const validate = built.schemaFormValidator({
      '~standard': { version: 1, vendor: 'dist', validate: () => ({ issues: [{ message: 'Nope', path: ['a'] }] }) },
    } as never);
    expect(validate(data, { signal: new AbortController().signal })).toEqual({ a: 'Nope' });
  });

  it('package.json keeps "sideEffects": false (the tree-shaking claim every subpath relies on)', () => {
    const pkg = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8')) as {
      sideEffects?: unknown;
    };
    expect(pkg.sideEffects).toBe(false);
  });

  it('every import / require target in package.json exports is a file the real build emits', () => {
    const pkg = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8')) as {
      exports: Record<string, string | Record<'import' | 'require', { types?: string; default?: string }>>;
    };
    const emitted = new Set(readdirSync(outDir));
    const missing: string[] = [];
    for (const [subpath, value] of Object.entries(pkg.exports)) {
      if (typeof value === 'string') continue; // ./package.json
      for (const condition of ['import', 'require'] as const) {
        // Each condition is nested: `default` is the JS file this build emits; `types` is the matching
        // declaration file (`.d.ts` for import, `.d.cts` for require). This build runs with `dts: false`, so the
        // declaration files are checked as the same path with the declaration extension (packed output is
        // verified by `pnpm check:packages`).
        const target = value[condition]?.default;
        if (!target || !emitted.has(target.replace(/^\.\/dist\//, ''))) {
          missing.push(`${subpath} ${condition}.default -> ${target}`);
          continue;
        }
        const declaration = target.replace(/\.js$/, '.d.ts').replace(/\.cjs$/, '.d.cts');
        if (value[condition]?.types !== declaration)
          missing.push(`${subpath} ${condition}.types -> ${value[condition]?.types} (expected ${declaration})`);
      }
    }
    expect(missing).toEqual([]);
  });
  // G2 pin for the floating-ui dependency (F4-1). `@floating-ui/dom` is a runtime
  // dependency of core and must stay an EXTERNAL import in dist: inlining it would
  // ship a private copy to every consumer that also uses floating-ui, and would
  // bypass the consumer's dedupe.
  describe.each(['esm', 'cjs'] as const)('%s: @floating-ui/dom stays external (G2)', (format) => {
    const INLINED_FLOATING_UI = /\b(?:async\s+function\s+computePosition|function\s+autoUpdate|function\s+getOverflowAncestors|const\s+computePosition\s*=|var\s+computePosition\s*=)/;
    const importsFloatingUi = (code: string) =>
      format === 'esm'
        ? /from\s*["']@floating-ui\/dom["']/.test(code)
        : /require\(["']@floating-ui\/dom["']\)/.test(code);

    it('no real entry inlines floating-ui code (fails the moment select is built with it bundled)', () => {
      for (const name of entries) {
        expect(read(name, format), `${name} inlines floating-ui`).not.toMatch(INLINED_FLOATING_UI);
      }
    });

    it('the select entry imports @floating-ui/dom as an external specifier and inlines none of it', () => {
      expect(entries).toContain('select');
      const code = read('select', format);
      expect(importsFloatingUi(code), 'select must import @floating-ui/dom').toBe(true);
      expect(code).not.toMatch(INLINED_FLOATING_UI);
      // A bundled floating-ui is tens of KB on top of the entry's own code.
      expect(code.length, 'select.js must not carry a floating-ui copy').toBeLessThan(90_000);
    });

    it('building the real anchorPosition.ts with the REAL tsup config leaves @floating-ui/dom as an external import (active now)', async () => {
      const scratch = mkdtempSync(join(tmpdir(), 'panux-ui-core-floating-'));
      try {
        process.chdir(packageRoot);
        const realConfig = (await import('../tsup.config')).default as Record<string, unknown>;
        await build({
          ...realConfig,
          config: false,
          entry: { 'anchor-position': join(packageRoot, 'src', 'anchorPosition.ts') },
          esbuildPlugins: [],
          format: [format],
          dts: false,
          sourcemap: false,
          clean: true,
          outDir: scratch,
          silent: true,
        } as Parameters<typeof build>[0]);
        const code = readFileSync(join(scratch, `anchor-position.${format === 'esm' ? 'js' : 'cjs'}`), 'utf8');
        expect(importsFloatingUi(code), 'anchor-position must import @floating-ui/dom').toBe(true);
        expect(code).not.toMatch(INLINED_FLOATING_UI);
        expect(code.length, 'a bundled floating-ui would be tens of KB').toBeLessThan(6_000);
      } finally {
        rmSync(scratch, { recursive: true, force: true });
      }
    }, 60_000);
  });
});
