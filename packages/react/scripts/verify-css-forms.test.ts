// @vitest-environment node
//
// Shells out to esbuild (via tsup) to produce real build output; needs the real Node environment,
// see the header of verify-css-scoping.test.ts.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { vanillaExtractPlugin } from '@vanilla-extract/esbuild-plugin';
import { build } from 'tsup';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { panuxUiIdentifiers } from '../vanilla-extract-identifiers';

/**
 * Toggle recipe CSS guards (F2-3; testing-strategy.md, "F2 guards"). The Input, Textarea, Field and
 * Fieldset CSS guards live in verify-css-scoping.test.ts; the toggles (Checkbox, Radio, Switch) get
 * their own file because their rules are one shared set applied to three components.
 *
 * `toggleCssProblems(css, spec)` is a pure function over a built stylesheet: it returns one line per
 * broken rule, so a test can hand it a synthetic bad stylesheet and see it go red. Two sources feed it:
 *
 * 1. The REFERENCE build (`fixtures/toggleReference.css.ts`): the shared fragment wired into the three
 *    documented contracts the way the real recipes will be, compiled through the real esbuild and
 *    vanilla-extract pipeline. It runs today, so the rules are proven against real compiler output and
 *    against the fragment itself before any recipe exists.
 * 2. The REAL recipes (`src/Checkbox`, `src/Radio`, `src/Switch`, F2-4..6): a registry lists the
 *    expected recipe files. The row for a recipe is skipped until its `.css.ts` exists; a completeness
 *    test turns RED as soon as a component directory exists without its recipe, or a recipe exists that
 *    does not consume `styles/toggle`. When a recipe exists, the package's real tsup build runs and the
 *    same rules are applied to its built CSS and to `index.css`.
 */

const packageRoot = join(__dirname, '..');
const srcDir = join(packageRoot, 'src');
const originalCwd = process.cwd();

type ToggleName = 'checkbox' | 'radio' | 'switch';

/** The documented custom properties per component (suffixes after `--panux-<name>-`): 9, 8 and 9. */
const TOGGLE_VARS: Record<ToggleName, string[]> = {
  checkbox: [
    'accent',
    'bg',
    'border-color',
    'font-size',
    'gap',
    'mark',
    'mark-size',
    'radius',
    'size',
  ],
  radio: ['accent', 'bg', 'border-color', 'font-size', 'gap', 'mark', 'mark-size', 'size'],
  switch: ['accent', 'bg', 'border-color', 'font-size', 'gap', 'radius', 'size', 'thumb', 'width'],
};

/** Every state attribute the recipe must style, per component. */
const TOGGLE_STATES: Record<ToggleName, string[]> = {
  checkbox: ['checked', 'indeterminate', 'invalid', 'disabled', 'readonly'],
  radio: ['checked', 'invalid', 'disabled', 'readonly'],
  switch: ['checked', 'invalid', 'disabled', 'readonly'],
};

interface RecipeEntry {
  /** The react directory, `src/<dir>/`. */
  dir: string;
  name: ToggleName;
}

/** The recipes F2-4..6 add. A row runs once its `<dir>.css.ts` exists. */
const RECIPES: RecipeEntry[] = [
  { dir: 'Checkbox', name: 'checkbox' },
  { dir: 'Radio', name: 'radio' },
  { dir: 'Switch', name: 'switch' },
];

const recipeFile = (entry: RecipeEntry) => join(srcDir, entry.dir, `${entry.dir}.css.ts`);
const componentFile = (entry: RecipeEntry) => join(srcDir, entry.dir, `${entry.dir}.tsx`);

// ---------------------------------------------------------------------------
// The rules, as a pure function over built CSS
// ---------------------------------------------------------------------------

const stripComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** The bodies of every `@media <query> { ... }` block, found by brace matching. */
function mediaBodies(css: string, query: string): string[] {
  const out: string[] = [];
  const needle = `@media ${query}`;
  let from = 0;
  for (;;) {
    const at = css.indexOf(needle, from);
    if (at < 0) return out;
    const open = css.indexOf('{', at);
    let depth = 1;
    let i = open + 1;
    for (; i < css.length && depth > 0; i += 1) {
      if (css[i] === '{') depth += 1;
      else if (css[i] === '}') depth -= 1;
    }
    out.push(css.slice(open + 1, i - 1));
    from = i;
  }
}

/** Every declared property name that is a physical edge, size or margin/padding side (never a custom property). */
function physicalProperties(css: string): string[] {
  const properties = Array.from(css.matchAll(/(?:^|[\s{;])([a-z-]+)\s*:/gm)).map((m) => m[1] ?? '');
  return properties.filter(
    (name) =>
      !name.startsWith('--') &&
      (/(?:^|-)(?:left|right|top|bottom)(?:-|$)/.test(name) ||
        /^(?:min-|max-)?(?:width|height)$/.test(name) ||
        /^(?:margin|padding)-(?:left|right|top|bottom)$/.test(name)),
  );
}

/** The body of the rule that declares the Root's size variable: the Root rule. */
function rootRule(css: string, name: ToggleName): string {
  const match = new RegExp(String.raw`\{([^{}]*--panux-${name}-size:[^{}]*)\}`).exec(css);
  return match?.[1] ?? '';
}

/**
 * One problem line per broken rule; empty when the stylesheet passes. The ids at the start of each line
 * (`vars`, `hit-area`, ...) are what the synthetic-bad-CSS tests below look for.
 */
function toggleCssProblems(rawCss: string, name: ToggleName): string[] {
  const css = stripComments(rawCss);
  const problems: string[] = [];
  const prefix = `--panux-${name}-`;

  // 1. Exactly the documented custom properties, hash-free, each read in a real declaration.
  const declared = new Set(
    Array.from(
      css.matchAll(new RegExp(String.raw`(?:^|[\s{;])(${prefix}[a-zA-Z0-9-]+)\s*:`, 'gm')),
      (m) => m[1] ?? '',
    ),
  );
  const expected = TOGGLE_VARS[name].map((suffix) => `${prefix}${suffix}`).sort();
  if (JSON.stringify([...declared].sort()) !== JSON.stringify(expected)) {
    problems.push(
      `vars: declared ${[...declared].sort().join(', ')}; expected ${expected.join(', ')}`,
    );
  }
  for (const variable of expected) {
    const reads = css
      .split('\n')
      .filter((line) => line.includes(`var(${variable})`) && !line.trim().startsWith('--'));
    if (reads.length === 0) problems.push(`vars: ${variable} is declared but never read`);
  }

  // 2. The hit area: the Root floors its block AND inline size at the target token, unconditionally (a toggle with no visible label is only its box otherwise; the token itself grows under a coarse pointer).
  const root = rootRule(css, name);
  if (!/(?<![-a-z])min-block-size:\s*var\(--panux-target-min\)\s*;/.test(root)) {
    problems.push('hit-area: the Root has no min-block-size: var(--panux-target-min)');
  }
  if (!/(?<![-a-z])min-inline-size:\s*var\(--panux-target-min\)\s*;/.test(root)) {
    problems.push(
      'hit-area: the Root has no unconditional min-inline-size: var(--panux-target-min)',
    );
  }

  // 3. The unchecked edge is the control border, never the decorative one.
  if (!root.includes(`${prefix}border-color: var(--panux-border-control);`)) {
    problems.push('edge: the unchecked edge is not seeded from --panux-border-control');
  }

  // 4. State only through data attributes: never a native or browser pseudo-class.
  const pseudo =
    /:(?:invalid|user-invalid|-moz-ui-invalid|checked|indeterminate|disabled|read-only|required)\b/;
  const pseudoHit = pseudo.exec(css);
  if (pseudoHit) problems.push(`pseudo: styles the browser state ${pseudoHit[0]}`);
  for (const state of TOGGLE_STATES[name]) {
    if (!new RegExp(String.raw`\[data-${state}\]`).test(css))
      problems.push(`data-attrs: no [data-${state}] rule`);
  }
  if (name === 'switch' && !/\[data-state=["']?pending["']?\]/.test(css)) {
    problems.push("data-attrs: no [data-state='pending'] rule for the Switch lifecycle");
  }
  if (name !== 'switch' && /\[data-state/.test(css)) {
    problems.push('data-attrs: data-state is reserved for the Switch lifecycle');
  }
  if (/data-panux-control/.test(css))
    problems.push('panux-control: toggles must not emit data-panux-control');

  // 5. Logical properties only, so RTL needs nothing.
  const physical = physicalProperties(css);
  if (physical.length > 0) problems.push(`physical: ${[...new Set(physical)].join(', ')}`);
  if (/:\s*(left|right)\s*;/.test(css)) problems.push('physical: a left or right value');

  // 6. The focus ring is drawn on the Control from the native input's focus-visible, through the Root.
  if (!/:has\(\s*>\s*input:focus-visible\s*\)/.test(css)) {
    problems.push('focus: no .root:has(> input:focus-visible) ring rule');
  }
  if (/outline:\s*(?:none|0)\b/.test(css)) problems.push('focus: removes an outline');

  // 7. Forced colors: real borders and system colours, never a background colour alone.
  const forced = mediaBodies(css, '(forced-colors: active)').join('\n');
  for (const keyword of ['FieldText', 'Highlight', 'HighlightText', 'GrayText']) {
    if (!forced.includes(keyword)) problems.push(`forced-colors: no ${keyword}`);
  }
  if (name === 'switch' && !forced.includes('CanvasText')) {
    problems.push('forced-colors: the Switch Thumb has no CanvasText');
  }
  if (!/border-color:\s*FieldText/.test(forced))
    problems.push('forced-colors: no real FieldText border');

  // 8. Reduced motion drops the transition outright (the duration tokens collapse too).
  const reduced = mediaBodies(css, '(prefers-reduced-motion: reduce)').join('\n');
  if (!/transition:\s*none/.test(reduced))
    problems.push('reduced-motion: no transition: none block');
  if (/transition-duration:\s*\d/.test(css))
    problems.push('reduced-motion: a literal transition duration');

  // 9. Contrast theme: a dashed disabled edge and a thicker invalid edge.
  const contrastDashed =
    /:where\(\[data-theme=["']?contrast["']?\]\)[^{]*\[data-disabled\]\s*\{[^}]*border-style:\s*dashed/;
  const contrastInvalid =
    /:where\(\[data-theme=["']?contrast["']?\]\)[^{]*\[data-invalid\]\s*\{[^}]*border-width:\s*calc\(/;
  if (!contrastDashed.test(css)) problems.push('contrast-theme: no dashed disabled edge');
  if (!contrastInvalid.test(css)) problems.push('contrast-theme: no thicker invalid edge');

  // 10. Density: the box scales with --panux-density and keeps a px floor.
  if (
    !/max\(12px, 0\.75rem, calc\(var\(--panux-space-\d+\) \* var\(--panux-density, 1\)\)\)/.test(
      css,
    )
  ) {
    problems.push(
      'density: the size is not max(12px, 0.75rem, calc(base * var(--panux-density, 1)))',
    );
  }

  // 11. No hex colour and no px literal other than the box floor.
  const withoutUrls = css.replace(/url\([^)]*\)/g, '');
  if (/#[0-9a-fA-F]{3,8}\b/.test(withoutUrls)) problems.push('hex: a literal hex colour');
  const pxLiterals = [...withoutUrls.matchAll(/(\d+(?:\.\d+)?)px/g)]
    .map((m) => m[0])
    .filter((literal) => literal !== '12px');
  if (pxLiterals.length > 0) problems.push(`px: literal ${[...new Set(pxLiterals)].join(', ')}`);

  // 12. The Input overlay covers the whole Root, the Label included: an interactive descendant of the
  // Label (a link, a button, a form control, anything with a tabindex) is lifted above the overlay so
  // it takes its own pointer clicks (CP-F2 fix pass, Major 2).
  const rules = Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g), (m) => ({
    selectors: (m[1] ?? '').split(',').map((part) => part.trim()),
    body: m[2] ?? '',
  }));
  const overlay = rules.find((rule) => /(?<![-a-z])opacity:\s*0\s*;/.test(rule.body));
  const overlayZ = Number(
    /(?<![-a-z])z-index:\s*(\d+)/.exec(overlay?.body ?? '')?.[1] ?? Number.NaN,
  );
  if (Number.isNaN(overlayZ))
    problems.push('label-links: the Input overlay has no numeric z-index');
  for (const tag of ['a', 'button', 'input', 'select', 'textarea', '[tabindex]']) {
    const lifted = rules.find(
      (rule) =>
        rule.selectors.some((selector) => selector.endsWith(` ${tag}`)) &&
        /(?<![-a-z])position:\s*relative\s*;/.test(rule.body) &&
        Number(/(?<![-a-z])z-index:\s*(\d+)/.exec(rule.body)?.[1] ?? 0) > overlayZ,
    );
    if (!lifted)
      problems.push(`label-links: a ${tag} inside the Label is not lifted above the Input overlay`);
  }

  // 13. The Checkbox Indicator renders both glyphs; CSS (not JavaScript) picks the check or the dash from
  // data-indeterminate, so a server render paints the right one (CP-F2 fix pass, Minor).
  if (name === 'checkbox') {
    const glyphRule = (glyph: string, indeterminate: boolean) =>
      rules.find(
        (rule) =>
          rule.selectors.some(
            (selector) =>
              new RegExp(String.raw`\[data-panux-toggle-glyph=["']?${glyph}["']?\]$`).test(
                selector,
              ) && selector.includes('[data-indeterminate]') === indeterminate,
          ) && rule.body,
      )?.body ?? '';
    if (!/display:\s*none/.test(glyphRule('dash', false)))
      problems.push('glyph-select: the dash is not hidden by default');
    if (!/display:\s*none/.test(glyphRule('check', true)))
      problems.push('glyph-select: the check is not hidden while indeterminate');
    if (!/display:\s*block/.test(glyphRule('dash', true)))
      problems.push('glyph-select: the dash is not shown while indeterminate');
  }

  return problems;
}

// ---------------------------------------------------------------------------
// The reference build (real esbuild + vanilla-extract output, today)
// ---------------------------------------------------------------------------

let referenceDir = '';
let referenceError: unknown;
const referenceCssOf = (name: ToggleName): string =>
  stripComments(readFileSync(join(referenceDir, `${name}-reference.css`), 'utf8'));

beforeAll(async () => {
  referenceDir = mkdtempSync(join(tmpdir(), 'panux-ui-react-toggle-reference-'));
  try {
    process.chdir(packageRoot);
    await build({
      config: false,
      entry: {
        'checkbox-reference': 'scripts/fixtures/checkboxReference.ts',
        'radio-reference': 'scripts/fixtures/radioReference.ts',
        'switch-reference': 'scripts/fixtures/switchReference.ts',
      },
      format: ['esm'],
      dts: false,
      sourcemap: false,
      clean: true,
      splitting: false,
      outDir: referenceDir,
      silent: true,
      external: ['react', 'react-dom', /^@panux-ui\/core(\/.*)?$/],
      esbuildPlugins: [vanillaExtractPlugin({ identifiers: panuxUiIdentifiers })],
    });
  } catch (error) {
    referenceError = error;
  }
}, 120_000);

afterAll(() => {
  process.chdir(originalCwd);
  if (referenceDir) rmSync(referenceDir, { recursive: true, force: true });
});

describe('toggle CSS: the reference build', () => {
  it('the real esbuild and vanilla-extract build of the reference recipes completes', () => {
    expect(referenceError, `build threw: ${String(referenceError)}`).toBeUndefined();
    expect(referenceCssOf('checkbox').length).toBeGreaterThan(1000);
  });

  it.each(Object.keys(TOGGLE_VARS) as ToggleName[])(
    '%s: the reference CSS passes every toggle rule (variables, hit area, state attributes, logical properties, focus, forced colors, reduced motion, contrast theme, density, no hex)',
    (name) => {
      expect(toggleCssProblems(referenceCssOf(name), name)).toEqual([]);
    },
  );

  it('declares exactly 9 checkbox, 8 radio and 9 switch variables, hash-free', () => {
    const count = (name: ToggleName) =>
      new Set(
        Array.from(
          referenceCssOf(name).matchAll(
            new RegExp(String.raw`(?:^|[\s{;])(--panux-${name}-[a-zA-Z0-9-]+)\s*:`, 'gm'),
          ),
          (m) => m[1],
        ),
      ).size;
    expect([count('checkbox'), count('radio'), count('switch')]).toEqual([9, 8, 9]);
  });

  it('the variant axis is solid and outline on Checkbox and Radio, and absent on Switch (D12, no subtle)', () => {
    for (const name of ['checkbox', 'radio'] as const) {
      const css = referenceCssOf(name);
      expect(css).toMatch(new RegExp(String.raw`\.panux-${name}-variant-solid-[\w-]+ \{`));
      expect(css).toMatch(new RegExp(String.raw`\.panux-${name}-variant-outline-[\w-]+ \{`));
      expect(css).not.toMatch(/variant-subtle/);
    }
    expect(referenceCssOf('switch')).not.toMatch(/-variant-/);
  });

  it('emits the recipe base before the variant, size, radius and scheme steps, so each step wins at equal specificity', () => {
    const css = referenceCssOf('checkbox');
    const at = (needle: RegExp): number => css.search(needle);
    // The Root rule seeds every variable; each axis step is its own class that assigns only its own variables.
    const base = at(/--panux-checkbox-border-color:/);
    const variantStep = at(/\.panux-checkbox-variant-outline-[\w-]+ \{/);
    const sizeStep = at(/\.panux-checkbox-size-sm-[\w-]+ \{/);
    const radiusStep = at(/\.panux-checkbox-radius-none-[\w-]+ \{/);
    const schemeStep = at(/\.panux-checkbox-colorscheme-accent-[\w-]+ \{/);
    for (const step of [variantStep, sizeStep, radiusStep, schemeStep])
      expect(step).toBeGreaterThan(-1);
    expect(base).toBeGreaterThan(-1);
    expect(variantStep).toBeGreaterThan(base);
    expect(sizeStep).toBeGreaterThan(variantStep);
    expect(radiusStep).toBeGreaterThan(sizeStep);
    expect(schemeStep).toBeGreaterThan(radiusStep);
  });
});

// ---------------------------------------------------------------------------
// The guard goes red on a synthetic bad stylesheet
// ---------------------------------------------------------------------------

describe('toggle CSS: the rules catch a broken recipe (synthetic bad CSS)', () => {
  const good = (name: ToggleName) => referenceCssOf(name);
  type Mutation = [label: string, id: string, mutate: (css: string) => string];
  const mutations: Mutation[] = [
    [
      'drops the hit area floor',
      'hit-area',
      (css) => css.replace(/min-block-size:\s*var\(--panux-target-min\);/, ''),
    ],
    [
      'drops the inline hit area floor',
      'hit-area',
      (css) => css.replace(/min-inline-size:\s*var\(--panux-target-min\);/g, ''),
    ],
    [
      'seeds the edge from the decorative border',
      'edge',
      (css) => css.replace('var(--panux-border-control)', 'var(--panux-border-default)'),
    ],
    ['styles :checked', 'pseudo', (css) => `${css}\n.x:checked { color: red; }`],
    ['styles :invalid', 'pseudo', (css) => `${css}\n.x:invalid { color: red; }`],
    ['styles :user-invalid', 'pseudo', (css) => `${css}\n.x:user-invalid { color: red; }`],
    ['styles :indeterminate', 'pseudo', (css) => `${css}\n.x:indeterminate { color: red; }`],
    [
      'loses the checked state rule',
      'data-attrs',
      (css) => css.replaceAll('[data-checked]', '[data-on]'),
    ],
    [
      'loses the invalid state rule',
      'data-attrs',
      (css) => css.replaceAll('[data-invalid]', '[data-bad]'),
    ],
    [
      'emits data-panux-control',
      'panux-control',
      (css) => `${css}\n[data-panux-control] { color: red; }`,
    ],
    ['uses a physical property', 'physical', (css) => `${css}\n.x { margin-left: 0; }`],
    ['uses a physical size', 'physical', (css) => `${css}\n.x { width: 1px; }`],
    ['uses a left value', 'physical', (css) => `${css}\n.x { float: left; }`],
    [
      'drops the focus ring rule',
      'focus',
      (css) => css.replaceAll(':has(> input:focus-visible)', ':has(> input:hover)'),
    ],
    ['removes an outline', 'focus', (css) => `${css}\n.x { outline: none; }`],
    [
      'loses HighlightText in forced colors',
      'forced-colors',
      (css) => css.replaceAll('HighlightText', 'ButtonText'),
    ],
    [
      'loses the FieldText border in forced colors',
      'forced-colors',
      (css) => css.replaceAll('FieldText', 'ButtonText'),
    ],
    [
      'loses GrayText in forced colors',
      'forced-colors',
      (css) => css.replaceAll('GrayText', 'ButtonText'),
    ],
    [
      'loses the reduced-motion block',
      'reduced-motion',
      (css) => css.replaceAll('transition: none', 'transition: all'),
    ],
    [
      'uses a literal transition duration',
      'reduced-motion',
      (css) => `${css}\n.x { transition-duration: 120ms; }`,
    ],
    [
      'loses the contrast-theme dashed edge',
      'contrast-theme',
      (css) => css.replaceAll('border-style: dashed', 'border-style: solid'),
    ],
    [
      'loses the thicker contrast invalid edge',
      'contrast-theme',
      (css) => css.replace(/(\[data-invalid\][^{]*\{[^}]*border-width:) calc\(/g, '$1 ('),
    ],
    ['drops density', 'density', (css) => css.replaceAll('var(--panux-density, 1)', '1')],
    [
      'leaves a link in the Label under the Input overlay',
      'label-links',
      (css) => css.replace(/( )a \{/g, '$1abbr {'),
    ],
    [
      'puts the Label descendants at the overlay z-index, not above it',
      'label-links',
      (css) => css.replace(/(position: relative;\s*z-index:) 2;/g, '$1 1;'),
    ],
    [
      'never shows the dash while indeterminate',
      'glyph-select',
      (css) => css.replace(/display: block/g, 'display: none'),
    ],
    [
      'keeps the check while indeterminate',
      'glyph-select',
      (css) =>
        css.replace(
          /(\[data-indeterminate\] \[data-panux-toggle-glyph=['"]?check['"]?\] \{\s*)display: none/g,
          '$1display: block',
        ),
    ],
    [
      'shows the dash by default',
      'glyph-select',
      (css) =>
        css.replace(
          /(\[data-panux-toggle-glyph=['"]?dash['"]?\] \{\s*)display: none/g,
          '$1display: block',
        ),
    ],
    ['adds a hex colour', 'hex', (css) => `${css}\n.x { color: #0f766e; }`],
    ['adds a px literal', 'px', (css) => `${css}\n.x { padding-inline-start: 13px; }`],
  ];

  it.each(['checkbox', 'radio', 'switch'] as ToggleName[])(
    '%s: the unmutated reference is green',
    (name) => {
      expect(toggleCssProblems(good(name), name)).toEqual([]);
    },
  );

  it.each(mutations)('goes red when a recipe %s', (_label, id, mutate) => {
    const name: ToggleName = 'checkbox';
    const problems = toggleCssProblems(mutate(good(name)), name);
    expect(
      problems.some((line) => line.startsWith(`${id}:`)),
      `expected a "${id}" problem, got ${JSON.stringify(problems)}`,
    ).toBe(true);
  });

  it('goes red for a missing, an extra or an unread variable', () => {
    const css = good('radio');
    expect(
      toggleCssProblems(css.replaceAll('--panux-radio-gap', '--panux-radio-spacing'), 'radio').some(
        (l) => l.startsWith('vars:'),
      ),
    ).toBe(true);
    expect(
      toggleCssProblems(`${css}\n.x { --panux-radio-extra: 1; }`, 'radio').some((l) =>
        l.startsWith('vars:'),
      ),
    ).toBe(true);
    // A hash-suffixed name is a different name, so it is both unexpected and a missing one.
    expect(
      toggleCssProblems(
        css.replaceAll('--panux-radio-size', '--panux-radio-size-a1b2c3'),
        'radio',
      ).some((l) => l.startsWith('vars:')),
    ).toBe(true);
    // A radio has no radius variable: giving it one is a drift.
    expect(
      toggleCssProblems(`${css}\n.x { --panux-radio-radius: 0; }`, 'radio').some((l) =>
        l.startsWith('vars:'),
      ),
    ).toBe(true);
  });

  it('the Checkbox and Radio never carry data-state; the Switch must style pending', () => {
    expect(
      toggleCssProblems(
        `${good('checkbox')}\n.x[data-state='open'] { color: red; }`,
        'checkbox',
      ).some((l) => l.startsWith('data-attrs:')),
    ).toBe(true);
    expect(
      toggleCssProblems(good('switch').replaceAll('pending', 'busy'), 'switch').some((l) =>
        l.startsWith('data-attrs:'),
      ),
    ).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// The real recipes: skipped until present, completeness red when they should exist
// ---------------------------------------------------------------------------

/** What is wrong between the component directories, the recipe files and the registry. */
function recipeProblems(
  entries: RecipeEntry[],
  exists: (path: string) => boolean,
  read: (path: string) => string,
): string[] {
  const problems: string[] = [];
  for (const entry of entries) {
    const hasComponent = exists(componentFile(entry));
    const hasRecipe = exists(recipeFile(entry));
    if (hasComponent && !hasRecipe)
      problems.push(`${entry.dir} has a component file but no ${entry.dir}.css.ts recipe`);
    if (hasRecipe && !hasComponent)
      problems.push(`${entry.dir}.css.ts exists without ${entry.dir}.tsx`);
    if (hasRecipe) {
      const source = read(recipeFile(entry));
      if (!/from '\.\.\/styles\/toggle'/.test(source)) {
        problems.push(`${entry.dir}.css.ts does not consume ../styles/toggle`);
      }
      if (
        /from '\.\.\/styles\/control'/.test(
          source.replace(
            /import \{[^}]*\bControlScheme\b[^}]*\} from '\.\.\/styles\/control';/,
            '',
          ),
        )
      ) {
        problems.push(`${entry.dir}.css.ts consumes the text-control fragment ../styles/control`);
      }
    }
    if (hasComponent) {
      const source = read(componentFile(entry));
      if (/data-panux-control/.test(source))
        problems.push(`${entry.dir}.tsx emits data-panux-control`);
    }
  }
  return problems;
}

describe('toggle CSS: the real recipes (skipped until present)', () => {
  it('every Checkbox, Radio or Switch component has a recipe that consumes styles/toggle, and no recipe is orphaned', () => {
    expect(recipeProblems(RECIPES, existsSync, (path) => readFileSync(path, 'utf8'))).toEqual([]);
  });

  it('goes red on fixtures: a component without a recipe, an orphaned recipe, a recipe that does not consume the shared fragment, data-panux-control', () => {
    const files = (map: Record<string, string>) => ({
      exists: (path: string) => path in map,
      read: (path: string) => map[path] ?? '',
    });
    const entry: RecipeEntry = { dir: 'Switch', name: 'switch' };
    const tsx = componentFile(entry);
    const css = recipeFile(entry);
    const run = (map: Record<string, string>) => {
      const f = files(map);
      return recipeProblems([entry], f.exists, f.read);
    };
    expect(
      run({
        [tsx]: 'export const Switch = 1;',
        [css]: "import { toggleRoot } from '../styles/toggle';",
      }),
    ).toEqual([]);
    expect(run({ [tsx]: 'x' })).toEqual([
      'Switch has a component file but no Switch.css.ts recipe',
    ]);
    expect(run({ [css]: "import 'x' from '../styles/toggle';" })).toEqual([
      'Switch.css.ts exists without Switch.tsx',
    ]);
    expect(run({ [tsx]: 'x', [css]: 'export const a = 1;' })).toEqual([
      'Switch.css.ts does not consume ../styles/toggle',
    ]);
    expect(
      run({
        [tsx]: 'x',
        [css]:
          "import { controlStyle } from '../styles/control'; import { x } from '../styles/toggle';",
      }),
    ).toEqual(['Switch.css.ts consumes the text-control fragment ../styles/control']);
    expect(
      run({
        [tsx]: '<span data-panux-control="" />',
        [css]: "import { a } from '../styles/toggle';",
      }),
    ).toEqual(['Switch.tsx emits data-panux-control']);
  });

  const present = RECIPES.filter((entry) => existsSync(recipeFile(entry)));
  let realDir = '';
  let realError: unknown;

  beforeAll(async () => {
    if (present.length === 0) return;
    realDir = mkdtempSync(join(tmpdir(), 'panux-ui-react-toggle-real-'));
    try {
      process.chdir(packageRoot);
      await build({
        config: join(packageRoot, 'tsup.config.ts'),
        format: ['esm'],
        dts: false,
        sourcemap: false,
        clean: true,
        outDir: realDir,
        silent: true,
      });
    } catch (error) {
      realError = error;
    }
  }, 180_000);

  afterAll(() => {
    process.chdir(originalCwd);
    if (realDir) rmSync(realDir, { recursive: true, force: true });
  });

  it.skipIf(!existsSync(recipeFile({ dir: 'Radio', name: 'radio' })))(
    'Radio: a checked ring paints no scheme fill outside forced colors (the ring-and-dot look)',
    () => {
      expect(realError, `build threw: ${String(realError)}`).toBeUndefined();
      let css = stripComments(readFileSync(join(realDir, 'radio.css'), 'utf8'));
      // Drop every @media block: the forced-colors Highlight fill is the one allowed checked fill.
      for (;;) {
        const at = css.indexOf('@media');
        if (at < 0) break;
        let depth = 0;
        let i = css.indexOf('{', at);
        for (; i < css.length; i += 1) {
          if (css[i] === '{') depth += 1;
          else if (css[i] === '}' && --depth === 0) break;
        }
        css = css.slice(0, at) + css.slice(i + 1);
      }
      const rules = Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g), (m) => ({
        selectors: (m[1] ?? '').split(',').map((x) => x.trim()),
        body: m[2] ?? '',
      }));
      // The control is the one rule that is a round inline-grid box.
      const control = rules.find(
        (r) => /display:\s*inline-grid/.test(r.body) && /border-radius:/.test(r.body),
      );
      const cls = control?.selectors[0] ?? '';
      expect(cls, 'the Radio control rule is found').toMatch(/^\./);
      const checked = rules.filter((r) => r.selectors.includes(`${cls}[data-checked]`));
      expect(checked.length, 'a checked rule for the control exists').toBeGreaterThan(0);
      for (const rule of checked) {
        expect(rule.body, `${rule.selectors.join(', ')} must not fill the ring`).not.toMatch(
          /background-color/,
        );
      }
      // The ring takes the accent edge and dot colour.
      expect(checked.map((r) => r.body).join(';')).toMatch(
        /border-color:\s*var\(--panux-radio-accent\)/,
      );
    },
  );

  for (const entry of RECIPES) {
    const exists = existsSync(recipeFile(entry));
    const subpath = entry.name;
    it.skipIf(!exists)(
      `${entry.dir}: the built ${subpath}.css and index.css pass every toggle rule`,
      () => {
        expect(realError, `build threw: ${String(realError)}`).toBeUndefined();
        const own = stripComments(readFileSync(join(realDir, `${subpath}.css`), 'utf8'));
        expect(toggleCssProblems(own, entry.name), `${subpath}.css`).toEqual([]);
        // index.css holds every recipe, so only the component's own variable list is compared there.
        const index = stripComments(readFileSync(join(realDir, 'index.css'), 'utf8'));
        const declaredIn = (css: string) =>
          [
            ...new Set(
              Array.from(
                css.matchAll(
                  new RegExp(
                    String.raw`(?:^|[\s{;])(--panux-${entry.name}-[a-zA-Z0-9-]+)\s*:`,
                    'gm',
                  ),
                ),
                (m) => m[1],
              ),
            ),
          ].sort();
        expect(declaredIn(index), 'index.css variables').toEqual(declaredIn(own));
      },
    );
  }
});
