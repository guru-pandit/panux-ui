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

  /**
   * Component-token naming guard, added in the Phase 2 Typography `Text`
   * pass (Text is the template the other 8 Typography components copy this
   * convention from — see Text.css.ts's header comment and
   * .claude/context/coding-standards.md's naming-convention row). Rides on
   * the same real build `beforeAll` already produces above rather than
   * standing up a second (expensive) esbuild run.
   *
   * Distinguishes a custom-property DECLARATION (`--panux-text-color:...;`,
   * the left side of a colon at the top of a rule body) from a REFERENCE
   * (`var(--panux-text-color)`, inside a `var(...)` call) — only
   * declarations are checked; a component legitimately *references* dozens
   * of `@panux-ui/tokens` vars (`--panux-fg-default`, etc.) it never itself
   * declares. `createGlobalThemeContract` (Text.css.ts) never appends a
   * hash, unlike `recipe()`'s own class-name identifiers (`panuxUiIdentifiers`
   * above) — this guard fails loudly if a future component's token contract
   * accidentally goes through a hashed path instead.
   */
  /**
   * Alpha-segments-only, deliberately NOT `[a-z0-9-]+` — a hash-suffixed
   * variable name (the exact class of mistake this guard exists to catch,
   * e.g. a future component accidentally going through
   * `createThemeContract`/`generateIdentifier` instead of
   * `createGlobalThemeContract`) is lowercase base36, so a permissive
   * `[a-z0-9-]+` segment class would incorrectly PASS a name like
   * `--panux-heading-color-11alkb5a` (a real example of `panuxUiIdentifiers`'
   * hash format). Every real `--panux-<component>-*` token segment observed
   * in this codebase (`color`, `font-size`, `font-weight`, `line-height`,
   * `letter-spacing`) is plain lowercase words — see the adversarial check
   * below, which fails this guard's own regex against a synthetic
   * hash-suffixed name before trusting it to catch a real one.
   */
  function namingPattern(subpath: string): RegExp {
    return new RegExp(`^--panux-${subpath}-[a-z]+(-[a-z]+)*$`);
  }

  it("every declared --panux-* custom property in a component's own CSS follows --panux-<kebab-component>-<token> naming, with no hash suffix", () => {
    const violations: string[] = [];

    for (const dir of componentDirs) {
      const subpath = kebabCase(dir);
      const cssPath = join(outDir, `${subpath}.css`);
      let css: string;
      try {
        css = readFileSync(cssPath, 'utf-8');
      } catch {
        // A component whose recipe emits no CSS output has nothing to check.
        continue;
      }

      const declared = new Set<string>();
      for (const match of css.matchAll(/(?:^|[\s{;])(--panux-[a-zA-Z0-9-]+)\s*:/gm)) {
        const name = match[1];
        if (name) declared.add(name);
      }

      const expectedPattern = namingPattern(subpath);
      for (const varName of declared) {
        if (!expectedPattern.test(varName)) {
          violations.push(
            `${dir}'s built CSS declares "${varName}", which doesn't match ${expectedPattern}`,
          );
        }
      }
    }

    expect(violations).toEqual([]);
  });

  /**
   * Adversarial check for the guard above — proves the tightened regex
   * genuinely rejects a hash-suffixed name (what would have silently passed
   * the old `[a-z0-9-]+` pattern) while still accepting every real
   * `--panux-text-*` name declared by the real build. Doesn't re-run the
   * build; reuses the exact `namingPattern` helper the guard test above
   * calls, so this can't drift from what's actually enforced.
   */
  it('the naming-convention regex rejects a hash-suffixed name while accepting every declared --panux-text-* name', () => {
    const pattern = namingPattern('text');

    // "Declared" deliberately, not "every real --panux-text-* name" — this
    // list is exactly what Text.css.ts's built CSS *declares*.
    // `--panux-text-line-clamp` is intentionally excluded: it's only ever
    // *referenced* (`var(--panux-text-line-clamp, 1)`) inside Text.css.ts's
    // `clamp` variant, never declared as a custom property in the component's
    // own built CSS (Text.tsx sets it via inline `style`, outside this
    // build's scope) — including it here would overclaim what this guard
    // test actually exercises.
    for (const real of [
      '--panux-text-color',
      '--panux-text-font-size',
      '--panux-text-font-weight',
      '--panux-text-line-height',
      '--panux-text-letter-spacing',
    ]) {
      expect(pattern.test(real), `expected ${real} to match ${pattern}`).toBe(true);
    }

    // `11alkb5a` is a real base36 hash shape emitted by `panuxUiIdentifiers`
    // (see this file's header comment) — a name like this is exactly what
    // would silently pass the old `[a-z0-9-]+` regex and must fail here.
    expect(pattern.test('--panux-text-color-11alkb5a')).toBe(false);

    // Residual, KNOWN, and accepted gap — not fixed by this guard, documented
    // here on purpose so it can't silently regress into an unexamined blind
    // spot: `panuxUiIdentifiers`' base36 hash alphabet can, by chance,
    // produce a suffix with no digits at all (e.g. `fadebeef`). An
    // all-alphabetic hash segment is indistinguishable, by this regex alone,
    // from a legitimate second word in a real token name (e.g. `font-size`'s
    // `size` segment) — so a hypothetical `--panux-text-color-fadebeef`
    // WOULD incorrectly pass. This is a probabilistic gap in the naming
    // guard, not a correctness bug in `Text`'s real, verified output (every
    // actual `--panux-text-*` name is asserted above and pinned exactly in
    // Text.css.test.ts) — closing it fully would require a strict per-
    // component declared-name allowlist instead of a shape-based regex,
    // which is a larger change than this guard test's scope.
    expect(pattern.test('--panux-text-color-fadebeef')).toBe(true);
  });

  /**
   * Real-build proof for the `Text` `truncate` variant's display fix
   * (checkpoint B1) — rides on the same real esbuild + vanilla-extract
   * output as the guards above, rather than asserting against the
   * `.css.ts` source object (jsdom unit tests can't see actual CSS cascade
   * behavior, which is exactly how this defect shipped past seven prior
   * verification passes — see `.claude/PROGRESS.md`'s `Text` section). This
   * reads the real compiled `text.css` and asserts the `truncate` variant's
   * class rule contains `display: inline-block` and `max-width: 100%`
   * alongside the pre-existing `white-space`/`overflow`/`text-overflow`
   * declarations — without both of the former, `overflow`/`text-overflow`
   * are no-ops on Text's default inline `<span>` (see Text.css.ts's
   * `truncate` variant comment for the full CSS-spec reasoning).
   */
  it('Text\'s built CSS gives the `truncate` variant `display: inline-block; max-width: 100%` (checkpoint B1)', () => {
    const css = readFileSync(join(outDir, 'text.css'), 'utf-8');

    // Find every rule whose selector's class list includes a
    // `panux-truncate-true...` class (the recipe's boolean-true step,
    // hashed by `panuxUiIdentifiers` — a prefix match, not an exact string,
    // is required for that reason) and assert its declaration block sets
    // both properties. `s` flag lets `.` cross newlines since generated CSS
    // is not guaranteed to be single-line per rule.
    const ruleMatches = Array.from(
      css.matchAll(/\.[a-zA-Z0-9_-]*panux-truncate-true[a-zA-Z0-9_-]*\s*\{([^}]*)\}/gs),
    );
    expect(ruleMatches.length).toBeGreaterThan(0);

    const combinedDeclarations = ruleMatches.map((match) => match[1]).join('\n');
    expect(combinedDeclarations).toMatch(/display:\s*inline-block/);
    expect(combinedDeclarations).toMatch(/max-width:\s*100%/);
    expect(combinedDeclarations).toMatch(/white-space:\s*nowrap/);
    expect(combinedDeclarations).toMatch(/overflow:\s*hidden/);
    expect(combinedDeclarations).toMatch(/text-overflow:\s*ellipsis/);
  });
});
