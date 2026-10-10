// @vitest-environment node
//
// This test shells out to esbuild (via tsup) to produce real build output.
// esbuild's environment invariant check fails under jsdom (the package's
// default test environment, set in ../vitest.config.ts) because jsdom's
// patched globals (e.g. TextEncoder) don't satisfy esbuild's assumptions —
// this file needs the real Node environment instead.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { vanillaExtractPlugin } from '@vanilla-extract/esbuild-plugin';
import { build } from 'tsup';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { preserveDirectivesPlugin } from '../preserve-directives-plugin';
import { blockquote as sharedBlockquote } from '../src/styles/typography.css';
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
const outDir = mkdtempSync(join(tmpdir(), 'panux-ui-react-css-scoping-'));

const componentDirs = readdirSync(srcDir, { withFileTypes: true })
  .filter((dirent) => dirent.isDirectory() && dirent.name !== 'styles')
  .map((dirent) => dirent.name);

const entry: Record<string, string> = {};
for (const dir of componentDirs) {
  const subpath = kebabCase(dir);
  entry[subpath] = dir === 'ThemeProvider' ? `src/${dir}/index.ts` : `src/${dir}/${dir}.tsx`;
}

/**
 * Components that compose another real component (import it directly, not
 * through the barrel — see `Highlight.tsx`'s header comment) and so
 * legitimately re-emit that dependency's compiled CSS rules/vars verbatim in
 * their OWN entry's output. Multi-entry esbuild builds every entry
 * independently (`splitting: false`, see `../tsup.config.ts`'s own header
 * comment), so `highlight.css` genuinely contains every rule `mark.css` does
 * — this is expected of component composition, not a scoping bug. Every
 * guard below that would otherwise flag this as a collision/naming violation
 * subtracts a composed dependency's own class names/vars from the composer's
 * contribution before evaluating. Any future component that composes
 * another component's recipe this way — rendering its real React component
 * rather than reading a shared style object (`Code`'s relationship to
 * `inlineCode` does NOT need an entry here, since that's a plain style
 * object, not a rendered component) — needs an entry here too. `Prose` is
 * documented (see `typography.css.ts`'s header comment) to style descendant
 * `h1`–`h6`/`p`/`code`/`blockquote`/`a`/`mark`/`em` elements via a
 * `globalStyle` selector, not by rendering `Mark`/`Code`/etc. as React
 * components — so it is NOT expected to need an entry here; do not add one
 * speculatively.
 *
 * Verified below (not just asserted): every key must be a real directory
 * under `src/`, and its `.tsx` must literally import from the composed
 * component's own module path — this converts the map from an unverified
 * escape hatch into a checked fact, so a future collision can't be silenced
 * by adding an entry that doesn't correspond to a real import.
 */
const COMPOSES: Record<string, string[]> = {
  Highlight: ['Mark'],
};

for (const [composer, composed] of Object.entries(COMPOSES)) {
  if (!componentDirs.includes(composer)) {
    throw new Error(`COMPOSES key "${composer}" is not a real directory under src/`);
  }
  const composerSource = readFileSync(join(srcDir, composer, `${composer}.tsx`), 'utf-8');
  for (const dep of composed) {
    const importPath = `../${dep}/${dep}`;
    if (!composerSource.includes(importPath)) {
      throw new Error(
        `COMPOSES["${composer}"] claims it composes "${dep}", but ${composer}.tsx has no import from '${importPath}'`,
      );
    }
  }
}

describe('CSS class-name scoping across components (build-output guard)', () => {
  // A build failure is captured here instead of thrown out of `beforeAll`:
  // vitest reports a throwing `beforeAll` as a suite-level failure that skips
  // every guard below (0 failed, N skipped), so a broken build would make the
  // whole file vanish without a single named failing test. Capturing it lets
  // the named test directly below fail instead. Every guard that reads one
  // specific output file (all the per-component ones) then also fails on its
  // own, because its `readFileSync` of the missing file throws; the two
  // cross-component guards that tolerate a missing file are the reason the
  // named build test exists at all.
  let buildError: unknown;

  beforeAll(async () => {
    try {
      process.chdir(packageRoot);
      await build({
        entry,
        format: ['esm'],
        dts: false,
        sourcemap: false,
        clean: true,
        splitting: false,
        external: ['react', 'react-dom', /^@panux-ui\/core(\/.*)?$/],
        outDir,
        silent: true,
        // `preserveDirectivesPlugin` is included here (unlike this file's
        // pre-Highlight version) so the new "use client" real-build guard
        // below is meaningful rather than vacuous: without it, esbuild strips
        // every top-level "use client"/"use server" directive once its
        // declaring file is bundled mid-output regardless of whether the
        // entry's import graph SHOULD carry one — a build lacking this plugin
        // would report "no directive" for every entry unconditionally, even
        // one that wrongly imported the barrel. `@panux-ui/core` is external,
        // by name, exactly as in ../tsup.config.ts. Matches ../tsup.config.ts's
        // real plugin list (minus `dts`/sourcemaps, which don't affect CSS or
        // directives and are already skipped here for speed).
        esbuildPlugins: [
          vanillaExtractPlugin({ identifiers: panuxUiIdentifiers }),
          preserveDirectivesPlugin(),
        ],
      });
    } catch (error) {
      buildError = error;
    }
  }, 60_000);

  afterAll(() => {
    rmSync(outDir, { recursive: true, force: true });
  });

  // Deliberately first: if the real tsup build above fails, this is the one
  // named failing test that says so, instead of the whole file silently
  // reporting 0 failed / N skipped.
  it('the real tsup build completes (every guard below reads its output)', () => {
    expect(buildError, `build threw: ${String(buildError)}`).toBeUndefined();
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

      // COMPOSES guard (see the map's own header comment) — a composed
      // dependency's class names are excluded from what `dir` contributes
      // here, since re-emitting them verbatim is expected composition, not a
      // collision. The composed dependency's OWN entry still contributes
      // them under its own name below, so a genuine collision elsewhere is
      // still caught.
      const composedClassNames = new Set<string>();
      for (const composedDir of COMPOSES[dir] ?? []) {
        const composedCssPath = join(outDir, `${kebabCase(composedDir)}.css`);
        try {
          const composedCss = readFileSync(composedCssPath, 'utf-8');
          for (const match of composedCss.matchAll(/^\.([a-zA-Z0-9-]+)\s*\{/gm)) {
            if (match[1]) composedClassNames.add(match[1]);
          }
        } catch {
          // Composed dependency emits no CSS of its own — nothing to exclude.
        }
      }

      for (const match of css.matchAll(/^\.([a-zA-Z0-9-]+)\s*\{/gm)) {
        const className = match[1];
        if (!className) continue;
        if (composedClassNames.has(className)) continue;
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

      // COMPOSES guard (see the map's own header comment) — a composed
      // dependency's own vars (e.g. `--panux-mark-*` inside `highlight.css`)
      // are excluded before checking `dir`'s naming convention: they
      // legitimately belong to the composed component's own contract, not a
      // `--panux-highlight-*`-shaped one, and are already checked under the
      // composed dependency's own entry.
      const composedVarNames = new Set<string>();
      for (const composedDir of COMPOSES[dir] ?? []) {
        const composedCssPath = join(outDir, `${kebabCase(composedDir)}.css`);
        try {
          const composedCss = readFileSync(composedCssPath, 'utf-8');
          for (const match of composedCss.matchAll(/(?:^|[\s{;])(--panux-[a-zA-Z0-9-]+)\s*:/gm)) {
            if (match[1]) composedVarNames.add(match[1]);
          }
        } catch {
          // Composed dependency declares no vars of its own — nothing to exclude.
        }
      }

      const expectedPattern = namingPattern(subpath);
      for (const varName of declared) {
        if (composedVarNames.has(varName)) continue;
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
  it("Text's built CSS gives the `truncate` variant `display: inline-block; max-width: 100%` (checkpoint B1)", () => {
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

  /**
   * Real-build proof for Heading's `truncate` variant — the deliberate
   * DIVERGENCE from Text's `truncate` shape above, not a copy of it. Pins
   * this against the real compiled `heading.css` output, same reasoning as
   * the Text B1 guard above: a jsdom unit test can't see actual CSS cascade
   * behavior, which is exactly how Text's original defect (missing
   * `display`/`max-width` on an inline default element) shipped past
   * multiple prior verification passes (see .claude/PROGRESS.md's `Text`
   * section).
   *
   * `<h1>`-`<h6>` are `display: block` by default (unlike Text's inline
   * `<span>`), so `overflow`/`text-overflow` already apply without any
   * `display` override, and the box is already width-constrained by its
   * containing block, so no `max-width: 100%` rescue is needed either.
   * Adding `display: inline-block` here would be an ACTIVE REGRESSION (see
   * Heading.css.ts's `truncate` variant comment): it would make the heading
   * shrink-to-fit instead of filling its container, which then visibly
   * breaks `align` on the same instance — exactly the failure mode flagged
   * as a risk for Heading during Text's own `/checkpoint` gate. This test
   * asserts BOTH that the three real clipping properties are present AND
   * that `display: inline-block`/`max-width: 100%` are absent.
   *
   * Mutation-tested per the approved plan: temporarily adding
   * `display: 'inline-block'` to Heading's `truncate` variant and rebuilding
   * makes this test fail (verified during implementation, then reverted —
   * see this component's `/implement` pass output), confirming the negative
   * assertion actually catches the defect class it exists to guard against,
   * not just a coincidentally-passing regex.
   */
  it("Heading's built CSS gives the `truncate` variant ONLY white-space/overflow/text-overflow — no display: inline-block, no max-width: 100% (deliberate divergence from Text)", () => {
    const css = readFileSync(join(outDir, 'heading.css'), 'utf-8');

    const ruleMatches = Array.from(
      css.matchAll(/\.[a-zA-Z0-9_-]*panux-truncate-true[a-zA-Z0-9_-]*\s*\{([^}]*)\}/gs),
    );
    expect(ruleMatches.length).toBeGreaterThan(0);

    const combinedDeclarations = ruleMatches.map((match) => match[1]).join('\n');
    expect(combinedDeclarations).toMatch(/white-space:\s*nowrap/);
    expect(combinedDeclarations).toMatch(/overflow:\s*hidden/);
    expect(combinedDeclarations).toMatch(/text-overflow:\s*ellipsis/);
    // The negative assertions — the whole point of this test, per the
    // approved plan's mutation-testing requirement.
    expect(combinedDeclarations).not.toMatch(/display:\s*inline-block/);
    expect(combinedDeclarations).not.toMatch(/max-width:\s*100%/);
  });

  /**
   * Real-build proof for the `align` prop's core, plan-stated premise —
   * that Heading needs no companion `display` change the way Text's inline
   * `<span>` default does (see Heading.css.ts's `align` variant comment and
   * Heading.tsx's `align` JSDoc). Before this test, `align` had only a
   * jsdom class-name assertion (Heading.test.tsx) — that proves the variant
   * class is applied, but jsdom has no CSS engine and can't see whether the
   * compiled rule actually sets `text-align`, or whether some other rule in
   * the same stylesheet quietly reintroduces a `display: inline-block`
   * override that would break it (exactly the failure class flagged for
   * Heading's `truncate` variant above). This reads the real compiled
   * `heading.css` and asserts each `align` step's own rule sets the correct
   * `text-align` value, that no `align` rule sets `display`, and that
   * `heading.css` overall never emits `inline-block` anywhere (base rule
   * included) — the strongest available proof, short of a real browser,
   * that Heading's block-level-by-default premise holds against the actual
   * build output, not just the `.css.ts` source.
   */
  it("Heading's built CSS gives each `align` step the correct `text-align` and no `display` in any align rule, and emits no `inline-block` anywhere in the stylesheet", () => {
    const css = readFileSync(join(outDir, 'heading.css'), 'utf-8');

    for (const [value, expected] of [
      ['start', 'start'],
      ['center', 'center'],
      ['end', 'end'],
      ['justify', 'justify'],
    ] as const) {
      const ruleMatches = Array.from(
        css.matchAll(
          new RegExp(`\\.[a-zA-Z0-9_-]*panux-align-${value}[a-zA-Z0-9_-]*\\s*\\{([^}]*)\\}`, 'gs'),
        ),
      );
      expect(ruleMatches.length, `expected an align="${value}" rule`).toBeGreaterThan(0);
      const declarations = ruleMatches.map((match) => match[1]).join('\n');
      expect(declarations).toMatch(new RegExp(`text-align:\\s*${expected}`));
      // Each align step's own rule sets ONLY text-align — no display change
      // riding along with it.
      expect(declarations).not.toMatch(/display:/);
    }

    // Strongest-available proof of the "no display fix needed" premise:
    // `inline-block` never appears anywhere in Heading's compiled
    // stylesheet — not in `align`, not in `truncate` (already pinned
    // above), not in `base`, not anywhere else.
    expect(css).not.toMatch(/inline-block/);
  });

  /**
   * Real-build proof that the `size` axis extension (4 → 6 steps) left the
   * 4 pre-existing steps' `fontSize` byte-identical — a claim made in
   * Heading.css.ts's `size` variant comment, in the changeset, and in
   * heading.mdx's Sizes section, but (before this test) never actually
   * pinned by an automated test — only "verified against the pre-change
   * recipe" by the implementer during `/implement`, which isn't
   * reproducible in CI. Reads the real compiled `heading.css`: `sm`/`lg`/
   * `xl` each reassign `--panux-heading-font-size` in their own variant
   * rule (asserted against the exact pre-change static token below); `md`
   * is the recipe's default (an intentionally empty `{}` variant step, see
   * Heading.css.ts) and so takes its `font-size` from the `base` rule
   * instead — asserted against that rule directly.
   */
  it("Heading's built CSS pins sm/md/lg/xl `font-size` to the exact static tokens the pre-this-pass recipe used (size axis extension didn't regress the 4 existing steps)", () => {
    const css = readFileSync(join(outDir, 'heading.css'), 'utf-8');

    // `md` has no dedicated variant rule (see Heading.css.ts's `size.md`
    // comment) — its font-size comes from the recipe's `base` rule, which
    // has no `panux-size-*`/`panux-weight-*`/etc. variant suffix (it's the
    // recipe's own always-applied class). A prefix match on a bare
    // `.panux-<hash>-<hash>` class, excluding every other variant-suffixed
    // rule, isolates it.
    const baseRuleMatches = Array.from(
      css.matchAll(/\.panux-[a-zA-Z0-9]+-[a-zA-Z0-9]+\s*\{([^}]*)\}/gs),
    ).filter((match) => !/panux-(size|weight|colorscheme|align|truncate|clamp)-/.test(match[0]));
    expect(baseRuleMatches.length, 'expected exactly one base recipe rule').toBe(1);
    expect(baseRuleMatches[0]?.[1]).toMatch(
      /--panux-heading-font-size:\s*var\(--panux-font-size-xl\)/,
    );

    const sizeToPreChangeToken: Record<string, string> = {
      sm: 'lg',
      lg: '2xl',
      xl: '3xl',
    };
    for (const [size, token] of Object.entries(sizeToPreChangeToken)) {
      const ruleMatches = Array.from(
        css.matchAll(
          new RegExp(`\\.[a-zA-Z0-9_-]*panux-size-${size}-[a-zA-Z0-9_-]*\\s*\\{([^}]*)\\}`, 'gs'),
        ),
      );
      expect(ruleMatches.length, `expected a size="${size}" rule`).toBeGreaterThan(0);
      const declarations = ruleMatches.map((match) => match[1]).join('\n');
      expect(declarations).toMatch(
        new RegExp(`--panux-heading-font-size:\\s*var\\(--panux-font-size-${token}\\)`),
      );
    }
  });

  /**
   * Real-build inheritance guard for `Em` — the highest-risk item flagged in
   * the approved plan. Every other Typography role object composed into a
   * recipe's `base` (`textBase`/`body`/`heading1`–`6`) sets `color`/
   * `lineHeight`/`margin`/`fontFamily` alongside its own distinguishing
   * property; `em` (`../src/styles/typography.css.ts`) deliberately sets
   * ONLY `font-style: italic` (see that file's `em` export comment and
   * `../src/Em/Em.css.ts`'s header comment, citing the approved Q5
   * resolution). A jsdom unit test can assert the `.css.ts` *source* object's
   * shape (see `../src/styles/styles.test.ts`'s `em` shape guard and
   * `../src/Em/Em.css.test.ts`), but only a real compiled stylesheet proves
   * `Em`'s built CSS never gained one of these properties through some other
   * path (a stray `base` merge, a leaked `vars` default, etc.) — exactly the
   * class of defect a source-object-only test can't see, per this file's own
   * header comment on why it shells out to a real esbuild build at all.
   *
   * Mutation-tested per the approved plan: temporarily changing
   * `../src/styles/typography.css.ts`'s `em` export to
   * `{ ...textBase, fontStyle: 'italic' }` (spreading `textBase`, the exact
   * trap this guard exists to catch) and rebuilding makes this test fail on
   * the `color`/`font-family`/`line-height` assertions below (verified during
   * implementation, then reverted — see this component's `/implement` pass
   * output for the actual mutation-test transcript).
   */
  it("Em's built CSS sets font-style: italic and nothing else — every other typographic property is genuinely absent from em.css", () => {
    const css = readFileSync(join(outDir, 'em.css'), 'utf-8');

    expect(css).toMatch(/font-style:\s*italic/);

    for (const property of [
      'color',
      'font-size',
      'font-weight',
      'line-height',
      'font-family',
      'display',
      'overflow',
      'text-overflow',
      'white-space',
      'text-align',
    ]) {
      expect(css, `expected em.css to NOT declare "${property}"`).not.toMatch(
        new RegExp(`(?<![-a-z])${property}\\s*:`),
      );
    }
  });

  /**
   * Real-build no-component-token guard for `Em` — unlike `Text`/`Heading`
   * (both declare a six-var `createGlobalThemeContract` component-token
   * contract, see `Text.css.ts`'s header comment), `Em` has zero variant axes
   * and so needs no per-instance-overridable CSS variable at all (see
   * `../src/Em/Em.css.ts`'s header comment). This asserts that against real
   * compiled output, not just "Em.css.ts never calls
   * `createGlobalThemeContract`" by source inspection — rides the same real
   * `beforeAll` build as every other guard in this file.
   *
   * Mutation-tested — corrected here after the `/review-implementation`
   * Test Engineer re-ran it and found the original transcript overclaimed:
   * an *unused* `createGlobalThemeContract({ color: 'panux-em-color' })` call
   * added to `Em.css.ts` (declared but never referenced by the recipe) does
   * **not** trip this guard, because `createGlobalThemeContract` only emits
   * a `--panux-em-*` declaration into compiled CSS when a generated var is
   * actually wired into a `recipe()`'s `vars:` key — an unreferenced call
   * produces no declaration to find. That dead-declaration case is instead
   * caught by `Em.css.test.ts`'s source-level "exports no `--panux-em-*`
   * accessor" assertion. This real-build guard's own mutation-tested,
   * verified-failing case is the realistic one: wiring the contract through
   * `vars: { [emVars.color]: 'red' }` (the same mechanism `Text.css.ts`
   * actually uses) does make this test fail, confirmed by both the
   * implementer and, independently, the Test Engineer.
   */
  it("Em's built CSS declares zero --panux-* custom properties (no component-tier token contract)", () => {
    const css = readFileSync(join(outDir, 'em.css'), 'utf-8');
    const declared = Array.from(css.matchAll(/(?:^|[\s{;])(--panux-[a-zA-Z0-9-]+)\s*:/gm)).map(
      (match) => match[1],
    );
    expect(declared).toEqual([]);
  });

  /**
   * Real-build proof for `Mark`'s D1 (no `truncate` axis) — the same defect
   * class as `Text`'s original `truncate` bug (missing `display`/`max-width`
   * on an inline-default element shipped past multiple prior verification
   * passes, see .claude/PROGRESS.md's `Text` section), inverted: here the
   * risk is a `truncate`/`inline-block`/line-clamp property accidentally
   * leaking into Mark's compiled CSS (e.g. via an accidental spread of a
   * role object that carries one), not a missing one. `<mark>` is a run
   * inside someone else's sentence — `inline-block`/`-webkit-line-clamp` on
   * it would either break mid-sentence wrapping or make a highlighted phrase
   * unbreakable across lines, a real regression for `Highlight`'s future
   * multi-hit search snippets (see `../src/styles/typography.css.ts`'s
   * `CANONICAL RULE` comment, amended in this pass).
   *
   * Mutation-tested per the approved plan: temporarily adding
   * `display: 'inline-block'` to `Mark.css.ts`'s `base` and rebuilding makes
   * this test fail on the `display`/`overflow`/`text-overflow`/
   * `white-space` assertions below (verified during implementation, then
   * reverted — see this component's `/implement` pass output for the actual
   * mutation-test transcript).
   */
  it("Mark's built CSS has no truncate/line-clamp properties anywhere — no display: inline-block, no white-space/overflow/text-overflow/-webkit-line-clamp (D1: Mark ships no truncate axis)", () => {
    const css = readFileSync(join(outDir, 'mark.css'), 'utf-8');

    for (const property of [
      'display',
      'white-space',
      'overflow',
      'text-overflow',
      'max-width',
      '-webkit-line-clamp',
      '-webkit-box-orient',
    ]) {
      expect(css, `expected mark.css to NOT declare "${property}"`).not.toMatch(
        new RegExp(`(?<![-a-z])${property}\\s*:`),
      );
    }
  });

  /**
   * Real-build proof for `Mark`'s D3 (no `size`/`weight`/`font-family` axis)
   * — every typographic metric except the surface (background/foreground/
   * radius/padding) must genuinely inherit from whatever ancestor renders
   * `Mark`, the same "fragment inside someone else's type context" reasoning
   * `Em`'s own real-build inheritance guard above already established for
   * `Em`. A jsdom unit test can assert the `.css.ts` source object's shape,
   * but only a real compiled stylesheet proves Mark's built CSS never gained
   * one of these properties through some other path (a stray `base` merge,
   * a leaked `vars` default, etc.).
   *
   * Mutation-tested per the approved plan: temporarily adding
   * `fontSize: staticVars.font.size.md` to `Mark.css.ts`'s `base` and
   * rebuilding makes this test fail on the `font-size` assertion below
   * (verified during implementation, then reverted — see this component's
   * `/implement` pass output for the actual mutation-test transcript).
   */
  it("Mark's built CSS sets no font-size/font-weight/font-family/line-height of its own (D3: font metrics inherit, only the surface is Mark's own)", () => {
    const css = readFileSync(join(outDir, 'mark.css'), 'utf-8');

    for (const property of [
      'font-size',
      'font-weight',
      'font-family',
      'line-height',
      'letter-spacing',
    ]) {
      expect(css, `expected mark.css to NOT declare "${property}"`).not.toMatch(
        new RegExp(`(?<![-a-z])${property}\\s*:`),
      );
    }
  });

  /**
   * Real-build proof for `Mark`'s D4 component-token contract — the four
   * approved `--panux-mark-*` vars are genuinely declared (not just present
   * in `Mark.css.ts`'s source), with no hash suffix (the
   * `createGlobalThemeContract`-not-`createThemeContract` guarantee every
   * other Typography component's own token contract already gets, see the
   * naming-convention guard test above), and `background-color` (the
   * longhand — see `Mark.css.ts`'s `base.backgroundColor` comment for why
   * the shorthand was deliberately avoided) is declared as a real CSS
   * property backed by `markVars.background` (proving D4's "declared once,
   * variants only reassign the var" structure survived the real build, not
   * just the `.css.ts` source read).
   */
  it("Mark's built CSS declares exactly the four approved --panux-mark-* custom properties, hash-free, with background-color wired to a real property declaration", () => {
    const css = readFileSync(join(outDir, 'mark.css'), 'utf-8');

    const declared = new Set(
      Array.from(css.matchAll(/(?:^|[\s{;])(--panux-[a-zA-Z0-9-]+)\s*:/gm)).map(
        (match) => match[1],
      ),
    );
    expect(Array.from(declared).sort()).toEqual(
      [
        '--panux-mark-background',
        '--panux-mark-color',
        '--panux-mark-border-radius',
        '--panux-mark-padding-inline',
      ].sort(),
    );

    expect(css).toMatch(/background-color:\s*var\(--panux-mark-background\)/);
    expect(css).toMatch(/color:\s*var\(--panux-mark-color\)/);
    expect(css).toMatch(/border-radius:\s*var\(--panux-mark-border-radius\)/);
    expect(css).toMatch(/padding-inline:\s*var\(--panux-mark-padding-inline\)/);
  });

  /**
   * Real-build proof that every `colorScheme` step reassigns
   * `--panux-mark-background` to a distinct semantic `.bg` token — the D2
   * "5 values, no `muted`" decision, pinned against real compiled output
   * (Mark.css.test.ts already pins this against the `.css.ts` source; this
   * is the real-build counterpart).
   */
  it("Mark's built CSS gives each of the 5 colorScheme steps its own --panux-mark-background value, reading the matching semantic .bg token", () => {
    const css = readFileSync(join(outDir, 'mark.css'), 'utf-8');

    const schemeToToken: Record<string, string> = {
      neutral: '--panux-neutral-bg',
      accent: '--panux-accent-bg',
      danger: '--panux-danger-bg',
      success: '--panux-success-bg',
      warning: '--panux-warning-bg',
    };

    for (const [scheme, token] of Object.entries(schemeToToken)) {
      const ruleMatches = Array.from(
        css.matchAll(
          new RegExp(
            `\\.[a-zA-Z0-9_-]*panux-colorscheme-${scheme}[a-zA-Z0-9_-]*\\s*\\{([^}]*)\\}`,
            'gis',
          ),
        ),
      );
      expect(ruleMatches.length, `expected a colorScheme="${scheme}" rule`).toBeGreaterThan(0);
      const declarations = ruleMatches.map((match) => match[1]).join('\n');
      expect(declarations).toMatch(new RegExp(`--panux-mark-background:\\s*var\\(${token}\\)`));
    }

    // No `muted` step exists in the compiled output at all (D2).
    expect(css).not.toMatch(/panux-colorscheme-muted/i);
  });

  /**
   * Real-build proof for the forced-colors fix (`Mark.css.ts`'s
   * `@media (forced-colors: active)` block) — found by a live `/e2e-qa`
   * forced-colors emulation pass on `<Mark as="span">`/`<Mark asChild>`,
   * which showed the highlight vanishing entirely: a genuine `<mark>`
   * element gets the browser's `Mark`/`MarkText` treatment from the UA
   * stylesheet, but that's keyed to the literal tag name, so `as`/`asChild`
   * rendering onto a non-`<mark>` element got none of it, and forced-colors
   * mode strips the author `background-color`/`color` with nothing to
   * replace them. Mutation-tested per this file's standing practice: this
   * test was confirmed failing before the `@media` block was added (no
   * `forced-colors` media rule present in the CSS), and confirmed passing
   * after.
   */
  it("Mark's built CSS has a forced-colors branch mapping to the system Mark/MarkText colors, independent of the underlying element", () => {
    const css = readFileSync(join(outDir, 'mark.css'), 'utf-8');
    const forcedColorsBlockMatch = css.match(
      /@media\s*\(forced-colors:\s*active\)\s*\{([\s\S]*?)\n\}/,
    );
    expect(
      forcedColorsBlockMatch,
      'expected a @media (forced-colors: active) block in mark.css',
    ).not.toBeNull();
    const block = forcedColorsBlockMatch?.[1] ?? '';
    expect(block).toMatch(/background-color:\s*Mark\s*;/);
    expect(block).toMatch(/color:\s*MarkText\s*;/);
  });

  // =========================================================================
  // Code (Phase 2 Typography component 5 of 9) — seven real-build guards,
  // all mutation-tested: six from `/implement`, plus a seventh (border-radius
  // never reassigned by any variant step) added during the Test Engineer
  // review phase. The D5 positive guard below was also rewritten during the
  // Code Reviewer phase to fix a union-matching bug — see its own docblock.
  // =========================================================================

  /**
   * Real-build proof for Code's D6 six-token component-tier contract AND its
   * zero-layout-shift structure: `border-style`/`border-width` must be
   * declared exactly ONCE in the whole compiled stylesheet (in `base`), with
   * every variant step only ever reassigning the border-COLOR var — never
   * redeclaring `border-style`/`border-width` themselves, OUTSIDE
   * `@media (forced-colors: active)`. This is what guarantees switching
   * `variant` (or forced-colors activating for `subtle`/`outline`) never
   * reflows surrounding text, unlike a naive "add/remove the border"
   * approach that would change the rendered border box's width.
   *
   * `border-width` holds that invariant everywhere, with zero exceptions —
   * no variant, forced-colors included, ever needs a different border
   * WIDTH, only a different color or (for `plain`, under forced-colors
   * only) a different style. `border-style` is declared exactly once
   * OUTSIDE any media query (`solid`, in `base`) plus exactly once MORE
   * inside `plain`'s own `@media (forced-colors: active)` block (`none`) —
   * see that guard, below, for why: a real Chromium quirk found by a live
   * `/e2e-qa` pass normalizes any declared `border-color` to `CanvasText`
   * under forced-colors whenever `border-style` is non-`none`, so
   * suppressing `plain`'s border under forced-colors requires overriding
   * the STYLE, not just the color.
   *
   * Mutation-tested: temporarily adding a second `borderWidth:
   * staticVars.borderWidth.thin` declaration inside Code.css.ts's `outline`
   * variant step (redeclaring the property instead of only reassigning the
   * var) made the `borderWidthDeclarations.length` assertion fail (2, not
   * 1) — verified during implementation, then reverted.
   */
  it("Code's built CSS declares exactly the six approved --panux-code-* custom properties, hash-free, wired to real property declarations, with border-width declared exactly once and border-style exactly once outside forced-colors (D6 zero-layout-shift structure)", () => {
    const css = readFileSync(join(outDir, 'code.css'), 'utf-8');

    const declared = new Set(
      Array.from(css.matchAll(/(?:^|[\s{;])(--panux-[a-zA-Z0-9-]+)\s*:/gm)).map(
        (match) => match[1],
      ),
    );
    expect(Array.from(declared).sort()).toEqual(
      [
        '--panux-code-color',
        '--panux-code-background',
        '--panux-code-border-color',
        '--panux-code-border-width',
        '--panux-code-border-radius',
        '--panux-code-padding-inline',
      ].sort(),
    );

    expect(css).toMatch(/color:\s*var\(--panux-code-color\)/);
    expect(css).toMatch(/background-color:\s*var\(--panux-code-background\)/);
    expect(css).toMatch(/border-color:\s*var\(--panux-code-border-color\)/);
    expect(css).toMatch(/border-width:\s*var\(--panux-code-border-width\)/);
    expect(css).toMatch(/border-radius:\s*var\(--panux-code-border-radius\)/);
    expect(css).toMatch(/padding-inline:\s*var\(--panux-code-padding-inline\)/);

    // D6 — `border-width` is declared exactly once in the whole stylesheet
    // (in `base`), with no exception even under forced-colors — every
    // variant step ONLY reassigns the color var, never redeclares this
    // property.
    const borderWidthDeclarations = Array.from(css.matchAll(/(?<![-a-z])border-width\s*:/g));
    expect(borderWidthDeclarations.length).toBe(1);

    // `border-style` is declared exactly once OUTSIDE any `@media` block
    // (`solid`, in `base`) — split the stylesheet at the first `@media` to
    // count only the non-media portion, since `plain`'s own forced-colors
    // block legitimately adds a second, narrowly-scoped `border-style: none`
    // declaration (see that guard below).
    const firstMediaIndex = css.indexOf('@media');
    const nonMediaCss = firstMediaIndex === -1 ? css : css.slice(0, firstMediaIndex);
    const borderStyleDeclarationsOutsideMedia = Array.from(
      nonMediaCss.matchAll(/(?<![-a-z])border-style\s*:/g),
    );
    expect(borderStyleDeclarationsOutsideMedia.length).toBe(1);
    expect(nonMediaCss).toMatch(/border-style:\s*solid\s*;/);
  });

  /**
   * Real-build proof for Code's D7 (font metrics inherit, approved over the
   * fixed-`sm` alternative) — every typographic metric except `font-family`
   * must genuinely inherit from whatever ancestor renders `<Code>`, the same
   * "fragment inside someone else's type context" reasoning `Em`'s/`Mark`'s
   * own real-build inheritance guards above already established.
   *
   * Mutation-tested: temporarily adding `fontSize: staticVars.font.size.sm`
   * to Code.css.ts's `base` (the fixed-`sm` alternative D7 explicitly
   * declined) and rebuilding made this test fail on the `font-size`
   * assertion below — verified during implementation, then reverted.
   */
  it("Code's built CSS sets no font-size/font-weight/line-height/letter-spacing of its own — only font-family is Code's own (D7: font metrics inherit)", () => {
    const css = readFileSync(join(outDir, 'code.css'), 'utf-8');

    for (const property of ['font-size', 'font-weight', 'line-height', 'letter-spacing']) {
      expect(css, `expected code.css to NOT declare "${property}"`).not.toMatch(
        new RegExp(`(?<![-a-z])${property}\\s*:`),
      );
    }

    // `font-family` IS Code's own (D7) — present, reading the shared mono
    // family token directly (not wired through the six-token `codeVars`
    // contract — see Code.css.ts's header comment for why).
    expect(css).toMatch(/font-family:\s*var\(--panux-font-family-mono\)/);
  });

  /**
   * Real-build proof for Code's D3 (no `truncate`/`align`/`lineClamp` axis)
   * and D9 (`overflow-wrap: break-word` instead) — the same defect class as
   * Mark's own "no truncate leak" guard above, plus the specific regex trap
   * the approved plan calls out: a naive "no overflow/truncate properties"
   * check using an unanchored `overflow` pattern would false-match
   * `overflow-wrap`, so the negative assertions below use the same
   * colon-anchored, hyphen-excluding pattern as every other property guard
   * in this file, and there is a SEPARATE positive assertion proving
   * `overflow-wrap: break-word` is genuinely present (exactly once).
   *
   * Mutation-tested: temporarily changing the negative-list regex to the
   * naive unanchored `/overflow/` (no colon anchor) made the `overflow`
   * assertion fail against Code's own legitimate `overflow-wrap:
   * break-word` declaration — confirming the trap is real, not
   * hypothetical — then reverted to the colon-anchored version below.
   * Separately, temporarily adding `whiteSpace: 'nowrap'` to Code.css.ts's
   * `base` made the `white-space` negative assertion fail as expected —
   * verified during implementation, then reverted.
   */
  it("Code's built CSS has no truncate/line-clamp properties anywhere, and declares overflow-wrap: break-word exactly once (D3: no truncate axis; D9: wrap instead of clip)", () => {
    const css = readFileSync(join(outDir, 'code.css'), 'utf-8');

    for (const property of [
      'display',
      'white-space',
      'overflow',
      'text-overflow',
      'max-width',
      '-webkit-line-clamp',
      '-webkit-box-orient',
    ]) {
      expect(css, `expected code.css to NOT declare "${property}"`).not.toMatch(
        new RegExp(`(?<![-a-z])${property}\\s*:`),
      );
    }

    const overflowWrapDeclarations = Array.from(css.matchAll(/overflow-wrap\s*:\s*break-word/g));
    expect(overflowWrapDeclarations.length).toBe(1);
  });

  /**
   * Real-build proof that each of the 3 `variant` steps reassigns
   * `--panux-code-background`/`--panux-code-border-color` (and, for
   * `plain`, `--panux-code-padding-inline`) to the correct value, reading a
   * semantic token where one applies (D2). `Code.css.test.ts` already pins
   * this against the `.css.ts` source; this is the real-build counterpart —
   * the same proof Mark's own colorScheme guard above provides for its own
   * variant axis.
   */
  it("Code's built CSS gives each of the 3 variant steps its own --panux-code-background/--panux-code-border-color values (D2)", () => {
    const css = readFileSync(join(outDir, 'code.css'), 'utf-8');

    const subtleMatches = Array.from(
      css.matchAll(/\.[a-zA-Z0-9_-]*panux-variant-subtle[a-zA-Z0-9_-]*\s*\{([^}]*)\}/gis),
    );
    expect(subtleMatches.length, 'expected a variant="subtle" rule').toBeGreaterThan(0);
    const subtleDeclarations = subtleMatches.map((match) => match[1]).join('\n');
    expect(subtleDeclarations).toMatch(/--panux-code-background:\s*var\(--panux-bg-subtle\)/);
    expect(subtleDeclarations).toMatch(/--panux-code-border-color:\s*transparent/);

    const outlineMatches = Array.from(
      css.matchAll(/\.[a-zA-Z0-9_-]*panux-variant-outline[a-zA-Z0-9_-]*\s*\{([^}]*)\}/gis),
    );
    expect(outlineMatches.length, 'expected a variant="outline" rule').toBeGreaterThan(0);
    const outlineDeclarations = outlineMatches.map((match) => match[1]).join('\n');
    expect(outlineDeclarations).toMatch(/--panux-code-background:\s*transparent/);
    expect(outlineDeclarations).toMatch(
      /--panux-code-border-color:\s*var\(--panux-border-default\)/,
    );

    const plainMatches = Array.from(
      css.matchAll(/\.[a-zA-Z0-9_-]*panux-variant-plain[a-zA-Z0-9_-]*\s*\{([^}]*)\}/gis),
    );
    expect(plainMatches.length, 'expected a variant="plain" rule').toBeGreaterThan(0);
    const plainDeclarations = plainMatches.map((match) => match[1]).join('\n');
    expect(plainDeclarations).toMatch(/--panux-code-background:\s*transparent/);
    expect(plainDeclarations).toMatch(/--panux-code-border-color:\s*transparent/);
    expect(plainDeclarations).toMatch(/--panux-code-padding-inline:\s*0/);
  });

  /**
   * Real-build proof for Code.css.ts's `plain` step comment ("`borderRadius`
   * is deliberately left alone (not zeroed)"): no variant step — `subtle`,
   * `outline`, or `plain` — ever reassigns `--panux-code-border-radius`; it
   * is set exactly once, in `base`, from `inlineCode.borderRadius`. Gap
   * test, added during `/review-implementation` Phase 3 — the pre-existing
   * "3 variant steps" guard directly above asserts what each step's rule
   * DOES declare, but never asserted the negative for this specific var, so
   * a future edit that accidentally zeroed (or otherwise reassigned)
   * `borderRadius` inside a variant step — silently contradicting the
   * `plain` step's own documented rationale — would have shipped with no
   * automated guard catching it.
   *
   * Mutation-tested: temporarily adding `[codeVars.borderRadius]: '0'` to
   * `plain`'s `vars` in Code.css.ts and rebuilding made this test fail on
   * the per-variant-rule negative check — `.panux-variant-plain-*`'s own
   * compiled rule then contained `--panux-code-border-radius: 0;`, tripping
   * the `not.toMatch(/--panux-code-border-radius\s*:/)` assertion — verified,
   * then reverted.
   */
  it("Code's built CSS never reassigns --panux-code-border-radius inside any variant step — declared exactly once, in base only", () => {
    const css = readFileSync(join(outDir, 'code.css'), 'utf-8');

    const variantRuleMatches = Array.from(
      css.matchAll(/\.[a-zA-Z0-9_-]*panux-variant-[a-zA-Z0-9_-]+\s*\{([^}]*)\}/gis),
    );
    expect(variantRuleMatches.length, 'expected at least one variant rule').toBeGreaterThan(0);
    for (const match of variantRuleMatches) {
      expect(match[1]).not.toMatch(/--panux-code-border-radius\s*:/);
    }

    const borderRadiusVarDeclarations = Array.from(css.matchAll(/--panux-code-border-radius\s*:/g));
    expect(borderRadiusVarDeclarations.length).toBe(1);
  });

  /**
   * Real-build proof for the D5 forced-colors fix, POSITIVE half: `subtle`'s
   * and `outline`'s own compiled variant rules each carry their OWN
   * declarations restoring a bordered Canvas/CanvasText surface — mapped to
   * `Canvas`/`CanvasText` (NOT `Mark`/`MarkText` — this is a code span, not
   * a highlight, per D5's explicit divergence from `Mark`'s own
   * forced-colors mapping).
   *
   * Corrected during `/review-implementation`'s Code Reviewer pass: an
   * earlier version of this guard matched against the WHOLE
   * `@media (forced-colors: active) { ... }` block as one string. vanilla-
   * extract merges every variant step's forced-colors rule into a single
   * shared media block (confirmed against real `dist/code.css` — one
   * `@media` containing both `.panux-variant-subtle-*` and
   * `.panux-variant-outline-*` rules back to back), so a whole-block match
   * is a UNION assertion: it stays green even if only ONE variant's
   * declaration is present, because the other variant's copy of the same
   * three properties satisfies the shared string. Demonstrated by deleting
   * `border-color: CanvasText;` from only `subtle`'s step and rebuilding —
   * the old assertion still passed. Fixed by extracting each variant's OWN
   * per-class rule out of the shared media block first, and asserting only
   * against that capture — re-run against the same single-variant deletion,
   * confirmed failing this time, then reverted.
   */
  it("Code's built CSS restores a Canvas/CanvasText bordered surface under forced-colors for `subtle`/`outline` (D5)", () => {
    const css = readFileSync(join(outDir, 'code.css'), 'utf-8');

    const forcedColorsBlockMatch = css.match(
      /@media\s*\(forced-colors:\s*active\)\s*\{([\s\S]*?)\n\}/,
    );
    expect(
      forcedColorsBlockMatch,
      'expected a @media (forced-colors: active) block in code.css',
    ).not.toBeNull();
    const forcedColorsBlock = forcedColorsBlockMatch?.[1] ?? '';

    const subtleRuleMatch = forcedColorsBlock.match(
      /\.[a-zA-Z0-9_-]*panux-variant-subtle[a-zA-Z0-9_-]*\s*\{([^}]*)\}/,
    );
    expect(
      subtleRuleMatch,
      'expected a forced-colors rule scoped to variant="subtle"',
    ).not.toBeNull();
    const subtleDeclarations = subtleRuleMatch?.[1] ?? '';
    expect(subtleDeclarations).toMatch(/background-color:\s*Canvas\s*;/);
    expect(subtleDeclarations).toMatch(/color:\s*CanvasText\s*;/);
    expect(subtleDeclarations).toMatch(/border-color:\s*CanvasText\s*;/);

    const outlineRuleMatch = forcedColorsBlock.match(
      /\.[a-zA-Z0-9_-]*panux-variant-outline[a-zA-Z0-9_-]*\s*\{([^}]*)\}/,
    );
    expect(
      outlineRuleMatch,
      'expected a forced-colors rule scoped to variant="outline"',
    ).not.toBeNull();
    const outlineDeclarations = outlineRuleMatch?.[1] ?? '';
    expect(outlineDeclarations).toMatch(/background-color:\s*Canvas\s*;/);
    expect(outlineDeclarations).toMatch(/color:\s*CanvasText\s*;/);
    expect(outlineDeclarations).toMatch(/border-color:\s*CanvasText\s*;/);
  });

  /**
   * Real-build proof for the D5 forced-colors fix, NEGATIVE half — the
   * highest-risk item flagged in the approved plan: `plain` must NOT get a
   * visible SURFACE painted onto it under forced-colors, since it
   * deliberately has no surface at all in any rendering mode.
   *
   * Corrected during a live `/e2e-qa` forced-colors emulation pass, which
   * found the ORIGINAL version of this invariant was wrong: `plain` giving
   * `background-color: Canvas` doesn't need suppressing (it never has one),
   * but a real Chromium quirk normalizes ANY declared `border-color` —
   * including `plain`'s explicit `'transparent'` — to the system
   * `CanvasText` color whenever forced-colors is active and `border-style`
   * is non-`none`. Since `base` declares `border-style: solid`
   * unconditionally (D6), `plain` rendered a visible 1px `CanvasText` box
   * under forced-colors before this fix, even with a correct
   * `border-color: transparent` in its own rule. The real fix (see
   * `Code.css.ts`'s `plain` step) is `border-style: none` scoped to
   * `plain`'s own `@media (forced-colors: active)` key — so `plain` DOES
   * now carry a forced-colors override, and the invariant this guard checks
   * is narrower: that override must be `border-style: none` ONLY, never a
   * `background-color`/`color`/`border-color` reassignment (which would
   * mean `plain` is picking up `subtle`/`outline`'s surface-restoring
   * treatment instead of its own border-removal fix).
   *
   * Mutation-tested twice: (1) temporarily reverted `plain`'s step to carry
   * no `'@media'` key at all (the pre-fix shape) and rebuilt — confirmed the
   * `borderStyleMatch` assertion fails (`not.toBeNull()` on a `null` match,
   * since no forced-colors rule exists for `plain` at all); (2) temporarily
   * changed `plain`'s forced-colors override to
   * `{ borderColor: 'CanvasText' }` (the `subtle`/`outline` shape, wrongly
   * applied to `plain`) and rebuilt — confirmed the `not.toMatch` assertions
   * against `background-color:`/`color:`/`border-color:` fail. Both
   * reverted after confirming.
   */
  it("Code's built CSS gives `plain` a forced-colors override that removes the border (border-style: none), never a surface-restoring override", () => {
    const css = readFileSync(join(outDir, 'code.css'), 'utf-8');

    const forcedColorsBlockMatch = css.match(
      /@media\s*\(forced-colors:\s*active\)\s*\{([\s\S]*?)\n\}/,
    );
    expect(
      forcedColorsBlockMatch,
      'expected a @media (forced-colors: active) block in code.css',
    ).not.toBeNull();
    const forcedColorsBlock = forcedColorsBlockMatch?.[1] ?? '';

    const plainRuleMatch = forcedColorsBlock.match(
      /\.[a-zA-Z0-9_-]*panux-variant-plain[a-zA-Z0-9_-]*\s*\{([^}]*)\}/,
    );
    expect(
      plainRuleMatch,
      'expected a forced-colors rule scoped to variant="plain" (the border-removal fix)',
    ).not.toBeNull();
    const plainDeclarations = plainRuleMatch?.[1] ?? '';
    expect(plainDeclarations).toMatch(/border-style:\s*none\s*;/);
    expect(plainDeclarations).not.toMatch(/background-color:/);
    expect(plainDeclarations).not.toMatch(/(?<!border-)color:/);
    expect(plainDeclarations).not.toMatch(/border-color:/);
  });

  // =========================================================================
  // Highlight (Phase 2 Typography component 6 of 9) — three real-build
  // guards, all mutation-tested (plus the COMPOSES map's own module-load-time
  // validation above, which is a source-level check, not a real-build guard).
  // Highlight ships no `Highlight.css.ts` at
  // all (D11, approved) — it composes real `Mark` elements for every hit, so
  // its compiled CSS output is expected to be exactly Mark's, verbatim, and
  // its compiled JS output is expected to carry no "use client" directive
  // (it imports `Mark` directly, never the barrel — see `Highlight.tsx`'s
  // header comment for why, R2 in the approved plan). Whether its whole import
  // graph is server-loadable is pinned by verify-rsc-import-graph.test.ts.
  // =========================================================================

  /**
   * Normalizes a compiled CSS file into a flat, order-independent set of
   * rule strings — every `<selector> { ... }`-shaped block (regardless of
   * nesting depth, so rules inside an `@media` block are captured too, and
   * regardless of what the selector itself is — a class, an element type
   * like `body`, `:root`, etc.) plus every `@media (...) {` condition header
   * present. Deliberately NOT anchored to a leading `.` (an earlier version
   * of this helper was — see this guard's own mutation-test note below for
   * the real gap that caused, a bare-element-selector rule like `body {
   * color: red }` slipping through uncaught). Whitespace is collapsed and any
   * `/*# sourceMappingURL=...` comment is stripped first, since neither
   * affects the actual rules a browser applies. Shared by both guards below
   * that compare `highlight.css` against `mark.css`.
   */
  function extractNormalizedRules(css: string): Set<string> {
    const withoutSourceMapComment = css.replace(/\/\*#\s*sourceMappingURL=[^*]*\*\//g, '');
    const normalized = withoutSourceMapComment.replace(/\s+/g, ' ').trim();
    const rules = new Set<string>();
    // `[^{}]+\{[^{}]*\}` — any non-brace selector text immediately followed
    // by a brace-balanced (one level deep) body. This can't accidentally
    // match an `@media (...) {` wrapper as one giant rule, because the
    // wrapper's own body contains a nested `{`, which `[^{}]*` disallows —
    // the regex engine fails that starting position and advances to the
    // first genuinely leaf-level rule instead, exactly like the pre-existing
    // per-property guards elsewhere in this file rely on for `@media`-nested
    // content.
    for (const match of normalized.matchAll(/[^{}]+\{[^{}]*\}/g)) {
      rules.add(match[0].trim());
    }
    for (const match of normalized.matchAll(/@media[^{]*\{/g)) {
      rules.add(match[0].trim());
    }
    return rules;
  }

  /**
   * Real-build proof for D11 — `Highlight` paints nothing of its own; every
   * visual rule it ships is `Mark`'s, composed verbatim (multi-entry esbuild
   * builds each entry independently, so `highlight.css` genuinely re-emits
   * every rule `mark.css` does — see the `COMPOSES` map's header comment
   * above). This asserts SET-equality (not just "highlight.css contains
   * mark.css's rules") — the stronger, more useful claim: `highlight.css`
   * contributes ZERO rules beyond what `Mark` already supplies. Uses the
   * shared `extractNormalizedRules` helper rather than a whole-file string
   * compare so build-order/whitespace differences between the two entries'
   * independently-built output can't produce a false failure.
   *
   * Mutation-tested — and the mutation test itself caught a real bug in this
   * guard's first draft, not just confirmed the happy path: temporarily
   * adding a throwaway `.css.ts` file with `globalStyle('body', { color:
   * 'red' })`, imported from `Highlight.tsx`, and rebuilding should have
   * failed this test (an extra rule present in `highlightRules` but absent
   * from `markRules`) — it did NOT, on the first attempt, because
   * `extractNormalizedRules`'s rule regex was originally anchored to a
   * leading `.` (`/\.[a-zA-Z0-9_-]+\s*\{[^{}]*\}/g`), so a bare-element
   * selector rule like `body { color: red; }` (no leading dot) silently
   * passed through uncaught by either side of the comparison. Confirmed by
   * inspecting the real compiled `highlight.css` directly (a standalone
   * debug build, not this test) — the mutation's rule WAS present in the
   * file; the guard's own extraction just couldn't see it. Fixed by
   * generalizing the regex to `/[^{}]+\{[^{}]*\}/g` (any selector, not just
   * a class) — re-ran the same mutation afterward and confirmed a real
   * failure (`AssertionError: expected [ …(9) ] to deeply equal [ …(8) ]`,
   * the extra `body { color: red; }` rule now present in `highlightRules`
   * only), then reverted the mutation and re-confirmed a clean pass.
   */
  it("highlight.css's compiled rule set is exactly mark.css's, verbatim — Highlight contributes zero CSS rules of its own (D11)", () => {
    const highlightCss = readFileSync(join(outDir, 'highlight.css'), 'utf-8');
    const markCss = readFileSync(join(outDir, 'mark.css'), 'utf-8');

    const highlightRules = extractNormalizedRules(highlightCss);
    const markRules = extractNormalizedRules(markCss);

    // Guards against a vacuous pass — two empty sets would otherwise satisfy
    // the equality assertion below without proving anything (e.g. if a
    // future `Mark.css.ts`/extraction regression silently emitted no rules
    // at all).
    expect(markRules.size).toBeGreaterThan(0);
    expect(Array.from(highlightRules).sort()).toEqual(Array.from(markRules).sort());
  });

  /**
   * Real-build proof, narrower half of D11: `highlight.css` declares zero
   * `--panux-highlight-*` custom properties — `Highlight` has no
   * component-tier token contract of its own (unlike `Text`/`Heading`/`Mark`/
   * `Code`, each of which has a real `--panux-<component>-*` set, see the
   * guards above). The vars `highlight.css` DOES contain
   * (`--panux-mark-*`, composed from `Mark`) are deliberately not asserted
   * against here — they're covered by the naming-convention guard's
   * `COMPOSES` exclusion above, and by `Mark`'s own dedicated var guard.
   *
   * Mutation-tested: temporarily added a throwaway `.css.ts` file wiring
   * `createGlobalThemeContract({ color: 'panux-highlight-color' })` through a
   * `globalStyle('body', { vars: { ... } })` call (the only shape that
   * actually emits a declaration — an unwired contract call doesn't, same
   * caveat `Em`'s own equivalent guard documents above), imported from
   * `Highlight.tsx`, and rebuilt — confirmed this test fails
   * (`AssertionError: expected [ '--panux-highlight-color' ] to deeply equal
   * []`), then reverted both the import and the temp file (no
   * `Highlight.css.ts` exists in the shipped implementation, D11).
   */
  it('highlight.css declares zero --panux-highlight-* custom properties (D11: Highlight has no component-tier token contract of its own)', () => {
    const css = readFileSync(join(outDir, 'highlight.css'), 'utf-8');
    const declared = Array.from(
      css.matchAll(/(?:^|[\s{;])(--panux-highlight-[a-zA-Z0-9-]+)\s*:/gm),
    ).map((match) => match[1]);
    expect(declared).toEqual([]);
  });

  /**
   * Real-build proof for R2 in the approved plan: `Highlight.tsx` imports
   * `Mark` via a direct sibling-module import (`'../Mark/Mark'`), never the
   * barrel (`'../index'`) — a barrel import would drag `ThemeProvider`'s
   * `"use client"` directive into `dist/highlight.js`, since a single-file
   * build entry gets one directive verdict for its whole output (see
   * `../tsup.config.ts`'s own documented barrel caveat). This
   * build's own `beforeAll` now includes `preserveDirectivesPlugin` (added in
   * this pass — see that call's own comment) specifically so this guard is
   * meaningful: without the plugin, esbuild strips every top-level directive
   * once its declaring file is bundled mid-output regardless of the entry's
   * actual import graph, which would make "no directive present" trivially
   * true for every entry and catch nothing.
   *
   * Mutation-tested, and the mutation test surfaced a real nuance worth
   * recording rather than glossing over: temporarily changing only the
   * import to `import { Mark, ThemeProvider } from '../index'` (adding an
   * unused `ThemeProvider` named import, or even a bare `void ThemeProvider;`
   * reference) and rebuilding did NOT make this test fail — esbuild's
   * tree-shaking (`sideEffects: false`) correctly proves `ThemeProvider` is
   * never actually consumed by this entry's output and drops it, so no
   * directive leaks in. The mutation that DOES reproduce the real risk is
   * genuine usage: temporarily wrapping `Highlight`'s returned JSX in
   * `<ThemeProvider>...</ThemeProvider>` (a real, non-tree-shakeable render
   * dependency) and rebuilding made this test fail exactly as expected —
   * `dist/highlight.js` (built with `preserveDirectivesPlugin` active)
   * opened with `"use client";`, confirmed via `js.includes('ThemeProvider')`
   * / `js.includes('use client')` both flipping to `true` — then reverted.
   * Conclusion this guard's real value rests on: current tree-shaking already
   * protects an incidental/unused barrel import, but NOT a genuine one, and
   * both the direct-sibling-import discipline and this guard are defense in
   * depth against relying on tree-shaking correctness surviving a future
   * refactor (e.g. `Highlight` gaining a real dependency on something
   * client-only, or a bundler config change like `splitting: true`
   * reintroducing shared chunks) — not against today's known-safe shape.
   */
  it('highlight.js carries no "use client" directive (direct Mark import, never the barrel)', () => {
    const js = readFileSync(join(outDir, 'highlight.js'), 'utf-8');
    expect(js).not.toMatch(/^["']use client["']/);
  });
  // =========================================================================
  // Link (Phase 2 Typography component 7 of 9) — nine real-build guards
  // (guards G1 through G9 in the approved Link plan's test strategy), every one mutation-tested during
  // `/implement`; each guard's docblock records its own mutation. They read
  // the real compiled `link.css` / `link.js`, not the `.css.ts` source.
  // =========================================================================

  const FORCED_COLORS_BLOCK = /@media\s*\(forced-colors:\s*active\)\s*\{([\s\S]*?)\n\}/;

  /** Everything before the first `@media` — Link's only media block is forced-colors, emitted last. */
  function outsideMedia(css: string): string {
    const index = css.indexOf('@media');
    return index === -1 ? css : css.slice(0, index);
  }

  /** Bodies of every rule whose selector contains `selectorFragment` (regex source), `s`-flagged. */
  function ruleBodies(css: string, selectorFragment: string): string[] {
    return Array.from(
      css.matchAll(new RegExp(`[^{}]*${selectorFragment}[^{}]*\\{([^}]*)\\}`, 'gs')),
    ).map((match) => match[1] ?? '');
  }

  /**
   * G1 — Link's four-token component-tier contract, against real output:
   * exactly `--panux-link-color`, `-decoration-thickness`,
   * `-decoration-thickness-hover`, `-underline-offset` are declared, hash-free,
   * each one is READ by a real property declaration (a declared-but-unused var
   * would be dead contract), and the offset default is seeded from the new
   * `font.underlineOffset.normal` token (D4 ("font.underlineOffset.normal token")), not a literal.
   *
   * Mutation-tested: (1) changing the literal var name `'panux-link-
   * underline-offset'` to `'panux-link-offset'` in Link.css.ts changed the
   * declared set and failed the `toEqual` on the var list; (2) removing the `textUnderlineOffset:
   * linkVars.underlineOffset` property from `base` (leaving the var declared
   * but unread) failed the `text-underline-offset` read assertion.
   */
  it("Link's built CSS declares exactly the four approved --panux-link-* custom properties, hash-free, each feeding a real declaration, with the offset seeded from --panux-font-underlineoffset-normal (G1)", () => {
    const css = readFileSync(join(outDir, 'link.css'), 'utf-8');

    const declared = new Set(
      Array.from(css.matchAll(/(?:^|[\s{;])(--panux-[a-zA-Z0-9-]+)\s*:/gm)).map(
        (match) => match[1],
      ),
    );
    expect(Array.from(declared).sort()).toEqual(
      [
        '--panux-link-color',
        '--panux-link-decoration-thickness',
        '--panux-link-decoration-thickness-hover',
        '--panux-link-underline-offset',
      ].sort(),
    );

    // Each var feeds a real (non-custom-property) declaration.
    expect(css).toMatch(/(?<![-a-z])color:\s*var\(--panux-link-color\)/);
    expect(css).toMatch(
      /(?<![-a-z])text-decoration-thickness:\s*var\(--panux-link-decoration-thickness\)/,
    );
    expect(css).toMatch(
      /(?<![-a-z])text-decoration-thickness:\s*var\(--panux-link-decoration-thickness-hover\)/,
    );
    expect(css).toMatch(/(?<![-a-z])text-underline-offset:\s*var\(--panux-link-underline-offset\)/);

    // Defaults come from the shared tokens (D4 ("font.underlineOffset.normal token") and D7 ("reshape the shared link object")), not literals.
    expect(css).toMatch(
      /--panux-link-underline-offset:\s*var\(--panux-font-underlineoffset-normal\)/,
    );
    expect(css).toMatch(/--panux-link-decoration-thickness:\s*var\(--panux-borderwidth-hairline\)/);
    expect(css).toMatch(
      /--panux-link-decoration-thickness-hover:\s*var\(--panux-borderwidth-thin\)/,
    );
  });

  /**
   * G2 — the shared focus ring (D8 ("shared focus ring and forced-colors LinkText/VisitedText")), compiled: a `:focus-visible` rule with
   * the `--panux-focusring-width`/`--panux-focusring` outline and the
   * `--panux-focusring-offset` offset; the forced-colors block maps the same
   * outline to `Highlight`; there is no bare `:focus` selector anywhere (only
   * `:focus-visible`); and nothing sets `outline` to `none`/`0`. Also proves
   * `focusRingStyle`'s forced-colors block and Link's own forced-colors color
   * block coexist in the compiled output (the array merge that D8 ("shared focus ring and forced-colors LinkText/VisitedText") required), which
   * G7 pins from the color side.
   *
   * Mutation-tested: (1) replacing `focusRingStyle` in Link.css.ts's `base`
   * array with nothing failed the `:focus-visible`/outline assertions here
   * and the focus-ring assertion in G7;
   * (2) adding `outline: 'none'` to `base` failed the no-`outline: none/0`
   * assertion; (3) adding a `':focus'` key failed the bare-`:focus` assertion.
   */
  it("Link's built CSS carries the compiled focus ring — :focus-visible outline from the focusring tokens, a forced-colors Highlight outline, no bare :focus, no outline none/0 (G2)", () => {
    const css = readFileSync(join(outDir, 'link.css'), 'utf-8');

    const focusVisibleBodies = ruleBodies(outsideMedia(css), ':focus-visible').join('\n');
    expect(focusVisibleBodies).toMatch(
      /outline:\s*var\(--panux-focusring-width\)\s+solid\s+var\(--panux-focusring\)\s*;/,
    );
    expect(focusVisibleBodies).toMatch(/outline-offset:\s*var\(--panux-focusring-offset\)\s*;/);

    const forcedBlock = css.match(FORCED_COLORS_BLOCK)?.[1] ?? '';
    expect(forcedBlock).toMatch(
      /:focus-visible\s*\{[^}]*outline:\s*var\(--panux-focusring-width\)\s+solid\s+Highlight\s*;/,
    );

    expect(css, 'expected no bare :focus selector (only :focus-visible)').not.toMatch(
      /:focus(?!-visible)/,
    );
    expect(css, 'expected no outline: none / outline: 0 anywhere').not.toMatch(
      /(?<![-a-z])outline(-style)?\s*:\s*(none|0)\b/,
    );
  });

  /**
   * G3 — Link ships NO box-forming or truncation property (D3 ("no truncate/align/lineClamp")). Any of
   * `display`, `white-space`, `overflow`, `text-overflow`, `max-width`,
   * `-webkit-line-clamp`, `-webkit-box-orient`, `text-align` would turn the
   * link into an inline-block/block box, which shifts its baseline inside
   * running text and clips its underline and focus ring (see the CANONICAL
   * RULE block in `../src/styles/typography.css.ts`). Colon-anchored and
   * hyphen-excluding, same pattern as Code's guard, so `text-overflow` cannot
   * false-match `overflow` and vice versa.
   *
   * Mutation-tested: adding `display: 'inline-block'` to Link.css.ts's `base`
   * failed the `display` assertion; adding `textAlign: 'center'` failed the
   * `text-align` assertion.
   */
  it("Link's built CSS declares none of display/white-space/overflow/text-overflow/max-width/-webkit-line-clamp/-webkit-box-orient/text-align (G3: no truncate/align/lineClamp shape)", () => {
    const css = readFileSync(join(outDir, 'link.css'), 'utf-8');
    for (const property of [
      'display',
      'white-space',
      'overflow',
      'text-overflow',
      'max-width',
      '-webkit-line-clamp',
      '-webkit-box-orient',
      'text-align',
    ]) {
      expect(css, `expected link.css to NOT declare "${property}"`).not.toMatch(
        new RegExp(`(?<![-a-z])${property}\\s*:`),
      );
    }
  });

  /**
   * G4 — Link sets no font metric of its own (D3 ("no truncate/align/lineClamp")): a link is a fragment
   * inside someone else's type context, so size/weight/family/line-height/
   * letter-spacing all inherit.
   *
   * Mutation-tested: adding `fontSize: staticVars.font.size.sm` to
   * Link.css.ts's `base` failed the `font-size` assertion.
   */
  it("Link's built CSS sets no font-size/font-weight/font-family/line-height/letter-spacing — every font metric inherits (G4)", () => {
    const css = readFileSync(join(outDir, 'link.css'), 'utf-8');
    for (const property of [
      'font-size',
      'font-weight',
      'font-family',
      'line-height',
      'letter-spacing',
    ]) {
      expect(css, `expected link.css to NOT declare "${property}"`).not.toMatch(
        new RegExp(`(?<![-a-z])${property}\\s*:`),
      );
    }
  });

  /**
   * G5 — the six `colorScheme` steps each assign `--panux-link-color` to the
   * semantic token the plan maps them to (D2 ("six-value colorScheme, default accent")), and `color:` itself is
   * declared exactly once outside `@media`, reading `--panux-link-color`
   * (steps only reassign the var; the forced-colors `color` overrides live
   * inside the media block, which is checked by G7).
   *
   * Mutation-tested: (1) pointing the `danger` step at `colorVars.danger.bg`
   * failed the `danger` mapping assertion; (2) adding `color:
   * colorVars.fg.default` to the `neutral` step (redeclaring the property
   * instead of the var) failed the exactly-once assertion.
   */
  it("Link's built CSS maps the six colorScheme steps to their semantic tokens and declares `color` exactly once outside @media (G5)", () => {
    const css = readFileSync(join(outDir, 'link.css'), 'utf-8');

    const expected: Record<string, string> = {
      neutral: 'fg-default',
      muted: 'fg-muted',
      accent: 'accent-text',
      danger: 'danger-text',
      success: 'success-text',
      warning: 'warning-text',
    };
    for (const [scheme, token] of Object.entries(expected)) {
      const bodies = ruleBodies(css, `panux-colorscheme-${scheme}-`).join('\n');
      expect(bodies, `expected a colorScheme="${scheme}" rule`).not.toBe('');
      expect(bodies).toMatch(new RegExp(`--panux-link-color:\\s*var\\(--panux-${token}\\)\\s*;`));
    }

    const plainColorDeclarations = Array.from(
      outsideMedia(css).matchAll(/(?<![-a-z])color\s*:\s*([^;]+);/g),
    ).map((match) => match[1]?.trim());
    expect(plainColorDeclarations).toEqual(['var(--panux-link-color)']);
  });

  /**
   * G6 — the underline model (D1 ("inline is the default and always underlined"), D5 ("no visited token, no visited color"), D6 ("hover never changes color")), compiled. Inline is underlined at
   * rest; standalone is `none` at rest and underlined on `:hover` and
   * `:focus-visible`; the base `:hover` rule changes ONLY the thickness var
   * (never a color); no `:hover`/`:visited` rule outside forced-colors sets
   * `color`, and there is no `:visited` rule outside forced-colors at all;
   * and there is no `transition` anywhere.
   *
   * Mutation-tested: (1) changing `inline` to `textDecorationLine: 'none'`
   * failed the inline assertion; (2) adding `color: colorVars.accent.text` to
   * the base `:hover` block failed the hover-thickness-only assertion;
   * (3) adding a `':visited': { color: ... }` key outside the media block
   * failed the no-`:visited` assertion; (4) removing standalone's
   * `':focus-visible'` step failed the standalone focus-visible assertion.
   */
  it("Link's built CSS underlines inline at rest, hides the standalone underline at rest but shows it on hover/focus-visible, and the base hover changes thickness only — no :hover/:visited color, no transition (G6)", () => {
    const css = readFileSync(join(outDir, 'link.css'), 'utf-8');
    const nonMedia = outsideMedia(css);

    const inlineBodies = ruleBodies(nonMedia, 'panux-variant-inline-').join('\n');
    expect(inlineBodies).toMatch(/text-decoration-line:\s*underline\s*;/);
    expect(inlineBodies, 'no inline rule may set text-decoration-line: none').not.toMatch(
      /text-decoration-line:\s*none/,
    );

    const standaloneRest = Array.from(
      nonMedia.matchAll(/\.panux-variant-standalone-[a-z0-9]+\s*\{([^}]*)\}/g),
    ).map((match) => match[1] ?? '');
    expect(standaloneRest, 'expected exactly one standalone at-rest rule').toHaveLength(1);
    expect(standaloneRest[0]).toMatch(/text-decoration-line:\s*none\s*;/);
    for (const pseudo of [':hover', ':focus-visible']) {
      const bodies = ruleBodies(nonMedia, `panux-variant-standalone-[a-z0-9]+${pseudo}`).join('\n');
      expect(bodies, `expected a standalone ${pseudo} rule`).toMatch(
        /text-decoration-line:\s*underline\s*;/,
      );
    }

    // Base `:hover` (the one rule that is NOT a variant-class rule) changes
    // the thickness var only.
    const baseHoverBodies = Array.from(nonMedia.matchAll(/([^{}]+):hover\s*\{([^}]*)\}/g))
      .filter((match) => !(match[1] ?? '').includes('panux-variant-'))
      .map((match) => match[2] ?? '');
    expect(baseHoverBodies, 'expected exactly one base :hover rule').toHaveLength(1);
    const declarations = (baseHoverBodies[0] ?? '')
      .split(';')
      .map((declaration) => declaration.trim())
      .filter(Boolean);
    expect(declarations).toEqual([
      'text-decoration-thickness: var(--panux-link-decoration-thickness-hover)',
    ]);

    // No `:hover`/`:visited` rule outside forced-colors sets `color`, and no
    // `:visited` rule exists outside forced-colors at all.
    expect(nonMedia).not.toMatch(/:visited/);
    for (const body of ruleBodies(nonMedia, ':hover')) {
      expect(body).not.toMatch(/(?<![-a-z])color\s*:/);
    }

    expect(css).not.toMatch(/transition/);
  });

  /**
   * G7 — the forced-colors branch (D8 ("shared focus ring and forced-colors LinkText/VisitedText")), compiled: base `color: LinkText`,
   * `:visited` gets `VisitedText`, and standalone forces its underline on at
   * rest. Also confirms the focus-ring outline and the color overrides ended
   * up in the SAME `@media (forced-colors: active)` block (the array merge
   * with `focusRingStyle`), so neither clobbered the other.
   *
   * Mutation-tested: (1) deleting the `':visited'` entry from Link.css.ts's
   * forced-colors block failed the `VisitedText` assertion; (2) deleting the
   * standalone `'@media'` key failed the standalone-underline assertion;
   * (3) changing `LinkText` to `CanvasText` failed the `LinkText` assertion.
   */
  it("Link's built CSS maps links to LinkText/VisitedText under forced-colors, forces the standalone underline on there, and shares one forced-colors block with the focus ring (G7)", () => {
    const css = readFileSync(join(outDir, 'link.css'), 'utf-8');
    expect(css.match(/@media\s*\(forced-colors:\s*active\)/g)).toHaveLength(1);
    const block = css.match(FORCED_COLORS_BLOCK)?.[1] ?? '';
    expect(block, 'expected a @media (forced-colors: active) block in link.css').not.toBe('');

    // Base rule (no variant/colorscheme suffix, no pseudo): `color: LinkText`.
    const baseColor = Array.from(
      block.matchAll(/\.(panux-[a-z0-9]+-[a-z0-9]+)\s*\{([^}]*)\}/g),
    ).map((match) => match[2] ?? '');
    expect(baseColor.join('\n')).toMatch(/(?<![-a-z])color:\s*LinkText\s*;/);

    expect(block).toMatch(/:visited\s*\{[^}]*(?<![-a-z])color:\s*VisitedText\s*;/);

    const standalone = ruleBodies(block, 'panux-variant-standalone-[a-z0-9]+(?![:a-z0-9-])').join(
      '\n',
    );
    expect(standalone).toMatch(/text-decoration-line:\s*underline\s*;/);

    // The focus ring's Highlight outline lives in this same block (G2 pins
    // its exact shape).
    expect(block).toMatch(/:focus-visible\s*\{[^}]*outline:[^;]*Highlight/);
  });

  /**
   * G8 — logical-only: no physical `left`/`right` property or value anywhere
   * in the compiled stylesheet (a link has no directional geometry of its
   * own; this catches an accidental `margin-left`/`float: left`/etc. that
   * would break `dir="rtl"`).
   *
   * Mutation-tested: adding `marginLeft: '4px'` to Link.css.ts's `base`
   * failed the property assertion; adding `float: 'left'` failed the value
   * assertion.
   */
  it("Link's built CSS declares no physical left/right property or value (G8: RTL-safe by construction)", () => {
    const css = readFileSync(join(outDir, 'link.css'), 'utf-8');
    const physicalProperties = Array.from(
      css.matchAll(/(?:^|[\s{;])([a-z-]*(?:left|right)[a-z-]*)\s*:/gm),
    ).map((match) => match[1]);
    expect(physicalProperties).toEqual([]);
    expect(css).not.toMatch(/:\s*(left|right)\s*;/);
  });

  /**
   * G9 — `link.js` carries no `"use client"` directive: `Link` has no client-only hooks, state,
   * or browser APIs, so it needs no directive of its own. This pins only that
   * the directive is absent; that the whole import graph loads in a Server
   * Component is pinned by verify-rsc-import-graph.test.ts. Built
   * with `preserveDirectivesPlugin` active (see this build's `beforeAll`), so
   * this is not vacuous.
   *
   * Mutation-tested: adding `'use client';` as the first line of Link.tsx
   * made this fail (`link.js` then opened with the directive), then reverted.
   */
  it('link.js carries no "use client" directive (no client-only hooks or browser APIs) (G9)', () => {
    const js = readFileSync(join(outDir, 'link.js'), 'utf-8');
    expect(js).not.toMatch(/^["']use client["']/);
  });

  // =========================================================================
  // Blockquote (Phase 2 Typography component 8 of 9) — real-build guards G1
  // through G14 plus one layout guard (plan item D7, a grid layout that works
  // with the caption first or last), from the approved Blockquote plan's test
  // strategy, every one mutation-tested when written (G11 through G14 were
  // added and mutation-tested during `/review-implementation`); each guard's
  // docblock records its own mutation. They read the real compiled
  // `blockquote.css` / `blockquote.js`.
  //
  // The three parts' base rules and the Root variant-step rules are found by
  // class name, and those class names are read out of the built `blockquote.js`
  // (`blockquoteBuiltRecipe`), the same output as the CSS, so the lookup never
  // depends on the vitest and tsup pipelines hashing identically.
  // =========================================================================

  const BLOCKQUOTE_VARS = [
    '--panux-blockquote-background',
    '--panux-blockquote-caption-color',
    '--panux-blockquote-caption-font-size',
    '--panux-blockquote-color',
    '--panux-blockquote-font-size',
    '--panux-blockquote-gap',
    '--panux-blockquote-indent',
    '--panux-blockquote-line-height',
    '--panux-blockquote-padding',
    '--panux-blockquote-radius',
    '--panux-blockquote-rule-color',
    '--panux-blockquote-rule-width',
  ];

  function blockquoteCss(): string {
    return readFileSync(join(outDir, 'blockquote.css'), 'utf-8');
  }

  type BlockquotePart = 'Root' | 'Content' | 'Caption';
  type BuiltRecipe = { base: string; variants: Record<string, Record<string, string>> };

  /**
   * Each recipe's class names, read from the REAL build output (`blockquote.js`
   * carries `var blockquote<Part>Recipe = createRuntimeFn({ defaultClassName: ...,
   * variantClassNames: ... })`), not by calling the recipes under vitest. The
   * lookup therefore depends only on the tsup build above, never on vitest and
   * tsup hashing identically, so a clean rebuild, a different cwd or `pnpm test`
   * under turbo cannot desynchronise it. A named error, not an empty match,
   * says so if the build output stops having this shape.
   */
  function blockquoteBuiltRecipe(part: BlockquotePart): BuiltRecipe {
    const js = readFileSync(join(outDir, 'blockquote.js'), 'utf-8');
    const head = new RegExp(
      String.raw`var blockquote${part}Recipe\d*\s*=\s*\w+\(\{\s*defaultClassName:\s*"([^"]+)",\s*variantClassNames:\s*(\{[\s\S]*?\}),\s*defaultVariants`,
    ).exec(js);
    if (!head) throw new Error(`blockquote.js has no blockquote${part}Recipe createRuntimeFn call`);
    const variants = JSON.parse(
      (head[2] ?? '{}').replace(/([{,]\s*)([A-Za-z]+):/g, '$1"$2":'),
    ) as Record<string, Record<string, string>>;
    return { base: head[1] ?? '', variants };
  }

  /** The body of the rule for `className` in `css`, or `null` when no such rule was emitted. */
  function blockquoteRuleBody(css: string, className: string): string | null {
    const match = new RegExp(String.raw`^\.${className}\s*\{([^}]*)\}`, 'm').exec(css);
    return match ? (match[1] ?? '') : null;
  }

  /** The body of `part`'s base rule, which must exist in `css`. */
  function blockquoteBaseRule(css: string, part: BlockquotePart): string {
    const { base } = blockquoteBuiltRecipe(part);
    const body = blockquoteRuleBody(css, base);
    if (body === null) throw new Error(`no .${base} rule in blockquote.css (${part} base)`);
    return body;
  }

  /** Every custom property DECLARED in `body` (left side of a colon), not merely read. */
  function declaredVars(body: string): string[] {
    return Array.from(body.matchAll(/(?:^|[\s{;])(--[a-zA-Z0-9-]+)\s*:/gm)).map((m) => m[1] ?? '');
  }

  /**
   * The body of the compiled rule for one Root variant step, e.g.
   * `colorScheme`/`danger`, or `null` when the step emitted no rule (an
   * intentionally empty step such as `variant.rule` or `size.md`).
   */
  function blockquoteStepRuleOrNull(css: string, axis: string, value: string): string | null {
    const className = blockquoteBuiltRecipe('Root').variants[axis]?.[value];
    if (!className) throw new Error(`no ${axis}/${value} class in the built Root recipe`);
    return blockquoteRuleBody(css, className);
  }

  /** Like `blockquoteStepRuleOrNull`, but the step must have a rule. */
  function blockquoteStepRule(css: string, axis: string, value: string): string {
    const body = blockquoteStepRuleOrNull(css, axis, value);
    if (body === null) throw new Error(`no rule emitted for ${axis}/${value} in blockquote.css`);
    return body;
  }

  const escapeParens = (value: string): string => value.replace(/[()]/g, '\\$&');

  // The values `Root` seeds, as the compiled stylesheet spells them. Three come
  // from the shared `blockquote` object (G1 compares them with its values).
  const BLOCKQUOTE_SEEDS: Record<string, string> = {
    '--panux-blockquote-rule-color': String(sharedBlockquote.borderInlineStartColor),
    '--panux-blockquote-rule-width': String(sharedBlockquote.borderInlineStartWidth),
    '--panux-blockquote-indent': String(sharedBlockquote.paddingInlineStart),
    '--panux-blockquote-color': 'var(--panux-fg-default)',
    '--panux-blockquote-caption-color': 'var(--panux-fg-muted)',
    '--panux-blockquote-gap': 'var(--panux-space-2)',
    '--panux-blockquote-background': 'transparent',
    '--panux-blockquote-padding': '0',
    '--panux-blockquote-radius': 'var(--panux-radius-md)',
    '--panux-blockquote-font-size': 'var(--panux-font-size-md)',
    '--panux-blockquote-line-height': 'var(--panux-font-lineheight-normal)',
    '--panux-blockquote-caption-font-size': 'var(--panux-font-size-sm)',
  };

  /**
   * G1 — Blockquote's twelve-token component-tier contract, against real
   * output: exactly the twelve approved `--panux-blockquote-*` custom
   * properties are declared, hash-free; every one is declared in Root's own
   * base rule (so a nested Root resets all of them) with the approved seed
   * value, three of which must equal the shared `blockquote` object's values;
   * and every one is READ by a real (non-custom-property) declaration, since a
   * declared-but-unread variable would be dead contract.
   *
   * Mutation-tested: deleting one entry (`[blockquoteVars.gap]`) from Root's
   * `base.vars` changed the declared set and failed the `toEqual` on the var
   * list and the Root-base-rule assertion.
   */
  it("Blockquote's built CSS declares exactly the 12 approved --panux-blockquote-* custom properties, hash-free, all in Root's base rule, each read by a real declaration (G1)", () => {
    const css = blockquoteCss();

    expect(Array.from(new Set(declaredVars(css))).sort()).toEqual(BLOCKQUOTE_VARS);

    const rootBase = blockquoteBaseRule(css, 'Root');
    expect(declaredVars(rootBase).sort()).toEqual(BLOCKQUOTE_VARS);
    for (const [name, value] of Object.entries(BLOCKQUOTE_SEEDS)) {
      expect(rootBase, `${name} seed`).toMatch(
        new RegExp(`(?:^|\\s)${name}:\\s*${escapeParens(value)};`),
      );
    }

    const readLines = css
      .split('\n')
      .filter((line) => /^\s*[a-z]/.test(line) && !/^\s*--/.test(line));
    for (const name of BLOCKQUOTE_VARS) {
      expect(
        readLines.some((line) => line.includes(`var(${name}`)),
        `${name} is never read by a real declaration`,
      ).toBe(true);
    }
  });

  /**
   * G2 — Content and Caption only READ the variables, and every read has a
   * fallback. Neither part's base rule declares any `--panux-blockquote-*`
   * custom property (a part that declared one would stop following Root's
   * assignment), and every `var(--panux-blockquote-…)` inside them carries a
   * fallback (`var(--name, <default>)`), so a part rendered outside a Root
   * degrades to the default look. Also pins what each part reads, and that the
   * caption's inline-start padding is the rule width plus the indent.
   *
   * Mutation-tested: (1) adding `vars: { [blockquoteVars.gap]: ... }` to
   * Content's recipe failed the no-declaration assertion; (2) replacing one
   * `fallbackVar(blockquoteVars.indent, ...)` with the bare
   * `blockquoteVars.indent` in Caption failed the every-read-has-a-fallback
   * assertion.
   */
  it("Blockquote's Content and Caption rules declare no --panux-blockquote-* custom property, and every blockquote variable they read has a fallback (G2)", () => {
    const css = blockquoteCss();
    const expectedReads: Array<['Content' | 'Caption', string[]]> = [
      [
        'Content',
        [
          '--panux-blockquote-color',
          '--panux-blockquote-font-size',
          '--panux-blockquote-indent',
          '--panux-blockquote-line-height',
          '--panux-blockquote-rule-color',
          '--panux-blockquote-rule-width',
        ],
      ],
      [
        'Caption',
        [
          '--panux-blockquote-caption-color',
          '--panux-blockquote-caption-font-size',
          '--panux-blockquote-indent',
          '--panux-blockquote-line-height',
          '--panux-blockquote-rule-width',
        ],
      ],
    ];
    for (const [part, reads] of expectedReads) {
      const body = blockquoteBaseRule(css, part);
      expect(declaredVars(body), `${part} declares a custom property`).toEqual([]);

      const found = Array.from(body.matchAll(/var\((--panux-blockquote-[a-z-]+)\s*([,)])/g));
      expect(Array.from(new Set(found.map((m) => m[1]))).sort(), `${part} reads`).toEqual(reads);
      for (const m of found) {
        expect(m[2], `${part} reads ${m[1]} with no fallback`).toBe(',');
      }
    }

    const caption = blockquoteBaseRule(css, 'Caption');
    expect(caption).toMatch(
      /padding-inline-start:\s*calc\(var\(--panux-blockquote-rule-width,.*\)\s\+\svar\(--panux-blockquote-indent,.*\)\);/,
    );
  });

  /**
   * G3 — logical-only: no physical `left`/`right` property or value anywhere in
   * the compiled stylesheet. The rule, the indent and the caption alignment
   * must flip under `dir="rtl"`; this catches an accidental `padding-left`/
   * `border-left`/`float: left`.
   *
   * Mutation-tested: adding `paddingLeft: '4px'` to Content's recipe failed the
   * property assertion; adding `float: 'left'` failed the value assertion.
   */
  it("Blockquote's built CSS declares no physical left/right property or value (G3: RTL-safe by construction)", () => {
    const css = blockquoteCss();
    const physicalProperties = Array.from(
      css.matchAll(/(?:^|[\s{;])([a-z-]*(?:left|right)[a-z-]*)\s*:/gm),
    ).map((match) => match[1]);
    expect(physicalProperties).toEqual([]);
    expect(css).not.toMatch(/:\s*(left|right)\s*;/);
  });

  /**
   * G4 — the UA margin resets. A `<figure>` and a `<blockquote>` both carry UA
   * margins in every browser, which a Tailwind preflight hides on the docs
   * site; the Root and Content base rules must each declare `margin: 0`
   * themselves and neither may set a block margin (spacing around a quotation
   * is the consumer's). Caption gets the same reset from the same `textBase`
   * spread and is checked alongside.
   *
   * Mutation-tested: (1) removing `textBase` from Content's `base` array failed
   * the Content assertion; (2) removing `margin: 0` from Root's base failed the
   * Root assertion.
   */
  it("Blockquote's Root, Content and Caption base rules each declare margin: 0 and no margin-top or margin-bottom (G4: UA margin reset)", () => {
    const css = blockquoteCss();
    for (const part of ['Root', 'Content', 'Caption'] as const) {
      const body = blockquoteBaseRule(css, part);
      expect(body, `${part} margin reset`).toMatch(/(?:^|[\s;])margin:\s*0\s*;/);
      expect(body, `${part} block margin`).not.toMatch(/margin-(top|bottom|block)/);
    }
  });

  /**
   * G5 — the rule is a real solid `border-inline-start` on Content, reading
   * the variables (so `plain`, which sets the width to 0, paints nothing), and
   * nothing else paints it: no `box-shadow`, no `::before`/`::after`, no
   * `forced-color-adjust`, and no `@media` block at all. A real border maps to
   * the system text colour under forced-colors on its own (plan item D10, no forced-colors block), which is why
   * there is no forced-colors branch.
   *
   * Mutation-tested: replacing Content's `borderInlineStart*` declarations with
   * a `boxShadow` failed the border assertions and the no-box-shadow assertion.
   */
  it('Blockquote paints its rule as a solid border-inline-start reading variables, with no box-shadow, pseudo-element, forced-color-adjust or media block (G5)', () => {
    const css = blockquoteCss();
    const content = blockquoteBaseRule(css, 'Content');
    expect(content).toMatch(/border-inline-start-style:\s*solid\s*;/);
    expect(content).toMatch(
      /border-inline-start-width:\s*var\(--panux-blockquote-rule-width,[^;]*\);/,
    );
    expect(content).toMatch(
      /border-inline-start-color:\s*var\(--panux-blockquote-rule-color,[^;]*\);/,
    );

    expect(css).not.toMatch(/box-shadow/);
    expect(css).not.toMatch(/::?(before|after)/);
    expect(css).not.toMatch(/forced-color-adjust/);
    expect(css).not.toMatch(/@media/);
  });

  /**
   * Root's layout (plan item D7, a grid layout that works with the caption first or last): a one-column grid with a gap, and no `:first-child` or
   * `:last-child` selector, so the caption can come first or last and the
   * spacing is identical.
   *
   * Mutation-tested: adding a `selectors: { '&:last-child': ... }` entry to
   * Content's recipe failed the no-structural-pseudo assertion.
   */
  it("Blockquote's Root lays out as a one-column grid with a gap, and no rule uses :first-child or :last-child (D7)", () => {
    const css = blockquoteCss();
    const root = blockquoteBaseRule(css, 'Root');
    expect(root).toMatch(/display:\s*grid\s*;/);
    expect(root).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)\s*;/);
    expect(root).toMatch(/gap:\s*var\(--panux-blockquote-gap\)\s*;/);
    expect(css).not.toMatch(/:(first|last)-(child|of-type)/);
  });

  /**
   * G6 — no truncation, clamp, alignment or font-style shape. Truncating a
   * quotation misquotes it, so none of these properties may appear. `overflow-
   * wrap: break-word` (plan item D11, wrap instead of clip) is the one overflow-related property it DOES
   * declare, on Content and Caption; the patterns below are written so they do
   * not false-match it, and the positive assertions at the end prove that.
   *
   * Mutation-tested: adding `whiteSpace: 'nowrap'` to Content's recipe failed
   * the white-space assertion.
   */
  it("Blockquote's built CSS declares no white-space, text-overflow, overflow, line-clamp, text-align, font-style or font-weight, only overflow-wrap (G6: no truncate/align/lineClamp shape)", () => {
    const css = blockquoteCss();
    for (const forbidden of [
      /(?<![-a-z])white-space\s*:/,
      /(?<![-a-z])text-overflow\s*:/,
      /(?<![-a-z])overflow(-[xy])?\s*:/,
      /-webkit-line-clamp/,
      /-webkit-box/,
      /(?<![-a-z])text-align(-last)?\s*:/,
      /(?<![-a-z])font-style\s*:/,
      /(?<![-a-z])font-weight\s*:/,
    ]) {
      expect(css, String(forbidden)).not.toMatch(forbidden);
    }

    expect(blockquoteBaseRule(css, 'Content')).toMatch(/overflow-wrap:\s*break-word\s*;/);
    expect(blockquoteBaseRule(css, 'Caption')).toMatch(/overflow-wrap:\s*break-word\s*;/);
  });

  /**
   * G7 — no generated quotation marks or dashes: no `quotes:` and no `content:`
   * anywhere. A consumer writes any marks they want in the text.
   *
   * Mutation-tested: adding a `quotes` declaration to Content's recipe failed
   * the quotes assertion.
   */
  it("Blockquote's built CSS generates no quotation marks or dashes: no quotes: and no content: (G7)", () => {
    const css = blockquoteCss();
    expect(css).not.toMatch(/(?<![-a-z])quotes\s*:/);
    expect(css).not.toMatch(/(?<![-a-z])content\s*:/);
  });

  /**
   * G8 — the colour axis changes the RULE only. Each `colorScheme` step is a
   * rule that assigns exactly one custom property, `--panux-blockquote-rule-color`,
   * to the approved semantic token (neutral `border.default`, muted
   * `border.subtle`, the four statuses `<scheme>.solid`), and never reassigns
   * `--panux-blockquote-color` or `--panux-blockquote-caption-color`.
   *
   * Mutation-tested: pointing `accent` at `colorVars.fg.default` failed the
   * accent token assertion.
   */
  it("Blockquote's built CSS maps each colorScheme step to its approved rule token and reassigns neither the text colour nor the caption colour (G8)", () => {
    const css = blockquoteCss();
    const expected: Record<string, string> = {
      neutral: 'var(--panux-border-default)',
      muted: 'var(--panux-border-subtle)',
      accent: 'var(--panux-accent-solid)',
      danger: 'var(--panux-danger-solid)',
      success: 'var(--panux-success-solid)',
      warning: 'var(--panux-warning-solid)',
    };
    for (const [scheme, token] of Object.entries(expected)) {
      const body = blockquoteStepRule(css, 'colorScheme', scheme);
      expect(declaredVars(body), scheme).toEqual(['--panux-blockquote-rule-color']);
      expect(body, scheme).toMatch(
        new RegExp(`--panux-blockquote-rule-color:\\s*${escapeParens(token)};`),
      );
      expect(body, scheme).not.toMatch(/--panux-blockquote-(caption-)?color\s*:/);
    }
  });

  /**
   * G9 — the size axis. `sm` and `lg` each assign `font-size` and
   * `caption-font-size`, and the caption is exactly one step smaller on the font
   * scale at every size, the `md` default included (read from Root's seeds).
   * Steps are ordered `xs < sm < md < lg`.
   *
   * Mutation-tested: giving `size.lg` the same caption token as its font size
   * failed the one-step-apart assertion.
   */
  it("Blockquote's built CSS steps the size axis: caption font-size is one scale step below the quotation at sm, md and lg (G9)", () => {
    const css = blockquoteCss();
    const scale = ['xs', 'sm', 'md', 'lg'];
    const token = (body: string, name: string): string => {
      const match = new RegExp(`${name}:\\s*var\\(--panux-font-size-([a-z0-9]+)\\);`).exec(body);
      if (!match) throw new Error(`no ${name} font-size token in: ${body}`);
      return match[1] ?? '';
    };
    const sizes: Record<string, string> = {
      sm: blockquoteStepRule(css, 'size', 'sm'),
      md: blockquoteBaseRule(css, 'Root'),
      lg: blockquoteStepRule(css, 'size', 'lg'),
    };
    for (const [size, body] of Object.entries(sizes)) {
      const font = token(body, '--panux-blockquote-font-size');
      const caption = token(body, '--panux-blockquote-caption-font-size');
      expect(font, `${size} font-size`).toBe(size);
      expect(scale.indexOf(font) - scale.indexOf(caption), `${size} caption step`).toBe(1);
    }
  });

  /**
   * G10 — `blockquote.js` carries no `"use client"` directive: the parts have no
   * context, no hooks and no browser APIs of their own, so no part needs a
   * client directive. This proves only that the directive is absent from
   * `blockquote.js`. That a Server Component can import and render it is
   * pinned by verify-rsc-import-graph.test.ts (the import graph reaches only
   * `@panux-ui/core/slot` and `/warn`, which carry no hooks) and by the docs
   * `next build` (BlockquoteDemos.tsx is a server module). This is the
   * real-build half of the presentational-compound exception
   * (api-conventions.md); built with `preserveDirectivesPlugin` active
   * (see this build's `beforeAll`), so it is not vacuous.
   *
   * Mutation-tested: adding `'use client';` as the first line of Blockquote.tsx
   * made this fail (`blockquote.js` then opened with the directive).
   */
  it('blockquote.js carries no "use client" directive (no context, no hooks, no client-only API of its own) (G10)', () => {
    const js = readFileSync(join(outDir, 'blockquote.js'), 'utf-8');
    expect(js).not.toMatch(/^["']use client["']/);
  });

  /** Every `--name: value;` assignment in `body`, as a map. */
  function customPropertyAssignments(body: string): Record<string, string> {
    return Object.fromEntries(
      Array.from(body.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)).map((m) => [
        m[1],
        (m[2] ?? '').trim(),
      ]),
    );
  }

  /**
   * Every `var(--panux-blockquote-<name>, <fallback>)` read in `body`, with the
   * fallback text taken up to its balanced closing parenthesis (a fallback can
   * itself be a `var(...)`), or `null` for a read with no fallback.
   */
  function blockquoteReads(body: string): Array<{ name: string; fallback: string | null }> {
    const reads: Array<{ name: string; fallback: string | null }> = [];
    for (const match of body.matchAll(/var\((--panux-blockquote-[a-z-]+)/g)) {
      const start = (match.index ?? 0) + match[0].length;
      if (body[start] !== ',') {
        reads.push({ name: match[1] ?? '', fallback: null });
        continue;
      }
      let depth = 1;
      let end = start + 1;
      for (; end < body.length && depth > 0; end += 1) {
        if (body[end] === '(') depth += 1;
        if (body[end] === ')') depth -= 1;
      }
      reads.push({ name: match[1] ?? '', fallback: body.slice(start + 1, end - 1).trim() });
    }
    return reads;
  }

  /**
   * G11 — every Root variant step assigns exactly its approved custom
   * properties, with the approved VALUES, and nothing else; the two steps that
   * are the defaults (`variant.rule`, `size.md`) emit no rule at all. This is
   * what makes `subtle` a filled padded surface, `plain` a rule-less and
   * indent-less quotation, and each size a font-size pair, against real output.
   * `plain` pins the LITERAL `0px` (not a unitless `0`): Caption sums the rule
   * width and the indent inside `calc()`, where a unitless zero would make the
   * whole declaration invalid.
   *
   * Mutation-tested (each previously SURVIVED the suite): removing or changing
   * either `subtle` variable, `plain`'s `ZERO_LENGTH` becoming `'0'`, dropping
   * one of `plain`'s two variables or setting its width to `1px`, giving
   * `variant.rule` or `size.md` a variable, and adding a `line-height`
   * assignment to a size step.
   */
  it("Blockquote's built CSS gives every Root variant, colorScheme and size step exactly its approved custom-property assignments, and no rule for the default rule and md steps (G11)", () => {
    const css = blockquoteCss();
    const expected: Record<string, Record<string, Record<string, string> | null>> = {
      variant: {
        rule: null,
        subtle: {
          '--panux-blockquote-background': 'var(--panux-bg-subtle)',
          '--panux-blockquote-padding': 'var(--panux-space-4)',
        },
        plain: {
          '--panux-blockquote-rule-width': '0px',
          '--panux-blockquote-indent': '0px',
        },
      },
      colorScheme: {
        neutral: { '--panux-blockquote-rule-color': 'var(--panux-border-default)' },
        muted: { '--panux-blockquote-rule-color': 'var(--panux-border-subtle)' },
        accent: { '--panux-blockquote-rule-color': 'var(--panux-accent-solid)' },
        danger: { '--panux-blockquote-rule-color': 'var(--panux-danger-solid)' },
        success: { '--panux-blockquote-rule-color': 'var(--panux-success-solid)' },
        warning: { '--panux-blockquote-rule-color': 'var(--panux-warning-solid)' },
      },
      size: {
        sm: {
          '--panux-blockquote-font-size': 'var(--panux-font-size-sm)',
          '--panux-blockquote-caption-font-size': 'var(--panux-font-size-xs)',
        },
        md: null,
        lg: {
          '--panux-blockquote-font-size': 'var(--panux-font-size-lg)',
          '--panux-blockquote-caption-font-size': 'var(--panux-font-size-md)',
        },
      },
    };

    const built = blockquoteBuiltRecipe('Root').variants;
    expect(Object.keys(built).sort()).toEqual(Object.keys(expected).sort());
    for (const [axis, steps] of Object.entries(expected)) {
      expect(Object.keys(built[axis] ?? {}).sort(), `${axis} steps`).toEqual(
        Object.keys(steps).sort(),
      );
      for (const [value, assignments] of Object.entries(steps)) {
        const body = blockquoteStepRuleOrNull(css, axis, value);
        if (assignments === null) {
          expect(body, `${axis}/${value} must emit no rule`).toBeNull();
          continue;
        }
        expect(body, `${axis}/${value} must emit a rule`).not.toBeNull();
        expect(customPropertyAssignments(body ?? ''), `${axis}/${value} assignments`).toEqual(
          assignments,
        );
        // Only custom-property assignments: a step never declares a real property.
        expect(
          (body ?? '').replace(/--[a-z0-9-]+:\s*[^;]+;/g, '').trim(),
          `${axis}/${value} extras`,
        ).toBe('');
      }
    }
  });

  /**
   * G12 — a part rendered outside a `Root` must look like the default. Every
   * `var(--panux-blockquote-*, <fallback>)` read in Content and Caption carries a
   * fallback EQUAL to the value Root seeds for that variable, including the one
   * inside Caption's `calc()`. G2 only proves a fallback is present; this proves
   * it is the right one, which is what keeps `Blockquote.Content` alone (the
   * silent misuse this exception cannot detect at runtime) rendering the
   * default look instead of a subtly different one.
   *
   * Mutation-tested (each previously SURVIVED the suite): changing Content's
   * rule-width, rule-colour, colour or font-size fallback, Caption's colour,
   * font-size or indent fallback, and pointing Content's colour fallback at the
   * shared `blockquote` object's muted `color`.
   */
  it("Blockquote's Content and Caption fallbacks each equal the value Root seeds for that variable, so a part outside a Root renders the default look (G12)", () => {
    const css = blockquoteCss();
    const expectedCount = { Content: 6, Caption: 5 } as const;
    for (const part of ['Content', 'Caption'] as const) {
      const reads = blockquoteReads(blockquoteBaseRule(css, part));
      expect(reads.length, `${part} read count`).toBe(expectedCount[part]);
      for (const { name, fallback } of reads) {
        expect(fallback, `${part} fallback for ${name}`).toBe(BLOCKQUOTE_SEEDS[name]);
      }
    }
  });

  /**
   * G13 — who owns which declaration. Root owns the surface (display grid, gap,
   * background-color, padding, border-radius) and declares NO border at all
   * beyond `border-radius`; Content alone paints the rule and owns nothing of
   * the surface; Caption owns neither. `background-color` is the longhand, never
   * the `background` shorthand, which would reset a consumer's `background-image`.
   *
   * Mutation-tested (each previously SURVIVED the suite): painting the rule on
   * Root as well, and switching Root's `background-color` to `background`.
   */
  it("Blockquote's Root owns only the surface (background-color longhand, no border but radius), Content alone paints the rule, and Caption paints neither (G13)", () => {
    const css = blockquoteCss();
    const root = blockquoteBaseRule(css, 'Root');
    const content = blockquoteBaseRule(css, 'Content');
    const caption = blockquoteBaseRule(css, 'Caption');

    expect(root).toMatch(/(?<![-a-z])background-color:\s*var\(--panux-blockquote-background\)\s*;/);
    expect(root).not.toMatch(/(?<![-a-z])background\s*:/);
    expect(root).toMatch(/(?<![-a-z])padding:\s*var\(--panux-blockquote-padding\)\s*;/);
    expect(root).toMatch(/(?<![-a-z])border-radius:\s*var\(--panux-blockquote-radius\)\s*;/);
    expect(root).not.toMatch(/(?<![-a-z])border-(?!radius)/);
    expect(root).not.toMatch(/(?<![-a-z])padding-/);

    for (const [part, body] of [
      ['Content', content],
      ['Caption', caption],
    ] as const) {
      expect(body, `${part} surface`).not.toMatch(
        /(?<![-a-z])(background|background-color|border-radius|display|gap|padding)\s*:/,
      );
    }
    expect(caption, 'Caption rule').not.toMatch(/(?<![-a-z])border-/);
    expect(content, 'Content padding').toMatch(
      /(?<![-a-z])padding-inline-start:\s*var\(--panux-blockquote-indent,[^;]*\);/,
    );
  });

  /**
   * G14 — the `./blockquote` subpath's built entry exports exactly the
   * namespace and the three named parts (`Blockquote`, `BlockquoteCaption`,
   * `BlockquoteContent`, `BlockquoteRoot`), so `import { BlockquoteRoot } from
   * '@panux-ui/react/blockquote'` and the docs generator's per-part keys have
   * something to bind to. The recipes and CSS contract stay internal.
   *
   * Mutation-tested: dropping `Blockquote.Caption` from the namespace and
   * un-exporting a part from `Blockquote.tsx` both change this list.
   */
  it('blockquote.js exports the namespace and the three named parts, and nothing else (G14)', () => {
    const js = readFileSync(join(outDir, 'blockquote.js'), 'utf-8');
    const block = /\nexport \{([^}]*)\};?\s*$/.exec(
      js.replace(/\/\/# sourceMappingURL=.*$/m, '').trimEnd(),
    );
    expect(block, 'blockquote.js has a trailing export { ... } list').not.toBeNull();
    const names = (block?.[1] ?? '')
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean)
      .sort();
    expect(names).toEqual([
      'Blockquote',
      'BlockquoteCaption',
      'BlockquoteContent',
      'BlockquoteRoot',
    ]);
  });
});
