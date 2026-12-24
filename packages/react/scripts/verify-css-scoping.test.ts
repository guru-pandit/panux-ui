// @vitest-environment node
//
// This test shells out to esbuild (via tsup) to produce real build output.
// esbuild's environment invariant check fails under jsdom (the package's
// default test environment, set in ../vitest.config.ts) because jsdom's
// patched globals (e.g. TextEncoder) don't satisfy esbuild's assumptions —
// this file needs the real Node environment instead.
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'tsup';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { blockquote as sharedBlockquote } from '../src/styles/typography.css';
import { assertBudgetsComplete, listMeasuredFiles } from './size-limit-checks.mjs';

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
 * `componentDirs`/`kebabCase` are duplicated (not imported) from
 * ../tsup.config.ts (the build itself uses the real config), matching the precedent already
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
const originalCwd = process.cwd();

const componentDirs = readdirSync(srcDir, { withFileTypes: true })
  .filter((dirent) => dirent.isDirectory() && dirent.name !== 'styles')
  .map((dirent) => dirent.name);

/**
 * Components that compose another real component (import it directly, not
 * through the barrel, see `Highlight.tsx`'s header comment) and so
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
  IconButton: ['Button'],
  // CloseButton imports IconButton directly; Button reaches it through IconButton.
  CloseButton: ['IconButton'],
  // Form.Submit renders Button (a client entry bundles the server entry it renders), so form.css holds
  // Button's whole rule set and no rule of its own (Form has no recipe).
  Form: ['Button'],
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
      // The package's REAL tsup.config.ts (entry map including the `index`
      // barrel, `external`, and the full plugin list: clientEntryExternalsPlugin,
      // vanilla-extract, preserveDirectivesPlugin), with only format/dts/
      // sourcemap/outDir overridden: the CJS format, `.d.ts` and sourcemaps
      // don't affect CSS or directives and are skipped for speed. Using the
      // real config (not a hand-copied plugin list) is what makes the
      // "use client" guards and the G6 completeness guard meaningful: without
      // preserveDirectivesPlugin esbuild strips every directive, so "no
      // directive" would be trivially true for every entry, and without
      // clientEntryExternalsPlugin the barrel would inline ThemeProvider.
      await build({
        config: join(packageRoot, 'tsup.config.ts'),
        format: ['esm'],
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
    process.chdir(originalCwd);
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
    // A segment is lowercase letters, or exactly h1 to h6 (Prose's heading
    // levels: --panux-prose-h1-font-size). The h-segment is exact, so it does
    // not reopen the digit-bearing hash hole described above.
    return new RegExp(`^--panux-${subpath}-(?:[a-z]+|h[1-6])(?:-(?:[a-z]+|h[1-6]))*$`);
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
  // its compiled JS output is expected to carry no "use client" directive and
  // no ./theme-provider import (it imports `Mark` directly, never the barrel,
  // see `Highlight.tsx`'s header comment for why, R2 in the approved plan).
  // Whether its whole import graph is server-loadable is pinned by
  // verify-rsc-import-graph.test.ts.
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
   * barrel (`'../index'`). Since R5 the barrel itself carries no directive (the
   * build re-exports `./theme-provider` instead of inlining it), so a barrel
   * import would no longer add `"use client"` by itself, but it would still
   * inline every other component and add a `./theme-provider` import (the
   * companion test below pins that), and the direct import keeps `Mark`'s CSS
   * owned by this entry (the COMPOSES map). This
   * build's own `beforeAll` uses the real tsup.config.ts, which includes
   * `preserveDirectivesPlugin`, specifically so this guard is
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
   *
   * Re-checked after R5 (2026-10-12): the barrel no longer inlines
   * `ThemeProvider`, so the same genuine-usage mutation (wrapping
   * `Highlight`'s JSX in `<ThemeProvider>` imported from '../ThemeProvider')
   * no longer puts a directive into `dist/highlight.js`: the "no directive"
   * test below stays green, and the companion test "highlight.js carries no
   * ./theme-provider import (a barrel import would add one; it imports Mark
   * directly)" fails instead (restore hash-verified).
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
  // Button (Buttons, B1) — real-build guards against the compiled
  // `button.css` / `button.js`. Every guard was mutation-tested when written.
  // The rules are read by their compiled shape, never by a class name (the hash differs per build).
  // =========================================================================

  const BUTTON_VARS = [
    '--panux-button-bg',
    '--panux-button-bg-hover',
    '--panux-button-border-color',
    '--panux-button-fg',
    '--panux-button-font-size',
    '--panux-button-font-weight',
    '--panux-button-gap',
    '--panux-button-height',
    '--panux-button-icon-size',
    '--panux-button-padding-inline',
    '--panux-button-radius',
  ];

  /** The compiled stylesheet with comments (the inlined source-map data URL) removed. */
  function buttonCss(): string {
    return readFileSync(join(outDir, 'button.css'), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
  }

  it("Button's built CSS declares exactly the eleven --panux-button-* custom properties, hash-free, and reads each in a real declaration (B-G1)", () => {
    const css = buttonCss();
    const declared = new Set(
      Array.from(css.matchAll(/(?:^|[\s{;])(--panux-button-[a-zA-Z0-9-]+)\s*:/gm)).map((m) => m[1]),
    );
    expect(Array.from(declared).sort()).toEqual([...BUTTON_VARS].sort());
    for (const name of BUTTON_VARS) {
      // Read as `var(--name)` somewhere other than the right-hand side of a custom property.
      const reads = css
        .split('\n')
        .filter((line) => line.includes(`var(${name})`) && !line.trim().startsWith('--'));
      expect(reads.length, name).toBeGreaterThan(0);
    }
    expect(css).toMatch(/(?<![-a-z])padding-inline:\s*var\(--panux-button-padding-inline\)/);
    expect(css).toMatch(/(?<![-a-z])block-size:\s*var\(--panux-button-height\)/);
  });

  it("Button's built CSS sizes the hit area as block-size from the height var plus min-block-size from the target-min token (B-G2)", () => {
    const css = buttonCss();
    const base = Array.from(
      css.matchAll(/\{([^}]*block-size:\s*var\(--panux-button-height\)[^}]*)\}/g),
    );
    expect(base).toHaveLength(1);
    expect(base[0]?.[1]).toMatch(/(?<![-a-z])min-block-size:\s*var\(--panux-target-min\)\s*;/);
  });

  it("Button's built CSS uses logical properties only: no physical edge, size or alignment property or value (B-G3)", () => {
    const css = buttonCss();
    const properties = Array.from(css.matchAll(/(?:^|[\s{;])([a-z-]+)\s*:/gm)).map(
      (m) => m[1] ?? '',
    );
    const physical = properties.filter(
      (name) =>
        !name.startsWith('--') &&
        (/(?:^|-)(?:left|right|top|bottom)(?:-|$)/.test(name) ||
          /^(?:min-|max-)?(?:width|height)$/.test(name) ||
          /^(?:margin|padding)-(?:left|right|top|bottom)$/.test(name)),
    );
    expect(physical).toEqual([]);
    expect(css).not.toMatch(/:\s*(left|right)\s*;/);
  });

  it("Button's built CSS stops the pending ring under reduced motion with animation: none, and its animation period is a literal, not a duration token (B-G4)", () => {
    const css = buttonCss();
    const ring = css.match(/\.([\w-]+)\s*\{[^}]*animation:\s*([^;]+);/);
    expect(ring?.[2]).toMatch(/^[\w-]+\s+0\.8s\s+linear\s+infinite$/);
    expect(ring?.[2]).not.toContain('var(');
    const reduced = css.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{([\s\S]*?)\n\}/);
    expect(reduced?.[1]).toBeDefined();
    expect(reduced?.[1]).toContain(`.${ring?.[1]} {`);
    expect(reduced?.[1]).toMatch(/animation:\s*none\s*;/);
    expect(css).not.toMatch(/transition/);
  });

  it("Button's built CSS has a forced-colors block that keeps a visible border and maps disabled to GrayText (B-G5)", () => {
    const css = buttonCss();
    const block = css.match(FORCED_COLORS_BLOCK)?.[1] ?? '';
    expect(block).toMatch(/border-color:\s*ButtonText\s*;/);
    expect(block).toMatch(/(?<![-a-z])color:\s*GrayText\s*;/);
    expect(block).toMatch(/border-color:\s*GrayText\s*;/);
    expect(block).toMatch(/outline:[^;]*Highlight/);
    // The transparent hairline border exists on every variant outside forced colors too.
    expect(css).toMatch(/border-style:\s*solid\s*;/);
    expect(css).toMatch(/border-width:\s*var\(--panux-borderwidth-hairline\)\s*;/);
  });

  it("Button's built CSS carries the shared focus ring and never removes an outline (B-G6)", () => {
    const css = buttonCss();
    expect(css).toMatch(
      /:focus-visible\s*\{[^}]*outline:\s*var\(--panux-focusring-width\)\s+solid\s+var\(--panux-focusring\)/,
    );
    expect(css).not.toMatch(/outline:\s*(none|0)\b/);
    expect(css).not.toMatch(/:focus\s*\{/);
  });

  it("Button's built CSS fades the label layer with opacity: 0 per non-idle state and never hides it with visibility, so the accessible name is stable (B-G7)", () => {
    const css = buttonCss();
    for (const state of ['pending', 'success', 'error']) {
      const rules = Array.from(
        css.matchAll(
          new RegExp(`\\[data-state=${state}\\] > \\* > \\.[\\w-]+\\s*\\{([^}]*)\\}`, 'g'),
        ),
      ).map((m) => m[1]?.trim());
      // Exactly two rules per state: the label's `opacity: 0` and its status layer's `visibility: visible`.
      expect(rules.sort(), state).toEqual(['opacity: 0;', 'visibility: visible;']);
    }
    // No state-selected rule may carry visibility: hidden (that would drop the label from the accessibility tree).
    for (const match of css.matchAll(/(\[data-state[^{]*)\{([^}]*)\}/g)) {
      expect(match[2], match[1]).not.toMatch(/visibility:\s*hidden/);
    }
    // Inactive status layers keep their width: three layers are hidden at rest, none is display: none.
    expect(css.match(/visibility:\s*hidden\s*;/g)).toHaveLength(3);
    expect(css).not.toMatch(/display:\s*none/);
  });

  it("Button's built CSS reads only semantic tokens, never solidHover, and has no soft or muted-scheme names (B-G8)", () => {
    const css = buttonCss();
    expect(css).not.toMatch(/solidhover/i);
    expect(css).not.toMatch(/soft|muted-?scheme/i);
    // Every colour comes from a --panux-* token or a keyword; no hex literal.
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\b(?:rgb|hsl)a?\(/);
  });

  it("Button's built CSS gives solid an inset hover ring on the same fill and a disabled button the neutral surface with no hover change, except outline and ghost, which stay transparent (B-G9)", () => {
    const css = buttonCss();
    expect(css).toMatch(
      /:hover:not\(\[data-disabled\]\)\s*\{\s*box-shadow:\s*inset 0 0 0 var\(--panux-borderwidth-hairline\) var\(--panux-button-fg\);\s*\}/,
    );
    // The base disabled rule reassigns the vars (neutral fill, muted text), so base :hover reads the same fill.
    // Outline and ghost override the fill back to transparent (B-G12).
    const disabled = css.match(/\.[\w-]+\[data-disabled\]\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(disabled).toContain('--panux-button-bg: var(--panux-neutral-bg)');
    expect(disabled).toContain('--panux-button-bg-hover: var(--panux-neutral-bg)');
    expect(disabled).toContain('--panux-button-fg: var(--panux-fg-muted)');
    expect(disabled).toContain('cursor: not-allowed');
  });

  // The class names come from the built `button.js` (the same output as the
  // CSS), so no lookup depends on vitest and tsup hashing identically.
  type ButtonBuilt = {
    variants: Record<string, Record<string, string>>;
    compounds: { when: Record<string, string>; className: string }[];
  };

  function buttonBuilt(): ButtonBuilt {
    const js = readFileSync(join(outDir, 'button.js'), 'utf-8');
    const head = new RegExp(
      String.raw`var buttonRecipe\d*\s*=\s*\w+\(\{\s*defaultClassName:\s*"[^"]+",\s*variantClassNames:\s*(\{[\s\S]*?\}\s*\}),\s*defaultVariants:\s*\{[^}]*\},\s*compoundVariants:\s*(\[[\s\S]*?\]\s*\])\s*\}\)`,
    ).exec(js);
    if (!head) throw new Error('button.js has no buttonRecipe createRuntimeFn call');
    const quote = (source: string) => source.replace(/([{,]\s*)([A-Za-z]+):/g, '$1"$2":');
    const variants = JSON.parse(quote(head[1] ?? '{}')) as ButtonBuilt['variants'];
    const compounds = (
      JSON.parse(quote(head[2] ?? '[]')) as [Record<string, string>, string][]
    ).map(([when, className]) => ({ when, className }));
    return { variants, compounds };
  }

  /** Custom properties DECLARED by the one rule `.className { ... }` (a map, so a swapped value shows). */
  function buttonRuleVars(css: string, className: string): Record<string, string> {
    const body = new RegExp(String.raw`^\.${className}\s*\{([^}]*)\}`, 'm').exec(css)?.[1];
    if (body === undefined) throw new Error(`no .${className} rule in button.css`);
    return Object.fromEntries(
      Array.from(body.matchAll(/(?:^|[\s{;])(--[a-zA-Z0-9-]+):\s*([^;]+);/gm)).map((m) => [
        m[1],
        m[2]?.trim(),
      ]),
    );
  }

  /** The root rule's class: the only rule that sizes the box with `block-size: var(--panux-button-height)`. */
  function buttonRootClass(css: string): string {
    const match = /\.([\w-]+)\s*\{[^}]*(?<![-a-z])block-size:\s*var\(--panux-button-height\)/.exec(
      css,
    );
    if (!match?.[1]) throw new Error('no root rule in button.css');
    return match[1];
  }

  /**
   * B-G11 — the variant x colorScheme matrix, against the compiled compound
   * rules: each of the 20 compound classes declares exactly the four colour vars
   * the design gives it (fill, hover fill, text, border), so a swapped token (the
   * neutral outline border, a ghost fill, a subtle text colour) fails by name.
   * The token pairings themselves are gated in colors.buttons.test.ts; this
   * proves the stylesheet uses them.
   */
  it("Button's built CSS maps every variant x colorScheme compound rule to its exact fill, hover fill, text and border tokens (B-G11)", () => {
    const css = buttonCss();
    const { compounds } = buttonBuilt();
    expect(compounds).toHaveLength(20);
    const scheme = {
      accent: {
        solid: 'accent-solid',
        bg: 'accent-bg',
        hover: 'accent-bghover',
        text: 'accent-text',
        on: 'fg-onaccent',
        border: 'accent-solid',
      },
      neutral: {
        solid: 'neutral-solid',
        bg: 'neutral-bg',
        hover: 'neutral-bghover',
        text: 'fg-default',
        on: 'fg-onneutral',
        border: 'fg-muted',
      },
      danger: {
        solid: 'danger-solid',
        bg: 'danger-bg',
        hover: 'danger-bghover',
        text: 'danger-text',
        on: 'fg-ondanger',
        border: 'danger-solid',
      },
      success: {
        solid: 'success-solid',
        bg: 'success-bg',
        hover: 'success-bghover',
        text: 'success-text',
        on: 'fg-onsuccess',
        border: 'success-solid',
      },
      warning: {
        solid: 'warning-solid',
        bg: 'warning-bg',
        hover: 'warning-bghover',
        text: 'warning-text',
        on: 'fg-onwarning',
        border: 'warning-solid',
      },
    } as const;
    const v = (token: string) => (token === 'transparent' ? token : `var(--panux-${token})`);
    for (const { when, className } of compounds) {
      const s = scheme[when.colorScheme as keyof typeof scheme];
      const expected = {
        solid: { bg: s.solid, hover: s.solid, fg: s.on, border: 'transparent' },
        subtle: { bg: s.bg, hover: s.hover, fg: 'fg-default', border: 'transparent' },
        outline: { bg: 'transparent', hover: s.bg, fg: s.text, border: s.border },
        ghost: { bg: 'transparent', hover: s.bg, fg: s.text, border: 'transparent' },
      }[when.variant as 'solid' | 'subtle' | 'outline' | 'ghost'];
      expect(buttonRuleVars(css, className), `${when.variant} x ${when.colorScheme}`).toEqual({
        '--panux-button-bg': v(expected.bg),
        '--panux-button-bg-hover': v(expected.hover),
        '--panux-button-fg': v(expected.fg),
        '--panux-button-border-color': v(expected.border),
      });
    }
  });

  /**
   * B-G12 — the size and radius steps and the variant-step rules, against the
   * compiled CSS: each size step sets exactly its five vars, each radius step
   * its one, the solid step alone carries the inset hover ring, and the outline
   * and ghost steps alone keep a disabled button transparent (outline also gives
   * it the default border). subtle emits no rule of its own (its colours come
   * from the compounds), and neither does any step other than those named.
   */
  it("Button's built CSS gives each size and radius step exactly its vars, and only solid the hover ring and only outline and ghost the transparent disabled fill (B-G12)", () => {
    const css = buttonCss();
    const { variants } = buttonBuilt();
    const sizes = {
      sm: ['sm', 'space-3', 'space-2', 'sm', 'md'],
      md: ['md', 'space-4', 'space-2', 'md', 'lg'],
      lg: ['lg', 'space-6', 'space-3', 'lg', 'xl'],
    } as const;
    for (const [step, [h, pad, gap, font, icon]] of Object.entries(sizes)) {
      expect(buttonRuleVars(css, variants.size?.[step] ?? ''), `size ${step}`).toEqual({
        '--panux-button-height': `var(--panux-control-height-${h})`,
        '--panux-button-padding-inline': `var(--panux-${pad})`,
        '--panux-button-gap': `var(--panux-${gap})`,
        '--panux-button-font-size': `var(--panux-font-size-${font})`,
        '--panux-button-icon-size': `var(--panux-font-size-${icon})`,
      });
    }
    for (const step of ['none', 'sm', 'md', 'lg', 'full']) {
      expect(buttonRuleVars(css, variants.radius?.[step] ?? ''), `radius ${step}`).toEqual({
        '--panux-button-radius': `var(--panux-radius-${step})`,
      });
    }
    const rule = (selector: string) =>
      Array.from(css.matchAll(new RegExp(String.raw`^\.([\w-]+)${selector}\s*\{([^}]*)\}`, 'gm')));
    const ring = rule(String.raw`:hover:not\(\[data-disabled\]\)`);
    expect(ring.map((m) => m[1])).toEqual([variants.variant?.solid]);
    const disabledOf = (step: string) =>
      rule(String.raw`\[data-disabled\]`).filter((m) => m[1] === variants.variant?.[step]);
    const flat = (m: RegExpMatchArray | undefined) => m?.[2]?.replace(/\s+/g, ' ').trim();
    expect(disabledOf('outline')).toHaveLength(1);
    expect(flat(disabledOf('outline')[0])).toBe(
      '--panux-button-bg: transparent; --panux-button-bg-hover: transparent; --panux-button-border-color: var(--panux-border-default);',
    );
    expect(disabledOf('ghost')).toHaveLength(1);
    expect(flat(disabledOf('ghost')[0])).toBe(
      '--panux-button-bg: transparent; --panux-button-bg-hover: transparent;',
    );
    // Solid keeps the neutral surface: no variant-level disabled rule.
    expect(disabledOf('solid')).toHaveLength(0);
    expect(css, 'subtle').not.toContain(variants.variant?.subtle ?? 'x');
  });

  /**
   * B-G13 — the forced-colors block, rule by rule on the root class: the border
   * is a system colour, hover (when enabled) highlights it, and a disabled
   * button maps both text and border to GrayText. (B-G5 only proves each value
   * appears somewhere in the block.)
   */
  it("Button's built CSS puts each forced-colors value on the right root selector (B-G13)", () => {
    const css = buttonCss();
    const root = buttonRootClass(css);
    const block = css.match(FORCED_COLORS_BLOCK)?.[1] ?? '';
    const body = (suffix: string) =>
      new RegExp(String.raw`\.${root}${suffix}\s*\{([^}]*)\}`).exec(block)?.[1]?.trim();
    expect(body('')).toBe('border-color: ButtonText;');
    expect(body(String.raw`:hover:not\(\[data-disabled\]\)`)).toBe('border-color: Highlight;');
    expect(body(String.raw`\[data-disabled\]`)?.replace(/\s+/g, ' ')).toBe(
      'color: GrayText; border-color: GrayText;',
    );
    // Only the root and its focus ring are touched in forced colors.
    expect(Array.from(block.matchAll(/^\s*\.[\w-]+[^{]*\{/gm))).toHaveLength(4);
  });

  /**
   * B-G14 — the root rule's behavioural declarations and the two rules that hang
   * off it: the pending cursor, the icon rule (sized from the icon var and never
   * shrunk by the flex row), and the declarations a button needs to behave like
   * one (no text selection on a double click, no wrapping label, a pointer).
   */
  it("Button's built CSS keeps the root's behavioural declarations, the pending cursor and the icon rule (B-G14)", () => {
    const css = buttonCss();
    const root = buttonRootClass(css);
    const rootBody = new RegExp(String.raw`^\.${root}\s*\{([^}]*)\}`, 'm').exec(css)?.[1] ?? '';
    for (const declaration of [
      'display: inline-flex;',
      'user-select: none;',
      'white-space: nowrap;',
      'cursor: pointer;',
      'appearance: none;',
      'box-sizing: border-box;',
    ]) {
      expect(rootBody, declaration).toContain(declaration);
    }
    const pending = new RegExp(
      String.raw`^\.${root}\[data-state=pending\]\s*\{([^}]*)\}`,
      'm',
    ).exec(css)?.[1];
    expect(pending?.trim()).toBe('cursor: progress;');
    const icon = new RegExp(String.raw`^\.${root} :where\(svg\)\s*\{([^}]*)\}`, 'm').exec(css)?.[1];
    expect(icon?.replace(/\s+/g, ' ').trim()).toBe(
      'inline-size: var(--panux-button-icon-size); block-size: var(--panux-button-icon-size); flex-shrink: 0;',
    );
  });

  // The controls besides Button that draw their own dashed disabled edge in the contrast theme. A
  // new text control with one is added here; the barrel count in B-G15 follows the list, and each
  // entry's own stylesheet must carry exactly one. The toggles (F2) each draw one on their Control
  // from the shared fragment, so they join the list as soon as their directory exists.
  const DASHED_TEXT_CONTROLS: string[] = [
    'input',
    'textarea',
    'native-select',
    'number-input',
    'slider',
    ...['Checkbox', 'Radio', 'Switch']
      .filter((dir) => componentDirs.includes(dir))
      .map((dir) => kebabCase(dir)),
    // F4: the Select trigger is a text-control box, so it draws the contrast-theme dashed disabled edge as
    // the other bordered controls do (required as soon as src/Select exists). The Segmented Control joins
    // only when its recipe source draws a dashed edge itself: its disabled cue is the look decided at CP-S,
    // so a dashed edge is not demanded, but when there is one it must be the single contrast-scoped rule.
    ...(componentDirs.includes('Select') ? ['select'] : []),
    ...(existsSync(join(srcDir, 'SegmentedControl', 'SegmentedControl.css.ts')) &&
    /dashed/.test(
      readFileSync(join(srcDir, 'SegmentedControl', 'SegmentedControl.css.ts'), 'utf-8'),
    )
      ? ['segmented-control']
      : []),
  ];

  it("Button's built CSS gives a disabled button a dashed visible edge in fg.default in the contrast theme only, present in button.css, icon-button.css, close-button.css and index.css (B-G15)", () => {
    for (const control of DASHED_TEXT_CONTROLS) {
      const own = readFileSync(join(outDir, `${control}.css`), 'utf-8').replace(
        /\/\*[\s\S]*?\*\//g,
        '',
      );
      expect(own.match(/border-style:\s*dashed/g) ?? [], `${control}.css`).toHaveLength(1);
    }
    for (const name of ['button', 'icon-button', 'close-button', 'index']) {
      const css = readFileSync(join(outDir, `${name}.css`), 'utf-8').replace(
        /\/\*[\s\S]*?\*\//g,
        '',
      );
      const root = buttonRootClass(css);
      // The mode scoping is an ancestor `data-theme=contrast` at zero specificity
      // (`:where`), the doubled root class beats every variant's disabled vars.
      const rule = new RegExp(
        String.raw`^:where\(\[data-theme=contrast\]\) \.${root}\.${root}\[data-disabled\]\s*\{([^}]*)\}`,
        'm',
      ).exec(css)?.[1];
      expect(rule, `${name}.css has the contrast-scoped disabled rule`).toBeDefined();
      expect(rule).toMatch(/border-style:\s*dashed\s*;/);
      expect(rule).toMatch(/--panux-button-border-color:\s*var\(--panux-fg-default\)\s*;/);
      // Contrast is the only mode the dashed edge is scoped to: no other
      // data-theme selector, and no unscoped dashed border, anywhere in the sheet.
      const themed = css.match(/\[data-theme[^\]]*\]/g) ?? [];
      // The barrel also carries NativeSelect's local `color-scheme: dark` rule (F3-6, the native picker
      // under the dark theme), the one other data-theme selector in the package; it sets no border.
      expect(new Set(themed), `${name}.css`).toEqual(
        new Set(
          name === 'index'
            ? ['[data-theme=contrast]', '[data-theme=dark]']
            : ['[data-theme=contrast]'],
        ),
      );
      // The barrel also carries every other text control's own contrast-scoped dashed disabled
      // edge (Input I-G7, Textarea T-G7), so the stylesheet that bundles every component has
      // Button's plus one per control in DASHED_TEXT_CONTROLS, each inside a contrast-scoped rule.
      const dashed = css.match(/border-style:\s*dashed/g) ?? [];
      expect(dashed, `${name}.css`).toHaveLength(
        name === 'index' ? 1 + DASHED_TEXT_CONTROLS.length : 1,
      );
      const scopedDashed =
        css.match(/^:where\(\[data-theme=contrast\]\)[^{]*\{[^}]*border-style:\s*dashed/gm) ?? [];
      expect(scopedDashed, `${name}.css dashed rules are all contrast-scoped`).toHaveLength(
        dashed.length,
      );
    }
  });

  // A recipe called without a debug id names its compound-variant classes
  // `undefined_...`. Class names are not API, but that string is a bug marker.
  it("no class name in any built dist/*.css contains the substring 'undefined' (a recipe without a debug id)", () => {
    const files = readdirSync(outDir).filter((name) => name.endsWith('.css'));
    expect(files.length).toBeGreaterThan(10);
    for (const name of files) {
      const css = readFileSync(join(outDir, name), 'utf-8');
      expect(css, name).not.toMatch(/\.[\w-]*undefined/);
    }
  });

  it('button.js carries no "use client" directive and imports the lifecycle primitive from @panux-ui/core/action-button, never inlining it (B-G10)', () => {
    const js = readFileSync(join(outDir, 'button.js'), 'utf-8');
    expect(js).not.toMatch(/^["']use client["']/);
    expect(js).toMatch(/from "@panux-ui\/core\/action-button"/);
    expect(js).not.toContain('useAction');
    expect(js).not.toContain('useControllableState');
  });

  // =========================================================================
  // Input (Forms, F1) — real-build guards against the compiled `input.css` /
  // `input.js` / `index.css`. Input is the shared text-control fragment
  // (src/styles/control.ts) driven by its own --panux-input-* contract. Each
  // was mutation-tested when written (see PROGRESS, "F1 Step 6 evidence").
  // =========================================================================

  const INPUT_VARS = [
    '--panux-input-accent',
    '--panux-input-bg',
    '--panux-input-border-color',
    '--panux-input-fg',
    '--panux-input-font-size',
    '--panux-input-height',
    '--panux-input-padding-inline',
    '--panux-input-placeholder',
    '--panux-input-radius',
  ];

  /** Every declared property that is a physical edge, size or margin/padding side (never a custom property). */
  function physicalProperties(css: string): string[] {
    const properties = Array.from(css.matchAll(/(?:^|[\s{;])([a-z-]+)\s*:/gm)).map(
      (m) => m[1] ?? '',
    );
    return properties.filter(
      (name) =>
        !name.startsWith('--') &&
        (/(?:^|-)(?:left|right|top|bottom)(?:-|$)/.test(name) ||
          /^(?:min-|max-)?(?:width|height)$/.test(name) ||
          /^(?:margin|padding)-(?:left|right|top|bottom)$/.test(name)),
    );
  }

  // One table for the text controls that share the control fragment: each row is a stylesheet
  // and the function that finds its root rule. The same title the two per-control tests had
  // (I-G2, T-G2), now one test body, so the two cannot drift.
  const TEXT_CONTROL_STATE_ROWS = [
    ['Input', 'input.css', 'I-G2'],
    ['Textarea', 'textarea.css', 'T-G2'],
  ] as const;

  it.each(TEXT_CONTROL_STATE_ROWS)(
    "%s's built CSS never styles the browser's own validity (:invalid, :user-invalid, :-moz-ui-invalid) and expresses every state through a data attribute, in %s and index.css (%s)",
    (name, file) => {
      const read = (f: string): string =>
        readFileSync(join(outDir, f), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
      for (const f of [file, 'index.css']) {
        expect(read(f), f).not.toMatch(/:(user-invalid|-moz-ui-invalid|invalid)\b/);
      }
      const css = read(file);
      for (const state of ['invalid', 'disabled', 'readonly', 'validating']) {
        expect(css, `${name} [data-${state}]`).toMatch(
          new RegExp(String.raw`\.[\w-]+\[data-${state}\]\s*\{`),
        );
      }
      // box-shadow: none neutralises Firefox's native invalid glow without a pseudo-class.
      const root = name === 'Input' ? inputRoot(css) : textareaRoot(css);
      expect(root.body).toMatch(/(?<![-a-z])box-shadow:\s*none\s*;/);
    },
  );

  /**
   * F2-3 (toggles, built F2-4..6). The Checkbox, Radio and Switch recipes consume one shared fragment
   * (`src/styles/toggle.ts`) through THREE separate contracts, so no class name and no custom property
   * may be shared between them, and none of the three may compose another's recipe. The generic
   * guards above already scope every component directory by name; this row names the toggles, runs
   * once any of them exists, and is vacuous (and says so) until then. The per-rule toggle CSS checks
   * (hit area, state attributes, forced colors, reduced motion, density) are in verify-css-forms.test.ts.
   */
  const TOGGLE_DIRS = ['Checkbox', 'Radio', 'Switch'].filter((dir) => componentDirs.includes(dir));

  it.skipIf(TOGGLE_DIRS.length === 0)(
    'the toggle recipes emit their own non-empty CSS, share no class name or custom property with each other, and compose nothing (F2)',
    () => {
      const classOwners = new Map<string, Set<string>>();
      const varOwners = new Map<string, Set<string>>();
      for (const dir of TOGGLE_DIRS) {
        expect(COMPOSES[dir], `${dir} must not compose another component's recipe`).toBeUndefined();
        const css = readFileSync(join(outDir, `${kebabCase(dir)}.css`), 'utf-8').replace(
          /\/\*[\s\S]*?\*\//g,
          '',
        );
        expect(css.length, `${dir} emits CSS`).toBeGreaterThan(500);
        for (const match of css.matchAll(/\.([a-zA-Z_-][a-zA-Z0-9_-]*)[\s{,:[]/g)) {
          if (match[1])
            classOwners.set(match[1], (classOwners.get(match[1]) ?? new Set()).add(dir));
        }
        for (const match of css.matchAll(/(?:^|[\s{;])(--panux-[a-zA-Z0-9-]+)\s*:/gm)) {
          if (match[1]) varOwners.set(match[1], (varOwners.get(match[1]) ?? new Set()).add(dir));
        }
      }
      const shared = [...classOwners, ...varOwners]
        .filter(([, owners]) => owners.size > 1)
        .map(([name, owners]) => `${name}: ${[...owners].join(', ')}`);
      expect(shared).toEqual([]);
    },
  );

  /**
   * F4-4 (Segmented Control, built F4-5; Select, built F4-6). The two recipes each own a class prefix and a
   * variable namespace, add no selector that is not anchored on their own class (a global leak), compose
   * nothing, share no class or custom property with each other, and reach the barrel `index.css` whole. The
   * rows run once the directory exists (PENDING marker until then); `f4ScopingProblems` is a pure function
   * over built text, proven on synthetic good and bad stylesheets right below, so the guard is red-capable
   * today. The per-rule CSS checks (logical properties, forced colors, hit area, motion, z-index) are in
   * verify-css-forms.test.ts.
   */
  const F4_SCOPED = ['SegmentedControl', 'Select'];
  const F4_DIRS = F4_SCOPED.filter((dir) => componentDirs.includes(dir));
  /** Classes a F4 stylesheet may name without owning them: the theme root the contrast and dark scoping hangs on. */
  const F4_FOREIGN_CLASSES = new Set(['panux-ui-theme']);

  function f4ScopingProblems(rawCss: string, kebab: string): string[] {
    const css = rawCss.replace(/\/\*[\s\S]*?\*\//g, '');
    const problems: string[] = [];
    if (css.length <= 500)
      problems.push(`${kebab}: emits almost no CSS (${css.length} characters)`);
    const prefix = `panux-${kebab}-`;
    const rules = Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g), (m) => ({
      selectors: (m[1] ?? '').split(',').map((part) => part.trim()),
      body: m[2] ?? '',
    })).filter((rule) => !rule.selectors[0]?.startsWith('@'));
    const foreign = new Set<string>();
    const leaks = new Set<string>();
    for (const rule of rules) {
      for (const selector of rule.selectors) {
        if (/^(?:from|to|\d+(?:\.\d+)?%)$/.test(selector)) continue;
        const classes = Array.from(
          selector.matchAll(/(?<![\w-])\.([A-Za-z_][\w-]*)/g),
          (m) => m[1] ?? '',
        );
        for (const name of classes) {
          if (!name.startsWith(prefix) && !F4_FOREIGN_CLASSES.has(name)) foreign.add(`.${name}`);
        }
        if (!classes.some((name) => name.startsWith(prefix))) leaks.add(selector);
      }
    }
    if (foreign.size > 0)
      problems.push(`${kebab}: classes outside ${prefix}: ${[...foreign].join(', ')}`);
    if (leaks.size > 0)
      problems.push(
        `${kebab}: selectors not anchored on a ${prefix} class (a global leak): ${[...leaks].join(' | ')}`,
      );
    const declared = new Set(
      Array.from(css.matchAll(/(?:^|[\s{;])(--[a-zA-Z0-9-]+)\s*:/gm), (m) => m[1] ?? ''),
    );
    const outside = [...declared].filter((name) => !name.startsWith(`--panux-${kebab}-`));
    if (outside.length > 0)
      problems.push(`${kebab}: custom properties outside --panux-${kebab}-: ${outside.join(', ')}`);
    if (/@(?:import|font-face|property|layer)\b/.test(css))
      problems.push(`${kebab}: a global at-rule (@import, @font-face, @property or @layer)`);
    return problems;
  }

  const F4_GOOD = `.panux-select-trigger-a1 { color: red; padding: 0; margin: 0; border: 0; display: flex; background: none; font-size: 1rem; line-height: 1; }
.panux-select-trigger-a1[data-open] { --panux-select-bg: blue; }
:where([data-theme=contrast]) .panux-select-trigger-a1.panux-select-trigger-a1[data-disabled] { border-style: dashed; }
:where(.panux-ui-theme) .panux-select-item-a1 { color: red; }
@media (forced-colors: active) { .panux-select-trigger-a1 { color: ButtonText; } }
@keyframes panux-select-spin { from { opacity: 0; } to { opacity: 1; } }
${'.panux-select-pad-a1 { padding: 1px; }\n'.repeat(10)}`;

  it('the F4 scoping check is green on a well-scoped stylesheet and red on each kind of leak', () => {
    expect(f4ScopingProblems(F4_GOOD, 'select')).toEqual([]);
    const bad = (extra: string) => f4ScopingProblems(`${F4_GOOD}\n${extra}`, 'select');
    expect(bad('.button { color: red; }').join(' ')).toContain('classes outside panux-select-');
    expect(bad('.panux-segmented-control-root-a1 { color: red; }').join(' ')).toContain(
      'classes outside panux-select-',
    );
    expect(bad('body { margin: 0; }').join(' ')).toContain('a global leak');
    expect(bad(':root { color: red; }').join(' ')).toContain('a global leak');
    expect(bad('* { box-sizing: border-box; }').join(' ')).toContain('a global leak');
    expect(bad('[data-theme=dark] svg { color: red; }').join(' ')).toContain('a global leak');
    expect(bad('.panux-select-x-a1 { --panux-button-bg: red; }').join(' ')).toContain(
      'custom properties outside --panux-select-',
    );
    expect(bad('.panux-select-x-a1 { --my-var: red; }').join(' ')).toContain(
      'custom properties outside --panux-select-',
    );
    expect(bad('@font-face { font-family: x; }').join(' ')).toContain('a global at-rule');
    expect(bad('@layer base { .panux-select-x-a1 { color: red; } }').join(' ')).toContain(
      'a global at-rule',
    );
    expect(f4ScopingProblems('.panux-select-a-a1 { color: red; }', 'select').join(' ')).toContain(
      'emits almost no CSS',
    );
    expect(f4ScopingProblems(F4_GOOD, 'segmented-control').join(' ')).toContain(
      'classes outside panux-segmented-control-',
    );
  });

  for (const dir of F4_SCOPED) {
    it.skipIf(!F4_DIRS.includes(dir))(
      `${dir}: the built ${kebabCase(dir)}.css is scoped to its own prefix and namespace, composes nothing, and every class reaches index.css (F4, PENDING until src/${dir} exists)`,
      () => {
        expect(COMPOSES[dir], `${dir} must not compose another component's recipe`).toBeUndefined();
        const kebab = kebabCase(dir);
        const own = readFileSync(join(outDir, `${kebab}.css`), 'utf-8');
        expect(f4ScopingProblems(own, kebab), `${kebab}.css`).toEqual([]);
        const barrel = readFileSync(join(outDir, 'index.css'), 'utf-8');
        const ownClasses = new Set(
          Array.from(own.matchAll(/\.(panux-[a-zA-Z0-9-]+)/g), (m) => m[1] ?? ''),
        );
        expect(ownClasses.size, `${kebab}.css names classes`).toBeGreaterThan(3);
        for (const name of ownClasses)
          expect(barrel, `index.css carries .${name}`).toContain(`.${name}`);
      },
    );
  }

  it.skipIf(F4_DIRS.length < 2)(
    'SegmentedControl and Select share no class name and no custom property (F4, PENDING until both exist)',
    () => {
      const read = (dir: string) =>
        readFileSync(join(outDir, `${kebabCase(dir)}.css`), 'utf-8').replace(
          /\/\*[\s\S]*?\*\//g,
          '',
        );
      const names = (css: string, pattern: RegExp) =>
        new Set(Array.from(css.matchAll(pattern), (m) => m[1] ?? ''));
      const [a, b] = ['SegmentedControl', 'Select'].map(read) as [string, string];
      for (const pattern of [
        /\.(panux-[a-zA-Z0-9-]+)/g,
        /(?:^|[\s{;])(--panux-[a-zA-Z0-9-]+)\s*:/gm,
      ]) {
        const left = names(a, pattern);
        const shared = [...names(b, pattern)].filter((name) => left.has(name));
        expect(shared).toEqual([]);
      }
    },
  );

  /** The compiled stylesheet with comments (the inlined source-map data URL) removed. */
  function inputCss(file = 'input.css'): string {
    return readFileSync(join(outDir, file), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
  }

  /** The root rule: the only one that sizes the box with `block-size: max(var(--panux-input-height), ...)`. */
  function inputRoot(css: string): { className: string; body: string } {
    const match =
      /\.([\w-]+)\s*\{([^}]*(?<![-a-z])block-size:\s*max\(var\(--panux-input-height\)[^}]*)\}/.exec(
        css,
      );
    if (!match?.[1] || match[2] === undefined) throw new Error('no root rule in input.css');
    return { className: match[1], body: match[2] };
  }

  it("Input's built CSS declares exactly the nine --panux-input-* custom properties, hash-free, and reads each in a real declaration (I-G1)", () => {
    const css = inputCss();
    const declared = new Set(
      Array.from(css.matchAll(/(?:^|[\s{;])(--panux-input-[a-zA-Z0-9-]+)\s*:/gm)).map((m) => m[1]),
    );
    expect(Array.from(declared).sort()).toEqual([...INPUT_VARS].sort());
    for (const name of INPUT_VARS) {
      const reads = css
        .split('\n')
        .filter((line) => line.includes(`var(${name})`) && !line.trim().startsWith('--'));
      expect(reads.length, name).toBeGreaterThan(0);
    }
    const { body } = inputRoot(css);
    // The edge defaults to the control border token, never the decorative border.default.
    expect(body).toContain('--panux-input-border-color: var(--panux-border-control);');
    expect(body).not.toContain('--panux-input-border-color: var(--panux-border-default)');
    expect(body).toMatch(/(?<![-a-z])border-color:\s*var\(--panux-input-border-color\)/);
    expect(body).toMatch(/(?<![-a-z])min-block-size:\s*var\(--panux-target-min\)\s*;/);
  });

  it("Input's built CSS uses logical properties only: no physical edge, size or alignment property or value (I-G3)", () => {
    const css = inputCss();
    expect(physicalProperties(css)).toEqual([]);
    expect(css).not.toMatch(/:\s*(left|right)\s*;/);
  });

  it("Input's built CSS emits the base rule before the variant, size and radius steps, in that axis order, so each step's variable assignment wins at equal specificity (I-G4)", () => {
    const css = inputCss();
    const { className } = inputRoot(css);
    const at = (needle: RegExp): number => {
      const index = css.search(needle);
      if (index < 0) throw new Error(`no rule matching ${needle} in input.css`);
      return index;
    };
    const order = [
      at(new RegExp(String.raw`\.${className}\s*\{`)),
      at(/\.panux-input-variant-outline-[\w-]+\s*\{/),
      at(/\.panux-input-variant-subtle-[\w-]+\s*\{/),
      at(/\.panux-input-size-sm-[\w-]+\s*\{/),
      at(/\.panux-input-size-md-[\w-]+\s*\{/),
      at(/\.panux-input-size-lg-[\w-]+\s*\{/),
      at(/\.panux-input-radius-none-[\w-]+\s*\{/),
      at(/\.panux-input-radius-full-[\w-]+\s*\{/),
    ];
    expect(order).toEqual([...order].sort((a, b) => a - b));
    // The steps are single-class rules (the same 0,1,0 as the base): only the order decides.
    expect(css).toMatch(/\.panux-input-size-lg-[\w-]+\s*\{[^}]*--panux-input-height:/);
    expect(css).toMatch(
      /\.panux-input-variant-subtle-[\w-]+\s*\{[^}]*--panux-input-bg:\s*var\(--panux-bg-subtle\)/,
    );
    expect(css).toMatch(
      /\.panux-input-radius-full-[\w-]+\s*\{[^}]*--panux-input-radius:\s*var\(--panux-radius-full\)/,
    );
  });

  it("Input's built CSS carries the shared focus ring, never removes an outline, and maps the edge, hover, invalid and disabled to system colors under forced colors (I-G5)", () => {
    const css = inputCss();
    expect(css).toMatch(
      /:focus-visible\s*\{[^}]*outline:\s*var\(--panux-focusring-width\) solid var\(--panux-focusring\)/,
    );
    expect(css).not.toMatch(/outline:\s*(none|0)\b/);
    const forced = css.slice(css.indexOf('@media (forced-colors: active)'));
    expect(forced).toMatch(/border-color:\s*FieldText/);
    expect(forced).toMatch(/:focus-visible\s*\{[^}]*Highlight/);
    expect(forced).toMatch(/\[data-invalid\]\s*\{[^}]*border-color:\s*FieldText[^}]*border-width:/);
    expect(forced).toMatch(
      /\[data-disabled\]\s*\{[^}]*color:\s*GrayText[^}]*border-color:\s*GrayText/,
    );
    expect(forced).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
  });

  it("Input's built CSS gives an invalid input a thicker border with the inline padding reduced by the difference, and keeps hover off a disabled, read-only or invalid input (I-G6)", () => {
    const css = inputCss();
    const invalid = /\.[\w-]+\[data-invalid\]\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(invalid).toContain('border-color: var(--panux-danger-solid)');
    expect(invalid).toContain('border-width: var(--panux-borderwidth-thin)');
    expect(invalid).toMatch(
      /padding-inline:\s*calc\(var\(--panux-input-padding-inline\) - \(var\(--panux-borderwidth-thin\) - var\(--panux-borderwidth-hairline\)\)\)/,
    );
    const hovers = Array.from(css.matchAll(/([^{}]*:hover[^{}]*)\{/g)).map((m) => m[1] ?? '');
    expect(hovers.length).toBeGreaterThanOrEqual(2);
    for (const selector of hovers) {
      expect(selector).toContain(':not([data-disabled]):not([data-readonly]):not([data-invalid])');
    }
  });

  it("Input's built CSS keeps the text at 16px or more on a coarse pointer without touching the height, and gives a disabled input in the contrast theme only a dashed fg.default edge, present in input.css and index.css (I-G7)", () => {
    const css = inputCss();
    const coarse = /@media \(pointer: coarse\)\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';
    expect(coarse).toContain('font-size: max(1rem, var(--panux-input-font-size))');
    expect(coarse).not.toContain('block-size');
    for (const file of ['input.css', 'index.css']) {
      const text = inputCss(file);
      const rule = /:where\(\[data-theme=contrast\]\) \.[\w-]+\[data-disabled\]\s*\{([^}]*)\}/.exec(
        text,
      )?.[1];
      expect(rule, file).toBeDefined();
      expect(rule, file).toContain('border-style: dashed');
      expect(rule, file).toContain('border-color: var(--panux-fg-default)');
    }
    const themed = css.match(/\[data-theme[^\]]*\]/g) ?? [];
    expect(new Set(themed)).toEqual(new Set(['[data-theme=contrast]']));
  });

  it("Input's built CSS emits the five colorScheme steps after the radius steps, each assigning only --panux-input-accent, and the subtle tint compounds last, each assigning only --panux-input-bg (I-G9)", () => {
    const css = inputCss();
    const at = (needle: RegExp): number => {
      const index = css.search(needle);
      if (index < 0) throw new Error(`no rule matching ${needle} in input.css`);
      return index;
    };
    const order = [
      at(/\.panux-input-radius-full-[\w-]+\s*\{/),
      at(/\.panux-input-colorscheme-accent-[\w-]+\s*\{/),
      at(/\.panux-input-colorscheme-warning-[\w-]+\s*\{/),
      at(/\.panux-input-compound-0-[\w-]+\s*\{/),
      at(/\.panux-input-compound-4-[\w-]+\s*\{/),
    ];
    expect(order).toEqual([...order].sort((a, b) => a - b));
    const accent = {
      accent: 'var(--panux-focusring)',
      neutral: 'var(--panux-fg-muted)',
      danger: 'var(--panux-danger-solid)',
      success: 'var(--panux-success-solid)',
      // The darker step: warning.solid is 2.97:1 on bg.subtle in light and contrast.
      warning: 'var(--panux-warning-text)',
    };
    for (const [scheme, token] of Object.entries(accent)) {
      const rule = new RegExp(
        String.raw`\.panux-input-colorscheme-${scheme}-[\w-]+\s*\{([^}]*)\}`,
      ).exec(css)?.[1];
      expect(rule?.trim(), scheme).toBe(`--panux-input-accent: ${token};`);
    }
    const tints = [
      'var(--panux-accent-bg)',
      'var(--panux-bg-subtle)',
      'var(--panux-danger-bg)',
      'var(--panux-success-bg)',
      'var(--panux-warning-bg)',
    ];
    tints.forEach((tint, index) => {
      const rule = new RegExp(
        String.raw`\.panux-input-compound-${index}-[\w-]+\s*\{([^}]*)\}`,
      ).exec(css)?.[1];
      expect(rule?.trim(), `compound ${index}`).toBe(`--panux-input-bg: ${tint};`);
    });
    // The default scheme ring is the shared focus ring colour, and the root seeds it.
    expect(inputRoot(css).body).toContain('--panux-input-accent: var(--panux-focusring);');
  });

  it("Input's built CSS reads the accent variable for the ring colour and the hover edge, with the scheme ring after the shared ring at equal specificity, the invalid ring more specific, and the forced-colors Highlight ring after both (I-G10)", () => {
    const css = inputCss();
    const { className } = inputRoot(css);
    const forcedStart = css.indexOf('@media (forced-colors: active)');
    const plain = css.slice(0, forcedStart);
    const ringRules = Array.from(
      plain.matchAll(new RegExp(String.raw`\.${className}:focus-visible\s*\{([^}]*)\}`, 'g')),
    ).map((m) => m[1]?.trim());
    // Shared ring first, scheme ring second: same (0,2,0), so the later one recolours it.
    expect(ringRules).toHaveLength(2);
    expect(ringRules[0]).toMatch(/^outline:/);
    expect(ringRules[1]).toBe('outline-color: var(--panux-input-accent);');
    // The invalid ring is a longer selector (class, attribute, pseudo-class: 0,3,0).
    expect(plain).toMatch(
      new RegExp(
        String.raw`\.${className}\[data-invalid\]:focus-visible\s*\{\s*outline-color:\s*var\(--panux-danger-solid\)`,
      ),
    );
    expect(plain.indexOf(`${className}[data-invalid]:focus-visible`)).toBeGreaterThan(
      plain.indexOf('outline-color: var(--panux-input-accent)'),
    );
    // Forced colors: Highlight beats the scheme ring (same specificity, emitted later).
    const forced = css.slice(forcedStart);
    expect(forced).toMatch(
      new RegExp(String.raw`\.${className}:focus-visible\s*\{[^}]*outline-color:\s*Highlight`),
    );
    expect(forced).not.toMatch(/--panux-input-accent/);
    // Hover: the accent variable, only while enabled, editable and valid, for every scheme.
    expect(plain).toMatch(
      /:hover:not\(\[data-disabled\]\):not\(\[data-readonly\]\):not\(\[data-invalid\]\)\s*\{\s*border-color:\s*var\(--panux-input-accent\)/,
    );
    // No scheme rule carries a selector of its own (they only assign the variable).
    for (const match of css.matchAll(/\.panux-input-(?:colorscheme|compound)-[\w-]+([^{]*)\{/g)) {
      expect(match[1]?.trim(), match[0]).toBe('');
    }
  });

  it("Input's built CSS reads the Field slot through var() fallbacks only: block padding on both sides, the block size floor, and the placeholder opacity, never a bare slot variable and never a declaration of one (I-G11)", () => {
    for (const file of ['input.css', 'index.css']) {
      const css = inputCss(file);
      // The slot names only: the barrel also carries Field's own variables (--panux-field-gap and
      // the rest), which are read bare and are not part of the slot. (F1 Step 7 narrowed this from
      // every --panux-field-* name now that index.css includes the Field recipe.)
      const reads = Array.from(
        css.matchAll(
          /var\(--panux-field-(?:control-padding-block-(?:start|end)|placeholder-opacity)(.)/g,
        ),
      );
      expect(reads.length, file).toBeGreaterThanOrEqual(1);
      for (const read of reads) expect(read[1], `${file}: ${read[0]}`).toBe(',');
      // A control never declares the slot: only a Field Root may set it. input.css has no Field
      // rule at all, so there the check is on every --panux-field-* name; index.css holds the Field
      // Root's writes too, which Field's own guards (F-G4) pin.
      if (file === 'input.css') {
        expect(css, file).not.toMatch(/(?:^|[\s{;])--panux-field-[a-z-]+\s*:/m);
      }
    }
    const css = inputCss();
    const { body } = inputRoot(css);
    expect(body).toContain(
      'padding-block-start: var(--panux-field-control-padding-block-start, 0rem);',
    );
    expect(body).toContain(
      'padding-block-end: var(--panux-field-control-padding-block-end, 0rem);',
    );
    expect(body).toMatch(
      /block-size:\s*max\(var\(--panux-input-height\), calc\(var\(--panux-field-control-padding-block-start, 0rem\) \+ var\(--panux-field-control-padding-block-end, 0rem\) \+ var\(--panux-input-font-size\) \* var\(--panux-font-lineheight-tight\) \+ 2 \* var\(--panux-borderwidth-hairline\)\)\)/,
    );
    expect(css).toMatch(
      /::placeholder\s*\{[^}]*opacity:\s*var\(--panux-field-placeholder-opacity, 1\)/,
    );
  });

  it('input.js carries no "use client" directive and imports only @panux-ui/core/field from core, never inlining it (I-G8)', () => {
    const js = readFileSync(join(outDir, 'input.js'), 'utf-8');
    expect(js).not.toMatch(/^["']use client["']/);
    expect(Array.from(js.matchAll(/from "(@panux-ui\/core[^"]*)"/g)).map((m) => m[1])).toEqual([
      '@panux-ui/core/field',
    ]);
    expect(js).not.toContain('useFieldValidation');
    expect(js).not.toContain('useMergedRefs');
    expect(js).not.toContain('createContext');
  });

  // =========================================================================
  // Textarea (Forms, F1 Step 8) — real-build guards against the compiled `textarea.css` /
  // `textarea.js` / `index.css`. Textarea is the shared text-control fragment
  // (src/styles/control.ts) driven by its own --panux-textarea-* contract, plus the resize
  // and autoGrow axes. Each was mutation-tested when written (see PROGRESS,
  // "F1 Step 8 evidence"). T-G1 to T-G12 are the stylesheet, T-G13 the entry.
  // =========================================================================

  const TEXTAREA_VARS = [
    '--panux-textarea-accent',
    '--panux-textarea-bg',
    '--panux-textarea-border-color',
    '--panux-textarea-fg',
    '--panux-textarea-font-size',
    '--panux-textarea-max-block-size',
    '--panux-textarea-min-block-size',
    '--panux-textarea-padding-block',
    '--panux-textarea-padding-inline',
    '--panux-textarea-placeholder',
    '--panux-textarea-radius',
  ];

  /** The compiled stylesheet with comments (the inlined source-map data URL) removed. */
  function textareaCss(file = 'textarea.css'): string {
    return readFileSync(join(outDir, file), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
  }

  /** The root rule: the only one that floors the box with `min-block-size: max(var(--panux-textarea-min-block-size), ...)`. */
  function textareaRoot(css: string): { className: string; body: string } {
    const match =
      /\.([\w-]+)\s*\{([^}]*(?<![-a-z])min-block-size:\s*max\(var\(--panux-textarea-min-block-size\)[^}]*)\}/.exec(
        css,
      );
    if (!match?.[1] || match[2] === undefined) throw new Error('no root rule in textarea.css');
    return { className: match[1], body: match[2] };
  }

  it("Textarea's built CSS declares exactly the eleven --panux-textarea-* custom properties, hash-free, reads each in a real declaration, and has no fixed height (T-G1)", () => {
    const css = textareaCss();
    const declared = new Set(
      Array.from(css.matchAll(/(?:^|[\s{;])(--panux-textarea-[a-zA-Z0-9-]+)\s*:/gm)).map(
        (m) => m[1],
      ),
    );
    expect(Array.from(declared).sort()).toEqual([...TEXTAREA_VARS].sort());
    for (const name of TEXTAREA_VARS) {
      const reads = css
        .split('\n')
        .filter((line) => line.includes(`var(${name})`) && !line.trim().startsWith('--'));
      expect(reads.length, name).toBeGreaterThan(0);
    }
    const { body } = textareaRoot(css);
    expect(body).toContain('--panux-textarea-border-color: var(--panux-border-control);');
    expect(body).not.toContain('--panux-textarea-border-color: var(--panux-border-default)');
    expect(body).toMatch(/(?<![-a-z])border-color:\s*var\(--panux-textarea-border-color\)/);
    // The floor follows the target minimum; the ceiling is the variable (none by default).
    expect(body).toContain('--panux-textarea-min-block-size: var(--panux-target-min);');
    expect(body).toContain('--panux-textarea-max-block-size: none;');
    expect(body).toMatch(/(?<![-a-z])max-block-size:\s*var\(--panux-textarea-max-block-size\)\s*;/);
    // A textarea is as tall as its rows: no block-size or height declaration anywhere.
    expect(css).not.toMatch(/(?<![-a-z])block-size\s*:/);
    expect(css).not.toMatch(/(?<![-a-z])height\s*:/);
    expect(body).toMatch(/(?<![-a-z])display:\s*block\s*;/);
  });

  it("Textarea's built CSS uses logical properties only: no physical edge, size or alignment property or value (T-G3)", () => {
    const css = textareaCss();
    expect(physicalProperties(css)).toEqual([]);
    expect(css).not.toMatch(/:\s*(left|right)\s*;/);
    // The drag handle needs no direction rule: the browser mirrors it, and `horizontal` is the inline axis.
    expect(css).not.toMatch(/:dir\(|\[dir=/);
  });

  it("Textarea's built CSS emits the base rule before the variant, size, radius, scheme and resize steps, in that axis order, then the subtle tints, so each step wins at equal specificity (T-G4)", () => {
    const css = textareaCss();
    const { className } = textareaRoot(css);
    const at = (needle: RegExp): number => {
      const index = css.search(needle);
      if (index < 0) throw new Error(`no rule matching ${needle} in textarea.css`);
      return index;
    };
    const order = [
      at(new RegExp(String.raw`\.${className}\s*\{`)),
      at(/\.panux-textarea-variant-outline-[\w-]+\s*\{/),
      at(/\.panux-textarea-variant-subtle-[\w-]+\s*\{/),
      at(/\.panux-textarea-size-sm-[\w-]+\s*\{/),
      at(/\.panux-textarea-size-lg-[\w-]+\s*\{/),
      at(/\.panux-textarea-radius-none-[\w-]+\s*\{/),
      at(/\.panux-textarea-radius-full-[\w-]+\s*\{/),
      at(/\.panux-textarea-colorscheme-accent-[\w-]+\s*\{/),
      at(/\.panux-textarea-colorscheme-warning-[\w-]+\s*\{/),
      at(/\.panux-textarea-resize-none-[\w-]+\s*\{/),
      at(/\.panux-textarea-resize-both-[\w-]+\s*\{/),
      at(/\.panux-textarea-compound-0-[\w-]+\s*\{/),
      at(/\.panux-textarea-compound-4-[\w-]+\s*\{/),
    ];
    expect(order).toEqual([...order].sort((a, b) => a - b));
    // Sizes assign padding and type, never a height.
    for (const size of ['sm', 'md', 'lg']) {
      const rule =
        new RegExp(String.raw`\.panux-textarea-size-${size}-[\w-]+\s*\{([^}]*)\}`).exec(css)?.[1] ??
        '';
      expect(rule, size).toContain('--panux-textarea-padding-inline:');
      expect(rule, size).toContain('--panux-textarea-padding-block:');
      expect(rule, size).toContain('--panux-textarea-font-size:');
      expect(rule, size).not.toMatch(/height|block-size/);
    }
  });

  it("Textarea's built CSS carries the shared focus ring, never removes an outline, and maps the edge, hover, invalid and disabled to system colors under forced colors (T-G5)", () => {
    const css = textareaCss();
    expect(css).toMatch(
      /:focus-visible\s*\{[^}]*outline:\s*var\(--panux-focusring-width\) solid var\(--panux-focusring\)/,
    );
    expect(css).not.toMatch(/outline:\s*(none|0)\b/);
    const forced = css.slice(css.indexOf('@media (forced-colors: active)'));
    expect(forced).toMatch(/border-color:\s*FieldText/);
    expect(forced).toMatch(/:focus-visible\s*\{[^}]*Highlight/);
    expect(forced).toMatch(/\[data-invalid\]\s*\{[^}]*border-color:\s*FieldText[^}]*border-width:/);
    expect(forced).toMatch(
      /\[data-disabled\]\s*\{[^}]*color:\s*GrayText[^}]*border-color:\s*GrayText/,
    );
    expect(forced).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
  });

  it("Textarea's built CSS gives an invalid textarea a thicker border with the inline and both block paddings reduced by the difference, and keeps hover off a disabled, read-only or invalid textarea (T-G6)", () => {
    const css = textareaCss();
    const invalid = /\.[\w-]+\[data-invalid\]\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(invalid).toContain('border-color: var(--panux-danger-solid)');
    expect(invalid).toContain('border-width: var(--panux-borderwidth-thin)');
    expect(invalid).toMatch(
      /padding-inline:\s*calc\(var\(--panux-textarea-padding-inline\) - \(var\(--panux-borderwidth-thin\) - var\(--panux-borderwidth-hairline\)\)\)/,
    );
    for (const side of ['start', 'end']) {
      expect(invalid).toMatch(
        new RegExp(
          String.raw`padding-block-${side}:\s*calc\(var\(--panux-field-control-padding-block-${side}, var\(--panux-textarea-padding-block\)\) - \(var\(--panux-borderwidth-thin\) - var\(--panux-borderwidth-hairline\)\)\)`,
        ),
      );
    }
    const hovers = Array.from(css.matchAll(/([^{}]*:hover[^{}]*)\{/g)).map((m) => m[1] ?? '');
    expect(hovers.length).toBeGreaterThanOrEqual(2);
    for (const selector of hovers) {
      expect(selector).toContain(':not([data-disabled]):not([data-readonly]):not([data-invalid])');
    }
  });

  it("Textarea's built CSS keeps the text at 16px or more on a coarse pointer without touching the block size, and gives a disabled textarea in the contrast theme only a dashed fg.default edge, present in textarea.css and index.css (T-G7)", () => {
    const css = textareaCss();
    const coarse = /@media \(pointer: coarse\)\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';
    expect(coarse).toContain('font-size: max(1rem, var(--panux-textarea-font-size))');
    expect(coarse).not.toContain('block-size');
    for (const file of ['textarea.css', 'index.css']) {
      const text = textareaCss(file);
      const rule = /:where\(\[data-theme=contrast\]\) \.[\w-]+\[data-disabled\]\s*\{([^}]*)\}/.exec(
        text,
      )?.[1];
      expect(rule, file).toBeDefined();
      expect(rule, file).toContain('border-style: dashed');
      expect(rule, file).toContain('border-color: var(--panux-fg-default)');
    }
    const themed = css.match(/\[data-theme[^\]]*\]/g) ?? [];
    expect(new Set(themed)).toEqual(new Set(['[data-theme=contrast]']));
  });

  it("Textarea's built CSS emits the five colorScheme steps each assigning only --panux-textarea-accent, and the subtle tint compounds each assigning only --panux-textarea-bg, with the scheme ring after the shared ring and the invalid ring more specific (T-G8)", () => {
    const css = textareaCss();
    const accent = {
      accent: 'var(--panux-focusring)',
      neutral: 'var(--panux-fg-muted)',
      danger: 'var(--panux-danger-solid)',
      success: 'var(--panux-success-solid)',
      // The darker step: warning.solid is 2.97:1 on bg.subtle in light and contrast.
      warning: 'var(--panux-warning-text)',
    };
    for (const [scheme, token] of Object.entries(accent)) {
      const rule = new RegExp(
        String.raw`\.panux-textarea-colorscheme-${scheme}-[\w-]+\s*\{([^}]*)\}`,
      ).exec(css)?.[1];
      expect(rule?.trim(), scheme).toBe(`--panux-textarea-accent: ${token};`);
    }
    const tints = [
      'var(--panux-accent-bg)',
      'var(--panux-bg-subtle)',
      'var(--panux-danger-bg)',
      'var(--panux-success-bg)',
      'var(--panux-warning-bg)',
    ];
    tints.forEach((tint, index) => {
      const rule = new RegExp(
        String.raw`\.panux-textarea-compound-${index}-[\w-]+\s*\{([^}]*)\}`,
      ).exec(css)?.[1];
      expect(rule?.trim(), `compound ${index}`).toBe(`--panux-textarea-bg: ${tint};`);
    });
    const { className, body } = textareaRoot(css);
    expect(body).toContain('--panux-textarea-accent: var(--panux-focusring);');
    const forcedStart = css.indexOf('@media (forced-colors: active)');
    const plain = css.slice(0, forcedStart);
    const ringRules = Array.from(
      plain.matchAll(new RegExp(String.raw`\.${className}:focus-visible\s*\{([^}]*)\}`, 'g')),
    ).map((m) => m[1]?.trim());
    expect(ringRules).toHaveLength(2);
    expect(ringRules[0]).toMatch(/^outline:/);
    expect(ringRules[1]).toBe('outline-color: var(--panux-textarea-accent);');
    expect(plain).toMatch(
      new RegExp(
        String.raw`\.${className}\[data-invalid\]:focus-visible\s*\{\s*outline-color:\s*var\(--panux-danger-solid\)`,
      ),
    );
    expect(css.slice(forcedStart)).not.toMatch(/--panux-textarea-accent/);
    expect(plain).toMatch(
      /:hover:not\(\[data-disabled\]\):not\(\[data-readonly\]\):not\(\[data-invalid\]\)\s*\{\s*border-color:\s*var\(--panux-textarea-accent\)/,
    );
    for (const match of css.matchAll(
      /\.panux-textarea-(?:colorscheme|compound)-[\w-]+([^{]*)\{/g,
    )) {
      expect(match[1]?.trim(), match[0]).toBe('');
    }
  });

  it("Textarea's built CSS reads the Field slot through var() fallbacks only (block padding falls back to the textarea's own padding), and never declares a --panux-field-* name, in textarea.css and index.css (T-G9)", () => {
    for (const file of ['textarea.css', 'index.css']) {
      const css = textareaCss(file);
      const reads = Array.from(
        css.matchAll(
          /var\(--panux-field-(?:control-padding-block-(?:start|end)|placeholder-opacity)(.)/g,
        ),
      );
      expect(reads.length, file).toBeGreaterThanOrEqual(1);
      for (const read of reads) expect(read[1], `${file}: ${read[0]}`).toBe(',');
      if (file === 'textarea.css') {
        expect(css, file).not.toMatch(/(?:^|[\s{;])--panux-field-[a-z-]+\s*:/m);
      }
    }
    const css = textareaCss();
    const { body } = textareaRoot(css);
    expect(body).toContain(
      'padding-block-start: var(--panux-field-control-padding-block-start, var(--panux-textarea-padding-block));',
    );
    expect(body).toContain(
      'padding-block-end: var(--panux-field-control-padding-block-end, var(--panux-textarea-padding-block));',
    );
    expect(css).toMatch(
      /::placeholder\s*\{[^}]*opacity:\s*var\(--panux-field-placeholder-opacity, 1\)/,
    );
    // No block size floor from the slot: a textarea's height is its rows.
    expect(body).not.toMatch(/(?<![-a-z])block-size:/);
  });

  it("Textarea's built CSS emits autoGrow only inside @supports (field-sizing: content), and nowhere else mentions field-sizing, so a browser without it keeps its rows and its resize axis (T-G10)", () => {
    const css = textareaCss();
    expect(Array.from(css.matchAll(/field-sizing/g))).toHaveLength(2);
    const supports =
      /@supports \(field-sizing: content\)\s*\{\s*\.panux-textarea-autogrow-true-[\w-]+\s*\{([^}]*)\}\s*\}/.exec(
        css,
      );
    expect(supports?.[1]).toBeDefined();
    expect(supports?.[1]).toContain('field-sizing: content;');
    // The drag handle goes with the growing, only where it grows.
    expect(supports?.[1]).toContain('resize: none;');
    const outside = css.replace(/@supports[\s\S]*$/, '');
    expect(outside).not.toContain('field-sizing');
    expect(outside).not.toContain('autogrow');
    // No script measures anything: the stylesheet is the whole mechanism.
    expect(textareaCss('textarea.css')).not.toMatch(/scrollHeight|ResizeObserver/);
  });

  it("Textarea's built CSS emits the four resize steps as the resize property alone, in the none, vertical, horizontal, both order, vertical being the recipe default (T-G11)", () => {
    const css = textareaCss();
    const values = ['none', 'vertical', 'horizontal', 'both'];
    const indices: number[] = [];
    for (const value of values) {
      const match = new RegExp(
        String.raw`\.panux-textarea-resize-${value}-[\w-]+\s*\{([^}]*)\}`,
      ).exec(css);
      expect(match?.[1]?.trim(), value).toBe(`resize: ${value};`);
      indices.push(match?.index ?? -1);
    }
    expect(indices).toEqual([...indices].sort((a, b) => a - b));
    // The root declares no resize of its own: the default comes from defaultVariants (the class the component adds).
    expect(textareaRoot(css).body).not.toMatch(/(?<![-a-z])resize:/);
  });

  it("Textarea's radius full step is the capped multi-line radius (1.5 x the large radius), never the 9999px pill token, so a Field's label band can follow it (T-G12)", () => {
    const css = textareaCss();
    const full = new RegExp(String.raw`\.panux-textarea-radius-full-[\w-]+\s*\{([^}]*)\}`)
      .exec(css)?.[1]
      ?.trim();
    expect(full).toBe('--panux-textarea-radius: calc(var(--panux-radius-lg) * 1.5);');
    expect(css).not.toContain('var(--panux-radius-full)');
    for (const [step, token] of [
      ['none', 'none'],
      ['sm', 'sm'],
      ['md', 'md'],
      ['lg', 'lg'],
    ]) {
      const rule = new RegExp(String.raw`\.panux-textarea-radius-${step}-[\w-]+\s*\{([^}]*)\}`)
        .exec(css)?.[1]
        ?.trim();
      expect(rule, step).toBe(`--panux-textarea-radius: var(--panux-radius-${token});`);
    }
  });

  it('textarea.js carries no "use client" directive and imports only @panux-ui/core/field from core, never inlining it (T-G13)', () => {
    const js = readFileSync(join(outDir, 'textarea.js'), 'utf-8');
    expect(js).not.toMatch(/^["']use client["']/);
    expect(Array.from(js.matchAll(/from "(@panux-ui\/core[^"]*)"/g)).map((m) => m[1])).toEqual([
      '@panux-ui/core/field',
    ]);
    expect(js).not.toContain('useFieldValidation');
    expect(js).not.toContain('useMergedRefs');
    expect(js).not.toContain('createContext');
    expect(js).not.toMatch(/useState|useEffect|useLayoutEffect|useRef|ResizeObserver|scrollHeight/);
  });

  // =========================================================================
  // Field (Forms, F1 Step 7) — real-build guards against the compiled `field.css` /
  // `field.js` / `index.css`. Each was mutation-tested when written (see PROGRESS,
  // "F1 Step 7 evidence"). F-G1 to F-G10 are the stylesheet, F-G11 the entry.
  // =========================================================================

  const FIELD_OWN_VARS = [
    '--panux-field-description-color',
    '--panux-field-error-color',
    '--panux-field-gap',
    '--panux-field-label-bg',
    '--panux-field-label-color',
  ];
  const FIELD_SLOT_VARS = [
    '--panux-field-control-padding-block-end',
    '--panux-field-control-padding-block-start',
    '--panux-field-placeholder-opacity',
  ];
  const FIELD_REST = ':placeholder-shown:not(:focus):not(:autofill)';
  // The controls that never rest the label (native date and time types, an empty placeholder).
  const FIELD_NOT_RESTING =
    ':not([type=date], [type=datetime-local], [type=month], [type=time], [type=week], [placeholder=""])';

  /** The compiled stylesheet with comments (the inlined source-map data URL) removed. */
  function fieldCss(file = 'field.css'): string {
    return readFileSync(join(outDir, file), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
  }

  /** Every `selector { body }` block (nested at-rule blocks flattened), in source order. */
  function fieldBlocks(css: string): Array<{ selector: string; body: string; at: number }> {
    return Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g)).map((m) => ({
      selector: (m[1] ?? '').trim(),
      body: m[2] ?? '',
      at: m.index ?? 0,
    }));
  }

  /** The root rule: the one that seeds `--panux-field-gap`. */
  function fieldRoot(css: string) {
    const block = fieldBlocks(css).find((b) => /(?:^|[\s;])--panux-field-gap\s*:/.test(b.body));
    if (!block) throw new Error('no root rule in field.css');
    return block;
  }

  it("Field's built CSS declares exactly the five --panux-field-* component variables and the three slot variables, never label-inline-size and never a --panux-fieldset name, and reads each (F-G1)", () => {
    const css = fieldCss();
    const declared = new Set(
      Array.from(css.matchAll(/(?:^|[\s{;])(--panux-[a-zA-Z0-9-]+)\s*:/gm)).map((m) => m[1]),
    );
    expect(Array.from(declared).sort()).toEqual([...FIELD_OWN_VARS, ...FIELD_SLOT_VARS].sort());
    expect(css).not.toMatch(/--panux-fieldset/);
    expect(css).not.toMatch(/(?:^|[\s{;])--panux-field-label-inline-size\s*:/m);
    for (const name of FIELD_OWN_VARS) {
      const reads = css
        .split('\n')
        .filter((line) => line.includes(`var(${name})`) && !line.trim().startsWith('--'));
      expect(reads.length, name).toBeGreaterThan(0);
    }
    // The label inline size is read, with the 30% fallback, and nowhere else.
    expect(css).toContain('var(--panux-field-label-inline-size, 30%)');
    expect(css.match(/--panux-field-label-inline-size/g)).toHaveLength(1);
  });

  it("Field's built CSS never styles the browser's own validity (:invalid, :user-invalid, :-moz-ui-invalid), in field.css and index.css (F-G2)", () => {
    for (const file of ['field.css', 'index.css']) {
      expect(fieldCss(file), file).not.toMatch(/:(user-invalid|-moz-ui-invalid|invalid)\b/);
    }
  });

  it("Field's built CSS uses logical properties only: no physical edge, size or alignment property or value (F-G3)", () => {
    const css = fieldCss();
    const properties = Array.from(css.matchAll(/(?:^|[\s{;])([a-z-]+)\s*:/gm)).map(
      (m) => m[1] ?? '',
    );
    const physical = properties.filter(
      (name) =>
        !name.startsWith('--') &&
        (/(?:^|-)(?:left|right|top|bottom)(?:-|$)/.test(name) ||
          /^(?:min-|max-)?(?:width|height)$/.test(name) ||
          /^(?:margin|padding)-(?:left|right|top|bottom)$/.test(name)),
    );
    expect(physical).toEqual([]);
    expect(css).not.toMatch(/:\s*(left|right)\s*;/);
    expect(css).not.toMatch(/\((?:min-|max-)?(?:width|height)\s*[:<>]/);
  });

  it("Field's built CSS seeds the three slot variables to initial on the Root, writes them only for floating and inside, and does not seed the label inline size (F-G4)", () => {
    const css = fieldCss();
    const { body, selector, at } = fieldRoot(css);
    for (const name of FIELD_SLOT_VARS) expect(body, name).toContain(`${name}: initial;`);
    // Every other declaration of the block-padding slot is a calc() on a placement rule that
    // comes after the Root's seed (equal specificity, so the order is what makes it win).
    const writes = fieldBlocks(css).filter((b) =>
      /--panux-field-control-padding-block-start\s*:\s*calc/.test(b.body),
    );
    expect(writes).toHaveLength(2);
    for (const write of writes) {
      expect(write.at).toBeGreaterThan(at);
      expect(write.body).toMatch(
        /--panux-field-control-padding-block-start: calc\(var\(--panux-space-2\) \* var\(--panux-density, 1\) \+ var\(--panux-font-size-xs\) \* var\(--panux-font-lineheight-tight\)\);/,
      );
      expect(write.body).toContain(
        '--panux-field-control-padding-block-end: calc(var(--panux-space-2) * var(--panux-density, 1));',
      );
      expect(write.selector).not.toBe(selector);
    }
    expect(body).not.toContain('label-inline-size');
    for (const name of FIELD_OWN_VARS) expect(body, name).toContain(`${name}:`);
  });

  it("Field's built CSS animates only font-size and inset-block-start on the duration and easing tokens, never a transform, scale or literal time, and drops the transition under reduced motion (F-G5)", () => {
    const css = fieldCss();
    const transitions = fieldBlocks(css).filter((b) =>
      /(?:^|[\s;])transition[a-z-]*\s*:/.test(b.body),
    );
    // One rule animates (the floating label), one removes it (reduced motion).
    expect(transitions).toHaveLength(2);
    const animating = transitions.find((b) => b.body.includes('transition-property'));
    if (!animating) throw new Error('no animating transition rule in field.css');
    expect(animating.body).toContain('transition-property: font-size, inset-block-start;');
    expect(animating.body).toContain('transition-duration: var(--panux-duration-fast);');
    expect(animating.body).toContain('transition-timing-function: var(--panux-easing-standard);');
    expect(css).not.toMatch(/transform|scale\(|translate/);
    expect(css).not.toMatch(
      /(?:^|[\s;])(?:animation|transition)[a-z-]*\s*:[^;{}]*\b\d+(?:\.\d+)?m?s\b/m,
    );
    const reduced = /@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?\n\})/.exec(css);
    expect(reduced?.[1]).toMatch(/transition:\s*none/);
  });

  it("Field's built CSS floats the label by default and rests it only under :has(<control>:placeholder-shown:not(:focus):not(:autofill)), per size, after the default rule (F-G6)", () => {
    const css = fieldCss();
    const blocks = fieldBlocks(css);
    // The floated geometry is the default (a rule with no :has at all).
    const floated = blocks.filter(
      (b) =>
        !b.selector.includes(':has(') &&
        /(?:^|[\s;])inset-block-start: calc\(var\(--panux-space-1\) \* var\(--panux-density, 1\) \+ var\(--panux-borderwidth-hairline\)\);/.test(
          b.body,
        ) &&
        b.body.includes('font-size: var(--panux-font-size-xs);'),
    );
    expect(floated).toHaveLength(2);
    const firstFloated = Math.min(...floated.map((b) => b.at));
    // Every :placeholder-shown is inside :has( and carries both :not()s.
    for (const block of blocks.filter((b) => b.selector.includes(':placeholder-shown'))) {
      expect(block.selector, block.selector).toContain(`:has([data-panux-control`);
      expect(block.selector, block.selector).toContain(`${FIELD_NOT_RESTING}${FIELD_REST})`);
    }
    // No :placeholder-shown without both :not()s, and none without the native-type exclusion.
    expect(css).not.toMatch(/:placeholder-shown(?!:not\(:focus\):not\(:autofill\))/);
    expect(css).not.toMatch(/\]:placeholder-shown/);
    // The resting rules: the generic one (the md size), then one per OTHER control size, all
    // after the default. There is no md-specific rule: it would repeat the generic one.
    const resting = (sel: string) =>
      blocks.filter(
        (b) =>
          b.selector.includes(
            `:has([data-panux-control${sel}]${FIELD_NOT_RESTING}${FIELD_REST})`,
          ) &&
          b.body.includes('font-size:') &&
          b.body.includes('inset-block-start:'),
      );
    const order: number[] = [];
    for (const sel of ['', '~=sm', '~=lg']) {
      const found = resting(sel).filter((b) => !b.selector.includes('textarea'));
      expect(found.length, `resting ${sel || 'generic'}`).toBeGreaterThanOrEqual(1);
      order.push(Math.min(...found.map((b) => b.at)));
      expect(found[0]?.at).toBeGreaterThan(firstFloated);
    }
    expect(order).toEqual([...order].sort((a, b) => a - b));
    // The resting font sizes follow the control sizes.
    for (const [size, font] of [
      ['sm', 'sm'],
      ['', 'md'],
      ['lg', 'lg'],
    ] as const) {
      const rule = resting(size && `~=${size}`).find((b) => !b.selector.includes('textarea'));
      expect(rule?.body, size || 'md (generic)').toContain(
        `font-size: var(--panux-font-size-${font});`,
      );
    }
    expect(resting('~=md')).toEqual([]);
    // A resting label over a Textarea takes the textarea's snug line height (the label's own line is
    // tight), so its text sits on the first line, not a pixel above it; and it has no band.
    const restingTextarea = blocks.filter((b) =>
      b.selector.includes(`:has([data-panux-control~=textarea]${FIELD_NOT_RESTING}${FIELD_REST})`),
    );
    // Two rules: the plain one and its coarse-pointer twin (the first-line top only, F-G16).
    expect(restingTextarea).toHaveLength(2);
    expect(restingTextarea[0]?.body).toContain('line-height: var(--panux-font-lineheight-snug);');
    expect(restingTextarea[0]?.body).toContain('background-color: transparent;');
    // The placeholder is hidden only while resting, on the floating Root.
    const hides = blocks.filter((b) => /--panux-field-placeholder-opacity: 0;/.test(b.body));
    expect(hides).toHaveLength(1);
    expect(hides[0]?.selector).toMatch(
      /^\.[\w-]+:has\(\[data-panux-control\]:not\([^)]*\):placeholder-shown:not\(:focus\):not\(:autofill\)\)$/,
    );
    expect(hides[0]?.selector).toContain(FIELD_NOT_RESTING);
  });

  it("Field's built CSS sets container-type on the inline Root only, as a two-column grid, and stacks every child below 28rem of container width (F-G7)", () => {
    const css = fieldCss();
    const blocks = fieldBlocks(css);
    const containers = blocks.filter((b) => /container-type/.test(b.body));
    expect(containers).toHaveLength(1);
    const body = containers[0]?.body ?? '';
    expect(body).toContain('container-type: inline-size;');
    expect(body).toContain('display: grid;');
    expect(body).toContain(
      'grid-template-columns: minmax(0, var(--panux-field-label-inline-size, 30%)) minmax(0, 1fr);',
    );
    expect(css).not.toMatch(/container-name/);
    const container = /@container \(max-inline-size: 28rem\)\s*\{([\s\S]*?\n\})/.exec(css);
    expect(container?.[1]).toBeTruthy();
    // Both the label and the other children span every column in the narrow container.
    expect(container?.[1]?.match(/grid-column: 1 \/ -1;/g)).toHaveLength(2);
    // Wide: the label is column 1 and aligned to the first baseline; the others are column 2.
    expect(css).toMatch(
      /> \.[\w-]+ \{\s*grid-column: 1;\s*grid-row: 1;\s*align-self: first baseline;/,
    );
    expect(css).toMatch(/> :where\(:not\(\.[\w-]+\)\) \{\s*grid-column: 2;/);
  });

  it("Field's built CSS keeps the label visible and click-through: the only display: none is the required marker, an overlaid label ignores the pointer, and the Textarea band reads the label-bg variable (F-G8)", () => {
    const css = fieldCss();
    const blocks = fieldBlocks(css);
    const hidden = blocks.filter((b) => /(?:^|[\s;])display: none;/.test(b.body));
    expect(hidden).toHaveLength(1);
    expect(hidden[0]?.body).toContain('margin-inline-start: 0.25em;');
    expect(css).not.toMatch(/visibility\s*:\s*hidden|clip: rect|(?<![-\w])opacity\s*:\s*0\b(?!\.)/);
    const overlay = blocks.filter((b) => b.body.includes('position: absolute;'));
    expect(overlay).toHaveLength(2);
    for (const rule of overlay) expect(rule.body).toContain('pointer-events: none;');
    // The required marker appears only for a required label.
    expect(css).toMatch(/\[data-required\] > \.[\w-]+ \{\s*display: inline;/);
    // The Textarea band.
    const band = blocks.filter(
      (b) =>
        b.selector.includes('[data-panux-control~=textarea])') &&
        b.body.includes('background-color'),
    );
    expect(band.length).toBeGreaterThanOrEqual(2);
    expect(css).toContain('background-color: var(--panux-field-label-bg);');
  });

  it("Field's built CSS rounds the Textarea label band by the textarea's radius minus the border width, one rule per radius step named in the control's hook, on the start corners only, with the capped multi-line radius for full and a square band for none (F-G12)", () => {
    const css = fieldCss();
    const blocks = fieldBlocks(css);
    const bandBlocks = blocks.filter((b) =>
      b.body.includes('background-color: var(--panux-field-label-bg)'),
    );
    expect(bandBlocks.length).toBeGreaterThanOrEqual(2);
    const lastBand = Math.max(...bandBlocks.map((b) => b.at));
    const expected: Record<string, string> = {
      none: '0',
      sm: 'calc(var(--panux-radius-sm) - var(--panux-borderwidth-hairline))',
      md: 'calc(var(--panux-radius-md) - var(--panux-borderwidth-hairline))',
      lg: 'calc(var(--panux-radius-lg) - var(--panux-borderwidth-hairline))',
      // The 1.5 x large radius a multi-line Textarea paints for full (Textarea.css.ts), never the 9999px token.
      full: 'calc(calc(var(--panux-radius-lg) * 1.5) - var(--panux-borderwidth-hairline))',
    };
    // An invalid textarea paints a thin edge, so its band corner is the step minus THAT width
    // (the rules carry `[data-invalid]`, which the control's own attribute provides).
    const invalidExpected: Record<string, string> = Object.fromEntries(
      Object.entries(expected).map(([step, corner]) => [
        step,
        corner.replace('--panux-borderwidth-hairline', '--panux-borderwidth-thin'),
      ]),
    );
    for (const [invalid, table] of [
      [false, expected],
      [true, invalidExpected],
    ] as const) {
      for (const [step, corner] of Object.entries(table)) {
        const rules = blocks.filter(
          (b) =>
            b.selector.includes('[data-panux-control~=textarea]') &&
            b.selector.includes(`[data-panux-control~=radius-${step}]`) &&
            b.selector.includes('[data-invalid]') === invalid,
        );
        // One rule per overlay placement (floating, inside).
        expect(rules, `${step} invalid=${invalid}`).toHaveLength(2);
        for (const rule of rules) {
          expect(rule.body.replace(/\s+/g, ' ').trim(), step).toBe(
            `border-start-start-radius: ${corner}; border-start-end-radius: ${corner};`,
          );
          // After the band rule, so it is not overridden at equal specificity.
          expect(rule.at, step).toBeGreaterThan(lastBand);
        }
      }
    }
    expect(css).not.toContain('var(--panux-radius-full)');
    // Logical corners only: no physical corner property.
    expect(css).not.toMatch(/border-(?:top|bottom)-(?:left|right)-radius/);
  });

  it("Field's built CSS maps the label to FieldText (GrayText when disabled) and keeps the error shape visible under forced colors, and honours a coarse pointer (F-G9)", () => {
    const css = fieldCss();
    const forced = Array.from(css.matchAll(/@media \(forced-colors: active\)\s*\{([\s\S]*?\n\})/g))
      .map((m) => m[1])
      .join('\n');
    // A stacked or inline label sits on the page: CanvasText, GrayText when disabled. Only the
    // overlaid (floating, inside) label sits on the control, so only those two classes map it
    // to FieldText.
    expect(forced).toContain('--panux-field-label-color: CanvasText;');
    expect(forced).toContain('--panux-field-label-color: GrayText;');
    expect(forced.match(/--panux-field-label-color: FieldText;/g)).toHaveLength(2);
    expect(forced.match(/--panux-field-label-color: CanvasText;/g)).toHaveLength(1);
    // The description and the error message (text and glyph) sit on the page too.
    expect(forced.match(/(?<![-\w])color: CanvasText;/g)).toHaveLength(2);
    expect(forced).not.toMatch(/(?<![-\w])color: FieldText/);
    expect(forced).toMatch(
      /::before \{\s*forced-color-adjust: none;\s*background-color: CanvasText;/,
    );
    // The placeholder-hiding rule is a variable on the Root, not a colour, so forced colors keep it.
    expect(forced).not.toContain('placeholder-opacity');
    // iOS: the resting label follows the control's 16px floor.
    const coarse = /@media \(pointer: coarse\)\s*\{([\s\S]*?\n\})/.exec(css)?.[1] ?? '';
    expect(
      coarse.match(/font-size: max\(1rem, var\(--panux-font-size-(?:sm|md|lg)\)\);/g),
    ).toHaveLength(3);
  });

  it("Field's built CSS draws the error glyph as an empty-content shape on ::before and never inserts text through content (F-G10)", () => {
    const css = fieldCss();
    const contents = Array.from(css.matchAll(/(?:^|[\s{;])content\s*:\s*([^;}]+)/gm)).map((m) =>
      m[1]?.trim(),
    );
    expect(contents).toEqual(['""']);
    const glyph = fieldBlocks(css).find(
      (b) => /::before$/.test(b.selector) && b.body.includes('content'),
    );
    expect(glyph?.body).toContain('clip-path: polygon(');
    expect(glyph?.body).toContain('background-color: currentColor;');
  });

  it('field.js carries no "use client" directive and imports only @panux-ui/core/field from core, never inlining it (F-G11)', () => {
    const js = readFileSync(join(outDir, 'field.js'), 'utf-8');
    expect(js).not.toMatch(/^["']use client["']/);
    expect(Array.from(js.matchAll(/from "(@panux-ui\/core[^"]*)"/g)).map((m) => m[1])).toEqual([
      '@panux-ui/core/field',
    ]);
    expect(js).not.toContain('useFieldValidation');
    expect(js).not.toContain('useMergedRefs');
    expect(js).not.toContain('createContext');
    expect(js).not.toContain('useContext');
  });

  it("Field's built CSS puts the control of an inline Field in the label's first-baseline group, and takes it out of it below the container width (F-G13)", () => {
    const css = fieldCss();
    // Wide: the control (found by the hook every Forms control carries) aligns to the first baseline,
    // like the label (F-G7 pins the label's own rule), so both share one baseline in the row.
    expect(css).toMatch(/> \[data-panux-control\] \{\s*align-self: first baseline;\s*\}/);
    // Narrow container: the label has its own row, so the control goes back to auto.
    const container = /@container \(max-inline-size: 28rem\)\s*\{([\s\S]*?\n\})/g;
    const narrow = Array.from(css.matchAll(container)).map((m) => m[1] ?? '');
    expect(narrow.some((body) => /\[data-panux-control\] \{\s*align-self: auto;/.test(body))).toBe(
      true,
    );
    // The rule is scoped to the inline Root: its selector starts at a Field class, never the bare hook.
    expect(css).not.toMatch(/(?:^|\n)\[data-panux-control\]\s*\{/);
  });

  it("Field's built CSS aligns the Number Input wrapper of an inline Field to the first baseline through one additive :has selector, and back to auto below the container width (F-G13b)", () => {
    const css = fieldCss();
    // The wrapper is the grid item and the hook is on the input inside it: one selector, scoped to the inline Root.
    expect(css).toMatch(
      /> :has\(> \[data-panux-control~=number-input\]\) \{\s*align-self: first baseline;\s*\}/,
    );
    expect(css.match(/:has\(> \[data-panux-control~=number-input\]\)/g)?.length).toBe(2);
    const container = /@container \(max-inline-size: 28rem\)\s*\{([\s\S]*?\n\})/g;
    const narrow = Array.from(css.matchAll(container)).map((m) => m[1] ?? '');
    expect(narrow.some((body) => /number-input\]\) \{\s*align-self: auto;/.test(body))).toBe(true);
    // The generic rule is untouched and no other control gets a wrapper rule.
    expect(css).toMatch(/> \[data-panux-control\] \{\s*align-self: first baseline;\s*\}/);
    expect(css.match(/:has\(> \[data-panux-control/g)?.length).toBe(2);
  });

  it("Field's built CSS derives the Textarea label band colour on the Root from the control's variant, scheme and disabled state, at the specificity of the Root's own seed, and never for outline (F-G14)", () => {
    const css = fieldCss();
    const blocks = fieldBlocks(css);
    const root = fieldRoot(css);
    // The seed: the canvas, which is the band for an outline textarea (it paints no fill).
    expect(root.body).toContain('--panux-field-label-bg: var(--panux-bg-canvas);');
    const derived = blocks.filter(
      (b) => /--panux-field-label-bg\s*:/.test(b.body) && b.at !== root.at,
    );
    const tints: Record<string, string> = {
      accent: '--panux-accent-bg',
      neutral: '--panux-bg-subtle',
      danger: '--panux-danger-bg',
      success: '--panux-success-bg',
      warning: '--panux-warning-bg',
    };
    // One rule per scheme plus the disabled rule, for each overlay placement (floating, inside).
    expect(derived).toHaveLength(2 * (Object.keys(tints).length + 1));
    const base = '[data-panux-control~=textarea][data-panux-control~=subtle]';
    const classesSeen = new Set<string>();
    for (const rule of derived) {
      // `:where` around the whole condition: the rule has the specificity of one class, as the
      // seed does, so a consumer class that assigns the variable still wins by order.
      expect(rule.selector).toMatch(/^\.[\w-]+:where\(:has\([^()]*\)\)$/);
      expect(rule.at).toBeGreaterThan(root.at);
      classesSeen.add(/^\.[\w-]+/.exec(rule.selector)?.[0] ?? '');
      // Outline (and any rule without the subtle token) never derives a colour.
      expect(rule.selector).toContain(base);
      expect(rule.selector).not.toMatch(/outline/);
    }
    expect(classesSeen.size).toBe(2);
    for (const [scheme, token] of Object.entries(tints)) {
      const rules = derived.filter((b) =>
        b.selector.includes(`${base}[data-panux-control~=${scheme}]`),
      );
      expect(rules, scheme).toHaveLength(2);
      for (const rule of rules) {
        expect(rule.body.replace(/\s+/g, ' ').trim(), scheme).toBe(
          `--panux-field-label-bg: var(${token});`,
        );
      }
    }
    // Disabled: the control's own attribute, the neutral fill the control paints, AFTER every scheme.
    const disabled = derived.filter((b) => b.selector.includes(`${base}[data-disabled]`));
    expect(disabled).toHaveLength(2);
    const lastScheme = Math.max(...derived.filter((b) => !disabled.includes(b)).map((b) => b.at));
    for (const rule of disabled) {
      expect(rule.body.replace(/\s+/g, ' ').trim()).toBe(
        '--panux-field-label-bg: var(--panux-neutral-bg);',
      );
      expect(rule.at).toBeGreaterThan(
        Math.min(...derived.filter((b) => !disabled.includes(b)).map((b) => b.at)),
      );
    }
    expect(Math.max(...disabled.map((b) => b.at))).toBeGreaterThan(lastScheme);
    // Every derived value is one of the control's own fill tokens (control.ts), never a literal.
    expect(derived.some((b) => /#[0-9a-f]{3,8}|rgb\(/i.test(b.body))).toBe(false);
  });

  it("Field's built CSS insets the Textarea label band by the thin edge of an invalid textarea and keeps the label text where it was, one size rule per size, after the hairline rules (F-G15)", () => {
    const css = fieldCss();
    const blocks = fieldBlocks(css);
    const invalid = '[data-panux-control~=textarea][data-invalid]';
    const lastHairline = Math.max(
      ...blocks
        .filter((b) => b.body.includes('background-color: var(--panux-field-label-bg)'))
        .map((b) => b.at),
    );
    const extra = '(var(--panux-borderwidth-thin) - var(--panux-borderwidth-hairline))';
    const edge = blocks.filter((b) => b.selector.includes(`:has(${invalid}) `));
    // One per overlay placement (floating, inside).
    expect(edge).toHaveLength(2);
    for (const rule of edge) {
      const body = rule.body.replace(/\s+/g, ' ').trim();
      expect(body).toContain('inset-inline-start: var(--panux-borderwidth-thin);');
      expect(body).toContain('inset-inline-end: var(--panux-borderwidth-thin);');
      expect(body).toContain('inset-block-start: var(--panux-borderwidth-thin);');
      // The label text stays put: the band's padding shrinks by what its inset grew.
      expect(body).toContain(
        `padding-block-start: calc(var(--panux-space-1) * var(--panux-density, 1) - ${extra});`,
      );
      expect(rule.at).toBeGreaterThan(lastHairline);
    }
    for (const [size, space] of [
      ['sm', 2],
      ['md', 3],
      ['lg', 4],
    ] as const) {
      const rules = blocks.filter((b) =>
        b.selector.includes(`:has(${invalid}[data-panux-control~=${size}]) `),
      );
      expect(rules, size).toHaveLength(2);
      for (const rule of rules) {
        const pad = `calc(var(--panux-space-${space}) - ${extra})`;
        expect(rule.body.replace(/\s+/g, ' ').trim(), size).toBe(
          `padding-inline-start: ${pad}; padding-inline-end: ${pad};`,
        );
        expect(rule.at).toBeGreaterThan(lastHairline);
      }
    }
    // The hairline geometry stays the default for a valid textarea (the inset is not unconditional).
    expect(
      blocks.filter(
        (b) =>
          b.selector.includes(':has([data-panux-control~=textarea]) ') &&
          /inset-inline-start: var\(--panux-borderwidth-hairline\)/.test(b.body),
      ),
    ).toHaveLength(2);
  });

  it("Field's built CSS centres a resting single-line label in the control box with a calc() of the control's own block-size formula per size, in the plain and the coarse rules, keeps the Textarea label on the first line, and uses no percentage of the Root and no transform (F-G16)", () => {
    const css = fieldCss();
    const blocks = fieldBlocks(css);
    const SEL = (size: string) =>
      `:has([data-panux-control${size}]${FIELD_NOT_RESTING}${FIELD_REST})`;
    const top = (b: { body: string }) =>
      /(?:^|[\s;])inset-block-start: ([^;]+);/.exec(b.body)?.[1] ?? '';
    const sizes = [
      ['', 'md'],
      ['~=sm', 'sm'],
      ['~=lg', 'lg'],
    ] as const;
    // The text-line top of a Textarea label: the old value, the first line.
    const FIRST_LINE =
      'calc(var(--panux-space-2) * var(--panux-density, 1) + var(--panux-font-size-xs) * var(--panux-font-lineheight-tight) + var(--panux-borderwidth-hairline))';
    for (const coarse of [false, true]) {
      for (const [sel, size] of sizes) {
        const found = blocks.filter(
          (b) =>
            b.selector.endsWith('{') === false &&
            b.selector.includes(SEL(sel)) &&
            !b.selector.includes('textarea') &&
            top(b) !== '' &&
            css.lastIndexOf('@media (pointer: coarse)', b.at) > css.lastIndexOf('\n}\n', b.at) ===
              coarse,
        );
        expect(found, `${size} ${coarse ? 'coarse' : 'plain'}`).toHaveLength(1);
        const value = top(found[0] as { body: string });
        const font = coarse
          ? `max(1rem, var(--panux-font-size-${size}))`
          : `var(--panux-font-size-${size})`;
        // (max(height token, padStart + padEnd + one control line + both edges) - label line) / 2
        const pad =
          'calc(var(--panux-space-2) * var(--panux-density, 1) + var(--panux-font-size-xs) * var(--panux-font-lineheight-tight))';
        const padEnd = 'calc(var(--panux-space-2) * var(--panux-density, 1))';
        const box = `max(var(--panux-control-height-${size}), calc(calc(${pad}) + ${padEnd} + var(--panux-font-size-${size}) * var(--panux-font-lineheight-tight) + 2 * var(--panux-borderwidth-hairline)))`;
        expect(value, `${size} ${coarse ? 'coarse' : 'plain'}`).toBe(
          `calc((${box.replace(`calc(${pad})`, pad)} - ${font} * var(--panux-font-lineheight-tight)) / 2)`,
        );
        expect(value).not.toContain('%');
        expect(value).not.toMatch(/transform|translate/);
      }
      // A Textarea label stays on the first line (top-anchored), never centred, in both blocks.
      const ta = blocks.filter(
        (b) =>
          b.selector.includes(SEL('~=textarea')) &&
          top(b) !== '' &&
          css.lastIndexOf('@media (pointer: coarse)', b.at) > css.lastIndexOf('\n}\n', b.at) ===
            coarse,
      );
      expect(ta, `textarea ${coarse ? 'coarse' : 'plain'}`).toHaveLength(1);
      expect(top(ta[0] as { body: string })).toBe(FIRST_LINE);
    }
    // The coarse textarea rule comes after the coarse size rules (media rules lose to later ones).
    const coarseAt = (sel: string) =>
      Math.max(
        ...blocks.filter((b) => b.selector.includes(SEL(sel)) && top(b) !== '').map((b) => b.at),
      );
    expect(coarseAt('~=textarea')).toBeGreaterThan(coarseAt('~=lg'));
    // No `inset-block-start` anywhere is a bare percentage, and no rule transforms the label.
    expect(css).not.toMatch(/inset-block-start:\s*[\d.]+%/);
    expect(css).not.toMatch(/(?<![-\w])transform\s*:/);
    // The floated geometry is unchanged (F-G6 pins the default rule): one space.1 under the edge.
    expect(css).toContain(
      'inset-block-start: calc(var(--panux-space-1) * var(--panux-density, 1) + var(--panux-borderwidth-hairline));',
    );
  });

  // =========================================================================
  // Fieldset (Forms, F1 Step 9) — real-build guards against the compiled `fieldset.css` /
  // `fieldset.js` / `index.css`. Each was mutation-tested when written (see PROGRESS,
  // "F1 Step 9 evidence"). S-G1 to S-G6 are the stylesheet, S-G7 the entry.
  // =========================================================================

  const FIELDSET_VARS = [
    '--panux-fieldset-error-color',
    '--panux-fieldset-gap',
    '--panux-fieldset-legend-color',
    '--panux-fieldset-legend-font-size',
    '--panux-fieldset-padding',
  ];

  it("Fieldset's built CSS declares exactly the five --panux-fieldset-* variables, reads each, and declares no --panux-field-* name and no new token (S-G1)", () => {
    const css = fieldCss('fieldset.css');
    const declared = new Set(
      Array.from(css.matchAll(/(?:^|[\s{;])(--panux-[a-zA-Z0-9-]+)\s*:/gm)).map((m) => m[1]),
    );
    expect(Array.from(declared).sort()).toEqual([...FIELDSET_VARS].sort());
    // Prefix rule: a name beginning --panux-field- (Field's) is never declared or read here.
    expect(css).not.toMatch(/--panux-field-/);
    for (const name of FIELDSET_VARS) {
      const reads = css
        .split('\n')
        .filter((line) => line.includes(`var(${name})`) && !line.trim().startsWith('--'));
      expect(reads.length, name).toBeGreaterThan(0);
    }
    // Field's stylesheet declares nothing of Fieldset's.
    expect(fieldCss('field.css')).not.toMatch(/--panux-fieldset/);
  });

  it("Fieldset's built CSS never styles the browser's own validity (:invalid, :user-invalid, :-moz-ui-invalid), in fieldset.css and index.css (S-G2)", () => {
    for (const file of ['fieldset.css', 'index.css']) {
      expect(fieldCss(file), file).not.toMatch(/:(user-invalid|-moz-ui-invalid|invalid)\b/);
    }
  });

  it("Fieldset's built CSS uses logical properties only: no physical edge, size or alignment property or value (S-G3)", () => {
    const css = fieldCss('fieldset.css');
    const properties = Array.from(css.matchAll(/(?:^|[\s{;])([a-z-]+)\s*:/gm)).map(
      (m) => m[1] ?? '',
    );
    const physical = properties.filter(
      (name) =>
        !name.startsWith('--') &&
        (/(?:^|-)(?:left|right|top|bottom)(?:-|$)/.test(name) ||
          /^(?:min-|max-)?(?:width|height)$/.test(name) ||
          /^(?:margin|padding)-(?:left|right|top|bottom)$/.test(name)),
    );
    expect(physical).toEqual([]);
    expect(css).not.toMatch(/:\s*(left|right)\s*;/);
    expect(css).toContain('min-inline-size: 0;');
    expect(css).toContain('margin-block-end: var(--panux-fieldset-gap);');
  });

  it("Fieldset's built CSS resets the browser's fieldset (no border, margin or UA padding, shrinkable) and stacks the parts in a column on the gap variable, with the legend gap as a margin because a rendered legend is not a flex item (S-G4)", () => {
    const css = fieldCss('fieldset.css');
    const root = fieldBlocks(css).find((b) => /--panux-fieldset-gap\s*:/.test(b.body));
    if (!root) throw new Error('no root rule in fieldset.css');
    for (const declaration of [
      'display: flex;',
      'flex-direction: column;',
      'gap: var(--panux-fieldset-gap);',
      'min-inline-size: 0;',
      'margin: 0;',
      'padding: var(--panux-fieldset-padding);',
      'border: 0;',
    ]) {
      expect(root.body, declaration).toContain(declaration);
    }
    const legend = fieldBlocks(css).find((b) =>
      b.body.includes('margin-block-end: var(--panux-fieldset-gap)'),
    );
    expect(legend?.body).toContain('padding: 0;');
    // WebKit stretches a rendered legend in a column flex fieldset: fit-content keeps it shrink-wrapped.
    expect(legend?.body).toContain('inline-size: fit-content;');
    expect(legend?.body).toContain('max-inline-size: 100%;');
  });

  it("Fieldset's built CSS mutes the legend through the group's own data-disabled, behind :where, and maps it to GrayText under forced colors (S-G5)", () => {
    const css = fieldCss('fieldset.css');
    expect(css).toMatch(/\.[\w-]+:where\(\[data-disabled\]\) \{\s*color: var\(--panux-fg-muted\);/);
    const forced = /@media \(forced-colors: active\)\s*\{([\s\S]*)$/.exec(css)?.[1] ?? '';
    expect(forced).toContain('--panux-fieldset-legend-color: CanvasText;');
    expect(forced).toContain('--panux-fieldset-error-color: CanvasText;');
    expect(forced.match(/:where\(\[data-disabled\]\) \{\s*color: GrayText;/g)).toHaveLength(2);
    expect(css).not.toMatch(/data-invalid/);
  });

  it("Fieldset's built CSS draws the error glyph as an empty-content shape on ::before, never inserts text through content, and keeps the shape under forced colors (S-G6)", () => {
    const css = fieldCss('fieldset.css');
    const contents = Array.from(css.matchAll(/(?:^|[\s{;])content\s*:\s*([^;]+);/gm)).map(
      (m) => m[1],
    );
    expect(contents).toEqual(['""']);
    const glyph = fieldBlocks(css).find(
      (b) => /::before$/.test(b.selector) && b.body.includes('content'),
    );
    expect(glyph?.body).toContain('clip-path: polygon(');
    expect(glyph?.body).toContain('background-color: currentColor;');
    expect(css).toMatch(/::before \{\s*forced-color-adjust: none;\s*background-color: CanvasText;/);
  });

  it('fieldset.js carries no "use client" directive and imports only @panux-ui/core/field from core, never inlining it (S-G7)', () => {
    const js = readFileSync(join(outDir, 'fieldset.js'), 'utf-8');
    expect(js).not.toMatch(/^["']use client["']/);
    expect(Array.from(js.matchAll(/from "(@panux-ui\/core[^"]*)"/g)).map((m) => m[1])).toEqual([
      '@panux-ui/core/field',
    ]);
    for (const name of [
      'useMergedRefs',
      'createContext',
      'useContext',
      'useLayoutEffect',
      'useId',
    ]) {
      expect(js).not.toContain(name);
    }
  });

  // =========================================================================
  // IconButton (Buttons, B1) — real-build guards against the
  // compiled `icon-button.css` / `icon-button.js` / `index.css`. IconButton
  // composes Button (COMPOSES above), so icon-button.css holds Button's whole
  // rule set first and IconButton's own rules last; the guards below read
  // IconButton's own chunk (after its vanilla-extract chunk comment) or the
  // ordered rule list, never a class name that differs per build. Each was
  // mutation-tested when written.
  // =========================================================================

  /** IconButton's own compiled chunk of icon-button.css (comments removed). */
  function iconButtonOwnCss(): string {
    const raw = readFileSync(join(outDir, 'icon-button.css'), 'utf-8');
    const marker = raw.indexOf('IconButton.css.ts.vanilla.css');
    if (marker < 0) throw new Error('icon-button.css has no IconButton.css.ts chunk');
    return raw
      .slice(marker)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .trim();
  }

  /** The root rule `.c.c { ... }` (the doubled class) of IconButton's own chunk. */
  function iconButtonRoot(): { selector: string; className: string; body: string } {
    const match = /(?:^|\n)(\.([\w-]+)\.\2)\s*\{([^}]*)\}/.exec(iconButtonOwnCss());
    if (!match?.[1] || !match[2]) throw new Error('no doubled-class root rule in IconButton chunk');
    return { selector: match[1], className: match[2], body: match[3] ?? '' };
  }

  it("IconButton's built CSS makes a square: inline-size from the button height var, min-inline-size from the target-min token, no inline padding (I-G1)", () => {
    const { body } = iconButtonRoot();
    expect(body).toMatch(/(?<![-a-z])inline-size:\s*var\(--panux-button-height\)\s*;/);
    expect(body).toMatch(/(?<![-a-z])min-inline-size:\s*var\(--panux-target-min\)\s*;/);
    expect(body).toMatch(/(?<![-a-z])padding-inline:\s*0\s*;/);
  });

  it("IconButton's built CSS declares no custom property of its own: it only reassigns Button's four color variables (error tint) and reads Button's height, the target-min token and the two danger tokens (I-G2)", () => {
    const css = iconButtonOwnCss();
    expect(
      Array.from(css.matchAll(/(?:^|[\s{;])(--[a-zA-Z0-9-]+)\s*:/gm), (m) => m[1]).sort(),
    ).toEqual([
      '--panux-button-bg',
      '--panux-button-bg-hover',
      '--panux-button-border-color',
      '--panux-button-fg',
    ]);
    expect(css).not.toContain('--panux-icon-button');
    expect(Array.from(css.matchAll(/var\((--[\w-]+)\)/g), (m) => m[1]).sort()).toEqual([
      '--panux-button-height',
      '--panux-danger-solid',
      '--panux-danger-solid',
      '--panux-fg-ondanger',
      '--panux-target-min',
    ]);
  });

  it("IconButton's inline-size and padding-inline rule is keyed on the doubled root class, so it beats Button's single-class rule in any stylesheet order, and it follows Button's root rule in icon-button.css and index.css (I-G3)", () => {
    // `.c.c` is specificity (0,2,0); Button's root rule is a single class (0,1,0).
    const { selector } = iconButtonRoot();
    expect(selector).toMatch(/^\.([\w-]+)\.\1$/);
    for (const name of ['icon-button', 'index']) {
      const rules = ruleList(readFileSync(join(outDir, `${name}.css`), 'utf-8'));
      const own = rules.findIndex((rule) => rule.startsWith(`${selector}{`));
      const buttonRoot = rules.findIndex(
        (rule) =>
          /^\.[\w-]+\{/.test(rule) && rule.includes('block-size: var(--panux-button-height)'),
      );
      expect(own, `${name}.css has the IconButton root rule`).toBeGreaterThan(-1);
      expect(buttonRoot, `${name}.css has Button's root rule`).toBeGreaterThan(-1);
      expect(own, `${name}.css orders IconButton after Button`).toBeGreaterThan(buttonRoot);
    }
  });

  it("IconButton's built CSS uses logical properties only: no physical edge, size or alignment property or value (I-G4)", () => {
    const css = iconButtonOwnCss();
    const properties = Array.from(css.matchAll(/(?:^|[\s{;])([a-z-]+)\s*:/gm)).map(
      (m) => m[1] ?? '',
    );
    // The three root declarations (the status-layer rule that added more is gone).
    expect(properties.length).toBeGreaterThanOrEqual(3);
    const physical = properties.filter(
      (name) =>
        !name.startsWith('--') &&
        (/(?:^|-)(?:left|right|top|bottom)(?:-|$)/.test(name) ||
          /^(?:min-|max-)?(?:width|height)$/.test(name) ||
          /^(?:margin|padding)-(?:left|right|top|bottom)$/.test(name)),
    );
    expect(physical).toEqual([]);
    expect(css).not.toMatch(/:\s*(left|right)\s*;/);
  });

  it("IconButton's root class carries the recipe debug id (panux-icon-button-<hash>), and no emitted class is named undefined (I-G5)", () => {
    const { className } = iconButtonRoot();
    expect(className).toMatch(/^panux-icon-button-[a-z0-9]+$/);
    for (const name of ['icon-button.css', 'index.css']) {
      expect(readFileSync(join(outDir, name), 'utf-8'), name).not.toMatch(/\.[\w-]*undefined/);
    }
  });

  it("IconButton's built CSS has no rule on Button's status layers and no font-size or gap declaration: the label text is not rendered, not hidden, and the layers still reserve their size through visibility (I-G6)", () => {
    const css = iconButtonOwnCss();
    const { className } = iconButtonRoot();
    // Exactly two rules, both on the doubled root: the square, and the error
    // tint (I-G8). The old approach (a descendant rule
    // `.root .layer { font-size: 0; gap: 0 }` on the three layers) must stay gone.
    const selectors = Array.from(css.matchAll(/\n(\.[^{}\n]+?)\s*\{/g), (m) => m[1]?.trim());
    expect(selectors).toEqual([
      `.${className}.${className}`,
      `.${className}.${className}[data-state=error]:not([data-disabled])`,
    ]);
    expect(css).not.toMatch(/font-size\s*:/);
    expect(css).not.toMatch(/(?<![-a-z])gap\s*:/);
    // The layers a glyph-only button relies on are still Button's hidden-until-active
    // layers: they keep their box (visibility, not display: none), so no layout shift.
    const buttonStylesheet = buttonCss();
    expect(buttonStylesheet).toMatch(/\.panux-pending-[\w-]+\s*\{\s*visibility:\s*hidden/);
    expect(buttonStylesheet).not.toMatch(/display:\s*none/);
  });

  /**
   * I-G8 (D2, icon-only error visibility): the error state of an icon-only
   * button is tinted, through exactly Button's four color variables, with the
   * danger solid fill and fg.onDanger (the pairings gated in
   * packages/tokens/src/primitives/colors.buttons.test.ts, 'icon-only error
   * tint'). The rule is on the doubled root class plus [data-state=error], and
   * `:not([data-disabled])` keeps a disabled button muted. Mutation: removing
   * the recipe rule, or reading another token, fails this guard.
   */
  it("IconButton's built CSS tints the error state: danger solid fill and fg.onDanger on the doubled root, skipped when disabled, present in icon-button.css, close-button.css and index.css (I-G8)", () => {
    const { className } = iconButtonRoot();
    const selector = `.${className}.${className}[data-state=error]:not([data-disabled])`;
    const bodies = new Set<string>();
    for (const name of ['icon-button', 'close-button', 'index']) {
      const rules = ruleList(readFileSync(join(outDir, `${name}.css`), 'utf-8'));
      const found = rules.filter((rule) => rule.startsWith(`${selector}{`));
      expect(found, `${name}.css has the error tint rule once`).toHaveLength(1);
      const own = rules.findIndex((rule) => rule.startsWith(`${selector}{`));
      const buttonRoot = rules.findIndex(
        (rule) =>
          /^\.[\w-]+\{/.test(rule) && rule.includes('block-size: var(--panux-button-height)'),
      );
      expect(own, `${name}.css orders the tint after Button's root`).toBeGreaterThan(buttonRoot);
      bodies.add((found[0] ?? '').slice(selector.length));
    }
    expect(bodies.size).toBe(1);
    expect([...bodies][0]).toBe(
      '{--panux-button-bg: var(--panux-danger-solid); --panux-button-bg-hover: var(--panux-danger-solid); --panux-button-fg: var(--panux-fg-ondanger); --panux-button-border-color: transparent;}',
    );
  });

  // =========================================================================
  // CloseButton (Buttons, B1) — real-build guards against the
  // compiled `close-button.css` / `close-button.js`. CloseButton composes
  // IconButton, which composes Button (COMPOSES above lists only the direct
  // import; the rules it re-emits are IconButton's and Button's), so
  // close-button.css holds those rule sets first and CloseButton's own rule
  // last; the guards read CloseButton's own chunk (after its vanilla-extract
  // chunk comment). Each was mutation-tested when written.
  // =========================================================================

  /** CloseButton's own compiled chunk of close-button.css (comments removed). */
  function closeButtonOwnCss(): string {
    const raw = readFileSync(join(outDir, 'close-button.css'), 'utf-8');
    const marker = raw.indexOf('CloseButton.css.ts.vanilla.css');
    if (marker < 0) throw new Error('close-button.css has no CloseButton.css.ts chunk');
    return raw
      .slice(marker)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .trim();
  }

  it("CloseButton's built CSS sizes only its own X glyph, at seven eighths of Button's icon size, on both axes (C-G1)", () => {
    const rules = Array.from(
      closeButtonOwnCss().matchAll(/(?:^|\n)([^{}\n]+)\{([^}]*)\}/g),
      (m) => ({
        selector: (m[1] ?? '').trim(),
        body: (m[2] ?? '').replace(/\s+/g, ' ').trim(),
      }),
    );
    expect(rules).toHaveLength(1);
    expect(rules[0]?.selector).toMatch(
      /^\.panux-close-button-[a-z0-9]+ svg\[data-panux-close-glyph\]$/,
    );
    expect(rules[0]?.body).toBe(
      'inline-size: calc(var(--panux-button-icon-size) * 0.875); block-size: calc(var(--panux-button-icon-size) * 0.875);',
    );
  });

  it("CloseButton's built CSS declares no custom property of its own and reads only Button's icon size (C-G2)", () => {
    const css = closeButtonOwnCss();
    expect(Array.from(css.matchAll(/(?:^|[\s{;])(--[a-zA-Z0-9-]+)\s*:/gm))).toEqual([]);
    expect(css).not.toContain('--panux-close-button');
    expect(Array.from(css.matchAll(/var\((--[\w-]+)\)/g), (m) => m[1])).toEqual([
      '--panux-button-icon-size',
      '--panux-button-icon-size',
    ]);
  });

  it("CloseButton's built CSS uses logical properties only: no physical edge, size or alignment property or value (C-G3)", () => {
    const css = closeButtonOwnCss();
    const properties = Array.from(css.matchAll(/(?:^|[\s{;])([a-z-]+)\s*:/gm)).map(
      (m) => m[1] ?? '',
    );
    expect(properties.length).toBeGreaterThanOrEqual(2);
    const physical = properties.filter(
      (name) =>
        !name.startsWith('--') &&
        (/(?:^|-)(?:left|right|top|bottom)(?:-|$)/.test(name) ||
          /^(?:min-|max-)?(?:width|height)$/.test(name) ||
          /^(?:margin|padding)-(?:left|right|top|bottom)$/.test(name)),
    );
    expect(physical).toEqual([]);
    expect(css).not.toMatch(/:\s*(left|right)\s*;/);
  });

  it("CloseButton's glyph rule is anchored on the recipe debug-id class (panux-close-button-<hash>), which the built module emits, and no emitted class is named undefined (C-G4)", () => {
    const match = /\.(panux-close-button-[a-z0-9]+) svg\[data-panux-close-glyph\]/.exec(
      closeButtonOwnCss(),
    );
    expect(match?.[1], 'the glyph rule is anchored on the debug-id class').toBeTruthy();
    expect(readFileSync(join(outDir, 'close-button.js'), 'utf-8')).toContain(
      match?.[1] ?? 'missing',
    );
    for (const name of ['close-button.css', 'index.css']) {
      expect(readFileSync(join(outDir, name), 'utf-8'), name).not.toMatch(/\.[\w-]*undefined/);
    }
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

  // =========================================================================
  // Prose (Phase 2 Typography component 9 of 9) — real-build guards G-P1
  // through G-P15 from the approved Prose plan, plus the RSC guard and the
  // naming-amendment guard. Each docblock records its own mutation. They read
  // the real compiled `prose.css` / `prose.js`.
  //
  // `Prose` is a cascade over descendants it does not render, which jsdom has no
  // engine for, so the compiled stylesheet is the only place its contract can
  // be proven (see testing-strategy.md §Style-engine helpers and cascade-only
  // components). The root class and the variant class names are read out of the
  // built `prose.js` (`proseBuiltRecipe`), the same output as the CSS, so the
  // lookup never depends on vitest and tsup hashing identically (the Blockquote
  // lesson). `prose.css` bundles no token CSS (the tokens ship their own
  // stylesheet), which G-P13 asserts, so every rule in it must belong to Prose.
  // =========================================================================

  interface CssRule {
    /** The enclosing at-rule preludes, outermost first, e.g. `@media (forced-colors: active)`. */
    conditions: string[];
    selector: string;
    declarations: Array<[string, string]>;
  }

  /** Splits `input` on `separator` at nesting depth 0 (parentheses, brackets and quotes). */
  function splitTopLevel(input: string, separator: string): string[] {
    const parts: string[] = [];
    let depth = 0;
    let quote = '';
    let current = '';
    for (const ch of input) {
      if (quote) {
        current += ch;
        if (ch === quote) quote = '';
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        current += ch;
        continue;
      }
      if (ch === '(' || ch === '[') depth += 1;
      if (ch === ')' || ch === ']') depth -= 1;
      if (ch === separator && depth === 0) {
        parts.push(current);
        current = '';
        continue;
      }
      current += ch;
    }
    parts.push(current);
    return parts.map((part) => part.trim()).filter(Boolean);
  }

  function parseDeclarations(body: string): Array<[string, string]> {
    return splitTopLevel(body, ';').map((declaration) => {
      const colon = declaration.indexOf(':');
      return [declaration.slice(0, colon).trim(), declaration.slice(colon + 1).trim()];
    });
  }

  /** Every style rule in `css` with its enclosing at-rule preludes; comments are stripped first. */
  function parseCssRules(css: string): CssRule[] {
    const source = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const rules: CssRule[] = [];
    const conditions: string[] = [];
    let prelude = '';
    let i = 0;
    while (i < source.length) {
      const ch = source[i];
      if (ch === '{') {
        const head = prelude.trim();
        prelude = '';
        if (head.startsWith('@')) {
          conditions.push(head);
          i += 1;
          continue;
        }
        const end = source.indexOf('}', i);
        rules.push({
          conditions: [...conditions],
          selector: head,
          declarations: parseDeclarations(source.slice(i + 1, end)),
        });
        i = end + 1;
        continue;
      }
      if (ch === '}') {
        conditions.pop();
        prelude = '';
        i += 1;
        continue;
      }
      prelude += ch;
      i += 1;
    }
    return rules;
  }

  type Specificity = [number, number, number];
  const addSpecificity = (a: Specificity, b: Specificity): Specificity => [
    a[0] + b[0],
    a[1] + b[1],
    a[2] + b[2],
  ];
  const compareSpecificity = (a: Specificity, b: Specificity): number =>
    a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

  /**
   * Specificity of ONE complex selector (no top-level commas), computed the way
   * the Selectors specification does: ids, then classes/attributes/pseudo-classes,
   * then types/pseudo-elements. `:where()` contributes nothing; `:is()`, `:not()`
   * and `:has()` take their most specific argument. Written here, with its own
   * self-test below, so no dependency is added.
   */
  function specificityOfComplex(selector: string): Specificity {
    let total: Specificity = [0, 0, 0];
    let i = 0;
    const isIdent = (c: string | undefined): boolean => c !== undefined && /[A-Za-z0-9_-]/.test(c);
    const readIdent = (): string => {
      const start = i;
      while (isIdent(selector[i])) i += 1;
      return selector.slice(start, i);
    };
    // `i` is at the opening bracket; returns the text inside and moves past the closing one.
    const readBalanced = (open: string, close: string): string => {
      let depth = 0;
      let quote = '';
      const start = i;
      for (; i < selector.length; i += 1) {
        const c = selector[i];
        if (quote) {
          if (c === quote) quote = '';
          continue;
        }
        if (c === '"' || c === "'") {
          quote = c;
          continue;
        }
        if (c === open) depth += 1;
        if (c === close) {
          depth -= 1;
          if (depth === 0) {
            i += 1;
            return selector.slice(start + 1, i - 1);
          }
        }
      }
      throw new Error(`unbalanced "${open}" in selector ${selector}`);
    };
    while (i < selector.length) {
      const c = selector[i] as string;
      if (/\s/.test(c) || c === '>' || c === '+' || c === '~' || c === '*') {
        i += 1;
      } else if (c === '.') {
        i += 1;
        readIdent();
        total = addSpecificity(total, [0, 1, 0]);
      } else if (c === '#') {
        i += 1;
        readIdent();
        total = addSpecificity(total, [1, 0, 0]);
      } else if (c === '[') {
        readBalanced('[', ']');
        total = addSpecificity(total, [0, 1, 0]);
      } else if (c === ':' && selector[i + 1] === ':') {
        i += 2;
        readIdent();
        if (selector[i] === '(') readBalanced('(', ')');
        total = addSpecificity(total, [0, 0, 1]);
      } else if (c === ':') {
        i += 1;
        const name = readIdent().toLowerCase();
        if (selector[i] === '(') {
          const args = readBalanced('(', ')');
          if (name === 'where') continue;
          if (name === 'is' || name === 'not' || name === 'has' || name === 'matches') {
            const highest = splitTopLevel(args, ',')
              .map(specificityOfComplex)
              .reduce<Specificity>(
                (max, next) => (compareSpecificity(next, max) > 0 ? next : max),
                [0, 0, 0],
              );
            total = addSpecificity(total, highest);
          } else {
            total = addSpecificity(total, [0, 1, 0]);
          }
        } else {
          total = addSpecificity(total, [0, 1, 0]);
        }
      } else if (isIdent(c)) {
        readIdent();
        total = addSpecificity(total, [0, 0, 1]);
      } else {
        throw new Error(`cannot compute specificity: unexpected "${c}" in selector ${selector}`);
      }
    }
    return total;
  }

  const specificityOfPart = (part: string): string => specificityOfComplex(part).join(',');

  /** The specificity calculator's own fixtures: it must be right before it is trusted. */
  it('the specificity calculator used by the Prose guards computes known selectors correctly (self-test)', () => {
    const fixtures: Array<[string, Specificity]> = [
      ['.a', [0, 1, 0]],
      ['.a .b', [0, 2, 0]],
      ['.a.a > * + *', [0, 2, 0]],
      ['.a.a > * + :is(h1, h2)', [0, 2, 1]],
      ['.a.a > :is(h1, h2) + *', [0, 2, 1]],
      ['.a.a > * + hr', [0, 2, 1]],
      [':where(.a) :where(h1)', [0, 0, 0]],
      [':where(.a) h1', [0, 0, 1]],
      [':where(.a) :where(h1):not(:where(.a [x], .a [x] *))', [0, 0, 0]],
      [':where(.a) :where(li):not(:where(.a [x], .a [x] *))::marker', [0, 0, 1]],
      [':where(.a) :where(a[href]:hover)', [0, 0, 0]],
      [':where(.a) :where(a[href]):hover', [0, 1, 0]],
      ['li::marker', [0, 0, 2]],
      ['a:hover', [0, 1, 1]],
      ['#x.y[z]', [1, 2, 0]],
      [':not(.a, #b)', [1, 0, 0]],
      [':is(h1, .a) + *', [0, 1, 0]],
      ['ol[type=a s]', [0, 1, 1]],
      [':where(.a) :where(ol[type=a s])', [0, 0, 0]],
    ];
    for (const [selector, expected] of fixtures) {
      expect(specificityOfComplex(selector), selector).toEqual(expected);
    }
    // The calculator really does tell the guarded forms apart.
    expect(
      compareSpecificity(specificityOfComplex('.a.a > *'), specificityOfComplex('.a')),
    ).toBeGreaterThan(0);
    expect(
      compareSpecificity(
        specificityOfComplex(':where(.a) h1'),
        specificityOfComplex(':where(.a) :where(h1)'),
      ),
    ).toBeGreaterThan(0);
  });

  type ProseBuilt = { base: string; variants: Record<string, Record<string, string>> };

  /** Prose's class names, read from the REAL build output, not by calling the recipe under vitest. */
  function proseBuiltRecipe(): ProseBuilt {
    const js = readFileSync(join(outDir, 'prose.js'), 'utf-8');
    const head =
      /var proseRecipe\d*\s*=\s*\w+\(\{\s*defaultClassName:\s*"([^"]+)",\s*variantClassNames:\s*(\{[\s\S]*?\}),\s*defaultVariants/.exec(
        js,
      );
    if (!head) throw new Error('prose.js has no proseRecipe createRuntimeFn call');
    const variants = JSON.parse(
      (head[2] ?? '{}').replace(/([{,]\s*)([A-Za-z]+):/g, '$1"$2":'),
    ) as Record<string, Record<string, string>>;
    return { base: (head[1] ?? '').split(' ')[0] ?? '', variants };
  }

  function proseCss(): string {
    return readFileSync(join(outDir, 'prose.css'), 'utf-8');
  }

  function proseRules(): CssRule[] {
    return parseCssRules(proseCss());
  }

  /** The exclusion every typographic rule carries, spelled exactly as it must appear. */
  function proseExclude(root: string): string {
    return `:not(:where(.${root} [data-prose-ignore], .${root} [data-prose-ignore] *))`;
  }

  const isTypographic = (rule: CssRule, root: string): boolean =>
    splitTopLevel(rule.selector, ',').every((part) => part.startsWith(`:where(.${root}) `));
  const isSpacing = (rule: CssRule, root: string): boolean =>
    splitTopLevel(rule.selector, ',').every((part) => part.startsWith(`.${root}.${root} `));

  /**
   * The element target of a typographic rule: the content of its first `:where()`
   * group after the root, e.g. `a[href]:hover`, or the whole remainder for the
   * rules whose target has two groups (`:where(li, blockquote, dd) > :where(* + *)`).
   */
  function typographicTarget(rule: CssRule, root: string): string {
    const rest = rule.selector
      .slice(`:where(.${root}) `.length)
      .replace(proseExclude(root), '')
      .replace(/::marker$/, '');
    if (rest.startsWith(':where(')) {
      let depth = 0;
      for (let i = 0; i < rest.length; i += 1) {
        if (rest[i] === '(') depth += 1;
        if (rest[i] === ')') {
          depth -= 1;
          if (depth === 0) return i === rest.length - 1 ? rest.slice(7, -1) : rest;
        }
      }
    }
    return rest;
  }

  const PROSE_VARS = [
    '--panux-prose-color',
    '--panux-prose-flow-space',
    '--panux-prose-font-size',
    '--panux-prose-h1-font-size',
    '--panux-prose-h2-font-size',
    '--panux-prose-h3-font-size',
    '--panux-prose-h4-font-size',
    '--panux-prose-h5-font-size',
    '--panux-prose-h6-font-size',
    '--panux-prose-heading-gap',
    '--panux-prose-heading-space',
    '--panux-prose-line-height',
    '--panux-prose-list-indent',
    '--panux-prose-measure',
  ];

  // The values the root seeds, as the compiled stylesheet spells them.
  const PROSE_SEEDS: Record<string, string> = {
    '--panux-prose-measure': 'var(--panux-measure-default)',
    '--panux-prose-color': 'var(--panux-fg-default)',
    '--panux-prose-font-size': 'var(--panux-font-size-md)',
    '--panux-prose-line-height': 'var(--panux-font-lineheight-normal)',
    '--panux-prose-flow-space': 'var(--panux-space-4)',
    '--panux-prose-heading-space': 'var(--panux-space-8)',
    '--panux-prose-heading-gap': 'var(--panux-space-3)',
    '--panux-prose-list-indent': 'var(--panux-space-6)',
    '--panux-prose-h1-font-size': 'var(--panux-font-size-4xl)',
    '--panux-prose-h2-font-size': 'var(--panux-font-size-3xl)',
    '--panux-prose-h3-font-size': 'var(--panux-font-size-2xl)',
    '--panux-prose-h4-font-size': 'var(--panux-font-size-xl)',
    '--panux-prose-h5-font-size': 'var(--panux-font-size-lg)',
    '--panux-prose-h6-font-size': 'var(--panux-font-size-md)',
  };

  const customProps = (rule: CssRule): string[] =>
    rule.declarations.map(([prop]) => prop).filter((prop) => prop.startsWith('--'));

  /**
   * G-P1 — Prose's fourteen-variable component-tier contract, against real
   * output: exactly the fourteen approved `--panux-prose-*` custom properties
   * are declared, hash-free; every one is declared in the root's own base rule
   * (so a nested Prose resets all of them) with its approved seed; and every
   * one is READ by a real (non-custom-property) declaration, since a declared
   * but unread variable would be dead contract.
   *
   * Mutation-tested: deleting one entry (`[proseVars.listIndent]`) from the
   * root's `base.vars` changed the declared set and failed the `toEqual`s;
   * removing the `paddingInlineStart: proseVars.listIndent` reads left the
   * variable declared but unread and failed the read assertion.
   */
  it("Prose's built CSS declares exactly the 14 approved --panux-prose-* custom properties, hash-free, all in the root's base rule, each read by a real declaration (G-P1)", () => {
    const rules = proseRules();
    const { base: root } = proseBuiltRecipe();

    const declared = [...new Set(rules.flatMap(customProps))].sort();
    expect(declared).toEqual(PROSE_VARS);
    for (const name of declared) {
      expect(name, `${name} is hashed or oddly named`).toMatch(
        /^--panux-prose-(?:[a-z]+|h[1-6])(?:-(?:[a-z]+|h[1-6]))*$/,
      );
    }

    const rootRule = rules.find(
      (rule) => rule.selector === `.${root}` && rule.conditions.length === 0,
    );
    expect(rootRule, 'root base rule').toBeDefined();
    expect(customProps(rootRule as CssRule).sort()).toEqual(PROSE_VARS);
    const seeded = Object.fromEntries((rootRule as CssRule).declarations);
    for (const [name, value] of Object.entries(PROSE_SEEDS)) {
      expect(seeded[name], `${name} seed`).toBe(value);
    }

    for (const name of PROSE_VARS) {
      const read = rules.some((rule) =>
        rule.declarations.some(
          ([prop, value]) => !prop.startsWith('--') && value.includes(`var(${name}`),
        ),
      );
      expect(read, `${name} is never read by a real declaration`).toBe(true);
    }
  });

  /**
   * G-P2 — every typographic rule is `:where(.R) :where(…)` and computes to
   * zero specificity, (0,0,1) for the `::marker` rule only. This is the
   * property that lets a Panux component's own class (0,1,0), or a consumer's
   * one-class override, win over Prose without `!important`.
   *
   * Mutation-tested: dropping the `:where()` around the element target in
   * `typographic()` (leaving `:where(.R) h1`) made every such rule (0,0,1) and
   * failed the specificity assertion.
   */
  it('every Prose typographic rule is :where(.R) :where(...) at zero specificity, (0,0,1) for ::marker only (G-P2)', () => {
    const { base: root } = proseBuiltRecipe();
    const typographic = proseRules().filter((rule) => isTypographic(rule, root));
    expect(typographic.length).toBeGreaterThan(40);

    const offenders: string[] = [];
    let markers = 0;
    for (const rule of typographic) {
      for (const part of splitTopLevel(rule.selector, ',')) {
        const isMarker = part.endsWith('::marker');
        if (isMarker) markers += 1;
        const expected = isMarker ? '0,0,1' : '0,0,0';
        if (specificityOfPart(part) !== expected) {
          offenders.push(`${part} computes (${specificityOfPart(part)}), expected (${expected})`);
        }
        const pseudoElements = part.replace(/:where\(.*\)/, '').match(/::[a-z-]+/g) ?? [];
        if (pseudoElements.some((p) => p !== '::marker'))
          offenders.push(`${part} has a pseudo-element`);
      }
    }
    expect(offenders).toEqual([]);
    expect(markers).toBe(1);
  });

  /**
   * G-P3 — the spacing rules are exactly five, all `.R.R > …`, at (0,2,0) or
   * (0,2,1), with the child combinator only (no descendant combinator below the
   * root), in a fixed order (a later rule beats an earlier one at equal
   * specificity), setting only `margin-block` / `margin-block-start`, outside
   * any at-rule. The doubled class is the one deliberate specificity raise: it
   * must beat a Panux component's own `margin: 0` (0,1,0) so a component as a
   * direct child still gets the rhythm.
   *
   * Mutation-tested: writing the first spacing selector with a single `.R`
   * ((0,1,0)) failed the specificity assertion; adding `margin-top` to a
   * spacing rule failed the property assertion; reordering the heading-gap rule
   * above the heading-space rule failed the exact-order assertion.
   */
  it('Prose spacing rules are exactly .R.R > … at (0,2,0)/(0,2,1), child combinator only, setting only margin-block* (G-P3)', () => {
    const { base: root } = proseBuiltRecipe();
    const RR = `.${root}.${root}`;
    const headings = ':is(h1, h2, h3, h4, h5, h6)';
    const spacing = proseRules().filter((rule) => isSpacing(rule, root));
    expect(
      spacing.map((rule) => ({
        selectors: splitTopLevel(rule.selector, ','),
        declarations: rule.declarations,
        conditions: rule.conditions,
      })),
    ).toEqual([
      { selectors: [`${RR} > *`], declarations: [['margin-block', '0']], conditions: [] },
      {
        selectors: [`${RR} > * + *`],
        declarations: [['margin-block-start', 'var(--panux-prose-flow-space)']],
        conditions: [],
      },
      {
        selectors: [`${RR} > * + ${headings}`],
        declarations: [['margin-block-start', 'var(--panux-prose-heading-space)']],
        conditions: [],
      },
      {
        selectors: [`${RR} > ${headings} + *`],
        declarations: [['margin-block-start', 'var(--panux-prose-heading-gap)']],
        conditions: [],
      },
      {
        selectors: [`${RR} > * + hr`, `${RR} > hr + *`],
        declarations: [['margin-block-start', 'var(--panux-prose-heading-space)']],
        conditions: [],
      },
    ]);

    const expectedSpecificity = ['0,2,0', '0,2,0', '0,2,1', '0,2,1', '0,2,1'];
    spacing.forEach((rule, index) => {
      for (const part of splitTopLevel(rule.selector, ',')) {
        expect(specificityOfPart(part), part).toBe(expectedSpecificity[index]);
        // Child combinator only: `.R.R`, `>`, a compound, optionally `+`, a compound.
        const tokens = splitTopLevel(part, ' ');
        expect([3, 5], part).toContain(tokens.length);
        expect(tokens[0]).toBe(RR);
        expect(tokens[1]).toBe('>');
        if (tokens.length === 5) expect(tokens[3]).toBe('+');
      }
    });
  });

  /**
   * G-P4 — no literal `.prose` class anywhere: that name belongs to Tailwind
   * Typography and Fumadocs, and emitting it would style (and be styled by)
   * their content. Every class Prose emits is a hashed `panux-…` name.
   *
   * Mutation-tested: adding `globalStyle('.prose', …)` to Prose.css.ts failed
   * the stylesheet assertion; renaming the root's debug id to `prose` is caught
   * by the `panux-` prefix assertion.
   */
  it('Prose emits no literal .prose class: the stylesheet has no .prose token and every class is a panux- name (G-P4)', () => {
    const css = proseCss().replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css).not.toMatch(/\.prose(?![A-Za-z0-9_-])/);
    const { base, variants } = proseBuiltRecipe();
    const classNames = [base, ...Object.values(variants).flatMap((steps) => Object.values(steps))];
    for (const className of classNames) {
      expect(className, 'class name').toMatch(/^panux-/);
      expect(className.split(' '), 'one class per step').toHaveLength(1);
    }
    for (const rule of proseRules()) {
      const tokens = rule.selector.match(/\.[A-Za-z_][\w-]*/g) ?? [];
      for (const token of tokens) expect(token, rule.selector).toMatch(/^\.panux-/);
    }
  });

  /**
   * G-P5 — no `not-prose` anywhere in the built stylesheet or script: Prose
   * honours only `data-prose-ignore`, scoped to its root. A Tailwind Typography
   * user puts `className="not-prose"` on the Prose root, which is that
   * utility's job; honouring it here, scoped or not, would hide a second,
   * undocumented opt-out. Also: no unscoped exclusion (the exclusion forms are
   * pinned exactly by G-P6).
   *
   * Mutation-tested: adding `:not(.not-prose)` to the exclusion, scoped or
   * unscoped, failed this test.
   */
  it('Prose honours no not-prose class: the built stylesheet and script contain none (G-P5)', () => {
    const js = readFileSync(join(outDir, 'prose.js'), 'utf-8');
    expect(proseCss()).not.toMatch(/not-prose/);
    expect(js).not.toMatch(/not-prose/);
  });

  /**
   * G-P6 — every exclusion is exactly the root-scoped form
   * `:not(:where(.R [data-prose-ignore], .R [data-prose-ignore] *))`, present
   * exactly once in every typographic rule and nowhere else. After removing
   * those exact occurrences, no `data-prose-ignore` remains in the stylesheet,
   * so there is no unscoped `[data-prose-ignore]` selector. The spacing rules
   * deliberately carry no exclusion (an island keeps its place in the rhythm).
   *
   * Mutation-tested: replacing `.R [data-prose-ignore]` with a bare
   * `[data-prose-ignore]` inside the exclusion failed the exact-form assertion;
   * a `globalStyle('[data-prose-ignore]', …)` failed the leftover assertion;
   * putting the exclusion on a spacing rule failed the spacing assertion.
   */
  it('every Prose exclusion is exactly the root-scoped data-prose-ignore form, once per typographic rule (G-P6)', () => {
    const { base: root } = proseBuiltRecipe();
    const exclude = proseExclude(root);
    const rules = proseRules();
    for (const rule of rules.filter((r) => isTypographic(r, root))) {
      for (const part of splitTopLevel(rule.selector, ',')) {
        expect(part.split(exclude).length - 1, part).toBe(1);
      }
    }
    for (const rule of rules.filter((r) => isSpacing(r, root))) {
      expect(rule.selector, 'spacing rules carry no exclusion').not.toContain('data-prose-ignore');
    }
    const leftover = proseCss().replaceAll(exclude, '');
    expect(leftover).not.toMatch(/data-prose-ignore/);
    expect(proseCss().split('data-prose-ignore').length - 1).toBe(
      2 * (proseCss().split(exclude).length - 1),
    );
  });

  /**
   * G-P6b — what the compiled exclusion actually matches, evaluated by jsdom's
   * selector engine against the REAL selector text from `prose.css` (not a
   * copy). An `h2` in a Prose root matches; an `h2` inside a
   * `data-prose-ignore` island, and the island element itself, do not; a Prose
   * nested directly in a Prose matches; and a Prose nested INSIDE an island does
   * not: the outer exclusion's `.R [data-prose-ignore] *` also covers the inner
   * root's descendants, which is the documented v1 limit (pinned by
   * the "Nested In Opt-Out Limit" story and the Prose JSDoc).
   *
   * Mutation-tested: dropping the descendant arm (`.R [data-prose-ignore] *`)
   * from the exclusion failed the island-descendant assertion; scoping the
   * exclusion to the nearest root instead made the nested-in-island case match,
   * which failed the documented-limit assertion.
   */
  it('the compiled exclusion skips an island and everything inside it, including a Prose nested inside the island (documented v1 limit) (G-P6b)', () => {
    const { base: root } = proseBuiltRecipe();
    const rule = proseRules().find(
      (r) =>
        isTypographic(r, root) && typographicTarget(r, root) === 'h2' && r.conditions.length === 0,
    );
    expect(rule, 'the h2 rule').toBeDefined();
    const selector = (rule as CssRule).selector;

    const { JSDOM } = createRequire(join(packageRoot, 'package.json'))('jsdom') as {
      JSDOM: new (html: string) => { window: { document: Document } };
    };
    const { document } = new JSDOM(
      `<div class="${root}">
        <h2 id="plain">plain</h2>
        <div data-prose-ignore id="island"><h2 id="inside">inside</h2></div>
        <h2 data-prose-ignore id="ignored-heading">ignored</h2>
        <div class="${root}"><h2 id="nested">nested</h2></div>
        <div data-prose-ignore><div class="${root}"><h2 id="nested-in-island">nested in island</h2></div></div>
      </div>
      <h2 id="outside">outside any root</h2>`,
    ).window;
    const matches = (id: string): boolean =>
      (document.getElementById(id) as Element).matches(selector);

    expect(matches('plain')).toBe(true);
    expect(matches('inside')).toBe(false);
    expect(matches('ignored-heading')).toBe(false);
    expect(matches('nested')).toBe(true);
    // The documented v1 limit: unstyled, because the OUTER exclusion also covers it.
    expect(matches('nested-in-island')).toBe(false);
    expect(matches('outside')).toBe(false);
  }, 60_000);

  /**
   * G-P7 — logical properties, with three documented exceptions. No physical left/right/top/bottom property
   * (`margin-top`, `padding-left`, `border-bottom-width`, `top`, …), no physical
   * `width`/`height` family, and no `left`/`right` value, so every edge flips
   * under `dir="rtl"`. Three documented exceptions: `overflow-x: auto` on `pre` (no widely supported logical form), `caption-side: bottom` (no
   * widely supported logical value yet) and the `top`/`bottom` keywords of
   * `vertical-align`, which are not directional.
   *
   * Mutation-tested: adding `paddingLeft` failed the property assertion;
   * `textAlign: 'left'` failed the value assertion; `maxWidth` failed the
   * physical-size assertion; `overflowX: 'auto'` on `figure`, `overflowY: 'auto'` on
   * `pre`, and `overflowX: 'auto'` on the inline-code rule (a substring allowlist
   * had exempted it) each failed the property assertion.
   */
  it('Prose declares no physical left/right/top/bottom/width/height property or left/right value (G-P7)', () => {
    const { base: root } = proseBuiltRecipe();
    const properties: string[] = [];
    const values: string[] = [];
    for (const rule of proseRules()) {
      for (const [prop, value] of rule.declarations) {
        if (prop.startsWith('--')) continue;
        if (prop === 'caption-side' && value === 'bottom') continue;
        // `overflow-x` on `pre` is the one other physical property: `overflow-inline` is not
        // widely supported yet, and a code block scrolls horizontally in every writing mode we ship.
        if (
          prop === 'overflow-x' &&
          value === 'auto' &&
          rule.conditions.length === 0 &&
          isTypographic(rule, root) &&
          typographicTarget(rule, root) === 'pre'
        )
          continue;
        if (/^overflow-[xy]$/.test(prop)) properties.push(`${rule.selector} { ${prop} }`);
        if (/(^|-)(left|right|top|bottom)(-|$)/.test(prop))
          properties.push(`${rule.selector} { ${prop} }`);
        if (/^(min-|max-)?(width|height)$/.test(prop))
          properties.push(`${rule.selector} { ${prop} }`);
        if (prop !== 'vertical-align' && /\b(left|right)\b/.test(value))
          values.push(`${prop}: ${value}`);
      }
    }
    expect(properties).toEqual([]);
    expect(values).toEqual([]);
  });

  /**
   * G-P8 — every `var(--panux-prose-*)` reference is to one of the declared
   * variables, so a typo in a read (`--panux-prose-flow-spaces`) cannot silently
   * resolve to nothing.
   *
   * Mutation-tested: misspelling the variable in one `globalStyle` read via a
   * string literal failed this test.
   */
  it('every var(--panux-prose-*) reference in the built stylesheet is a declared variable (G-P8)', () => {
    const referenced = [
      ...new Set([...proseCss().matchAll(/var\((--panux-prose-[a-z0-9-]+)/g)].map((m) => m[1])),
    ].sort();
    expect(referenced.length).toBeGreaterThan(0);
    for (const name of referenced) expect(PROSE_VARS, `${name} is not declared`).toContain(name);
  });

  /**
   * G-P9 — no generated content: no `content` or `quotes` declaration and no
   * `::before`/`::after` selector, so quotation marks and decorations are the
   * author's. `font-style` appears exactly once, `italic`, on the `em` rule.
   *
   * Mutation-tested: adding `content: '"\\201C"'` or `quotes: 'none'` failed the
   * declaration assertion; `fontStyle: 'italic'` on `blockquote` failed the
   * font-style assertion.
   */
  it('Prose generates no content or quotes, and font-style appears only as italic on the em rule (G-P9)', () => {
    const { base: root } = proseBuiltRecipe();
    const rules = proseRules();
    const generated = rules.flatMap((rule) =>
      rule.declarations.filter(([prop]) => prop === 'content' || prop === 'quotes'),
    );
    expect(generated).toEqual([]);
    expect(rules.filter((rule) => /::?(before|after)\b/.test(rule.selector))).toEqual([]);
    const italics = rules.flatMap((rule) =>
      rule.declarations
        .filter(([prop]) => prop === 'font-style')
        .map(([, value]) => [
          isTypographic(rule, root) ? typographicTarget(rule, root) : rule.selector,
          value,
        ]),
    );
    expect(italics).toEqual([['em', 'italic']]);
  });

  /**
   * G-P10 — the F4 helper, proven on `a[href]` against real output: the base
   * rule carries the shared `link` role, `:hover` changes the underline
   * thickness only (to the `thin` border-width token), `:focus-visible` draws
   * the outline from the focus-ring tokens, an `@media (forced-colors: active)`
   * rule for `a[href]:focus-visible` uses `Highlight` (the block vanilla-extract
   * would drop silently for a global rule), and every pseudo sits INSIDE the
   * `:where()` — no selector has a pseudo-class after the `:where()` group.
   *
   * Mutation-tested: deleting the `@media` pseudo recursion in `splitStyleRule`
   * removed the forced-colors rule and failed the forced-colors assertion (and
   * the conservation test in `splitStyleRule.test.ts`); dropping the `:hover`
   * key from a copy of `link` failed the hover assertion.
   */
  it('Prose gives a[href] the shared link role, hover thickness, focus-visible ring and a forced-colors Highlight outline, all inside the :where (G-P10)', () => {
    const { base: root } = proseBuiltRecipe();
    const rules = proseRules().filter((rule) => isTypographic(rule, root));
    const forTarget = (target: string, media = ''): CssRule[] =>
      rules.filter(
        (rule) => typographicTarget(rule, root) === target && rule.conditions.join(' ') === media,
      );
    const decl = (rule: CssRule | undefined): Record<string, string> =>
      Object.fromEntries(rule?.declarations ?? []);

    const base = decl(forTarget('a[href]')[0]);
    expect(base).toMatchObject({
      color: 'var(--panux-accent-text)',
      'text-decoration-line': 'underline',
      'text-decoration-thickness': 'var(--panux-borderwidth-hairline)',
      'text-underline-offset': 'var(--panux-font-underlineoffset-normal)',
    });
    expect(decl(forTarget('a[href]:hover')[0])).toEqual({
      'text-decoration-thickness': 'var(--panux-borderwidth-thin)',
    });
    expect(decl(forTarget('a[href]:focus-visible')[0])).toEqual({
      outline: 'var(--panux-focusring-width) solid var(--panux-focusring)',
      'outline-offset': 'var(--panux-focusring-offset)',
    });
    expect(decl(forTarget('a[href]:focus-visible', '@media (forced-colors: active)')[0])).toEqual({
      outline: 'var(--panux-focusring-width) solid Highlight',
      'outline-offset': 'var(--panux-focusring-offset)',
    });

    // Order: the base rule precedes its pseudo rules, so a pseudo wins at equal specificity.
    const order = rules
      .filter((rule) => rule.conditions.length === 0)
      .map((rule) => typographicTarget(rule, root));
    expect(order.indexOf('a[href]')).toBeLessThan(order.indexOf('a[href]:hover'));
    expect(order.indexOf('a[href]')).toBeLessThan(order.indexOf('a[href]:focus-visible'));

    // No pseudo-class after the :where() group on any typographic selector.
    const exclude = proseExclude(root);
    for (const rule of rules) {
      for (const part of splitTopLevel(rule.selector, ',')) {
        const withoutPseudoElement = part.replace(/::marker$/, '');
        const withoutExclusion = withoutPseudoElement.replace(exclude, '');
        expect(withoutExclusion.endsWith(')'), part).toBe(true);
      }
    }
  });

  /**
   * G-P11 — cascade subset. A Panux component inside Prose beats
   * Prose by specificity ((0,1,0) over (0,0,0)), but only for the properties it
   * declares itself. So for each element/component pair, every property Prose
   * declares (per state and media condition) must also be declared by the
   * component; a property Prose set alone would show through the component.
   * Shorthands count as covering their longhands (`margin` covers
   * `margin-block-start`). This replaces any class-based exclusion of Panux
   * components: there is none, and no `[class*=panux-]` selector either.
   *
   * Mutation-tested: adding `word-break: break-all` to Prose's `p` rule (a property
   * `Text` does not declare) and adding `text-transform: uppercase` to an `em` rule
   * (a property `Em` does not declare) each failed this test with the property named
   * in `missing`; both mutations were reverted and `Prose.css.ts` hashed identical.
   * Known limit: the component's property set is every rule in its stylesheet, variant
   * steps included, so a property a component declares only in a non-default variant
   * would hide a Prose leak at the default size (tracked as PR-6 in PROGRESS).
   */
  it('every property Prose declares for an element is also declared by the matching Panux component (G-P11)', () => {
    const { base: root } = proseBuiltRecipe();
    const proseTyped = proseRules().filter((rule) => isTypographic(rule, root));

    const stateOf = (target: string): string => {
      const m = /((?::[a-z-]+)+)$/.exec(target.replace(/\([^)]*\)/g, ''));
      return m?.[1] ?? '';
    };
    const keyOf = (state: string, conditions: string[], prop: string): string =>
      `${state}|${conditions.join(' ')}|${prop}`;
    const covers = (have: Set<string>, key: string): boolean => {
      const [state = '', media = '', prop = ''] = key.split('|');
      for (const candidate of have) {
        const [s, m, p = ''] = candidate.split('|');
        if (s === state && m === media && (p === prop || prop.startsWith(`${p}-`))) return true;
      }
      return false;
    };

    const pairs: Array<{ name: string; targets: string[]; css: string; part?: BlockquotePart }> = [
      {
        name: 'a[href] -> Link',
        targets: ['a[href]', 'a[href]:hover', 'a[href]:focus-visible'],
        css: 'link.css',
      },
      { name: ':not(pre) > code -> Code', targets: [':not(pre) > code'], css: 'code.css' },
      { name: 'mark -> Mark', targets: ['mark'], css: 'mark.css' },
      { name: 'em -> Em', targets: ['em'], css: 'em.css' },
      {
        name: 'h1-h6 -> Heading',
        targets: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
        css: 'heading.css',
      },
      { name: 'p -> Text', targets: ['p'], css: 'text.css' },
      {
        name: 'blockquote -> Blockquote.Content',
        targets: ['blockquote'],
        css: 'blockquote.css',
        part: 'Content',
      },
      {
        name: 'figure -> Blockquote.Root',
        targets: ['figure'],
        css: 'blockquote.css',
        part: 'Root',
      },
      {
        name: 'figcaption -> Blockquote.Caption',
        targets: ['figcaption'],
        css: 'blockquote.css',
        part: 'Caption',
      },
    ];

    for (const { name, targets, css, part } of pairs) {
      const prose = new Set<string>();
      for (const rule of proseTyped) {
        const target = typographicTarget(rule, root);
        if (!targets.includes(target)) continue;
        for (const [prop] of rule.declarations) {
          if (prop.startsWith('--')) continue;
          prose.add(keyOf(stateOf(target), rule.conditions, prop));
        }
      }
      expect(prose.size, `${name}: Prose declares nothing for it`).toBeGreaterThan(0);

      let componentRules = parseCssRules(readFileSync(join(outDir, css), 'utf-8'));
      if (part) {
        const partBase = blockquoteBuiltRecipe(part).base;
        componentRules = componentRules.filter((rule) => rule.selector === `.${partBase}`);
      }
      const component = new Set<string>();
      for (const rule of componentRules) {
        const target = rule.selector.replace(/^\.[\w-]+/, '');
        for (const [prop] of rule.declarations) {
          if (prop.startsWith('--')) continue;
          component.add(keyOf(stateOf(`x${target}`), rule.conditions, prop));
        }
      }

      const missing = [...prose].filter((key) => !covers(component, key));
      expect(missing, `${name}: properties Prose declares that the component does not`).toEqual([]);
    }

    // And the selectors themselves: no class-based exclusion of Panux components.
    const css = proseCss();
    expect(css).not.toMatch(/\[class[*^$|~]?=/);
    expect(css).not.toMatch(/panux-ui-theme|\[data-panux/);
  });

  /**
   * G-P11 (D1 pairs) — the same cascade-subset rule as the test above, for the D1
   * Data Display components, whose shared fragments live in `styles/kbd.ts`, `list.ts`,
   * `descriptionList.ts` and `table.ts` (Prose calls them with today's token values).
   * Each row has two halves:
   *
   * 1. The PROSE half runs now: the properties Prose declares for the target (per
   *    state, media condition and `::marker`) are pinned exactly, so a property added
   *    to a fragment turns the row red until it is a conscious edit that is mirrored in
   *    the component (the foundation-time mutation proof: adding `word-break` to
   *    `kbdRule` fails the kbd row with the new property named).
   * 2. The COMPONENT half is PENDING (the row is skipped) until the component's CSS file
   *    exists in the real build (`kbd.css`, `list.css`, `data-list.css`, `card.css`;
   *    `table.css` is built by D3). From then on every Prose property must be
   *    declared by the part's base class (a shorthand covers its longhands). The part's
   *    class is read from the built `<name>.js`, from the recipe named in `recipe`
   *    (`<component><Part>Recipe`, the Blockquote convention); a missing recipe is a named
   *    error, and the implementer renames the row, not the guard.
   *
   * Shorthand rule (the reason the kbd factory emits `border`): a declared shorthand
   * covers its longhands but not the reverse.
   */
  type D1Pair = {
    name: string;
    /** The component source directory under `src/`; the component half runs once `src/<dir>/<dir>.tsx` exists. */
    dir: string;
    targets: string[];
    css: string;
    recipe: string;
    /** The exact `state|media|property` keys Prose declares for the targets. */
    pinned: string[];
  };
  const D1_PAIRS: D1Pair[] = [
    {
      name: 'kbd -> Kbd',
      targets: ['kbd'],
      dir: 'Kbd',
      css: 'kbd.css',
      recipe: 'kbdRecipe',
      pinned: [
        '||background-color',
        '||border',
        '||border-block-end-width',
        '||border-radius',
        '||color',
        '||font-family',
        '||padding-inline',
      ],
    },
    {
      name: 'ul, ol / ul / ol:not([type]) -> List.Root',
      targets: ['ul, ol', 'ul', 'ol:not([type])'],
      dir: 'List',
      css: 'list.css',
      recipe: 'listRootRecipe',
      pinned: ['||list-style-type', '||margin', '||padding-inline-start'],
    },
    {
      name: 'li -> List.Item',
      targets: ['li'],
      dir: 'List',
      css: 'list.css',
      recipe: 'listItemRecipe',
      pinned: ['||margin'],
    },
    {
      name: 'li::marker -> List.Item',
      targets: ['li::marker'],
      dir: 'List',
      css: 'list.css',
      recipe: 'listItemRecipe',
      pinned: ['::marker||color'],
    },
    {
      name: 'dl -> DataList.Root',
      targets: ['dl'],
      dir: 'DataList',
      css: 'data-list.css',
      recipe: 'dataListRootRecipe',
      pinned: ['||margin'],
    },
    {
      name: 'dt -> DataList.Label',
      targets: ['dt'],
      dir: 'DataList',
      css: 'data-list.css',
      recipe: 'dataListLabelRecipe',
      pinned: ['||font-weight'],
    },
    {
      name: 'dd -> DataList.Value',
      targets: ['dd'],
      dir: 'DataList',
      css: 'data-list.css',
      recipe: 'dataListValueRecipe',
      pinned: ['||margin', '||padding-inline-start'],
    },
    {
      name: 'h1-h6 -> Card.Title',
      targets: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
      dir: 'Card',
      css: 'card.css',
      recipe: 'cardTitleRecipe',
      pinned: ['||font-size', '||font-weight', '||letter-spacing', '||line-height', '||margin'],
    },
    {
      name: 'p -> Card.Description',
      targets: ['p'],
      dir: 'Card',
      css: 'card.css',
      recipe: 'cardDescriptionRecipe',
      pinned: ['||margin'],
    },
    // The Table family (D3): the Prose half and the component half both run.
    {
      name: 'table -> Table.Root',
      targets: ['table'],
      dir: 'Table',
      css: 'table.css',
      recipe: 'tableRootRecipe',
      pinned: ['||border-collapse', '||inline-size'],
    },
    {
      name: 'th, td -> Table.Cell',
      targets: ['th, td'],
      dir: 'Table',
      css: 'table.css',
      recipe: 'tableCellRecipe',
      pinned: [
        '||border-block-end',
        '||padding-block',
        '||padding-inline',
        '||text-align',
        '||vertical-align',
      ],
    },
    {
      name: 'th, td -> Table.HeaderCell',
      targets: ['th, td'],
      dir: 'Table',
      css: 'table.css',
      recipe: 'tableHeaderCellRecipe',
      pinned: [
        '||border-block-end',
        '||padding-block',
        '||padding-inline',
        '||text-align',
        '||vertical-align',
      ],
    },
    {
      name: 'th -> Table.HeaderCell',
      targets: ['th'],
      dir: 'Table',
      css: 'table.css',
      recipe: 'tableHeaderCellRecipe',
      pinned: ['||font-weight'],
    },
    {
      name: 'caption -> Table.Caption',
      targets: ['caption'],
      dir: 'Table',
      css: 'table.css',
      recipe: 'tableCaptionRecipe',
      pinned: ['||caption-side', '||color', '||font-size', '||padding-block-start', '||text-align'],
    },
  ];

  /**
   * Whether a declared property set covers a Prose key: the same state and media, and the same property or a
   * shorthand of it. `border` resets width, style, colour and image but NOT `border-radius`, `border-collapse`
   * or `border-spacing`, so a prefix match alone would let a component that declares only `border` pass for
   * Prose's `border-radius` (a wrong pass the guard exists to prevent).
   */
  const NOT_COVERED_BY_BORDER = /^border-(?:radius|collapse|spacing)$/;
  const d1Covers = (component: Set<string>, key: string): boolean => {
    const [state = '', media = '', prop = ''] = key.split('|');
    return [...component].some((candidate) => {
      const [s, m, p = ''] = candidate.split('|');
      if (s !== state || m !== media) return false;
      if (p === prop) return true;
      if (p === 'border' && NOT_COVERED_BY_BORDER.test(prop)) return false;
      return prop.startsWith(`${p}-`);
    });
  };

  it('the D1 shorthand cover rule: a shorthand covers its longhands, never the reverse, and `border` does not cover border-radius (G-P11 guard proof)', () => {
    expect(d1Covers(new Set(['||border']), '||border-block-end-width')).toBe(true);
    expect(d1Covers(new Set(['||border']), '||border-radius')).toBe(false);
    expect(d1Covers(new Set(['||border']), '||border-collapse')).toBe(false);
    expect(d1Covers(new Set(['||border-radius']), '||border-radius')).toBe(true);
    expect(d1Covers(new Set(['||border-block-end-width']), '||border')).toBe(false);
    expect(d1Covers(new Set(['||padding-inline']), '||padding-inline-start')).toBe(true);
    expect(d1Covers(new Set(['||padding-inline-start']), '||padding-inline')).toBe(false);
    expect(d1Covers(new Set(['||font']), '||font-family')).toBe(true);
    expect(d1Covers(new Set(['||margin']), '::marker||margin')).toBe(false);
    expect(d1Covers(new Set(['||margin']), '|(min-width: 1px)|margin')).toBe(false);
    expect(d1Covers(new Set(), '||margin')).toBe(false);
  });

  // A state is a trailing pseudo-class or `::marker`; `:not([type])` is a selection, not a state.
  const d1StateOf = (target: string): string => {
    const m = /((?::{1,2}[a-z-]+)+)$/.exec(
      target.replace(/:not\([^)]*\)/g, '').replace(/\([^)]*\)/g, ''),
    );
    return m?.[1] ?? '';
  };
  const d1KeyOf = (state: string, conditions: string[], prop: string): string =>
    `${state}|${conditions.join(' ')}|${prop}`;
  const d1ProseKeys = (pair: D1Pair): Set<string> => {
    const { base: root } = proseBuiltRecipe();
    const prose = new Set<string>();
    for (const rule of proseRules().filter((r) => isTypographic(r, root))) {
      const marker = rule.selector.endsWith('::marker') ? '::marker' : '';
      const target = typographicTarget(rule, root) + marker;
      if (!pair.targets.includes(target)) continue;
      for (const [prop] of rule.declarations) {
        if (prop.startsWith('--')) continue;
        prose.add(d1KeyOf(d1StateOf(target), rule.conditions, prop));
      }
    }
    return prose;
  };

  for (const pair of D1_PAIRS) {
    // The Prose half always runs.
    it(`Prose declares exactly the pinned properties for ${pair.name} (G-P11, D1, Prose half)`, () => {
      expect([...d1ProseKeys(pair)].sort(), `${pair.name}: properties Prose declares`).toEqual(
        [...pair.pinned].sort(),
      );
    });

    // The component half is PENDING (skipped) until `src/<dir>/<dir>.tsx` exists; from then on a missing
    // built CSS file is a named hard error, not a skip.
    it.skipIf(!existsSync(join(packageRoot, 'src', pair.dir, `${pair.dir}.tsx`)))(
      `the ${pair.dir} component declares every property Prose declares for ${pair.name} (G-P11, D1, component half; PENDING until src/${pair.dir} exists)`,
      () => {
        if (!existsSync(join(outDir, pair.css))) {
          throw new Error(
            `src/${pair.dir}/${pair.dir}.tsx exists but the build has no ${pair.css}`,
          );
        }
        const prose = d1ProseKeys(pair);
        const js = readFileSync(join(outDir, pair.css.replace(/\.css$/, '.js')), 'utf-8');
        const head = new RegExp(
          String.raw`var ${pair.recipe}\d*\s*=\s*\w+\(\{\s*defaultClassName:\s*"([^"]+)"`,
        ).exec(js);
        if (!head) throw new Error(`${pair.css} has no ${pair.recipe} createRuntimeFn call`);
        const base = (head[1] ?? '').split(' ')[0] ?? '';

        const component = new Set<string>();
        for (const rule of parseCssRules(readFileSync(join(outDir, pair.css), 'utf-8'))) {
          const own = splitTopLevel(rule.selector, ',').filter((part) =>
            new RegExp(String.raw`^\.${base}(?![\w-])`).test(part),
          );
          for (const part of own) {
            const target = part.replace(/^\.[\w-]+/, '');
            for (const [prop] of rule.declarations) {
              if (prop.startsWith('--')) continue;
              component.add(d1KeyOf(d1StateOf(`x${target}`), rule.conditions, prop));
            }
          }
        }
        expect(
          [...prose].filter((key) => !d1Covers(component, key)),
          `${pair.name}: properties Prose declares that the component does not`,
        ).toEqual([]);
      },
    );
  }

  /**
   * G-P12 — preflight independence. Every property a browser stylesheet or a
   * Tailwind preflight would otherwise decide is declared by Prose itself for
   * the element that needs it, so the rendering never depends on a preflight
   * (Storybook, which has none, is the reference rendering). Checked per
   * element against the typographic rules of the compiled stylesheet.
   *
   * Mutation-tested: deleting `listStyleType: 'disc'` from the `ul` rule failed
   * the list-style-type row; deleting `margin: 0` from the `figure` rule failed
   * the margin row; deleting `borderCollapse` failed the table row. The `ol` row
   * names `ol:not([type])` on purpose: the test titled "no ol rule uses the
   * attribute-selector "s" flag, and list-style-type is declared on an untyped ol
   * only" pins that no bare `ol` rule sets `list-style-type`.
   */
  it('Prose declares every UA/preflight-dependent property itself (G-P12)', () => {
    const { base: root } = proseBuiltRecipe();
    const typed = proseRules().filter(
      (rule) => isTypographic(rule, root) && rule.conditions.length === 0,
    );
    const declares = (element: string, props: string[]): boolean =>
      typed.some(
        (rule) =>
          splitTopLevel(typographicTarget(rule, root), ',').includes(element) &&
          rule.declarations.some(([prop]) => props.includes(prop)),
      );

    const expectations: Array<[string[], string[]]> = [
      [
        [
          'p',
          'h1',
          'h2',
          'h3',
          'h4',
          'h5',
          'h6',
          'ul',
          'ol',
          'blockquote',
          'figure',
          'pre',
          'dl',
          'hr',
          'li',
        ],
        ['margin'],
      ],
      [['dd'], ['margin', 'margin-inline-start']],
      // `ol` is declared as `ol:not([type])` only (a typed list keeps the browser's
      // mapping of its `type` attribute, which an unconditional `ol` rule would override).
      [['ul', 'ol:not([type])'], ['list-style-type']],
      [['ul', 'ol', 'dd'], ['padding-inline-start']],
      [['table'], ['border-collapse']],
      [['img', 'video'], ['display']],
      [['sub', 'sup'], ['font-size']],
      [['sub', 'sup'], ['line-height']],
      [['sub', 'sup'], ['position']],
      [['sub', 'sup'], ['vertical-align']],
      [['small'], ['font-size']],
    ];
    const missing: string[] = [];
    for (const [elements, props] of expectations) {
      for (const element of elements) {
        if (!declares(element, props)) missing.push(`${element}: ${props.join(' | ')}`);
      }
    }
    expect(missing).toEqual([]);
  });

  /**
   * G-P12b — running text inherits its colour from the root. Paragraphs, headings,
   * lists and table cells never set `color`; only the elements that carry their
   * own surface or role do (links, mark, inline code, pre, kbd, blockquote,
   * figcaption, caption and the list marker).
   *
   * Mutation-tested: adding `color: 'red'` to the `li` rule failed this test.
   */
  it('Prose sets no color on running text: p, headings, lists, dd, dt and table cells inherit it (G-P12b)', () => {
    const { base: root } = proseBuiltRecipe();
    const typed = proseRules().filter((rule) => isTypographic(rule, root));
    const running = [
      'p',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'ul',
      'ol',
      'li',
      'dl',
      'dt',
      'dd',
      'th',
      'td',
      'strong',
      'b',
      'table',
    ];
    const offenders: string[] = [];
    for (const rule of typed) {
      if (!rule.declarations.some(([prop]) => prop === 'color')) continue;
      const targets = splitTopLevel(typographicTarget(rule, root), ',');
      for (const element of running) {
        if (targets.includes(element) && !rule.selector.includes('::marker'))
          offenders.push(element);
      }
    }
    expect(offenders).toEqual([]);
  });

  /**
   * G-P13 — containment. Every rule in `prose.css` belongs to Prose: each
   * selector contains the root class, so nothing leaks onto the page (no bare
   * element selector, no `:root`, no `body`). The only at-rules are the two
   * media blocks (forced colors and print). The stylesheet bundles no token CSS
   * (no custom property other than the fourteen), and the rule count stays in
   * sanity bounds, so an accidental flood of rules fails loudly.
   *
   * Mutation-tested: adding `globalStyle('body', { margin: 0 })` to Prose.css.ts
   * failed the containment assertion.
   */
  it('every rule in prose.css contains the Prose root class, and nothing leaks globally (G-P13)', () => {
    const { base: root, variants } = proseBuiltRecipe();
    const rules = proseRules();
    const variantClasses = Object.values(variants).flatMap((steps) => Object.values(steps));
    const leaks: string[] = [];
    for (const rule of rules) {
      for (const part of splitTopLevel(rule.selector, ',')) {
        const tokens = part.match(/\.[A-Za-z_][\w-]*/g) ?? [];
        const owned = tokens.some(
          (token) => token === `.${root}` || variantClasses.includes(token.slice(1)),
        );
        if (!owned) leaks.push(part);
      }
    }
    expect(leaks).toEqual([]);

    const unclassified = rules.filter(
      (rule) =>
        rule.selector !== `.${root}` &&
        !variantClasses.some((cls) => rule.selector === `.${cls}`) &&
        !isTypographic(rule, root) &&
        !isSpacing(rule, root),
    );
    expect(unclassified.map((rule) => rule.selector)).toEqual([]);

    expect([...new Set(rules.flatMap((rule) => rule.conditions))].sort()).toEqual([
      '@media (forced-colors: active)',
      '@media print',
    ]);
    expect(rules.length).toBeGreaterThanOrEqual(60);
    expect(rules.length).toBeLessThanOrEqual(110);
    expect(proseCss()).not.toMatch(/@font-face|@keyframes|@property|@import|:root/);
  });

  /**
   * G-P14 — each size and measure step assigns exactly its approved custom
   * properties, with the approved values, and nothing else; the two default
   * steps (`size.md`, `measure.default`) emit no rule at all. This is what makes
   * `lg` one step larger everywhere and each measure a different cap, against
   * real output.
   *
   * Mutation-tested: pointing `lg`'s `h2` at `fontSize['3xl']` instead of
   * `4xl` failed the size/lg assertion; giving `md` or `default` a variable
   * failed the no-rule assertion; making `wide` assign the `narrow` token failed
   * the measure/wide assertion.
   */
  it('every Prose size and measure step assigns exactly its approved custom properties, and the md and default steps emit no rule (G-P14)', () => {
    const rules = proseRules();
    const { variants } = proseBuiltRecipe();
    const expected: Record<string, Record<string, Record<string, string> | null>> = {
      size: {
        md: null,
        lg: {
          '--panux-prose-font-size': 'var(--panux-font-size-lg)',
          '--panux-prose-flow-space': 'var(--panux-space-5)',
          '--panux-prose-heading-space': 'var(--panux-space-10)',
          '--panux-prose-heading-gap': 'var(--panux-space-4)',
          '--panux-prose-h1-font-size': 'var(--panux-font-size-5xl)',
          '--panux-prose-h2-font-size': 'var(--panux-font-size-4xl)',
          '--panux-prose-h3-font-size': 'var(--panux-font-size-3xl)',
          '--panux-prose-h4-font-size': 'var(--panux-font-size-2xl)',
          '--panux-prose-h5-font-size': 'var(--panux-font-size-xl)',
          '--panux-prose-h6-font-size': 'var(--panux-font-size-lg)',
        },
      },
      measure: {
        narrow: { '--panux-prose-measure': 'var(--panux-measure-narrow)' },
        default: null,
        wide: { '--panux-prose-measure': 'var(--panux-measure-wide)' },
        none: { '--panux-prose-measure': 'none' },
      },
    };
    expect(Object.keys(variants).sort()).toEqual(Object.keys(expected).sort());
    for (const [axis, steps] of Object.entries(expected)) {
      expect(Object.keys(variants[axis] ?? {}).sort(), `${axis} steps`).toEqual(
        Object.keys(steps).sort(),
      );
      for (const [value, assignments] of Object.entries(steps)) {
        const className = variants[axis]?.[value] as string;
        const matching = rules.filter((rule) => rule.selector === `.${className}`);
        if (assignments === null) {
          expect(matching, `${axis}/${value} must emit no rule`).toEqual([]);
          continue;
        }
        expect(matching, `${axis}/${value} must emit exactly one rule`).toHaveLength(1);
        expect(matching[0]?.conditions).toEqual([]);
        expect(Object.fromEntries(matching[0]?.declarations ?? []), `${axis}/${value}`).toEqual(
          assignments,
        );
        // Only custom-property assignments: a step never declares a real property.
        expect(matching[0]?.declarations.filter(([prop]) => !prop.startsWith('--'))).toEqual([]);
      }
    }
  });

  /**
   * G-P15 — forced colours. `mark` maps to the system `Mark`/`MarkText` pair
   * (the UA mapping is keyed to the tag and its author colours are stripped, as
   * `Mark.css.ts` documents); inline code declares a TRANSPARENT hairline
   * border, which forced-colors mode paints in a system colour (the Code e2e
   * finding) at no layout cost; and `hr` and `table` are drawn with borders,
   * never with a background, which forced-colors mode would strip.
   *
   * Mutation-tested: deleting the `@media (forced-colors: active)` mark block
   * failed the mark assertion; deleting the inline-code border longhands failed
   * the border assertion; giving `hr` a `background-color` failed the
   * background assertion.
   */
  it('Prose maps mark to Mark/MarkText under forced colors, gives inline code a transparent hairline border, and draws hr and table with borders (G-P15)', () => {
    const { base: root } = proseBuiltRecipe();
    const typed = proseRules().filter((rule) => isTypographic(rule, root));
    const find = (target: string, media = ''): Record<string, string> =>
      Object.fromEntries(
        typed.find(
          (rule) => typographicTarget(rule, root) === target && rule.conditions.join(' ') === media,
        )?.declarations ?? [],
      );

    expect(find('mark', '@media (forced-colors: active)')).toEqual({
      'background-color': 'Mark',
      color: 'MarkText',
    });
    expect(find(':not(pre) > code')).toMatchObject({
      'border-width': 'var(--panux-borderwidth-hairline)',
      'border-style': 'solid',
      'border-color': 'transparent',
    });
    expect(find('hr')['border-block-start']).toBe(
      'var(--panux-borderwidth-hairline) solid var(--panux-border-default)',
    );
    expect(find('th, td')['border-block-end']).toBe(
      'var(--panux-borderwidth-hairline) solid var(--panux-border-default)',
    );
    for (const target of ['hr', 'table', 'th, td', 'th', 'caption']) {
      expect(
        Object.keys(find(target)).filter((prop) => prop.startsWith('background')),
        `${target} must not be drawn with a background`,
      ).toEqual([]);
    }
  });

  /**
   * RSC — `prose.js` carries no `"use client"` directive and imports only the
   * hook-free `@panux-ui/core/slot` subpath from core (plus react, the JSX
   * runtime and the recipe runtime), so a Server Component can import
   * `@panux-ui/react/prose` and render it, `asChild` included. Built with
   * `preserveDirectivesPlugin` active (see this build's `beforeAll`), so it is
   * not vacuous. The whole-graph walk lives in `verify-rsc-import-graph.test.ts`.
   *
   * Mutation-tested: adding `'use client';` as the first line of Prose.tsx made
   * this fail; importing `useControllableState` from core made the import
   * assertion fail.
   */
  it('prose.js carries no "use client" directive and imports only @panux-ui/core/slot from core (RSC)', () => {
    const js = readFileSync(join(outDir, 'prose.js'), 'utf-8');
    expect(js).not.toMatch(/^["']use client["']/);
    const specifiers = [...js.matchAll(/(?:import|export)[^;]*?from\s*["']([^"']+)["']/g)].map(
      (m) => m[1],
    );
    expect([...new Set(specifiers)].sort()).toEqual([
      '@panux-ui/core/slot',
      '@vanilla-extract/recipes/createRuntimeFn',
      'react',
      'react/jsx-runtime',
    ]);
  });

  it('prose.js exports exactly Prose, and nothing else', () => {
    const js = readFileSync(join(outDir, 'prose.js'), 'utf-8');
    const block = /\nexport \{([^}]*)\};?\s*$/.exec(
      js.replace(/\/\/# sourceMappingURL=.*$/m, '').trimEnd(),
    );
    expect(block, 'prose.js has a trailing export { ... } list').not.toBeNull();
    const names = (block?.[1] ?? '')
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean);
    expect(names).toEqual(['Prose']);
  });

  /**
   * Naming-guard amendment (approved with the Prose plan): a component variable segment may be an
   * exact `h1` to `h6` (Prose's `--panux-prose-h1-font-size`), and the amended
   * pattern must still reject a hash suffix. Reuses the exact `namingPattern`
   * helper the real naming guard calls, so this cannot drift from what is
   * enforced.
   */
  it('the amended naming pattern accepts --panux-prose-h1-font-size and every approved Prose name, and still rejects a hash suffix', () => {
    const pattern = namingPattern('prose');
    for (const name of PROSE_VARS) expect(pattern.test(name), name).toBe(true);
    expect(pattern.test('--panux-prose-h1-font-size')).toBe(true);
    expect(pattern.test('--panux-prose-h1-font-size-11alkb5a')).toBe(false);
    expect(pattern.test('--panux-prose-h7-font-size')).toBe(false);
    expect(pattern.test('--panux-prose-h10-font-size')).toBe(false);
    expect(pattern.test('--panux-prose-H1-font-size')).toBe(false);
    // The text pattern is unchanged for the old cases.
    expect(namingPattern('text').test('--panux-text-color-11alkb5a')).toBe(false);
  });
  // =========================================================================
  // Independent test review of Prose: gap tests. Each docblock records the
  // surviving mutation (found by mutation-testing the first guard set) that it
  // kills. The browser facts they encode were measured in Chromium 156.
  // =========================================================================

  /**
   * Parser self-test. The Prose guards trust `parseCssRules` to tag every rule
   * with the at-rules that enclose it. A mutant that never popped a closed
   * at-rule survived: the media blocks are the LAST rules in `prose.css`, so
   * leaked conditions were invisible. This fixture puts plain rules AFTER the
   * at-rules.
   */
  it('the CSS rule parser used by the Prose guards tags each rule with its enclosing at-rules and pops them on close (self-test)', () => {
    const rules = parseCssRules(`
      /* a comment { with: braces } */
      .a { color: red; margin: 0 }
      @media (forced-colors: active) { .b:hover { color: Mark } .c { x: y } }
      .d { x: y }
      @media a { @media b { .z { x: y } } .w { x: y } }
      .e, .f > g { margin: 1px; padding: 2px }
    `);
    expect(rules.map((rule) => [rule.selector, rule.conditions.join(' | ')])).toEqual([
      ['.a', ''],
      ['.b:hover', '@media (forced-colors: active)'],
      ['.c', '@media (forced-colors: active)'],
      ['.d', ''],
      ['.z', '@media a | @media b'],
      ['.w', '@media a'],
      ['.e, .f > g', ''],
    ]);
    expect(rules[0]?.declarations).toEqual([
      ['color', 'red'],
      ['margin', '0'],
    ]);
  });

  /**
   * Kills: adding `margin-inline: auto` (or any box property) to the root rule
   * survived G-P1 to G-P15. The root's contract is "no margin, the consumer
   * places the container": only inherited text properties and the line length.
   */
  it('the Prose root rule declares exactly its inherited text properties and the measure cap: no margin, padding, display, width or background', () => {
    const { base: root } = proseBuiltRecipe();
    const rootRule = proseRules().find(
      (rule) => rule.selector === `.${root}` && rule.conditions.length === 0,
    );
    expect(rootRule, 'root base rule').toBeDefined();
    const real = (rootRule as CssRule).declarations.filter(([prop]) => !prop.startsWith('--'));
    expect(Object.fromEntries(real)).toEqual({
      'max-inline-size': 'var(--panux-prose-measure)',
      color: 'var(--panux-prose-color)',
      'font-family': 'var(--panux-font-family-ui)',
      'font-size': 'var(--panux-prose-font-size)',
      'line-height': 'var(--panux-prose-line-height)',
      'overflow-wrap': 'break-word',
      'text-align': 'start',
    });
    expect(real).toHaveLength(7);
  });

  /**
   * THE ELEMENT TABLE, pinned. Thirty-eight mutations of the element rules
   * survived the first guard set (list markers per nesting level, `th`/`td`
   * padding and weight, `kbd` border and family, `sub`/`sup` insets, `pre`
   * overflow and background, `figure > img` display, `hr` reset, heading weight
   * and letter-spacing, `caption-side`, `dt` weight, the `li + li` rhythm ...),
   * because the guards pin structure (specificity, scoping, subset of the
   * component) but not values. This is the reviewed table, in source order
   * (order is part of the cascade contract: a later rule beats an earlier one
   * at equal specificity). The browser values it produces were checked against
   * computed styles in Chromium. Update it deliberately, with the Storybook
   * reference rendering open.
   *
   * Two rows in it exist because of bugs found by driving the compiled CSS in a
   * real browser: the single `ol:not([type])` row replaces four `ol[type=... s]`
   * rows that Chromium dropped as invalid (typed lists rendered as decimal), and
   * the `pre > code` row gives a code block the block font instead of the
   * browser `code { font-family: monospace }`.
   */
  it('the typographic rules are exactly the reviewed element table: target, media condition, declarations, in order', () => {
    const { base: root } = proseBuiltRecipe();
    const actual = proseRules()
      .filter((rule) => isTypographic(rule, root))
      .map((rule) => [
        typographicTarget(rule, root) + (rule.selector.endsWith('::marker') ? '::marker' : ''),
        rule.conditions.join(' '),
        rule.declarations,
      ]);
    const table: Array<[string, string, Array<[string, string]>]> = [
      ['p', '', [['margin', '0']]],
      [
        'h1',
        '',
        [
          ['margin', '0'],
          ['font-size', 'var(--panux-prose-h1-font-size)'],
          ['font-weight', 'var(--panux-font-weight-bold)'],
          ['line-height', 'var(--panux-font-lineheight-tight)'],
          ['letter-spacing', 'var(--panux-font-letterspacing-tight)'],
        ],
      ],
      [
        'h2',
        '',
        [
          ['margin', '0'],
          ['font-size', 'var(--panux-prose-h2-font-size)'],
          ['font-weight', 'var(--panux-font-weight-bold)'],
          ['line-height', 'var(--panux-font-lineheight-tight)'],
          ['letter-spacing', 'var(--panux-font-letterspacing-tight)'],
        ],
      ],
      [
        'h3',
        '',
        [
          ['margin', '0'],
          ['font-size', 'var(--panux-prose-h3-font-size)'],
          ['font-weight', 'var(--panux-font-weight-semibold)'],
          ['line-height', 'var(--panux-font-lineheight-snug)'],
          ['letter-spacing', 'var(--panux-font-letterspacing-tighter)'],
        ],
      ],
      [
        'h4',
        '',
        [
          ['margin', '0'],
          ['font-size', 'var(--panux-prose-h4-font-size)'],
          ['font-weight', 'var(--panux-font-weight-semibold)'],
          ['line-height', 'var(--panux-font-lineheight-snug)'],
        ],
      ],
      [
        'h5',
        '',
        [
          ['margin', '0'],
          ['font-size', 'var(--panux-prose-h5-font-size)'],
          ['font-weight', 'var(--panux-font-weight-semibold)'],
          ['line-height', 'var(--panux-font-lineheight-snug)'],
        ],
      ],
      [
        'h6',
        '',
        [
          ['margin', '0'],
          ['font-size', 'var(--panux-prose-h6-font-size)'],
          ['font-weight', 'var(--panux-font-weight-semibold)'],
          ['line-height', 'var(--panux-font-lineheight-snug)'],
        ],
      ],
      [
        'a[href]',
        '',
        [
          ['color', 'var(--panux-accent-text)'],
          ['text-decoration-line', 'underline'],
          ['text-decoration-thickness', 'var(--panux-borderwidth-hairline)'],
          ['text-underline-offset', 'var(--panux-font-underlineoffset-normal)'],
        ],
      ],
      ['a[href]:hover', '', [['text-decoration-thickness', 'var(--panux-borderwidth-thin)']]],
      [
        'a[href]:focus-visible',
        '',
        [
          ['outline', 'var(--panux-focusring-width) solid var(--panux-focusring)'],
          ['outline-offset', 'var(--panux-focusring-offset)'],
        ],
      ],
      ['strong, b', '', [['font-weight', 'var(--panux-font-weight-semibold)']]],
      ['em', '', [['font-style', 'italic']]],
      [
        'mark',
        '',
        [
          ['background-color', 'var(--panux-warning-bg)'],
          ['color', 'var(--panux-fg-default)'],
          ['border-radius', 'var(--panux-radius-sm)'],
          ['padding-inline', 'var(--panux-space-1)'],
        ],
      ],
      [
        ':not(pre) > code',
        '',
        [
          ['font-family', 'var(--panux-font-family-mono)'],
          ['color', 'var(--panux-fg-default)'],
          ['background-color', 'var(--panux-bg-subtle)'],
          ['border-radius', 'var(--panux-radius-sm)'],
          ['padding-inline', 'var(--panux-space-2)'],
          ['border-width', 'var(--panux-borderwidth-hairline)'],
          ['border-style', 'solid'],
          ['border-color', 'transparent'],
        ],
      ],
      [
        'pre',
        '',
        [
          ['margin', '0'],
          ['padding', 'var(--panux-space-4)'],
          ['background-color', 'var(--panux-bg-subtle)'],
          ['color', 'var(--panux-fg-default)'],
          ['border', 'var(--panux-borderwidth-hairline) solid var(--panux-border-default)'],
          ['border-radius', 'var(--panux-radius-md)'],
          ['overflow-x', 'auto'],
          ['font-family', 'var(--panux-font-family-mono)'],
          ['font-size', 'var(--panux-font-size-sm)'],
          ['line-height', 'var(--panux-font-lineheight-normal)'],
        ],
      ],
      ['pre > code', '', [['font-family', 'inherit']]],
      [
        'blockquote',
        '',
        [
          ['margin', '0'],
          ['font-family', 'var(--panux-font-family-ui)'],
          ['line-height', 'var(--panux-font-lineheight-normal)'],
          ['color', 'var(--panux-fg-muted)'],
          ['border-inline-start-width', 'var(--panux-borderwidth-thick)'],
          ['border-inline-start-style', 'solid'],
          ['border-inline-start-color', 'var(--panux-border-default)'],
          ['padding-inline-start', 'var(--panux-space-4)'],
        ],
      ],
      ['figure', '', [['margin', '0']]],
      [
        'figcaption',
        '',
        [
          ['color', 'var(--panux-fg-muted)'],
          ['font-size', 'var(--panux-font-size-sm)'],
        ],
      ],
      [
        'ul, ol',
        '',
        [
          ['margin', '0'],
          ['padding-inline-start', 'var(--panux-prose-list-indent)'],
        ],
      ],
      ['ul', '', [['list-style-type', 'disc']]],
      ['ul ul', '', [['list-style-type', 'circle']]],
      ['ul ul ul', '', [['list-style-type', 'square']]],
      ['ol:not([type])', '', [['list-style-type', 'decimal']]],
      ['li', '', [['margin', '0']]],
      ['li::marker', '', [['color', 'var(--panux-fg-muted)']]],
      ['dl', '', [['margin', '0']]],
      ['dt', '', [['font-weight', 'var(--panux-font-weight-semibold)']]],
      [
        'dd',
        '',
        [
          ['margin', '0'],
          ['padding-inline-start', 'var(--panux-prose-list-indent)'],
        ],
      ],
      [
        'hr',
        '',
        [
          ['border', '0'],
          [
            'border-block-start',
            'var(--panux-borderwidth-hairline) solid var(--panux-border-default)',
          ],
          ['block-size', '0'],
          ['color', 'inherit'],
          ['margin', '0'],
        ],
      ],
      [
        'img, video',
        '',
        [
          ['max-inline-size', '100%'],
          ['block-size', 'auto'],
          ['display', 'inline-block'],
          ['vertical-align', 'middle'],
        ],
      ],
      ['figure > :where(img, video)', '', [['display', 'block']]],
      ['small', '', [['font-size', 'smaller']]],
      [
        'sub, sup',
        '',
        [
          ['font-size', 'smaller'],
          ['line-height', '0'],
          ['position', 'relative'],
          ['vertical-align', 'baseline'],
        ],
      ],
      ['sup', '', [['inset-block-start', '-0.5em']]],
      ['sub', '', [['inset-block-end', '-0.25em']]],
      [
        'kbd',
        '',
        [
          ['font-family', 'var(--panux-font-family-mono)'],
          ['padding-inline', 'var(--panux-space-1)'],
          ['border', 'var(--panux-borderwidth-hairline) solid var(--panux-border-default)'],
          ['border-block-end-width', 'var(--panux-borderwidth-thin)'],
          ['border-radius', 'var(--panux-radius-sm)'],
          ['background-color', 'var(--panux-bg-subtle)'],
          ['color', 'var(--panux-fg-default)'],
        ],
      ],
      [
        'table',
        '',
        [
          ['border-collapse', 'collapse'],
          ['inline-size', '100%'],
        ],
      ],
      [
        'th, td',
        '',
        [
          ['padding-block', 'var(--panux-space-2)'],
          ['padding-inline', 'var(--panux-space-3)'],
          [
            'border-block-end',
            'var(--panux-borderwidth-hairline) solid var(--panux-border-default)',
          ],
          ['text-align', 'start'],
          ['vertical-align', 'top'],
        ],
      ],
      ['th', '', [['font-weight', 'var(--panux-font-weight-semibold)']]],
      [
        'caption',
        '',
        [
          ['color', 'var(--panux-fg-muted)'],
          ['font-size', 'var(--panux-font-size-sm)'],
          ['caption-side', 'bottom'],
          ['text-align', 'start'],
          ['padding-block-start', 'var(--panux-space-2)'],
        ],
      ],
      ['li + li', '', [['margin-block-start', 'var(--panux-space-2)']]],
      [
        ':where(li, blockquote, dd) > :where(* + *)',
        '',
        [['margin-block-start', 'var(--panux-prose-flow-space)']],
      ],
      ['li > :where(ul, ol)', '', [['margin-block-start', 'var(--panux-space-2)']]],
      ['dd + dt', '', [['margin-block-start', 'var(--panux-space-2)']]],
      ['figure > * + figcaption', '', [['margin-block-start', 'var(--panux-space-2)']]],
      ['figcaption + *', '', [['margin-block-start', 'var(--panux-space-2)']]],
      [
        'a[href]:focus-visible',
        '@media (forced-colors: active)',
        [
          ['outline', 'var(--panux-focusring-width) solid Highlight'],
          ['outline-offset', 'var(--panux-focusring-offset)'],
        ],
      ],
      [
        'mark',
        '@media (forced-colors: active)',
        [
          ['background-color', 'Mark'],
          ['color', 'MarkText'],
        ],
      ],
      ['pre', '@media print', [['white-space', 'pre-wrap']]],
    ];
    expect(actual).toEqual(table);
  });

  /**
   * Regression for a bug found by driving the compiled CSS in a real browser. The
   * four `ol[type="a" s]` rules used the attribute-selector case-sensitivity flag
   * `s`, which Chromium 156 rejects as invalid (Firefox accepts it): inside
   * `:where()` the invalid selector is silently dropped, so all four rules were
   * dead, and a generic `ol { list-style-type: decimal }` then beat the UA
   * presentational hint, so `<ol type="A">`, `"a"`, `"i"` and `"I"` rendered as
   * decimal. jsdom cannot tell (its selector engine accepts the flag), which is
   * why the first guard set, string comparison only, passed. `type` matches
   * case-insensitively in HTML, so no portable rule can re-declare the mapping;
   * the fix is to declare `decimal` only on an untyped `ol` and leave the browser
   * mapping alone.
   */
  it('no ol rule uses the attribute-selector "s" flag, and list-style-type is declared on an untyped ol only', () => {
    const css = proseCss();
    expect(css).not.toMatch(/\[type=[^\]]*\s[sS]\]/);
    const { base: root } = proseBuiltRecipe();
    const olRules = proseRules()
      .filter((rule) => isTypographic(rule, root))
      .filter((rule) => /(^|[\s,])ol\b/.test(typographicTarget(rule, root)))
      .filter((rule) => rule.declarations.some(([prop]) => prop === 'list-style-type'));
    expect(olRules.map((rule) => typographicTarget(rule, root))).toEqual(['ol:not([type])']);
  });

  /**
   * Regression for a bug found in a real browser. The `pre` rule sets the mono
   * `font-family`, but the text of a code block lives in the `code` child, and the
   * browser stylesheet sets `code { font-family: monospace }` on that element
   * directly, so the mono stack never reached it: `pre > code` computed to the
   * generic `monospace`, not Geist Mono. A Tailwind preflight hides this because it
   * sets the same on `code, kbd, pre`. The fix is an explicit
   * `pre > code { font-family: inherit }`.
   */
  it('pre > code takes the block font-family explicitly so the UA code font does not override it', () => {
    const { base: root } = proseBuiltRecipe();
    const hit = proseRules()
      .filter((rule) => isTypographic(rule, root))
      .filter((rule) => /(^|[\s,])pre\s*>\s*code\b/.test(typographicTarget(rule, root)))
      .flatMap((rule) => rule.declarations);
    expect(hit).toEqual([['font-family', 'inherit']]);
  });

  /**
   * Naming amendment, adversarial. The first test only tried h7, h10 and H1.
   * Surviving mutants: `h[1-6]+` (accepts h11, h66).
   */
  it('the amended naming pattern rejects adversarial h-segments, trailing hashes and malformed names', () => {
    const pattern = namingPattern('prose');
    const bad = [
      '--panux-prose-h0-font-size',
      '--panux-prose-h7-font-size',
      '--panux-prose-h11-font-size',
      '--panux-prose-h16-font-size',
      '--panux-prose-h66-font-size',
      '--panux-prose-h1a-font-size',
      '--panux-prose-h1-font-size-11alkb5a',
      '--panux-prose-font-size-h1-11alkb5a',
      '--panux-prose-h1-font-size1',
      '--panux-prose-h1-font-size-',
      '--panux-prose--h1-font-size',
      '--panux-prose-',
      '--panux-prose',
      '--panux-proseh1-font-size',
      '--panux-prose-h1_font-size',
      '--panux-prose-H1-font-size',
      '--panux-prose-font-size-1',
    ];
    for (const name of bad) expect(pattern.test(name), name).toBe(false);
    const good = [
      '--panux-prose-h1-font-size',
      '--panux-prose-h6-font-size',
      '--panux-prose-heading-gap',
      '--panux-prose-measure',
    ];
    for (const name of good) expect(pattern.test(name), name).toBe(true);
  });

  // =========================================================================
  // G6 (R5) — CSS completeness of the barrel stylesheet. `./styles.css` is
  // dist/index.css, the barrel's own CSS. The barrel no longer inlines client
  // entries (clientEntryExternalsPlugin), so index.css must still contain every
  // rule of every other entry, and must not duplicate any. Both guards read the
  // real build above, which includes the `index` entry.
  //
  // Mutation-tested (2026-10-12, real results, each restore hash-verified):
  // dropping the Prose export from src/index.ts failed "index.css contains every
  // rule of every other dist/<entry>.css (G6 completeness: ./styles.css is a
  // superset)" (60 missing rules) and "index.css carries Prose's root-scoped
  // global rules and Mark's whole rule set, each exactly once (G6, named)"; a
  // temporary .css.ts imported from Mark.tsx that emitted one identical
  // globalStyle rule twice failed "every rule in index.css appears exactly once
  // (G6: the barrel stylesheet has no duplicated rule)" (2x) and the named
  // test; importing Mark.css through a case-variant path did NOT produce a
  // duplicate (esbuild and vanilla-extract dedupe it), so the temporary-rule
  // mutation above is the one that proves the guard. Removing or neutering
  // clientEntryExternalsPlugin does NOT fail anything in this file (index.css is
  // byte-identical with or without it, which is the point of the design); that
  // mutation is caught by verify-rsc-import-graph.test.ts.
  // =========================================================================

  /**
   * Every leaf rule of a compiled stylesheet as `<enclosing at-rules> <selector>{<body>}`
   * strings, in source order and WITH multiplicity (unlike `extractNormalizedRules`
   * above, which returns a set). Comments are removed first: vanilla-extract
   * prefixes each source file's chunk with a `vanilla-extract-css-ns` comment that
   * would otherwise be glued onto the first rule after it. A rule inside `@media`
   * keeps its at-rule header, so the same declarations under two different media
   * queries are two different rules, not a duplicate.
   */
  function ruleList(css: string): string[] {
    const text = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ');
    const rules: string[] = [];
    const stack: string[] = [];
    let buffer = '';
    let justOpened = false;
    for (const char of text) {
      if (char === '{') {
        stack.push(buffer.trim());
        buffer = '';
        justOpened = true;
      } else if (char === '}') {
        const header = stack.pop() ?? '';
        if (justOpened) rules.push(`${stack.join(' ')} ${header}{${buffer.trim()}}`.trim());
        buffer = '';
        justOpened = false;
      } else {
        buffer += char;
      }
    }
    return rules;
  }

  /** Every `dist/<entry>.css` of the real build, keyed by entry name. */
  function builtStylesheets(): Map<string, string[]> {
    const sheets = new Map<string, string[]>();
    for (const name of readdirSync(outDir).filter((file) => file.endsWith('.css'))) {
      sheets.set(name.replace(/\.css$/, ''), ruleList(readFileSync(join(outDir, name), 'utf-8')));
    }
    return sheets;
  }

  it('index.css contains every rule of every other dist/<entry>.css (G6 completeness: ./styles.css is a superset)', () => {
    const sheets = builtStylesheets();
    const indexRules = new Set(sheets.get('index'));
    // Not vacuous: a real barrel stylesheet and many entry stylesheets.
    expect(indexRules.size).toBeGreaterThan(100);
    expect(sheets.size).toBeGreaterThan(15);
    const missing: string[] = [];
    for (const [entryName, rules] of sheets) {
      if (entryName === 'index') continue;
      for (const rule of rules) {
        if (!indexRules.has(rule)) missing.push(`${entryName}.css: ${rule.slice(0, 120)}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('every rule in index.css appears exactly once (G6: the barrel stylesheet has no duplicated rule)', () => {
    const counts = new Map<string, number>();
    for (const rule of builtStylesheets().get('index') ?? []) {
      counts.set(rule, (counts.get(rule) ?? 0) + 1);
    }
    expect(counts.size).toBeGreaterThan(100);
    const repeated = [...counts]
      .filter(([, count]) => count !== 1)
      .map(([rule, count]) => `${count}x ${rule.slice(0, 120)}`);
    expect(repeated).toEqual([]);
  });

  it("index.css carries Prose's root-scoped global rules and Mark's whole rule set, each exactly once (G6, named)", () => {
    const sheets = builtStylesheets();
    const indexRules = sheets.get('index') ?? [];
    const occurrences = (rule: string) =>
      indexRules.filter((candidate) => candidate === rule).length;

    // Prose styles descendants it does not render, through `globalStyle` selectors
    // scoped under its root class (`.<root> h1`, `.<root> a`, ...): those are the
    // rules a barrel that stopped bundling Prose would silently lose.
    const proseRules = sheets.get('prose') ?? [];
    const proseGlobalRules = proseRules.filter(
      (rule) => rule.includes('data-prose-ignore') || /\.([\w-]+)\.\1 >/.test(rule),
    );
    expect(proseRules.length).toBeGreaterThan(20);
    expect(proseGlobalRules.length).toBeGreaterThan(40);
    for (const rule of proseGlobalRules) {
      expect(occurrences(rule), `Prose rule in index.css: ${rule.slice(0, 120)}`).toBe(1);
    }

    // Mark is inlined once into the barrel even though Highlight composes it.
    const markRules = sheets.get('mark') ?? [];
    expect(markRules.length).toBeGreaterThan(5);
    for (const rule of markRules) {
      expect(occurrences(rule), `Mark rule in index.css: ${rule.slice(0, 120)}`).toBe(1);
    }
  });

  it('highlight.js carries no ./theme-provider import (a barrel import would add one; it imports Mark directly)', () => {
    const js = readFileSync(join(outDir, 'highlight.js'), 'utf-8');
    expect(js).not.toContain('theme-provider');
  });

  // FD0 M1b (audit P8) — Container reads the container-size tokens instead of
  // literal px. Mutation-tested: putting `maxWidth: '640px'` back into
  // Container.css.ts's `sm` step turns this red. Outside `.panux-ui-theme` the
  // variable is undefined and `max-width` computes to `none` (the same
  // dependency as the `space.4` padding; no literal fallback, by design).
  it("Container's built CSS reads var(--panux-size-container-*) for sm/md/lg/xl max-width and carries none of the breakpoint px literals", () => {
    const css = readFileSync(join(outDir, 'container.css'), 'utf-8');
    for (const size of ['sm', 'md', 'lg', 'xl']) {
      const rule = new RegExp(
        String.raw`panux-size-${size}-[a-zA-Z0-9_-]*\s*\{[^}]*max-width:\s*var\(--panux-size-container-${size}\)`,
        's',
      );
      expect(css, `size="${size}" max-width`).toMatch(rule);
    }
    expect(css).toMatch(/max-width:\s*none/);
    for (const literal of ['640px', '768px', '1024px', '1280px']) {
      expect(css, `literal ${literal}`).not.toContain(literal);
    }
  });

  // FD0 M1b review gap — the guard above proves each of sm/md/lg/xl reads ITS
  // OWN token and that `max-width: none` exists somewhere. This one binds the
  // `full` class to `none` (it must not read a size token) and pins that every
  // size class carries exactly one declaration, so a `full` re-pointed at
  // `--panux-size-container-xl`, or a size also reading a neighbour's token,
  // cannot slip through.
  it("Container's built CSS: the full class is max-width none and every size class declares exactly one max-width", () => {
    const css = readFileSync(join(outDir, 'container.css'), 'utf-8');
    const body = (size: string) => {
      const m = new RegExp(String.raw`\.panux-size-${size}-[a-zA-Z0-9_-]*\s*\{([^}]*)\}`).exec(css);
      expect(m, `no rule for size="${size}"`).not.toBeNull();
      return m![1]!;
    };
    expect(body('full').replace(/\s+/g, '')).toBe('max-width:none;');
    for (const size of ['sm', 'md', 'lg', 'xl']) {
      expect(body(size).replace(/\s+/g, ''), size).toBe(
        `max-width:var(--panux-size-container-${size});`,
      );
    }
  });

  // FB-0 (OQ-FB1-2) - Button parity pin. The ring and its `spin` keyframes moved
  // out of Button.css.ts into styles/spinnerRing.css.ts, so the built button.css,
  // icon-button.css and close-button.css must be unchanged apart from four
  // things the move cannot avoid, which the normaliser removes and nothing else:
  // the `vanilla-extract-css-ns` source comments (a second source file), the
  // keyframes identifier (a new file scope), and the Button file-scope hash
  // `ps8w66<counter>` (dropping `keyframes()` from Button.css.ts shifts every
  // later counter by one), plus the `sourceMappingURL` trailer (the guard build has no
  // sourcemaps). Top-level @keyframes are sorted to the top. The
  // sha256 below is of the NORMALISED output of the build at 0bc2e7e (before the
  // move), proven equal after it. Retire this pin, with a record, at Button's
  // next approved change (icon slots).
  const BUTTON_PARITY_PINS: Record<string, string> = {
    'button.css': '1b6894bb6555ec06077fb944797f44c19740213c31001fa1ea1e4197a5d9ad8a',
    'icon-button.css': 'd61c1e85085e5a1810c845f7980ec7c24d02ce4218035bbd5cd59523cee320b2',
    'close-button.css': 'e8c731daf210e71397331386e1f4c9124d795769eae324c8f1a4cfe816a4f80f',
  };

  function normaliseButtonCss(css: string): string {
    const stripped = css
      // Only matters when the normaliser runs against dist/ (the baseline was captured there); the
      // guard build has no sourcemaps, so this never fires in the rows below.
      .replace(/^\/\*# sourceMappingURL=.*\*\/\r?\n?$/gm, '')
      .replace(/^\/\* vanilla-extract-css-ns:.*\*\/\r?\n/gm, '')
      .replace(/\n{2,}/g, '\n');
    const keyframes: { name: string; text: string }[] = [];
    let rest = stripped.replace(
      /@keyframes ([^\s{]+) \{(?:\s*[^{}]*\{[^{}]*\})*\s*\}\n?/g,
      (match: string, name: string) => {
        keyframes.push({ name, text: match.endsWith('\n') ? match : `${match}\n` });
        return '';
      },
    );
    const bodies = keyframes.map((k) => k.text.split(k.name).join('@@KF@@'));
    for (const k of keyframes) rest = rest.split(k.name).join('@@KF@@');
    bodies.sort();
    const combined = bodies.join('') + rest;
    const seen = new Map<string, string>();
    return combined.replace(/ps8w66[0-9a-z]+/g, (token: string) => {
      if (!seen.has(token)) seen.set(token, `FS${seen.size}`);
      return seen.get(token) as string;
    });
  }

  const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

  for (const [file, pinned] of Object.entries(BUTTON_PARITY_PINS)) {
    it(`${file} is byte-equal to its pre-refactor build after normalising the keyframes name, file-scope counters and source comments (FB-0 parity pin)`, () => {
      const css = readFileSync(join(outDir, file), 'utf-8');
      expect(sha256(normaliseButtonCss(css))).toBe(pinned);
    });
  }

  it('the parity normaliser is not blind: a changed ring period, a dropped reduced-motion override and a renamed declaration each change the hash', () => {
    const css = readFileSync(join(outDir, 'button.css'), 'utf-8');
    const base = sha256(normaliseButtonCss(css));
    expect(base).toBe(BUTTON_PARITY_PINS['button.css']);
    expect(css).toContain('0.8s linear infinite');
    expect(
      sha256(normaliseButtonCss(css.replace('0.8s linear infinite', '0.9s linear infinite'))),
    ).not.toBe(base);
    expect(sha256(normaliseButtonCss(css.replace('animation: none', 'animation: unset')))).not.toBe(
      base,
    );
    expect(
      sha256(normaliseButtonCss(css.replace('border-inline-end-color', 'border-right-color'))),
    ).not.toBe(base);
    // Keyframes renamed: still the same hash (the whole point of the normaliser).
    const name = /@keyframes ([^\s{]+)/.exec(css)?.[1] ?? '';
    expect(name).not.toBe('');
    expect(sha256(normaliseButtonCss(css.split(name).join('panux-zzz-zzz')))).toBe(base);
  });

  it('the counter remap is not blind: renaming one ps8w66 class in a single place changes the normalised hash', () => {
    const css = readFileSync(join(outDir, 'button.css'), 'utf-8');
    const base = sha256(normaliseButtonCss(css));
    const token = /ps8w66[0-9a-z]+/.exec(css.replace(/\/\*[\s\S]*?\*\//g, ''))?.[0] ?? '';
    expect(token).not.toBe('');
    // Rename only the FIRST occurrence of one token: a normaliser that maps by shape would hide it.
    const at = css.indexOf(token, css.indexOf('}', css.indexOf(token)));
    expect(at).toBeGreaterThan(0);
    const mutated = `${css.slice(0, at)}ps8w66zz${css.slice(at + token.length)}`;
    expect(sha256(normaliseButtonCss(mutated))).not.toBe(base);
  });

  it('index.css holds exactly one rotate-360 keyframes (the shared spin from styles/spinnerRing.css.ts)', () => {
    const css = readFileSync(join(outDir, 'index.css'), 'utf-8');
    const rotate360 = css.match(
      /@keyframes [^\s{]+ \{\s*(?:to|100%) \{\s*transform: rotate\(360deg\);\s*\}\s*\}/g,
    );
    expect(rotate360).toHaveLength(1);
  });

  // R6 — real-build budget completeness, inside this file's existing private
  // build (no third tsup build). Every .js/.css this ESM-only build emits must
  // have an entry in size-budgets.json and every .js/.css budget must name an
  // emitted file; the .cjs half is covered build-free by verify-size-budgets.test.ts.
  it('every emitted .js and .css has a size budget, and no .js/.css budget is stale (size-budgets.json)', () => {
    const budgets = JSON.parse(readFileSync(join(packageRoot, 'size-budgets.json'), 'utf-8'));
    const emitted = listMeasuredFiles(outDir);
    expect(emitted.length).toBeGreaterThan(0);
    assertBudgetsComplete(emitted, budgets, { extensions: ['.js', '.css'] });
  });
});
