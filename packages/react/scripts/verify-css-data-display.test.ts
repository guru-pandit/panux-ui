// @vitest-environment node
//
// Shells out to esbuild (via tsup) to produce real build output once a D1 recipe exists; needs the real
// Node environment, see the header of verify-css-scoping.test.ts.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'tsup';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * D1 (Data Display: Kbd, List, Data List, Card) recipe CSS guards (D1-0c; testing-strategy.md "D1 guards";
 * api-conventions.md "D1 Family Decisions"; react-patterns.md "D1 (Data Display) patterns"). Built BEFORE the
 * four recipes exist, in the F3 and F4 shape, so D1-1..D1-4 are held to them when written. Two sources feed
 * `dataDisplayCssProblems(css, name)`, a pure function over a built stylesheet that returns one line per broken
 * rule (the id at the start of a line is what the mutation tests look for):
 *
 * 1. REFERENCE fixtures: small inline stylesheets in the shape the compiler emits that pass every rule, plus one
 *    mutation per rule that must go red, so each rule is proven to bite today.
 * 2. The REAL recipes (`src/Kbd/Kbd.css.ts`, `src/List/List.css.ts`, `src/DataList/DataList.css.ts`,
 *    `src/Card/Card.css.ts`): a row runs, through the package's real tsup build, as soon as the `.css.ts` exists
 *    (PENDING marker until then), and a completeness test turns RED when a component file exists without its
 *    recipe, a recipe without its component, or a recipe the rules never ran against.
 *
 * The look itself (colours, shapes, the Card at CP-S) is NOT pinned here; only the structural contract is.
 * Where a reference restates a decision, the names are the conventions the plan fixes: `--panux-<name>-*`
 * variables, `data-orientation` on the Data List Root, `data-interactive` on the Card Root. The attribute that
 * opts the Data List into stacking (`stackBelow`) is not fixed by the plan, so the container rule demands only
 * that a container is declared under an attribute selector, never on the bare Root class.
 */

const packageRoot = join(__dirname, '..');
const srcDir = join(packageRoot, 'src');
const originalCwd = process.cwd();

type DdName = 'kbd' | 'list' | 'data-list' | 'card';

interface DdEntry {
  /** The react directory, `src/<dir>/`; the built CSS file is `<name>.css`. */
  dir: string;
  name: DdName;
}

const DD_RECIPES: DdEntry[] = [
  { dir: 'Kbd', name: 'kbd' },
  { dir: 'List', name: 'list' },
  { dir: 'DataList', name: 'data-list' },
  { dir: 'Card', name: 'card' },
];

/** The data attributes each component must style (the plan's whole attribute list; none has `data-state`). */
const DD_DATA_ATTRIBUTES: Record<DdName, string[]> = {
  kbd: [],
  list: [],
  'data-list': ['data-orientation'],
  card: ['data-interactive'],
};

// ---------------------------------------------------------------------------
// The rules, as a pure function over built CSS
// ---------------------------------------------------------------------------

const stripComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** The bodies of every at-rule block that starts with `prelude` (for example `@media (forced-colors: active)`), by brace matching. */
function atRuleBodies(css: string, prelude: string): string[] {
  const out: string[] = [];
  let from = 0;
  for (;;) {
    const at = css.indexOf(prelude, from);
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

/** The css with every `@media ...` block removed (brace matching), so a rule can be required unconditionally. */
function withoutMedia(css: string): string {
  let out = css;
  for (;;) {
    const at = out.indexOf('@media');
    if (at < 0) return out;
    const open = out.indexOf('{', at);
    let depth = 1;
    let i = open + 1;
    for (; i < out.length && depth > 0; i += 1) {
      if (out[i] === '{') depth += 1;
      else if (out[i] === '}') depth -= 1;
    }
    out = out.slice(0, at) + out.slice(i);
  }
}

interface FlatRule {
  selectors: string[];
  body: string;
}

/** The flat `selectors { body }` rules of a css text (a nested at-rule's inner rules count; the at-rule prelude does not). */
function flatRulesOf(css: string): FlatRule[] {
  return Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g), (m) => ({
    selectors: splitSelectorList(m[1] ?? ''),
    body: m[2] ?? '',
  }));
}

/** Splits a selector list at its top-level commas only, so `:nth-child(1 of a, b)` stays one selector. */
function splitSelectorList(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < list.length; i += 1) {
    const char = list[i];
    if (char === '(' || char === '[') depth += 1;
    else if (char === ')' || char === ']') depth -= 1;
    else if (char === ',' && depth === 0) {
      parts.push(list.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(list.slice(start).trim());
  return parts;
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

const TARGET_MIN = '--panux-target-min';
const FLOOR = /(?<![-a-z])min-block-size:\s*var\(--panux-target-min\)\s*;/;
const BORDER_COLOR = /(?<![-a-z])border(?:-[a-z]+)*-color:\s*CanvasText\b/;
const CONTROL_DESCENDANT = /(?:^|[\s>+~])(?:button|input|select|textarea)\b|\[tabindex\]/;

/**
 * One problem line per broken rule; empty when the stylesheet passes. The ids at the start of each line
 * (`physical`, `rtl`, `forced-colors`, ...) are what the mutation tests look for.
 */
function dataDisplayCssProblems(rawCss: string, name: DdName): string[] {
  const css = stripComments(rawCss);
  const problems: string[] = [];
  const unconditional = withoutMedia(css);
  const rules = flatRulesOf(unconditional);

  // 1. Logical properties only (react-patterns D1).
  const physical = physicalProperties(css);
  if (physical.length > 0) problems.push(`physical: ${[...new Set(physical)].join(', ')}`);
  if (/:\s*(left|right)\s*;/.test(css)) problems.push('physical: a left or right value');

  // 2. Direction through the `dir` attribute only: the docs CSS build rewrites :dir() into a :lang() list.
  if (/:dir\(/.test(css)) problems.push('rtl: a :dir() selector is used (use [dir=rtl])');

  // 3. Forced colours: a block that keeps a real border and (Card) drops the shadow and draws the ring in Highlight.
  const forced = atRuleBodies(css, '@media (forced-colors: active)').join('\n');
  if (forced.trim() === '') {
    problems.push('forced-colors: no @media (forced-colors: active) block');
  } else {
    if (!BORDER_COLOR.test(forced)) problems.push('forced-colors: no border colour CanvasText');
    if (name === 'card') {
      if (!/(?<![-a-z])box-shadow:\s*none\s*;/.test(forced))
        problems.push('forced-colors: the Card keeps its box-shadow');
      const ring = flatRulesOf(forced).some(
        (rule) =>
          rule.selectors.some((selector) => selector.includes(':focus-visible')) &&
          rule.body.includes('Highlight'),
      );
      if (!ring) problems.push('forced-colors: no Highlight focus ring on a :focus-visible rule');
    }
  }

  // 4. Hit areas: Kbd, List and Data List claim no target; the Card claims one only when interactive.
  const claims = Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g)).filter((m) =>
    (m[2] ?? '').includes(TARGET_MIN),
  );
  if (name === 'card') {
    const outside = claims.filter((m) => !(m[1] ?? '').includes('[data-interactive'));
    if (outside.length > 0)
      problems.push('target: --panux-target-min is claimed outside a [data-interactive] rule');
    const floored = rules.some(
      (rule) =>
        rule.selectors.some((selector) => selector.includes('[data-interactive')) &&
        FLOOR.test(rule.body),
    );
    if (!floored)
      problems.push(
        'target: no unconditional min-block-size: var(--panux-target-min) under [data-interactive]',
      );
  } else if (claims.length > 0 || css.includes(TARGET_MIN)) {
    problems.push(
      `target: ${name} claims a target (--panux-target-min), it has no interactive part`,
    );
  }

  // 5. The Card stretched link and what it needs (react-patterns D1 "Card interactive").
  if (name === 'card') {
    const interactive = rules.filter((rule) =>
      rule.selectors.some((selector) => selector.includes('[data-interactive')),
    );
    const rootPositioned = interactive.some(
      (rule) =>
        rule.selectors.some((selector) => /\[data-interactive\]$/.test(selector)) &&
        /(?<![-a-z])position:\s*relative\s*;/.test(rule.body),
    );
    if (!rootPositioned)
      problems.push('overlay: the [data-interactive] Root is not position: relative');
    const overlay = interactive.some(
      (rule) =>
        rule.selectors.some((selector) => selector.includes('::after')) &&
        /(?<![-a-z])position:\s*absolute\s*;/.test(rule.body) &&
        /(?<![-a-z])inset:\s*0\s*;/.test(rule.body),
    );
    if (!overlay)
      problems.push(
        'overlay: no ::after overlay (position: absolute, inset: 0) under [data-interactive]',
      );
    const lifted = interactive.some(
      (rule) =>
        rule.selectors.some((selector) => CONTROL_DESCENDANT.test(selector)) &&
        /(?<![-a-z])position:\s*relative\s*;/.test(rule.body) &&
        /(?<![-a-z])z-index:\s*\d/.test(rule.body),
    );
    if (!lifted)
      problems.push(
        'lift: nested controls are not lifted above the overlay (position: relative with a z-index)',
      );
    // The ring is raised by the Title control only (`<title> a|button:focus-visible`): a bare
    // :has(:focus-visible), or one scoped to anything else, also fires for a Body or Footer control (double ring).
    const ringSelectors = rules.flatMap((rule) =>
      rule.selectors
        .filter(
          (selector) =>
            selector.includes('[data-interactive') &&
            selector.includes(':has(') &&
            selector.includes(':focus-visible'),
        )
        .map((selector) => ({ selector, outlined: /(?<![-a-z])outline:/.test(rule.body) })),
    );
    const titleScoped = /:has\(\S+ (a|button):focus-visible\)$/;
    const stray = ringSelectors.filter(({ selector }) => !titleScoped.test(selector));
    if (stray.length > 0)
      problems.push(
        `ring: a [data-interactive] :has() ring rule is not scoped to the Title link or button (${stray.map((s) => s.selector).join(' | ')})`,
      );
    for (const control of ['a', 'button']) {
      if (
        !ringSelectors.some(
          ({ selector, outlined }) => outlined && selector.endsWith(` ${control}:focus-visible)`),
        )
      )
        problems.push(
          `ring: no outline on the [data-interactive] Root through :has() on the Title ${control}`,
        );
    }
    const fallback = atRuleBodies(css, '@supports not selector(:has(*))').join('\n');
    if (
      !/ a:focus-visible::after/.test(fallback) ||
      !/ button:focus-visible::after/.test(fallback) ||
      !/(?<![-a-z])outline:/.test(fallback)
    )
      problems.push(
        'ring: no @supports not selector(:has(*)) fallback focus ring on the Title link and button',
      );
  }

  // 6. A container (the Data List `stackBelow`) is opt-in: never declared on the bare Root class, where it
  // would collapse the Root's inline size (R6).
  for (const rule of rules) {
    if (/(?<![-a-z])container(?:-type|-name)?:/.test(rule.body)) {
      const bare = rule.selectors.filter((selector) => !selector.includes('['));
      if (bare.length > 0)
        problems.push(
          `container: a container is declared without an attribute opt-in (${bare.join(', ')})`,
        );
    }
  }

  // 7. State only through the plan's data attributes: no `data-state`, and each documented attribute is styled.
  if (/\[data-state\b/.test(css)) problems.push('data-attrs: styles [data-state], D1 has no state');
  for (const attribute of DD_DATA_ATTRIBUTES[name]) {
    if (!new RegExp(String.raw`\[${attribute}\b`).test(css))
      problems.push(`data-attrs: no [${attribute}] rule`);
  }

  // 8. Every variable the component declares is its own, `--panux-<name>-*`.
  const declared = Array.from(
    css.matchAll(/(?:^|[\s{;])(--[a-zA-Z0-9-]+)\s*:/gm),
    (m) => m[1] ?? '',
  );
  const foreign = declared.filter((variable) => !variable.startsWith(`--panux-${name}-`));
  if (foreign.length > 0) problems.push(`vars: declares ${[...new Set(foreign)].join(', ')}`);

  // 9. No hex colour.
  if (/#[0-9a-fA-F]{3,8}\b/.test(css.replace(/url\([^)]*\)/g, '')))
    problems.push('hex: a literal hex colour');

  return problems;
}

// ---------------------------------------------------------------------------
// Reference fixtures: hand-written in the shape the compiler emits, one per component
// ---------------------------------------------------------------------------

const KBD_REFERENCE = `
.kbd {
  --panux-kbd-bg: var(--panux-color-bg-subtle);
  --panux-kbd-edge: var(--panux-color-border-default);
  box-sizing: border-box;
  font-family: var(--panux-font-family-mono);
  padding-inline: 0.4em;
  border: var(--panux-borderwidth-hairline) solid var(--panux-kbd-edge);
  border-block-end-width: var(--panux-borderwidth-thin);
  border-radius: var(--panux-radius-sm);
  background-color: var(--panux-kbd-bg);
  color: var(--panux-color-fg-default);
}
@media (forced-colors: active) {
  .kbd {
    border-color: CanvasText;
  }
}
`;

const LIST_REFERENCE = `
.list {
  --panux-list-rule: var(--panux-color-border-default);
  --panux-list-indent: var(--panux-space-6);
  margin: 0;
  padding-inline-start: var(--panux-list-indent);
  list-style-type: disc;
}
.list[dir=rtl] {
  padding-inline-end: var(--panux-list-indent);
}
.item {
  margin: 0;
}
.item + .item {
  border-block-start: var(--panux-borderwidth-hairline) solid var(--panux-list-rule);
}
.indicator {
  color: var(--panux-color-fg-muted);
}
@media (forced-colors: active) {
  .item + .item {
    border-block-start-color: CanvasText;
  }
}
`;

const DATA_LIST_REFERENCE = `
.data-list {
  --panux-data-list-rule: var(--panux-color-border-default);
  --panux-data-list-gap: var(--panux-space-3);
  margin: 0;
  display: grid;
  gap: var(--panux-data-list-gap);
}
.data-list[data-orientation='horizontal'] .item {
  display: grid;
  grid-template-columns: minmax(8rem, max-content) 1fr;
}
.data-list[data-stack-below] {
  container-type: inline-size;
}
@container (max-inline-size: 30rem) {
  .data-list[data-stack-below] .item {
    grid-template-columns: 1fr;
  }
}
.item + .item {
  border-block-start: var(--panux-borderwidth-hairline) solid var(--panux-data-list-rule);
}
.value {
  margin: 0;
  padding-inline-start: 0;
}
@media (forced-colors: active) {
  .item + .item {
    border-block-start-color: CanvasText;
  }
}
`;

const CARD_REFERENCE = `
.card {
  --panux-card-bg: var(--panux-color-bg-canvas);
  --panux-card-border-color: var(--panux-color-border-default);
  --panux-card-shadow: none;
  --panux-card-radius: var(--panux-radius-lg);
  box-sizing: border-box;
  background-color: var(--panux-card-bg);
  border: var(--panux-borderwidth-hairline) solid var(--panux-card-border-color);
  border-radius: var(--panux-card-radius);
  box-shadow: var(--panux-card-shadow);
}
.card[data-interactive] {
  position: relative;
  min-block-size: var(--panux-target-min);
}
.card[data-interactive] .title a::after,
.card[data-interactive] .title button::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
}
.card[data-interactive] button,
.card[data-interactive] input,
.card[data-interactive] select,
.card[data-interactive] textarea,
.card[data-interactive] [tabindex] {
  position: relative;
  z-index: 1;
}
.card[data-interactive]:has(.title a:focus-visible),
.card[data-interactive]:has(.title button:focus-visible) {
  outline: var(--panux-focusring-width) solid var(--panux-focusring);
  outline-offset: var(--panux-focusring-offset);
}
@supports not selector(:has(*)) {
  .card[data-interactive] .title a:focus-visible::after {
    outline: var(--panux-focusring-width) solid var(--panux-focusring);
  }
  .card[data-interactive] .title button:focus-visible::after {
    outline: var(--panux-focusring-width) solid var(--panux-focusring);
  }
}
@media (forced-colors: active) {
  .card {
    border-color: CanvasText;
    box-shadow: none;
  }
  .card[data-interactive]:has(.title a:focus-visible),
  .card[data-interactive]:has(.title button:focus-visible) {
    outline-color: Highlight;
  }
}
`;

const DD_REFERENCES: Record<DdName, string> = {
  kbd: KBD_REFERENCE,
  list: LIST_REFERENCE,
  'data-list': DATA_LIST_REFERENCE,
  card: CARD_REFERENCE,
};

/** What is wrong between the D1 component files, the recipes and the runs. `ran` lists the recipes whose built CSS the rules ran against. */
function ddRecipeProblems(
  entries: DdEntry[],
  exists: (path: string) => boolean,
  ran: string[],
): string[] {
  const problems: string[] = [];
  for (const entry of entries) {
    const hasComponent = exists(join(srcDir, entry.dir, `${entry.dir}.tsx`));
    const hasRecipe = exists(join(srcDir, entry.dir, `${entry.dir}.css.ts`));
    if (hasComponent && !hasRecipe)
      problems.push(`${entry.dir} has a component file but no ${entry.dir}.css.ts recipe`);
    if (hasRecipe && !hasComponent)
      problems.push(`${entry.dir}.css.ts exists without ${entry.dir}.tsx`);
    if (hasRecipe && !ran.includes(entry.dir))
      problems.push(
        `${entry.dir}.css.ts exists but the D1 CSS rules were not run against its built CSS`,
      );
  }
  return problems;
}

describe('D1 CSS: the reference fixtures pass every rule', () => {
  it.each(DD_RECIPES)('$name: the reference stylesheet has no problem', ({ name }) => {
    expect(dataDisplayCssProblems(DD_REFERENCES[name], name)).toEqual([]);
  });

  it('a reference fixture really declares what its rules look for (the rules are not vacuous)', () => {
    expect(DD_REFERENCES.card).toContain('[data-interactive]');
    expect(DD_REFERENCES['data-list']).toContain('[data-orientation=');
    expect(DD_REFERENCES.kbd).toContain('border: var(');
    for (const { name } of DD_RECIPES) expect(DD_REFERENCES[name]).toContain('forced-colors');
  });
});

describe('D1 CSS: every rule goes red on a mutated stylesheet (each rule bites)', () => {
  type DdMutation = [label: string, id: string, mutate: (css: string) => string];
  const common: DdMutation[] = [
    ['uses a physical margin', 'physical', (css) => `${css}\n.x { margin-left: 0; }`],
    ['uses a physical offset', 'physical', (css) => `${css}\n.x { top: 0; }`],
    ['uses a physical size', 'physical', (css) => `${css}\n.x { width: 1px; }`],
    ['uses a left value', 'physical', (css) => `${css}\n.x { float: left; }`],
    ['uses :dir(rtl)', 'rtl', (css) => `${css}\n.x:dir(rtl) { padding-inline-start: 0; }`],
    [
      'drops the forced-colors block',
      'forced-colors',
      (css) => css.replace(/@media \(forced-colors: active\)/g, '@media (prefers-contrast: more)'),
    ],
    [
      'loses CanvasText in forced colors',
      'forced-colors',
      (css) => css.replaceAll('CanvasText', 'ButtonText'),
    ],
    ['styles [data-state]', 'data-attrs', (css) => `${css}\n.x[data-state='open'] { color: red; }`],
    ['declares a foreign variable', 'vars', (css) => `${css}\n.x { --panux-other-thing: 1px; }`],
    ['uses a hex colour', 'hex', (css) => `${css}\n.x { color: #fff; }`],
  ];
  const claimsNoTarget: DdMutation[] = [
    [
      'claims a target',
      'target',
      (css) => `${css}\n.x { min-block-size: var(--panux-target-min); }`,
    ],
  ];
  const perComponent: Record<DdName, DdMutation[]> = {
    kbd: [...claimsNoTarget],
    list: [...claimsNoTarget],
    'data-list': [
      ...claimsNoTarget,
      [
        'declares a container on the bare Root class',
        'container',
        (css) => `${css}\n.x { container-type: inline-size; }`,
      ],
      [
        'declares a bare container shorthand',
        'container',
        (css) => `${css}\n.x { container: layout / inline-size; }`,
      ],
      [
        'loses the orientation rule',
        'data-attrs',
        (css) => css.replaceAll('[data-orientation', '[data-axis'),
      ],
    ],
    card: [
      [
        'claims the target outside [data-interactive]',
        'target',
        (css) => `${css}\n.x { min-block-size: var(--panux-target-min); }`,
      ],
      [
        'loses the interactive floor',
        'target',
        (css) => css.replace('min-block-size: var(--panux-target-min);', 'min-block-size: 0;'),
      ],
      [
        'puts the floor in a media block only',
        'target',
        (css) =>
          css.replace('  min-block-size: var(--panux-target-min);\n', '') +
          '\n@media (pointer: coarse) { .card[data-interactive] { min-block-size: var(--panux-target-min); } }',
      ],
      [
        'loses the Root position: relative',
        'overlay',
        (css) => css.replace('  position: relative;\n  min-block-size', '  min-block-size'),
      ],
      ['loses the overlay', 'overlay', (css) => css.replaceAll('::after', '::before')],
      ['loses the overlay inset', 'overlay', (css) => css.replace('  inset: 0;\n', '')],
      [
        'stops lifting nested controls',
        'lift',
        (css) => css.replace('  position: relative;\n  z-index: 1;\n', '  z-index: 1;\n'),
      ],
      [
        'lifts nested controls without a z-index',
        'lift',
        (css) => css.replace('  position: relative;\n  z-index: 1;\n', '  position: relative;\n'),
      ],
      [
        'loses the :has focus ring',
        'ring',
        (css) =>
          css.replace(
            '.card[data-interactive]:has(.title a:focus-visible),\n.card[data-interactive]:has(.title button:focus-visible) {\n  outline:',
            '.card[data-interactive]:focus {\n  outline:',
          ),
      ],
      [
        'raises the ring for any focus-visible descendant (double ring behind a footer control)',
        'ring',
        (css) =>
          css.replace(
            '.card[data-interactive]:has(.title a:focus-visible),\n.card[data-interactive]:has(.title button:focus-visible) {\n  outline:',
            '.card[data-interactive]:has(:focus-visible) {\n  outline:',
          ),
      ],
      [
        'keeps a bare :has(:focus-visible) ring beside the Title-scoped ones',
        'ring',
        (css) =>
          css.replace(
            '@supports not selector(:has(*))',
            '.card[data-interactive]:has(:focus-visible) {\n  outline: 2px solid red;\n}\n@supports not selector(:has(*))',
          ),
      ],
      [
        'scopes a :has ring to something other than the Title',
        'ring',
        (css) =>
          css.replace(
            '.card[data-interactive]:has(.title a:focus-visible),',
            '.card[data-interactive]:has(.body > a:focus-visible),',
          ),
      ],
      [
        'loses the Title button :has ring',
        'ring',
        (css) =>
          css.replace(
            '.card[data-interactive]:has(.title button:focus-visible) {\n  outline:',
            '.card[data-interactive]:has(.title button:hover) {\n  outline:',
          ),
      ],
      [
        'the @supports fallback covers only the link',
        'ring',
        (css) =>
          css.replace(
            '  .card[data-interactive] .title button:focus-visible::after {\n    outline: var(--panux-focusring-width) solid var(--panux-focusring);\n  }\n',
            '',
          ),
      ],
      [
        'loses the @supports fallback',
        'ring',
        (css) => css.replace('@supports not selector(:has(*))', '@supports (display: grid)'),
      ],
      [
        'keeps the shadow in forced colors',
        'forced-colors',
        (css) => css.replace('    box-shadow: none;\n', ''),
      ],
      [
        'loses the Highlight ring in forced colors',
        'forced-colors',
        (css) => css.replace('outline-color: Highlight', 'outline-color: CanvasText'),
      ],
      [
        'loses the interactive attribute rule',
        'data-attrs',
        (css) => css.replaceAll('[data-interactive', '[data-link'),
      ],
    ],
  };

  for (const { name } of DD_RECIPES) {
    it.each([...common, ...perComponent[name]])(
      `${name}: goes red when a recipe %s`,
      (_label, id, mutate) => {
        const mutated = mutate(DD_REFERENCES[name]);
        expect(mutated, 'the mutation changed the stylesheet').not.toBe(DD_REFERENCES[name]);
        const problems = dataDisplayCssProblems(mutated, name);
        expect(
          problems.some((line) => line.startsWith(`${id}:`)),
          `${id} did not go red: ${problems.join(' | ')}`,
        ).toBe(true);
      },
    );
  }

  it('a container under an attribute opt-in is fine, and the same declaration on the bare class goes red', () => {
    const optIn = `${DD_REFERENCES['data-list']}\n.x[data-y] { container-type: inline-size; }`;
    expect(dataDisplayCssProblems(optIn, 'data-list')).toEqual([]);
    const bare = `${DD_REFERENCES['data-list']}\n.x { container-type: inline-size; }`;
    expect(
      dataDisplayCssProblems(bare, 'data-list').some((line) => line.startsWith('container:')),
    ).toBe(true);
  });

  it('the forced-colours border colour must sit on a rule with a selector, and an empty or other-media block is not enough', () => {
    const emptyForced = DD_REFERENCES.kbd.replace('border-color: CanvasText;', '');
    expect(
      dataDisplayCssProblems(emptyForced, 'kbd').some((line) => line.startsWith('forced-colors:')),
    ).toBe(true);
    // CanvasText outside the forced-colors block (here in a dark-scheme block) does not count.
    const wrongBlock =
      DD_REFERENCES.kbd.replace(
        '@media (forced-colors: active)',
        '@media (prefers-color-scheme: dark)',
      ) + '\n@media (forced-colors: active) {\n  .kbd { color: Canvas; }\n}';
    expect(
      dataDisplayCssProblems(wrongBlock, 'kbd').some((line) => line.startsWith('forced-colors:')),
    ).toBe(true);
  });

  it('a physical property inside a media block is still caught (the physical rule reads the whole sheet)', () => {
    const css = `${DD_REFERENCES.list}\n@media (min-width: 40rem) { .x { padding-left: 1px; } }`;
    expect(dataDisplayCssProblems(css, 'list').some((line) => line.startsWith('physical:'))).toBe(
      true,
    );
    const logical = `${DD_REFERENCES.list}\n.x { line-height: 1; inset-inline-start: 0; text-align: start; }`;
    expect(dataDisplayCssProblems(logical, 'list')).toEqual([]);
  });

  it('the Prose-nesting reset matcher (R3) accepts a class-based direct-child margin reset and rejects look-alikes', () => {
    const hasReset = (css: string) =>
      flatRulesOf(withoutMedia(stripComments(css))).some(
        (rule) =>
          rule.selectors.some((selector) =>
            /^\.[\w-]+(?:\[[^\]]+\]|:has\([^)]*\))*\s*>\s*\*$/.test(selector),
          ) && /(?<![-a-z])margin-block(?:-start)?:\s*0\s*;/.test(rule.body),
      );
    expect(hasReset('.item > * { margin-block: 0; }')).toBe(true);
    expect(hasReset('.list[data-indicator] > * { margin-block-start: 0; }')).toBe(true);
    expect(hasReset('.item:has(> .ind) > * { margin-block: 0; }')).toBe(true);
    expect(hasReset('.item:hover > * { margin-block: 0; }')).toBe(false);
    expect(hasReset('.item > * { margin-block: 1px; }')).toBe(false);
    expect(hasReset('.item > p { margin-block: 0; }')).toBe(false);
    expect(hasReset('.item * { margin-block: 0; }')).toBe(false);
    expect(hasReset('@media (min-width: 1px) { .item > * { margin-block: 0; } }')).toBe(false);
    expect(hasReset('.item > * { margin-inline: 0; }')).toBe(false);
  });

  it('a stylesheet for the wrong component does not satisfy another (the Kbd reference fails the Card rules)', () => {
    const lines = dataDisplayCssProblems(DD_REFERENCES.kbd, 'card').map(
      (line) => line.split(':')[0],
    );
    expect(lines).toEqual(
      expect.arrayContaining(['target', 'overlay', 'lift', 'ring', 'data-attrs']),
    );
  });
});

describe('D1 CSS: the real recipes (pending until present, completeness red when they should exist)', () => {
  const recipePath = (entry: DdEntry) => join(srcDir, entry.dir, `${entry.dir}.css.ts`);
  const present = DD_RECIPES.filter((entry) => existsSync(recipePath(entry)));
  const ran: string[] = [];
  let realDir = '';
  let realError: unknown;

  beforeAll(async () => {
    if (present.length === 0) return;
    realDir = mkdtempSync(join(tmpdir(), 'panux-ui-react-d1-real-'));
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

  // PENDING until the recipe file exists (Kbd D1-1, List D1-2, Data List D1-3, Card D1-4): the row is skipped,
  // never deleted, and the completeness test below goes red as soon as it should run.
  for (const entry of DD_RECIPES) {
    it.skipIf(!existsSync(recipePath(entry)))(
      `${entry.dir}: the built ${entry.name}.css passes every D1 rule (PENDING until ${entry.dir}.css.ts exists)`,
      () => {
        expect(realError, `build threw: ${String(realError)}`).toBeUndefined();
        const own = stripComments(readFileSync(join(realDir, `${entry.name}.css`), 'utf8'));
        ran.push(entry.dir);
        expect(dataDisplayCssProblems(own, entry.name), `${entry.name}.css`).toEqual([]);
      },
    );
  }

  // The Prose rhythm rule `:where(li, blockquote, dd) > :where(* + *)` adds `margin-block-start` to every
  // sibling after the first inside an `li` or `dd`. A `List.Item` or `DataList.Value` that lays its children
  // out as a grid or flex row (indicator mode, horizontal data list) would get those margins and misalign
  // (R3). The component must reset direct-child block margins in those modes, with a class-based rule (any
  // class beats Prose's zero specificity). PENDING until the entries exist.
  it('Prose still declares the rhythm rule the nesting guard depends on (the guard below is not vacuous)', () => {
    const proseSource = readFileSync(join(srcDir, 'Prose', 'Prose.css.ts'), 'utf8');
    expect(proseSource).toContain(':where(li, blockquote, dd) > :where(* + *)');
  });

  for (const entry of DD_RECIPES.filter((e) => e.name === 'list' || e.name === 'data-list')) {
    it.skipIf(!existsSync(recipePath(entry)))(
      `${entry.dir}: inside Prose the built ${entry.name}.css resets direct-child block margins, so the Prose li/dd rhythm does not leak into the grid or flex children (PENDING until ${entry.dir}.css.ts exists)`,
      () => {
        expect(realError, `build threw: ${String(realError)}`).toBeUndefined();
        const css = stripComments(readFileSync(join(realDir, `${entry.name}.css`), 'utf8'));
        const resets = flatRulesOf(withoutMedia(css)).filter(
          (rule) =>
            rule.selectors.some((selector) =>
              /^\.[\w-]+(?:\[[^\]]+\]|:has\([^)]*\))*\s*>\s*\*$/.test(selector),
            ) && /(?<![-a-z])margin-block(?:-start)?:\s*0\s*;/.test(rule.body),
        );
        expect(resets.length, 'no `.<class> > * { margin-block: 0 }` reset').toBeGreaterThan(0);
      },
    );
  }

  // Structural pins on the REAL built CSS (class names are hashed, so every row finds rules by their declarations).
  // They pin what the recipes do today; a change to one has to change its row on purpose.
  const builtCss = (name: DdName) =>
    stripComments(readFileSync(join(realDir, `${name}.css`), 'utf8'));
  const allRules = (css: string) => flatRulesOf(css);
  /** Rules with the whole selector prelude kept as one string (a comma inside :is() must not split it). */
  const rawRules = (css: string) =>
    Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g), (m) => ({
      prelude: (m[1] ?? '').trim(),
      body: m[2] ?? '',
    }));
  const ruleWith = (css: string, selector: RegExp, body: RegExp) =>
    allRules(css).find(
      (rule) => rule.selectors.some((s) => selector.test(s)) && body.test(rule.body),
    );
  /** The class (without the dot) of the single rule whose body matches. */
  const classOfRuleWith = (css: string, body: RegExp): string => {
    const rule = allRules(css).find(
      (r) =>
        r.selectors.length === 1 && /^\.[\w-]+$/.test(r.selectors[0] ?? '') && body.test(r.body),
    );
    expect(rule, `no single-class rule with ${String(body)}`).toBeDefined();
    return (rule?.selectors[0] ?? '').slice(1);
  };

  it('R3 matcher limit: a :has() with nested parentheses is not accepted as a reset (fails safe, never a false pass)', () => {
    const accepts = (css: string) =>
      flatRulesOf(withoutMedia(stripComments(css))).some((rule) =>
        rule.selectors.some((selector) =>
          /^\.[\w-]+(?:\[[^\]]+\]|:has\([^)]*\))*\s*>\s*\*$/.test(selector),
        ),
      );
    expect(accepts('.item:has(> .ind) > * { margin-block: 0; }')).toBe(true);
    expect(accepts('.item:has(> :is(a, b)) > * { margin-block: 0; }')).toBe(false);
    expect(accepts('.item:has(> .a):has(> .b) > * { margin-block: 0; }')).toBe(true);
  });

  it.skipIf(!existsSync(recipePath({ dir: 'List', name: 'list' })))(
    'List: the Prose reset sits under the SAME :has(> Indicator) condition that switches the Item to a grid',
    () => {
      const css = builtCss('list');
      const indicator = classOfRuleWith(css, /min-block-size:\s*1lh/);
      const grid = ruleWith(
        css,
        new RegExp(String.raw`:has\(> \.${indicator}\)$`),
        /display:\s*grid/,
      );
      expect(grid, 'the indicator-mode grid rule').toBeDefined();
      const reset = ruleWith(
        css,
        new RegExp(String.raw`:has\(> \.${indicator}\) > \*$`),
        /(?<![-a-z])margin-block:\s*0\s*;/,
      );
      expect(reset, 'the reset under the same condition').toBeDefined();
      // Only indicator mode resets: a plain Item keeps Prose's rhythm untouched.
      const unconditional = allRules(withoutMedia(css)).filter(
        (rule) =>
          rule.selectors.some((s) => /^\.[\w-]+\s*>\s*\*$/.test(s)) &&
          /margin-block/.test(rule.body),
      );
      expect(unconditional).toEqual([]);
      expect(grid?.body).toMatch(/list-style-type:\s*none/);
    },
  );

  it.skipIf(!existsSync(recipePath({ dir: 'DataList', name: 'data-list' })))(
    'Data List: Value resets block margins of its OWN direct children only, on the Value class',
    () => {
      const css = builtCss('data-list');
      const value = classOfRuleWith(css, /overflow-wrap:\s*anywhere/);
      expect(
        ruleWith(
          css,
          new RegExp(String.raw`^\.${value} > \*$`),
          /(?<![-a-z])margin-block:\s*0\s*;/,
        ),
      ).toBeDefined();
      // Not the Label or Item, and not a descendant combinator that would reach nested content.
      expect(
        allRules(css).filter(
          (r) =>
            r.selectors.some((s) => new RegExp(String.raw`^\.${value}\s+\*`).test(s)) &&
            /margin-block/.test(r.body),
        ),
      ).toEqual([]);
      expect(ruleWith(css, new RegExp(String.raw`^\.${value}$`), /margin:\s*0/)).toBeDefined();
    },
  );

  it.skipIf(!existsSync(recipePath({ dir: 'DataList', name: 'data-list' })))(
    'Data List: horizontal is one grid on the Root with a subgrid per Item; stackBelow is an attribute-gated container with the 30rem and 40rem queries',
    () => {
      const css = builtCss('data-list');
      expect(
        ruleWith(
          css,
          /^\.[\w-]+$/,
          /grid-template-columns:\s*minmax\(var\(--panux-data-list-label-width, 8rem\), max-content\) minmax\(0, 1fr\)/,
        ),
        'the two-column Root grid',
      ).toBeDefined();
      expect(ruleWith(css, /^\.[\w-]+ > \*$/, /grid-template-columns:\s*subgrid/)?.body).toMatch(
        /grid-column:\s*1 \/ -1/,
      );
      const container = allRules(withoutMedia(css)).filter((r) =>
        /(?<![-a-z])container-type:\s*inline-size/.test(r.body),
      );
      expect(container.map((r) => r.selectors)).toEqual([
        [expect.stringMatching(/\[data-stack-below\]\[data-orientation=horizontal\]$/)],
      ]);
      for (const [step, rem] of [
        ['sm', '30rem'],
        ['md', '40rem'],
      ] as const) {
        const bodies = atRuleBodies(css, `@container (max-inline-size: ${rem})`);
        // One query block holds both rules: the Item collapses to one column, the Value resets to auto placement.
        expect(bodies, `${step} query`).toHaveLength(1);
        const joined = bodies.join('\n');
        expect(joined).toContain(`[data-stack-below=${step}][data-orientation=horizontal] > *`);
        expect(joined).toMatch(/grid-template-columns:\s*minmax\(0, 1fr\)/);
      }
    },
  );

  it.skipIf(!existsSync(recipePath({ dir: 'DataList', name: 'data-list' })))(
    'Data List DL-1: a horizontal Value is placed in column 2, and resets to auto placement inside the stacked container query',
    () => {
      const css = builtCss('data-list');
      const value = classOfRuleWith(css, /overflow-wrap:\s*anywhere/);
      const placed = ruleWith(
        withoutMedia(css),
        new RegExp(String.raw`^\.[\w-]+ > \* > \.${value}$`),
        /grid-column:\s*2\s*;?\s*$/,
      );
      expect(placed, 'the column-2 rule for the Value').toBeDefined();
      for (const [step, rem] of [
        ['sm', '30rem'],
        ['md', '40rem'],
      ] as const) {
        const bodies = atRuleBodies(css, `@container (max-inline-size: ${rem})`);
        expect(bodies.join('\n'), `${step} query`).toMatch(
          new RegExp(
            String.raw`\[data-stack-below=${step}\]\[data-orientation=horizontal\] > \* > \.${value}\s*\{[^}]*grid-column:\s*auto`,
          ),
        );
      }
    },
  );

  it.skipIf(!existsSync(recipePath({ dir: 'DataList', name: 'data-list' })))(
    'Data List DL-2: the container is declared only for a horizontal list, so stackBelow on a vertical list makes no size container',
    () => {
      const css = builtCss('data-list');
      const rule = ruleWith(
        withoutMedia(css),
        /\[data-stack-below\]/,
        /container-type:\s*inline-size/,
      );
      expect(rule?.selectors.join(',')).toContain('[data-orientation=horizontal]');
    },
  );

  it.skipIf(!existsSync(recipePath({ dir: 'DataList', name: 'data-list' })))(
    'Data List M1: the stacked Item keeps grid-column 1 / -1 and only collapses its own columns, so each Item takes its own row',
    () => {
      const css = builtCss('data-list');
      for (const rem of ['30rem', '40rem']) {
        const body = atRuleBodies(css, `@container (max-inline-size: ${rem})`).join('\n');
        expect(body).toMatch(/grid-template-columns:\s*minmax\(0, 1fr\)/);
        const itemRule = body.match(/> \*\s*\{[^}]*\}/)?.[0] ?? '';
        expect(itemRule, `${rem} item rule`).not.toMatch(/grid-column/);
      }
    },
  );

  it.skipIf(!existsSync(recipePath({ dir: 'Card', name: 'card' })))(
    'Card: the Footer band bleeds through the Root end padding and its lower corners carry the Root radius minus the hairline',
    () => {
      const css = builtCss('card');
      const footer = allRules(css).find(
        (r) => r.selectors.length === 1 && /margin-block-end:\s*calc\(.*\* -1\)/.test(r.body),
      );
      expect(footer, 'the footer rule').toBeDefined();
      const body = footer?.body ?? '';
      expect(body).toMatch(/margin-block-end:\s*calc\(var\(--panux-card-padding, .*\) \* -1\)/);
      expect(body).toMatch(/padding-inline:\s*var\(--panux-card-padding/);
      expect(body).toMatch(/background-color:\s*var\(--panux-card-footer-bg/);
      expect(body).toMatch(/border-block-start:\s*var\(--panux-borderwidth-hairline\) solid/);
      for (const corner of ['border-end-start-radius', 'border-end-end-radius']) {
        expect(body).toMatch(
          new RegExp(
            String.raw`${corner}:\s*calc\(var\(--panux-card-radius, .*\) - var\(--panux-borderwidth-hairline\)\)`,
          ),
        );
      }
      // The bleed only works because the Root pads the block axis alone; the parts own the inline inset.
      const root = ruleWith(css, /^\.[\w-]+$/, /--panux-card-bg:/);
      expect(root?.body).toMatch(/padding-block:/);
      expect(root?.body).not.toMatch(/padding-inline|(?<![-a-z])padding:/);
    },
  );

  it.skipIf(!existsSync(recipePath({ dir: 'Card', name: 'card' })))(
    'Card CD-1: the Footer is pinned to the bottom with an auto block-start margin, so in an equal-height grid cell the band sits at the bottom',
    () => {
      const css = builtCss('card');
      const footer = allRules(css).find((r) => /margin-block-end:\s*calc\(.*\* -1\)/.test(r.body));
      expect(footer?.body).toMatch(/margin-block-start:\s*auto/);
    },
  );

  it.skipIf(!existsSync(recipePath({ dir: 'Card', name: 'card' })))(
    'Card: the stretched overlay, the nested-control lift and the Title anchor un-lift are ordered so the anchor wins',
    () => {
      const css = builtCss('card');
      const rules = allRules(css);
      const overlayAt = rules.findIndex(
        (r) =>
          r.selectors.some((s) => /\[data-interactive\] \.[\w-]+ a::after$/.test(s)) &&
          r.selectors.some((s) => /button::after$/.test(s)),
      );
      const overlay = rules[overlayAt];
      expect(overlay?.body).toMatch(/content:\s*""/);
      expect(overlay?.body).toMatch(/position:\s*absolute/);
      expect(overlay?.body).toMatch(/inset:\s*0/);
      expect(overlay?.body).toMatch(/border-radius:\s*inherit/);

      const liftAt = rules.findIndex(
        (r) =>
          /(?<![-a-z])z-index:\s*1\s*;/.test(r.body) &&
          r.selectors.some((s) => /\[data-interactive\] button$/.test(s)),
      );
      const lift = rules[liftAt];
      for (const target of ['button', 'input', 'select', 'textarea', '[tabindex]']) {
        expect(
          lift?.selectors.some((s) => s.endsWith(` ${target}`)),
          target,
        ).toBe(true);
      }
      // Links in the Body, Description and Footer are lifted, the Title's own link is not (it is the anchor).
      expect(lift?.selectors.filter((s) => /\.[\w-]+ a$/.test(s))).toHaveLength(3);
      expect(lift?.body).toMatch(/position:\s*relative/);

      const raw = rawRules(css);
      const unliftAt = raw.findIndex(
        (r) =>
          /\[data-interactive\] \.[\w-]+ :is\(a, button\)$/.test(r.prelude) &&
          /position:\s*static/.test(r.body),
      );
      expect(unliftAt, 'the anchor un-lift rule').toBeGreaterThan(-1);
      expect(raw[unliftAt]?.body).toMatch(/z-index:\s*auto/);
      const liftRawAt = raw.findIndex(
        (r) => /z-index:\s*1\s*;/.test(r.body) && /\[data-interactive\] button,/.test(r.prelude),
      );
      expect(liftRawAt).toBeGreaterThan(-1);
      expect(unliftAt, 'the un-lift must come after the lift').toBeGreaterThan(liftRawAt);
      expect(overlayAt).toBeGreaterThan(-1);
    },
  );

  it.skipIf(!existsSync(recipePath({ dir: 'Card', name: 'card' })))(
    'Card: the ring is drawn on the Root through :has(), the anchor outline is removed, reduced motion drops the transition, a static Root is not positioned',
    () => {
      const css = builtCss('card');
      const rules = allRules(css);
      // The Title link AND the Title button each raise the ring; no bare (or other-scoped) :has(:focus-visible) rule exists.
      for (const control of ['a', 'button']) {
        expect(
          rules.find((r) =>
            r.selectors.some((s) =>
              new RegExp(`\\[data-interactive\\]:has\\(\\S+ ${control}:focus-visible\\)$`).test(s),
            ),
          )?.body,
          `${control}`,
        ).toMatch(/outline:.*solid.*var\(--panux-focusring\)/);
      }
      const hasRules = rules.flatMap((r) =>
        r.selectors.filter((s) => /\[data-interactive\]:has\(/.test(s)),
      );
      expect(hasRules.length).toBeGreaterThan(0);
      for (const selector of hasRules)
        expect(
          selector,
          'every [data-interactive]:has() rule is scoped to the Title a or button',
        ).toMatch(/:has\(\S+ (a|button):focus-visible\)$/);
      expect(hasRules.some((s) => /:has\(:focus-visible\)/.test(s))).toBe(false);
      // The subtle variant steps the footer band to bg.overlay (the band would vanish on the bg.subtle fill).
      expect(
        rules.find((r) => /--panux-card-bg:\s*var\(--panux-bg-subtle\)/.test(r.body))?.body,
        'variant subtle footer band',
      ).toMatch(/--panux-card-footer-bg:\s*var\(--panux-bg-overlay\)/);
      expect(
        rawRules(css).find((r) => /:is\(a, button\):focus-visible$/.test(r.prelude))?.body,
      ).toMatch(/outline:\s*none/);
      const reduced = atRuleBodies(css, '@media (prefers-reduced-motion: reduce)').join('\n');
      expect(reduced).toMatch(/\[data-interactive\]/);
      expect(reduced).toMatch(/transition:\s*none/);
      // The unconditional Root rule (the one that seeds the variables) never positions or floors the Card.
      const root = rules.find((r) => /--panux-card-bg:/.test(r.body));
      expect(root?.body).not.toMatch(/position:|min-block-size:/);
      // Hover only changes the border variable and underlines the Title anchor; no layout property.
      const hover = rules.find((r) =>
        r.selectors.some((s) => /\[data-interactive\]:hover$/.test(s)),
      );
      expect(hover?.body).toMatch(/--panux-card-border-color:/);
      expect(hover?.body).not.toMatch(/padding|margin|border-width|size/);
    },
  );

  it('every Kbd, List, DataList or Card component has a recipe whose built CSS the D1 rules ran against, and no recipe is orphaned', () => {
    expect(ddRecipeProblems(DD_RECIPES, existsSync, ran)).toEqual([]);
  });

  it('the completeness check goes red on fixtures: a component without a recipe, an orphaned recipe, a recipe the rules never ran against', () => {
    const entry: DdEntry = { dir: 'Card', name: 'card' };
    const tsx = join(srcDir, 'Card', 'Card.tsx');
    const css = join(srcDir, 'Card', 'Card.css.ts');
    const run = (files: string[], ranFor: string[]) =>
      ddRecipeProblems([entry], (path) => files.includes(path), ranFor);
    expect(run([], [])).toEqual([]);
    expect(run([tsx, css], ['Card'])).toEqual([]);
    expect(run([tsx], [])).toEqual(['Card has a component file but no Card.css.ts recipe']);
    expect(run([css], ['Card'])).toEqual(['Card.css.ts exists without Card.tsx']);
    expect(run([tsx, css], [])).toEqual([
      'Card.css.ts exists but the D1 CSS rules were not run against its built CSS',
    ]);
  });

  it('the registry names exactly the four D1 components, with the subpaths the tsup config derives', () => {
    expect(DD_RECIPES.map((entry) => `${entry.dir}:${entry.name}`)).toEqual([
      'Kbd:kbd',
      'List:list',
      'DataList:data-list',
      'Card:card',
    ]);
    const kebab = (name: string) => name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
    for (const entry of DD_RECIPES) expect(kebab(entry.dir)).toBe(entry.name);
  });
});

// ---------------------------------------------------------------------------
// D2 (Data Display: Icon, Tag): pending guard rows (D2-0; testing-strategy.md "D2 guards";
// api-conventions.md "D2 Family Decisions"; react-patterns.md "D2")
// ---------------------------------------------------------------------------
//
// Same shape as D1: a pure function over a built stylesheet (`d2CssProblems`), reference fixtures that pass,
// one mutation per rule that must go red, and real-build rows that are PENDING (skipped, never deleted) until
// `src/Icon/` or `src/Tag/` exists. The look is not pinned here; only the structural contract is.

type D2Name = 'icon' | 'tag';
interface D2Entry {
  dir: string;
  name: D2Name;
}
const D2_RECIPES: D2Entry[] = [
  { dir: 'Icon', name: 'icon' },
  { dir: 'Tag', name: 'tag' },
];

type Spec = [number, number, number];

const compareSpec = (x: Spec, y: Spec): number => x[0] - y[0] || x[1] - y[1] || x[2] - y[2];

/** The index of the parenthesis that closes the one opened at `open`. */
function closingParen(text: string, open: number): number {
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    if (text[i] === '(') depth += 1;
    else if (text[i] === ')') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return text.length - 1;
}

/** A selector list split on its top-level commas (commas inside parentheses stay). */
function splitTopLevel(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < list.length; i += 1) {
    if (list[i] === '(') depth += 1;
    else if (list[i] === ')') depth -= 1;
    else if (list[i] === ',' && depth === 0) {
      parts.push(list.slice(from, i).trim());
      from = i + 1;
    }
  }
  parts.push(list.slice(from).trim());
  return parts;
}

/** Selector specificity (a, b, c) for one complex selector: `:where()` is zero, `:is()/:not()/:has()` take their most specific argument. */
function specificityOf(selector: string): Spec {
  let rest = selector;
  let a = 0;
  let b = 0;
  let c = 0;
  for (;;) {
    const m = /:(where|is|not|has|matches)\(/.exec(rest);
    if (!m) break;
    const open = m.index + m[0].length - 1;
    const close = closingParen(rest, open);
    const inner = rest.slice(open + 1, close);
    if (m[1] !== 'where') {
      // split on top-level commas only
      const parts: string[] = [];
      let depth = 0;
      let from = 0;
      for (let i = 0; i < inner.length; i += 1) {
        if (inner[i] === '(') depth += 1;
        else if (inner[i] === ')') depth -= 1;
        else if (inner[i] === ',' && depth === 0) {
          parts.push(inner.slice(from, i));
          from = i + 1;
        }
      }
      parts.push(inner.slice(from));
      const best = parts
        .map((part) => specificityOf(part.trim()))
        .sort(compareSpec)
        .at(-1) ?? [0, 0, 0];
      a += best[0];
      b += best[1];
      c += best[2];
    }
    rest = rest.slice(0, m.index) + rest.slice(close + 1);
  }
  a += (rest.match(/#[\w-]+/g) ?? []).length;
  b += (rest.match(/\[[^\]]*\]/g) ?? []).length;
  const noAttrs = rest.replace(/\[[^\]]*\]/g, '');
  b += (noAttrs.match(/\.[\w-]+/g) ?? []).length;
  c += (noAttrs.match(/::[\w-]+/g) ?? []).length;
  b += (noAttrs.replace(/::[\w-]+/g, '').match(/:[\w-]+/g) ?? []).length;
  const bare = noAttrs
    .replace(/::?[\w-]+/g, '')
    .replace(/\.[\w-]+/g, '')
    .replace(/#[\w-]+/g, '');
  c += (bare.match(/(?:^|[\s>+~])[a-zA-Z][\w-]*/g) ?? []).length;
  return [a, b, c];
}

/** Rules that size the Icon: they set `--panux-icon-size` or an inline/block size. */
const sizesIcon = (body: string): boolean =>
  /--panux-icon-size\s*:/.test(body) || /(?<![-a-z])(?:inline|block)-size\s*:/.test(body);

function d2CssProblems(rawCss: string, name: D2Name): string[] {
  const css = stripComments(rawCss);
  const problems: string[] = [];
  const rules = flatRulesOf(withoutMedia(css));

  // Shared with D1: logical properties, [dir=rtl] never :dir(), no hex, own variables, no data-state.
  const physical = physicalProperties(css);
  if (physical.length > 0) problems.push(`physical: ${[...new Set(physical)].join(', ')}`);
  if (/:\s*(left|right)\s*;/.test(css)) problems.push('physical: a left or right value');
  if (/:dir\(/.test(css)) problems.push('rtl: a :dir() selector is used (use [dir=rtl])');
  if (/#[0-9a-fA-F]{3,8}\b/.test(css.replace(/url\([^)]*\)/g, '')))
    problems.push('hex: a literal hex colour');
  if (/\[data-state\b/.test(css)) problems.push('data-attrs: styles [data-state], D2 has no state');
  const declared = Array.from(
    css.matchAll(/(?:^|[\s{;])(--[a-zA-Z0-9-]+)\s*:/gm),
    (m) => m[1] ?? '',
  );
  const foreign = declared.filter((variable) => !variable.startsWith(`--panux-${name}-`));
  if (foreign.length > 0) problems.push(`vars: declares ${[...new Set(foreign)].join(', ')}`);

  if (name === 'icon') {
    // Specificity guard (R1): the default size is zero specificity so a container `:where(svg)` rule sizes a
    // default Icon in any sheet order; an explicit size is (0,2,0) so it wins in any sheet order.
    const sizing = rules.filter((rule) => sizesIcon(rule.body));
    const specs = sizing.flatMap((rule) =>
      rule.selectors.map((selector) => ({ selector, spec: specificityOf(selector) })),
    );
    const defaults = specs.filter(({ spec }) => compareSpec(spec, [0, 0, 0]) === 0);
    if (defaults.length === 0)
      problems.push('specificity: no zero-specificity (:where) default size rule (0,0,0)');
    const nonZero = specs.filter(({ spec }) => compareSpec(spec, [0, 0, 0]) !== 0);
    const wrong = nonZero.filter(({ spec }) => compareSpec(spec, [0, 2, 0]) !== 0);
    if (wrong.length > 0)
      problems.push(
        `specificity: an explicit size rule is not (0,2,0): ${wrong.map(({ selector, spec }) => `${selector} = (${spec.join(',')})`).join(' | ')}`,
      );
    if (nonZero.length - wrong.length < 3)
      problems.push('specificity: fewer than three explicit size rules (sm, md, lg) at (0,2,0)');
    // Inline by default (D2 ISSUE-D2-4): a reset's `display: block` must not break the line of an inline
    // Icon, and an em drop sits it on the baseline. Both live in the zero-specificity rule, so a container
    // rule or a consumer class overrides them, and nothing at a higher specificity sets either.
    const zeroRules = sizing.filter((rule) =>
      rule.selectors.every((selector) => compareSpec(specificityOf(selector), [0, 0, 0]) === 0),
    );
    if (
      !zeroRules.some(
        (rule) =>
          /(?<![-a-z])display\s*:\s*inline-block\b/.test(rule.body) &&
          /(?<![-a-z])vertical-align\s*:\s*-?[\d.]+em\b/.test(rule.body),
      )
    )
      problems.push(
        'inline: the zero-specificity Icon rule lacks display: inline-block and an em vertical-align',
      );
    const raised = rules.filter(
      (rule) =>
        /(?<![-a-z])(?:display|vertical-align)\s*:/.test(rule.body) &&
        rule.selectors.some((selector) => compareSpec(specificityOf(selector), [0, 0, 0]) !== 0),
    );
    if (raised.length > 0)
      problems.push(
        `inline: display or vertical-align is set above zero specificity (${raised.map((r) => r.selectors.join(', ')).join(' | ')})`,
      );
    // Paint belongs to the svg presentation attributes (Icon.tsx defaults): a CSS `fill` or `stroke`
    // beats an attribute even at zero specificity, so a filled icon or a `stroke` prop would be forced
    // back to the outline look.
    if (/(?<![-a-z])(?:fill|stroke)(?:-[a-z]+)?\s*:/.test(css))
      problems.push(
        'paint: the Icon CSS declares fill or stroke (it overrides the svg attributes)',
      );
    // Colour is currentColor only: no literal colour declarations besides currentColor/none/inherit/transparent.
    const colourDecl = Array.from(
      css.matchAll(/(?<![-a-z])(?:color|fill|stroke)\s*:\s*([^;}]+)/g),
      (m) => (m[1] ?? '').trim(),
    ).filter((value) => !/^(?:currentColor|none|inherit|transparent)$/i.test(value));
    if (colourDecl.length > 0)
      problems.push(`color: Icon colour is currentColor only (found ${colourDecl.join(', ')})`);
    // Mirror flips only in RTL: every rule that flips has [dir=rtl] in every one of its selectors.
    // Selector lists are split on top-level commas only (a comma inside :is() belongs to one selector).
    const unscoped = Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g))
      .map((m) => ({ selectors: splitTopLevel(m[1] ?? ''), body: m[2] ?? '' }))
      .filter(
        (rule) =>
          /scaleX\(-1\)|scale\(-1|(?<![-a-z])scale:\s*-1|rotateY\(180deg\)/.test(rule.body) &&
          rule.selectors.some((selector) => !selector.includes('[dir=rtl]')),
      );
    if (unscoped.length > 0)
      problems.push(
        `rtl: a mirror flip is not scoped to [dir=rtl] (${unscoped.map((r) => r.selectors.join(', ')).join(' | ')})`,
      );
    // One level of nested direction: a dir="ltr" island inside an RTL page must not flip, so a reset rule
    // scoped under both [dir=rtl] and [dir=ltr] sets `transform: none` (it follows the nearest dir).
    const topRules = Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g)).map((m) => ({
      selectors: splitTopLevel(m[1] ?? ''),
      body: m[2] ?? '',
    }));
    const flipRules = topRules.filter((rule) => /scaleX\(-1\)/.test(rule.body));
    const flips = flipRules.length > 0;
    const strongestFlip = flipRules
      .flatMap((rule) => rule.selectors.map((selector) => specificityOf(selector.trim())))
      .sort(compareSpec)
      .at(-1);
    // The reset must OUTRANK the flip it undoes: a reset wrapped in :where() has the right words but loses.
    const reset = topRules.some(
      (rule) =>
        rule.body.includes('transform: none') &&
        rule.selectors.every(
          (selector) =>
            selector.includes('[dir=rtl]') &&
            selector.includes('[dir=ltr]') &&
            (strongestFlip === undefined ||
              compareSpec(specificityOf(selector.trim()), strongestFlip) > 0),
        ),
    );
    if (flips && !reset)
      problems.push(
        'rtl: no [dir=rtl] [dir=ltr] reset (transform: none), a ltr island inside RTL would flip',
      );
    // An Icon has no interactive part and claims no target.
    if (css.includes(TARGET_MIN)) problems.push('target: Icon claims --panux-target-min');
  } else {
    // Tag: forced colours keep a real border box in CanvasText.
    const forced = atRuleBodies(css, '@media (forced-colors: active)').join('\n');
    if (forced.trim() === '')
      problems.push('forced-colors: no @media (forced-colors: active) block');
    else if (!BORDER_COLOR.test(forced))
      problems.push('forced-colors: no border colour CanvasText');
    // No :has() dependence (D2 ISSUE-D2-2): the Root is never dimmed; only the remove button shows
    // the disabled state, so no rule reads the remove button's state from the Root.
    for (const rule of flatRulesOf(css)) {
      if (rule.selectors.some((selector) => selector.includes(':has(')))
        problems.push(`has: a :has() rule is used (${rule.selectors.join(', ')})`);
    }
    // A hidden-overflow box with line-height 1 clips descenders (ISSUE-D2-1): the ellipsis label needs
    // a line height above 1 (the Root keeps the fixed height and centres it).
    for (const rule of flatRulesOf(css)) {
      if (!/(?<![-a-z])overflow\s*:\s*hidden/.test(rule.body)) continue;
      const lh = /(?<![-a-z])line-height\s*:\s*([\d.]+)\s*(?:;|$)/.exec(rule.body)?.[1];
      if (lh === undefined || Number(lh) <= 1)
        problems.push(
          `descender: an overflow: hidden rule has line-height ${lh ?? 'unset (inherits 1)'}, descenders clip (${rule.selectors.join(', ')})`,
        );
    }
    // The remove button's ring is drawn inside the button (ISSUE-D2-3): a non-negative offset leaves
    // part of it on the canvas and over the neighbour.
    for (const rule of flatRulesOf(css)) {
      const offset = /(?<![-a-z])outline-offset\s*:\s*([^;}]+)/.exec(rule.body)?.[1]?.trim();
      if (offset !== undefined && !/^-|\*\s*-1\)?$/.test(offset))
        problems.push(
          `ring: outline-offset ${offset} is not negative, the ring leaves the button (${rule.selectors.join(', ')})`,
        );
    }
    // The hit-area floor belongs to the remove button, never the Root (the Tag is not itself a target).
    const stray = rules.filter(
      (rule) =>
        rule.body.includes(TARGET_MIN) &&
        rule.selectors.some((selector) => !selector.includes('remove')),
    );
    if (stray.length > 0)
      problems.push(
        `target: --panux-target-min is claimed by a selector that is not the remove part (${stray.map((r) => r.selectors.join(', ')).join(' | ')})`,
      );
  }
  return problems;
}

const ICON_REFERENCE = `
:where(.icon) {
  --panux-icon-size: 1em;
  display: inline-block;
  vertical-align: -0.125em;
  flex-shrink: 0;
  inline-size: var(--panux-icon-size);
  block-size: var(--panux-icon-size);
  color: inherit;
}
.size-sm.size-sm { --panux-icon-size: 1rem; }
.size-md.size-md { --panux-icon-size: 1.25rem; }
.size-lg.size-lg { --panux-icon-size: 1.5rem; }
[dir=rtl] .mirror {
  transform: scaleX(-1);
}
[dir=rtl] [dir=ltr] .mirror {
  transform: none;
}
`;

const TAG_REFERENCE = `
.tag {
  --panux-tag-bg: var(--panux-color-bg-subtle);
  --panux-tag-max-inline-size: 100%;
  display: inline-flex;
  box-sizing: border-box;
  padding-inline: var(--panux-space-2);
  border: var(--panux-borderwidth-hairline) solid var(--panux-tag-bg);
  background-color: var(--panux-tag-bg);
  color: var(--panux-color-fg-default);
}
.label {
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.3;
}
.remove:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: calc(2px * -1);
}
.remove {
  min-block-size: var(--panux-target-min);
  min-inline-size: var(--panux-target-min);
}
@media (forced-colors: active) {
  .tag {
    border-color: CanvasText;
  }
}
`;

const D2_REFERENCES: Record<D2Name, string> = { icon: ICON_REFERENCE, tag: TAG_REFERENCE };

describe('D2 CSS: the reference fixtures pass every rule', () => {
  it.each(D2_RECIPES)('$name: the reference stylesheet has no problem', ({ name }) => {
    expect(d2CssProblems(D2_REFERENCES[name], name)).toEqual([]);
  });

  it('specificityOf computes the values the Icon guard relies on', () => {
    expect(specificityOf(':where(.a)')).toEqual([0, 0, 0]);
    expect(specificityOf('.a.a')).toEqual([0, 2, 0]);
    expect(specificityOf('.a[data-size]')).toEqual([0, 2, 0]);
    expect(specificityOf(':where(svg)')).toEqual([0, 0, 0]);
    expect(specificityOf('.a:where(.b)')).toEqual([0, 1, 0]);
    expect(specificityOf('.a:has(> .b)')).toEqual([0, 2, 0]);
    expect(specificityOf('svg.a')).toEqual([0, 1, 1]);
    expect(specificityOf('[dir=rtl] .a')).toEqual([0, 2, 0]);
  });
});

describe('D2 CSS: every rule goes red on a mutated stylesheet (each rule bites)', () => {
  type Mutation = [label: string, id: string, mutate: (css: string) => string];
  const common: Mutation[] = [
    ['a physical property', 'physical', (css) => css.replace(/}\s*$/, '  margin-left: 4px;\n}\n')],
    ['a :dir() selector', 'rtl', (css) => `${css}\n.x:dir(rtl) { margin-inline: 0; }\n`],
    ['a hex colour', 'hex', (css) => `${css}\n.x { background-color: #ff0000; }\n`],
    ['a foreign variable', 'vars', (css) => `${css}\n.x { --panux-other-x: 1; }\n`],
    ['a data-state rule', 'data-attrs', (css) => `${css}\n.x[data-state=open] { opacity: 1; }\n`],
  ];
  const perName: Record<D2Name, Mutation[]> = {
    icon: [
      [
        'default size no longer :where (specificity (0,1,0))',
        'specificity',
        (css) => css.replace(':where(.icon) {', '.icon {'),
      ],
      [
        'explicit size lowered to (0,1,0)',
        'specificity',
        (css) => css.replace('.size-lg.size-lg', '.size-lg'),
      ],
      [
        'explicit size raised to (0,3,0)',
        'specificity',
        (css) => css.replace('.size-md.size-md', '.size-md.size-md.size-md'),
      ],
      [
        'display: inline-block removed from the base rule',
        'inline',
        (css) => css.replace('  display: inline-block;\n', ''),
      ],
      [
        'the em vertical-align removed from the base rule',
        'inline',
        (css) => css.replace('  vertical-align: -0.125em;\n', ''),
      ],
      [
        'display raised above zero specificity',
        'inline',
        (css) => `${css}\n.size-sm.size-sm { display: block; }\n`,
      ],
      ['a CSS stroke declaration', 'paint', (css) => `${css}\n.x {\n  stroke: currentColor;\n}\n`],
      ['a CSS fill declaration', 'paint', (css) => `${css}\n.x {\n  fill: none;\n}\n`],
      ['a literal colour', 'color', (css) => `${css}\n.x { color: rebeccapurple; }\n`],
      [
        'a mirror flip with no [dir=rtl] scope',
        'rtl',
        (css) => css.replace('[dir=rtl] .mirror', '.mirror'),
      ],
      [
        'the nested [dir=ltr] reset removed',
        'rtl',
        (css) => css.replace(/\[dir=rtl\] \[dir=ltr\] \.mirror \{[^}]*\}\n/, ''),
      ],
      [
        'the nested reset wrapped in :where() (specificity (0,0,0), loses to the flip)',
        'rtl',
        (css) =>
          css.replace('[dir=rtl] [dir=ltr] .mirror {', ':where([dir=rtl] [dir=ltr] .mirror) {'),
      ],
      [
        'one scoped mirror rule plus one unscoped',
        'rtl',
        (css) => `${css}\n.other {\n  transform: scaleX(-1);\n}\n`,
      ],
      [
        'a claimed hit area',
        'target',
        (css) => `${css}\n.x { min-block-size: var(--panux-target-min); }\n`,
      ],
    ],
    tag: [
      [
        'the forced-colors block removed',
        'forced-colors',
        (css) => css.replace(/@media \(forced-colors: active\)\s*\{[\s\S]*?\}\s*\}/, ''),
      ],
      [
        'the forced-colors border not CanvasText',
        'forced-colors',
        (css) => css.replace('border-color: CanvasText', 'border-color: red'),
      ],
      [
        'the hit-area floor on the Root',
        'target',
        (css) => `${css}\n.tag {\n  min-block-size: var(--panux-target-min);\n}\n`,
      ],
      [
        'a :has() rule that dims the Root',
        'has',
        (css) => `${css}\n.tag:has(> .remove:disabled) {\n  opacity: 0.6;\n}\n`,
      ],
      [
        'the label line-height back at 1 with overflow hidden',
        'descender',
        (css) => css.replace('line-height: 1.3;', 'line-height: 1;'),
      ],
      [
        'the label line-height removed (inherits 1)',
        'descender',
        (css) => css.replace('  line-height: 1.3;\n', ''),
      ],
      [
        'the remove ring offset at 0',
        'ring',
        (css) => css.replace('outline-offset: calc(2px * -1);', 'outline-offset: 0;'),
      ],
    ],
  };
  for (const entry of D2_RECIPES) {
    for (const [label, id, mutate] of [...common, ...perName[entry.name]]) {
      it(`${entry.name}: ${label} turns the "${id}" rule red`, () => {
        const mutated = mutate(D2_REFERENCES[entry.name]);
        expect(mutated).not.toBe(D2_REFERENCES[entry.name]);
        const problems = d2CssProblems(mutated, entry.name);
        expect(
          problems.some((line) => line.startsWith(`${id}:`)),
          problems.join('\n'),
        ).toBe(true);
      });
    }
  }
});

describe('D2 CSS: the real recipes (pending until present, completeness red when they should exist)', () => {
  const recipePath = (entry: D2Entry) => join(srcDir, entry.dir, `${entry.dir}.css.ts`);
  const present = D2_RECIPES.filter((entry) => existsSync(recipePath(entry)));
  const ran: string[] = [];
  let realDir = '';
  let realError: unknown;

  beforeAll(async () => {
    if (present.length === 0) return;
    realDir = mkdtempSync(join(tmpdir(), 'panux-ui-react-d2-real-'));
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

  for (const entry of D2_RECIPES) {
    it.skipIf(!existsSync(recipePath(entry)))(
      `${entry.dir}: the built ${entry.name}.css passes every D2 rule (PENDING until ${entry.dir}.css.ts exists)`,
      () => {
        expect(realError, `build threw: ${String(realError)}`).toBeUndefined();
        const own = stripComments(readFileSync(join(realDir, `${entry.name}.css`), 'utf8'));
        ran.push(entry.dir);
        expect(d2CssProblems(own, entry.name), `${entry.name}.css`).toEqual([]);
      },
    );
  }

  it('every Icon or Tag component has a recipe whose built CSS the D2 rules ran against, and no recipe is orphaned', () => {
    const problems: string[] = [];
    for (const entry of D2_RECIPES) {
      const hasComponent = existsSync(join(srcDir, entry.dir, `${entry.dir}.tsx`));
      const hasRecipe = existsSync(recipePath(entry));
      if (hasComponent && !hasRecipe)
        problems.push(`${entry.dir} has a component file but no ${entry.dir}.css.ts recipe`);
      if (hasRecipe && !hasComponent)
        problems.push(`${entry.dir}.css.ts exists without ${entry.dir}.tsx`);
      if (hasRecipe && !ran.includes(entry.dir))
        problems.push(
          `${entry.dir}.css.ts exists but the D2 CSS rules were not run against its built CSS`,
        );
    }
    expect(problems).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// D3 (Data Display: Table): pending guard rows (D3-0; testing-strategy.md "D3 guards";
// api-conventions.md "D3 Family Decisions"; react-patterns.md "D3")
// ---------------------------------------------------------------------------
//
// Same shape as D1 and D2: a pure function over a built stylesheet (`d3CssProblems`), a reference fixture that
// passes, one mutation per rule that must go red, and a real-build row that is PENDING (skipped, never deleted)
// until `src/Table/Table.css.ts` exists. Only the structural contract is pinned, not the look.

/** The pinned `--panux-table-*` variable list (api-conventions.md "D3 Family Decisions"). */
const D3_VARIABLES = [
  'bg',
  'border-color',
  'radius',
  'cell-padding-block',
  'cell-padding-inline',
  'font-size',
  'header-bg',
  'row-border-color',
  'stripe-bg',
  'sticky-top',
  'scroll-max-block-size',
].map((name) => `--panux-table-${name}`);

/** The attribute a status row carries; its value is the status it belongs to. */
const D3_STATUS_ATTR = 'data-panux-table-status';

/** The allowed `of` forms that skip status rows (see `d3CssProblems`). */
const D3_OF_FORM =
  /:nth-(?:last-)?child\((?:1|even) of :not\(\[data-panux-table-status\]\)(?:,\s*\[data-panux-table-status=['"]?(?:loading|empty|error)['"]?\])?\)/g;

/** One selector with every attribute bracket collapsed, so a combinator test cannot read inside `[...]`. */
const collapseAttrs = (selector: string): string => selector.replace(/\[[^\]]*\]/g, '[]');

function d3CssProblems(rawCss: string): string[] {
  const css = stripComments(rawCss);
  const problems: string[] = [];
  const rules = flatRulesOf(withoutMedia(css));

  // Logical properties only; `caption-side` is the one declared physical-looking property, and it takes top or bottom.
  const physical = physicalProperties(css).filter((property) => property !== 'caption-side');
  if (physical.length > 0) problems.push(`physical: ${[...new Set(physical)].join(', ')}`);
  if (/:\s*(left|right)\s*;/.test(css)) problems.push('physical: a left or right value');
  if (/:dir\(/.test(css)) problems.push('rtl: a :dir() selector is used (use [dir=rtl])');
  if (/#[0-9a-fA-F]{3,8}\b/.test(css.replace(/url\([^)]*\)/g, '')))
    problems.push('hex: a literal hex colour');
  if (/\[data-state\b/.test(css)) problems.push('data-attrs: styles [data-state], D3 has no state');
  const declared = Array.from(
    css.matchAll(/(?:^|[\s{;])(--[a-zA-Z0-9-]+)\s*:/gm),
    (m) => m[1] ?? '',
  );
  const foreign = declared.filter((variable) => !D3_VARIABLES.includes(variable));
  if (foreign.length > 0)
    problems.push(
      `vars: declares a variable outside the pinned list ${[...new Set(foreign)].join(', ')}`,
    );

  // Forced colours: the frame keeps a CanvasText border, a sticky header cell an opaque Canvas background.
  const forced = atRuleBodies(css, '@media (forced-colors: active)').join('\n');
  if (forced.trim() === '') problems.push('forced-colors: no @media (forced-colors: active) block');
  else {
    if (!BORDER_COLOR.test(forced)) problems.push('forced-colors: no border colour CanvasText');
    // The Canvas background must sit on the sticky header selector, not on any rule in the block.
    const stickyCanvas = flatRulesOf(forced).some(
      (rule) =>
        rule.selectors.some((selector) => selector.includes('[data-sticky-header]')) &&
        /(?<![-a-z])background(?:-color)?:\s*Canvas\b/.test(rule.body),
    );
    if (!stickyCanvas)
      problems.push('forced-colors: no Canvas background for the sticky header cell');
  }

  // Status rows: shown only through a Root `data-status` child-combinator rule that names the same status.
  // The ONE allowed form that names the status attribute outside the show rules: `nth-child(even of :not([attr]))`
  // for stripes and `nth-last-child(1 of :not([attr])[, [attr='x']])` for the bottom edge, so a status row never
  // counts as a data row or as the last row. Anything else that names the attribute is checked as a status rule.
  const statusRules = flatRulesOf(css).filter((rule) =>
    rule.selectors.some((selector) => selector.replace(D3_OF_FORM, ':of').includes(D3_STATUS_ATTR)),
  );
  for (const rule of flatRulesOf(css))
    for (const selector of rule.selectors) {
      if (/(?:^|[^-])tr:last-child\b/.test(selector))
        problems.push(
          `edge: tr:last-child counts a hidden status row as the last row (${selector}); use nth-last-child(1 of ...)`,
        );
      if (/:nth-child\(\s*even\s*\)/.test(selector))
        problems.push(
          `edge: a plain nth-child(even) stripe counts status rows (${selector}); use even of :not([${D3_STATUS_ATTR}])`,
        );
    }
  if (
    !flatRulesOf(css).some((rule) =>
      rule.selectors.some((selector) => /:nth-last-child\(1 of /.test(selector)),
    )
  )
    problems.push('edge: no bottom-edge rule uses nth-last-child(1 of ...)');
  const hides = statusRules.filter((rule) => /(?<![-a-z])display\s*:\s*none\b/.test(rule.body));
  const shows = statusRules.filter((rule) => !/(?<![-a-z])display\s*:\s*none\b/.test(rule.body));
  if (hides.length === 0) problems.push('status: no rule hides the status rows by default');
  const shownFor = new Set<string>();
  for (const rule of statusRules) {
    for (const selector of rule.selectors) {
      if (/\s(?![>\s])[^\s>]/.test(collapseAttrs(selector).replace(/ > /g, '>')))
        problems.push(`status: a descendant combinator reaches a status row (${selector})`);
    }
  }
  for (const rule of shows) {
    for (const selector of rule.selectors) {
      const match =
        /\[data-status=['"]?(loading|empty|error)['"]?\]\s*>\s*\*\s*>\s*\[data-panux-table-status=['"]?(loading|empty|error)['"]?\]$/.exec(
          selector,
        );
      if (!match || match[1] !== match[2])
        problems.push(
          `status: a status row is shown by something other than a matching Root data-status child combinator (${selector})`,
        );
      else shownFor.add(match[1] ?? '');
    }
    if (!/(?<![-a-z])display\s*:\s*table-row\b/.test(rule.body))
      problems.push('status: a status row is shown with a display other than table-row');
  }
  for (const status of ['loading', 'empty', 'error'])
    if (!shownFor.has(status)) problems.push(`status: no show rule for ${status}`);
  for (const rule of hides)
    for (const selector of rule.selectors)
      if (/data-status/.test(selector))
        problems.push(`status: the hide rule depends on data-status (${selector})`);

  // Sticky only under the Root `data-sticky-header` attribute.
  const sticky = flatRulesOf(css).filter((rule) =>
    /(?<![-a-z])position\s*:\s*sticky\b/.test(rule.body),
  );
  if (sticky.length === 0) problems.push('sticky: no position: sticky rule');
  for (const rule of sticky)
    for (const selector of rule.selectors)
      if (!selector.includes('[data-sticky-header]'))
        problems.push(
          `sticky: position: sticky is not scoped to [data-sticky-header] (${selector})`,
        );

  // The hit-area floor belongs to the SortButton alone.
  const stray = rules.filter(
    (rule) =>
      rule.body.includes(TARGET_MIN) && rule.selectors.some((selector) => !/sort/i.test(selector)),
  );
  if (stray.length > 0)
    problems.push(
      `target: --panux-target-min is claimed by a selector that is not the SortButton (${stray.map((r) => r.selectors.join(', ')).join(' | ')})`,
    );
  if (!rules.some((rule) => rule.body.includes(TARGET_MIN)))
    problems.push('target: the SortButton does not claim --panux-target-min');

  if (/(?<![-a-z])transition(?:-[a-z]+)?\s*:/.test(css))
    problems.push('transition: Table declares a transition (a data table has no motion)');
  for (const rule of flatRulesOf(css))
    if (rule.selectors.some((selector) => selector.includes(':has(')))
      problems.push(`has: a :has() rule is used (${rule.selectors.join(', ')})`);

  if (!/(?<![-a-z])border-collapse\s*:\s*separate\b/.test(css))
    problems.push('collapse: the Root does not declare border-collapse: separate');
  if (/(?<![-a-z])border-collapse\s*:\s*collapse\b/.test(css))
    problems.push(
      'collapse: border-collapse: collapse is declared (it breaks the radius and sticky)',
    );
  const captionSide = /(?<![-a-z])caption-side\s*:\s*([a-z-]+)/.exec(css)?.[1];
  if (captionSide !== 'top')
    problems.push(`caption: caption-side is ${captionSide ?? 'unset'}, D3 puts the caption on top`);
  return problems;
}

const TABLE_REFERENCE = `
.root {
  --panux-table-bg: var(--panux-color-bg-canvas);
  --panux-table-border-color: var(--panux-color-border-default);
  --panux-table-radius: var(--panux-radius-md);
  --panux-table-cell-padding-block: var(--panux-space-3);
  --panux-table-cell-padding-inline: var(--panux-space-4);
  --panux-table-font-size: var(--panux-font-size-sm);
  --panux-table-header-bg: var(--panux-color-bg-subtle);
  --panux-table-row-border-color: var(--panux-color-border-default);
  --panux-table-stripe-bg: var(--panux-color-bg-subtle);
  border-collapse: separate;
  border-spacing: 0;
  inline-size: 100%;
  border: var(--panux-borderwidth-hairline) solid var(--panux-table-border-color);
}
.caption {
  caption-side: top;
}
.root[data-sticky-header] > .header > tr > th {
  --panux-table-sticky-top: 0;
  position: sticky;
  inset-block-start: var(--panux-table-sticky-top);
  background-color: var(--panux-table-header-bg);
}
.scrollArea {
  --panux-table-scroll-max-block-size: 24rem;
  max-block-size: var(--panux-table-scroll-max-block-size);
  overflow: auto;
}
.sortButton {
  min-block-size: var(--panux-target-min);
  min-inline-size: var(--panux-target-min);
}
.root[data-striped] > tbody > tr:nth-child(even of :not([data-panux-table-status])) > * {
  background-color: var(--panux-table-stripe-bg);
}
.root[data-status='ready'] > :is(tbody, tfoot):last-child > tr:nth-last-child(1 of :not([data-panux-table-status])) > * {
  border-block-end-width: 0;
}
.root[data-status='loading'] > :is(tbody, tfoot):last-child > tr:nth-last-child(1 of :not([data-panux-table-status]), [data-panux-table-status='loading']) > * {
  border-block-end-width: 0;
}
.root > * > [data-panux-table-status] {
  display: none;
}
.root[data-status='loading'] > * > [data-panux-table-status='loading'] {
  display: table-row;
}
.root[data-status='empty'] > * > [data-panux-table-status='empty'] {
  display: table-row;
}
.root[data-status='error'] > * > [data-panux-table-status='error'] {
  display: table-row;
}
@media (forced-colors: active) {
  .root {
    border-color: CanvasText;
  }
  .root[data-sticky-header] > .header > tr > th {
    background-color: Canvas;
  }
}
`;

describe('D3 CSS: the reference fixture passes every rule', () => {
  it('table: the reference stylesheet has no problem', () => {
    expect(d3CssProblems(TABLE_REFERENCE)).toEqual([]);
  });
});

describe('D3 CSS: every rule goes red on a mutated stylesheet (each rule bites)', () => {
  type Mutation = [label: string, id: string, mutate: (css: string) => string];
  const mutations: Mutation[] = [
    ['a physical property', 'physical', (css) => `${css}\n.x { margin-left: 4px; }\n`],
    ['a left value', 'physical', (css) => `${css}\n.x { text-align: left; }\n`],
    ['a :dir() selector', 'rtl', (css) => `${css}\n.x:dir(rtl) { margin-inline: 0; }\n`],
    ['a hex colour', 'hex', (css) => `${css}\n.x { background-color: #ff0000; }\n`],
    ['a data-state rule', 'data-attrs', (css) => `${css}\n.x[data-state=open] { opacity: 1; }\n`],
    [
      'a variable outside the pinned list',
      'vars',
      (css) => `${css}\n.x { --panux-table-other: 1; }\n`,
    ],
    [
      'the forced-colors block removed',
      'forced-colors',
      (css) => css.replace(/@media \(forced-colors: active\)\s*\{[\s\S]*\}\s*$/, ''),
    ],
    [
      'the forced-colors border not CanvasText',
      'forced-colors',
      (css) => css.replace('border-color: CanvasText', 'border-color: red'),
    ],
    [
      'the forced-colors sticky header not Canvas',
      'forced-colors',
      (css) => css.replace('background-color: Canvas;', 'background-color: transparent;'),
    ],
    [
      'the forced-colors Canvas background moved off the sticky header selector',
      'forced-colors',
      (css) =>
        css.replace(
          '  .root[data-sticky-header] > .header > tr > th {\n    background-color: Canvas;',
          '  .other {\n    background-color: Canvas;',
        ),
    ],
    [
      'the status rows no longer hidden by default',
      'status',
      (css) => css.replace('.root > * > [data-panux-table-status] {\n  display: none;\n}', ''),
    ],
    [
      'a show rule with a descendant combinator',
      'status',
      (css) =>
        css.replace(
          ".root[data-status='loading'] > * > [data-panux-table-status='loading']",
          ".root[data-status='loading'] [data-panux-table-status='loading']",
        ),
    ],
    [
      'a show rule for the wrong status',
      'status',
      (css) =>
        css.replace(
          "[data-status='empty'] > * > [data-panux-table-status='empty']",
          "[data-status='empty'] > * > [data-panux-table-status='error']",
        ),
    ],
    [
      'a status row shown without the Root data-status',
      'status',
      (css) =>
        `${css}\n.root > * > [data-panux-table-status='loading'] {\n  display: table-row;\n}\n`,
    ],
    [
      'the error show rule removed',
      'status',
      (css) =>
        css.replace(
          ".root[data-status='error'] > * > [data-panux-table-status='error'] {\n  display: table-row;\n}",
          '',
        ),
    ],
    [
      'sticky outside [data-sticky-header]',
      'sticky',
      (css) => `${css}\n.header > tr > th {\n  position: sticky;\n}\n`,
    ],
    ['sticky removed', 'sticky', (css) => css.replace('  position: sticky;\n', '')],
    [
      'the hit-area floor on the Root',
      'target',
      (css) => `${css}\n.root {\n  min-block-size: var(--panux-target-min);\n}\n`,
    ],
    [
      'the hit-area floor removed from the SortButton',
      'target',
      (css) => css.replace(/\.sortButton \{[^}]*\}/, '.sortButton {\n  color: inherit;\n}'),
    ],
    [
      'a transition',
      'transition',
      (css) => `${css}\n.x {\n  transition: background-color 120ms;\n}\n`,
    ],
    [
      'a :has() rule',
      'has',
      (css) => `${css}\n.root:has(> .caption) {\n  margin-block-start: 0;\n}\n`,
    ],
    [
      'border-collapse: collapse',
      'collapse',
      (css) => css.replace('border-collapse: separate', 'border-collapse: collapse'),
    ],
    [
      'border-collapse removed',
      'collapse',
      (css) => css.replace('  border-collapse: separate;\n', ''),
    ],
    [
      'a bottom-edge rule on tr:last-child',
      'edge',
      (css) => `${css}\n.root > tbody > tr:last-child > * {\n  border-block-end-width: 0;\n}\n`,
    ],
    [
      'a plain nth-child(even) stripe',
      'edge',
      (css) => `${css}\n.root > tbody > tr:nth-child(even) > * {\n  background-color: red;\n}\n`,
    ],
    [
      'the nth-last-child(1 of ...) bottom-edge rules removed',
      'edge',
      (css) => css.replace(/\.root\[data-status='(?:ready|loading)'\] > :is[^}]*\}\n/g, ''),
    ],
    [
      'an of form that names the status attribute without :not',
      'status',
      (css) =>
        `${css}\n.root > tbody > tr:nth-child(even of [data-panux-table-status]) > * {\n  background-color: red;\n}\n`,
    ],
    [
      'an of form with a showing row that is not a status name',
      'status',
      (css) =>
        css.replace(
          ":not([data-panux-table-status]), [data-panux-table-status='loading'])",
          ":not([data-panux-table-status]), [data-panux-table-status='other'])",
        ),
    ],
    [
      'the caption at the bottom',
      'caption',
      (css) => css.replace('caption-side: top', 'caption-side: bottom'),
    ],
  ];
  for (const [label, id, mutate] of mutations) {
    it(`table: ${label} turns the "${id}" rule red`, () => {
      const mutated = mutate(TABLE_REFERENCE);
      expect(mutated).not.toBe(TABLE_REFERENCE);
      const problems = d3CssProblems(mutated);
      expect(
        problems.some((line) => line.startsWith(`${id}:`)),
        problems.join('\n'),
      ).toBe(true);
    });
  }
});

describe('D3 CSS: the real recipe (pending until present, completeness red when it should exist)', () => {
  const recipePath = join(srcDir, 'Table', 'Table.css.ts');
  const present = existsSync(recipePath);
  let realDir = '';
  let realError: unknown;
  let ran = false;

  beforeAll(async () => {
    if (!present) return;
    realDir = mkdtempSync(join(tmpdir(), 'panux-ui-react-d3-real-'));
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

  it.skipIf(!present)(
    'Table: the built table.css passes every D3 rule (PENDING until Table.css.ts exists)',
    () => {
      expect(realError, `build threw: ${String(realError)}`).toBeUndefined();
      const own = stripComments(readFileSync(join(realDir, 'table.css'), 'utf8'));
      ran = true;
      expect(d3CssProblems(own), 'table.css').toEqual([]);
    },
  );

  it('the Table component has a recipe whose built CSS the D3 rules ran against, and no recipe is orphaned', () => {
    const problems: string[] = [];
    const hasComponent = existsSync(join(srcDir, 'Table', 'Table.tsx'));
    if (hasComponent && !present)
      problems.push('Table has a component file but no Table.css.ts recipe');
    if (present && !hasComponent) problems.push('Table.css.ts exists without Table.tsx');
    if (present && !ran)
      problems.push('Table.css.ts exists but the D3 CSS rules were not run against its built CSS');
    expect(problems).toEqual([]);
  });
});
