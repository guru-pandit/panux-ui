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
    selectors: (m[1] ?? '').split(',').map((part) => part.trim()),
    body: m[2] ?? '',
  }));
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
    const hasRing = rules.some(
      (rule) =>
        rule.selectors.some(
          (selector) =>
            selector.includes('[data-interactive') &&
            selector.includes(':has(') &&
            selector.includes(':focus-visible'),
        ) && /(?<![-a-z])outline:/.test(rule.body),
    );
    if (!hasRing)
      problems.push('ring: no :has(:focus-visible) outline on the [data-interactive] Root');
    const fallback = atRuleBodies(css, '@supports not selector(:has(*))').join('\n');
    if (!/:focus-visible/.test(fallback) || !/(?<![-a-z])outline:/.test(fallback))
      problems.push('ring: no @supports not selector(:has(*)) fallback focus ring on the link');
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
.card[data-interactive]:has(:focus-visible) {
  outline: var(--panux-focusring-width) solid var(--panux-focusring);
  outline-offset: var(--panux-focusring-offset);
}
@supports not selector(:has(*)) {
  .card[data-interactive] .title a:focus-visible::after {
    outline: var(--panux-focusring-width) solid var(--panux-focusring);
  }
}
@media (forced-colors: active) {
  .card {
    border-color: CanvasText;
    box-shadow: none;
  }
  .card[data-interactive]:has(:focus-visible) {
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
            '.card[data-interactive]:has(:focus-visible) {\n  outline:',
            '.card[data-interactive]:focus {\n  outline:',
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
          rule.selectors.some((selector) => /^\.[\w-]+(?:\[[^\]]+\])*\s*>\s*\*$/.test(selector)) &&
          /(?<![-a-z])margin-block(?:-start)?:\s*0\s*;/.test(rule.body),
      );
    expect(hasReset('.item > * { margin-block: 0; }')).toBe(true);
    expect(hasReset('.list[data-indicator] > * { margin-block-start: 0; }')).toBe(true);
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
              /^\.[\w-]+(?:\[[^\]]+\])*\s*>\s*\*$/.test(selector),
            ) && /(?<![-a-z])margin-block(?:-start)?:\s*0\s*;/.test(rule.body),
        );
        expect(resets.length, 'no `.<class> > * { margin-block: 0 }` reset').toBeGreaterThan(0);
      },
    );
  }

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
