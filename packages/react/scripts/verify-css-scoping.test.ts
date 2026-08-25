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
  it("Heading's built CSS gives each `align` step the correct `text-align`, with no `display` override anywhere in the stylesheet", () => {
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
    expect(baseRuleMatches[0][1]).toMatch(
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

    const borderRadiusVarDeclarations = Array.from(
      css.matchAll(/--panux-code-border-radius\s*:/g),
    );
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
});
