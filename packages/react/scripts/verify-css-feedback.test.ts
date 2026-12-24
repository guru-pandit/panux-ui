// @vitest-environment node
//
// Shells out to esbuild (via tsup) to produce real build output once an FB1 recipe exists; needs the real
// Node environment, see the header of verify-css-scoping.test.ts.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'tsup';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * FB1 (Feedback: Spinner, Skeleton, Progress, Alert) recipe CSS guards (FB-0, step 0.6; testing-strategy.md "D3
 * guards" is the precedent; api-conventions.md "FB Family Decisions" and "FB1 Family Decisions"). Built BEFORE the
 * four recipes exist, in the D1 to D3 shape, so FB1-1..FB1-4 are held to them when written. Two sources feed
 * `fbCssProblems(css, name)`, a pure function over a built stylesheet that returns one line per broken rule (the id
 * at the start of a line is what the mutation tests look for):
 *
 * 1. REFERENCE fixtures: small inline stylesheets in the shape the compiler emits that pass every rule, plus one
 *    mutation per rule that must go red, so each rule is proven to bite today.
 * 2. The REAL recipes (`src/Spinner/Spinner.css.ts`, `src/Skeleton/Skeleton.css.ts`, `src/Progress/Progress.css.ts`,
 *    `src/Alert/Alert.css.ts`): a row runs, through the package's real tsup build, as soon as the `.css.ts` exists
 *    (PENDING marker, skipped, never deleted, until then), and a completeness test turns RED when a component
 *    file exists without its recipe, a recipe without its component, or a recipe the rules never ran against.
 *
 * The look itself (colours, shapes, the Alert at CP-S) is NOT pinned here; only the structural contract is. The
 * rules: logical properties only; direction through `[dir=rtl]`, never `:dir()`; forced-colours blocks (Skeleton a
 * 1 px GrayText edge, Progress `forced-color-adjust: none` with a Highlight fill and a CanvasText track edge, Alert a
 * CanvasText border); every animated rule has `animation: none` under reduced motion and a LITERAL period (a
 * duration token collapses to 0.01ms under reduced motion and would flicker an infinite animation); no transition
 * except the Progress `inline-size` one with a duration token; the Progress indicator fills with `inline-size`, never
 * `width` or `transform`; `--panux-target-min` is claimed by the Alert close button only (through its reserved
 * `data-panux-alert-close` attribute); no `data-state`, no `:has()`, no hex; and the variables each component
 * declares are pinned to the plan's lists.
 */

const packageRoot = join(__dirname, '..');
const srcDir = join(packageRoot, 'src');
const originalCwd = process.cwd();

type FbName = 'spinner' | 'skeleton' | 'progress' | 'alert';

interface FbEntry {
  /** The react directory, `src/<dir>/`; the built CSS file is `<name>.css`. */
  dir: string;
  name: FbName;
}

const FB_RECIPES: FbEntry[] = [
  { dir: 'Spinner', name: 'spinner' },
  { dir: 'Skeleton', name: 'skeleton' },
  { dir: 'Progress', name: 'progress' },
  { dir: 'Alert', name: 'alert' },
];

/** The pinned variable lists, without the `--panux-<name>-` prefix (api-conventions.md "FB1 Family Decisions"). */
const FB_VARIABLES: Record<FbName, string[]> = {
  spinner: ['size', 'thickness'],
  skeleton: ['bg', 'radius', 'inline-size', 'block-size'],
  progress: [
    'track-bg',
    'indicator-bg',
    'height',
    'radius',
    'gap',
    'font-size',
    // Set inline by the Root (a unitless 0-1 fraction); a recipe never needs to declare it, but may.
    'value',
  ],
  alert: [
    'bg',
    'fg',
    'border-color',
    'icon-color',
    'radius',
    'padding-block',
    'padding-inline',
    'gap',
    'font-size',
    'icon-size',
    'ring',
    'status-solid',
    'status-on-solid',
    'status-bg',
    'status-text',
  ],
};

/** The presence attributes each component must style (`data-complete` is documented but may carry no rule). */
const FB_DATA_ATTRIBUTES: Record<FbName, string[]> = {
  spinner: [],
  skeleton: ['data-loading'],
  progress: ['data-indeterminate'],
  alert: ['data-status'],
};

const ALERT_STATUSES = ['info', 'success', 'warning', 'error'] as const;

// ---------------------------------------------------------------------------
// The rules, as a pure function over built CSS
// ---------------------------------------------------------------------------

const stripComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** The bodies of every at-rule block that starts with `prelude`, by brace matching. */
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

/** Splits a selector list at its top-level commas only. */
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
const BORDER_COLOR = /(?<![-a-z])border(?:-[a-z]+)*-color:\s*CanvasText\b/;
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const ANIMATION = /(?<![-a-z])animation:\s*([^;]+);/;
const TRANSITION = /(?<![-a-z])transition(?:-[a-z]+)?:\s*([^;]+);/g;
const LITERAL_TIME = /(?:^|\s)\d*\.?\d+m?s(?:\s|;|$)/;

/**
 * One problem line per broken rule; empty when the stylesheet passes. The ids at the start of each line
 * (`physical`, `rtl`, `forced-colors`, `motion`, ...) are what the mutation tests look for.
 */
function fbCssProblems(rawCss: string, name: FbName): string[] {
  const css = stripComments(rawCss);
  const problems: string[] = [];
  const unconditional = flatRulesOf(withoutMedia(css));

  // 1. Logical properties only.
  const physical = physicalProperties(css);
  if (physical.length > 0) problems.push(`physical: ${[...new Set(physical)].join(', ')}`);
  if (/:\s*(left|right)\s*;/.test(css)) problems.push('physical: a left or right value');

  // 2. Direction through the `dir` attribute only: the docs CSS build rewrites :dir() into a :lang() list.
  if (/:dir\(/.test(css)) problems.push('rtl: a :dir() selector is used (use [dir=rtl])');

  // 3. No hex colour, no :has(), no data-state.
  if (/#[0-9a-fA-F]{3,8}\b/.test(css.replace(/url\([^)]*\)/g, '')))
    problems.push('hex: a literal hex colour');
  if (/:has\(/.test(css))
    problems.push('has: a :has() selector (FB1 rules never depend on :has())');
  if (/\[data-state\b/.test(css))
    problems.push('data-attrs: styles [data-state], FB1 has no state');
  for (const attribute of FB_DATA_ATTRIBUTES[name]) {
    if (!new RegExp(String.raw`\[${attribute}\b`).test(css))
      problems.push(`data-attrs: no [${attribute}] rule`);
  }

  // 4. Every variable the component declares is on its pinned list.
  const allowed = FB_VARIABLES[name].map((variable) => `--panux-${name}-${variable}`);
  const declared = Array.from(
    css.matchAll(/(?:^|[\s{;])(--[a-zA-Z0-9-]+)\s*:/gm),
    (m) => m[1] ?? '',
  );
  const foreign = declared.filter((variable) => !allowed.includes(variable));
  if (foreign.length > 0)
    problems.push(`vars: declares outside the pinned list ${[...new Set(foreign)].join(', ')}`);

  // 5. Forced colours.
  const forced = atRuleBodies(css, '@media (forced-colors: active)').join('\n');
  const forcedRules = flatRulesOf(forced);
  if (name !== 'spinner') {
    // A Spinner is a currentColor ring: the system already maps the text colour, so it needs no block.
    if (forced.trim() === '')
      problems.push('forced-colors: no @media (forced-colors: active) block');
    else if (name === 'skeleton') {
      if (!/GrayText/.test(forced))
        problems.push('forced-colors: no GrayText edge for the Skeleton');
    } else if (name === 'progress') {
      const indicator = forcedRules.some(
        (rule) =>
          /(?<![-a-z])forced-color-adjust:\s*none\s*;/.test(rule.body) &&
          /(?<![-a-z])background(?:-color)?:\s*Highlight\b/.test(rule.body),
      );
      if (!indicator)
        problems.push(
          'forced-colors: no rule with forced-color-adjust: none and a Highlight background (the Indicator)',
        );
      if (!BORDER_COLOR.test(forced)) problems.push('forced-colors: no track edge CanvasText');
    } else if (!BORDER_COLOR.test(forced)) {
      problems.push('forced-colors: no border colour CanvasText');
    }
  }

  // 6. Motion: every animated rule has `animation: none` under reduced motion, and a literal period.
  const reduced = flatRulesOf(atRuleBodies(css, REDUCED).join('\n'));
  for (const rule of unconditional) {
    const animation = ANIMATION.exec(rule.body)?.[1]?.trim();
    if (animation === undefined || animation === 'none') continue;
    if (/var\(/.test(animation) || !LITERAL_TIME.test(animation))
      problems.push(
        `motion: the period of "${animation}" is not a literal (a duration token collapses under reduced motion)`,
      );
    for (const selector of rule.selectors) {
      const stopped = reduced.some(
        (r) => r.selectors.includes(selector) && /(?<![-a-z])animation:\s*none\s*;/.test(r.body),
      );
      if (!stopped)
        problems.push(
          `motion: ${selector} animates and has no animation: none under reduced motion`,
        );
    }
  }

  // 7. Transitions: only the Progress inline-size one, with a duration token.
  const transitions = Array.from(css.matchAll(TRANSITION), (m) => m[1]?.trim() ?? '');
  if (transitions.length > 0) {
    if (name !== 'progress') problems.push(`transition: ${name} declares a transition`);
    else {
      const text = transitions.join(' ');
      if (!/\binline-size\b/.test(text) || /\b(?:all|width|transform|opacity)\b/.test(text))
        problems.push('transition: the Progress transition is not inline-size alone');
      if (!/var\(--panux-duration-[a-z]+\)/.test(text) || LITERAL_TIME.test(text))
        problems.push('transition: the Progress transition does not take a duration token');
    }
  }

  // 8. Progress: the indicator fills with inline-size from the value fraction, never width or transform.
  if (name === 'progress') {
    const fills = unconditional.some((rule) =>
      /(?<![-a-z])inline-size:\s*calc\(var\(--panux-progress-value\s*,\s*0\)\s*\*\s*100%\)\s*;/.test(
        rule.body,
      ),
    );
    if (!fills)
      problems.push(
        'fill: no inline-size: calc(var(--panux-progress-value, 0) * 100%) rule for the Indicator',
      );
    if (/(?<![-a-z])width\s*:/.test(css))
      problems.push('fill: a width declaration (use inline-size)');
    if (/(?<![-a-z])transform\s*:/.test(css))
      problems.push('fill: a transform declaration (the fill is inline-size, never a scale)');
  }

  // 9. Skeleton: an opacity pulse, no gradient shimmer.
  if (name === 'skeleton' && /gradient\(/.test(css))
    problems.push('skeleton: a gradient (the pulse is opacity only)');

  // 10. Hit areas: only the Alert close button claims a target, through its reserved attribute.
  const claims = Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g)).filter((m) =>
    (m[2] ?? '').includes(TARGET_MIN),
  );
  if (name === 'alert') {
    const outside = claims.filter((m) => !(m[1] ?? '').includes('[data-panux-alert-close'));
    if (outside.length > 0)
      problems.push(
        'target: --panux-target-min is claimed outside a [data-panux-alert-close] rule',
      );
    const floored = unconditional.some(
      (rule) =>
        rule.selectors.some((selector) => selector.includes('[data-panux-alert-close')) &&
        /(?<![-a-z])min-block-size:\s*var\(--panux-target-min\)\s*;/.test(rule.body),
    );
    if (!floored)
      problems.push(
        'target: no unconditional min-block-size: var(--panux-target-min) on the [data-panux-alert-close] button',
      );
  } else if (claims.length > 0 || css.includes(TARGET_MIN)) {
    problems.push(
      `target: ${name} claims a target (--panux-target-min), it has no interactive part`,
    );
  }

  // 11. Alert: each status has its own rule, and the status variables are assigned there.
  if (name === 'alert') {
    for (const status of ALERT_STATUSES) {
      const styled = unconditional.some(
        (rule) =>
          rule.selectors.some((selector) =>
            new RegExp(String.raw`\[data-status=['"]?${status}['"]?\]`).test(selector),
          ) && rule.body.includes('--panux-alert-status-'),
      );
      if (!styled)
        problems.push(`status: no [data-status=${status}] rule assigning --panux-alert-status-*`);
    }
  }

  return problems;
}

// ---------------------------------------------------------------------------
// Reference fixtures: hand-written in the shape the compiler emits, one per component
// ---------------------------------------------------------------------------

const SPINNER_REFERENCE = `
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.root {
  --panux-spinner-size: 1em;
  --panux-spinner-thickness: 0.125em;
  display: inline-block;
  box-sizing: border-box;
  inline-size: var(--panux-spinner-size);
  block-size: var(--panux-spinner-size);
  flex-shrink: 0;
  border-style: solid;
  border-width: var(--panux-spinner-thickness);
  border-color: currentColor;
  border-inline-end-color: transparent;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
.sm {
  --panux-spinner-size: 1rem;
}
@media (prefers-reduced-motion: reduce) {
  .root {
    animation: none;
  }
}
`;

const SKELETON_REFERENCE = `
@keyframes pulse {
  50% {
    opacity: 0.5;
  }
}
.root {
  --panux-skeleton-bg: var(--panux-color-neutral-bg);
  --panux-skeleton-radius: var(--panux-radius-md);
  --panux-skeleton-inline-size: 100%;
  --panux-skeleton-block-size: 1em;
  display: block;
  box-sizing: border-box;
  border-radius: var(--panux-skeleton-radius);
}
.root[data-loading] {
  position: relative;
  inline-size: var(--panux-skeleton-inline-size);
  block-size: var(--panux-skeleton-block-size);
  background-color: var(--panux-skeleton-bg);
  animation: pulse 1.6s ease-in-out infinite;
}
.root[data-loading] > * {
  visibility: hidden;
}
@media (prefers-reduced-motion: reduce) {
  .root[data-loading] {
    animation: none;
  }
}
@media (forced-colors: active) {
  .root[data-loading] {
    background-color: transparent;
    border: 1px solid GrayText;
  }
}
`;

const PROGRESS_REFERENCE = `
@keyframes indeterminate {
  from {
    inset-inline-start: -40%;
  }
  to {
    inset-inline-start: 100%;
  }
}
.root {
  --panux-progress-track-bg: var(--panux-color-neutral-bg);
  --panux-progress-indicator-bg: var(--panux-color-focusring);
  --panux-progress-height: 0.5rem;
  --panux-progress-radius: var(--panux-radius-full);
  --panux-progress-gap: var(--panux-space-2);
  --panux-progress-font-size: var(--panux-font-size-sm);
  display: grid;
  gap: var(--panux-progress-gap);
  font-size: var(--panux-progress-font-size);
}
.track {
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
  block-size: var(--panux-progress-height);
  border-radius: var(--panux-progress-radius);
  background-color: var(--panux-progress-track-bg);
}
.indicator {
  block-size: 100%;
  inline-size: calc(var(--panux-progress-value, 0) * 100%);
  border-radius: inherit;
  background-color: var(--panux-progress-indicator-bg);
  transition-property: inline-size;
  transition-duration: var(--panux-duration-normal);
  transition-timing-function: var(--panux-easing-standard);
}
.indicator[data-indeterminate] {
  position: absolute;
  inline-size: 40%;
  animation: indeterminate 1.4s ease-in-out infinite;
}
@media (prefers-reduced-motion: reduce) {
  .indicator[data-indeterminate] {
    animation: none;
    inset-inline-start: 30%;
  }
}
@media (forced-colors: active) {
  .track {
    border: 1px solid;
    border-color: CanvasText;
  }
  .indicator {
    forced-color-adjust: none;
    background-color: Highlight;
  }
}
`;

const ALERT_REFERENCE = `
.root {
  --panux-alert-bg: var(--panux-alert-status-bg);
  --panux-alert-fg: var(--panux-color-fg-default);
  --panux-alert-border-color: transparent;
  --panux-alert-icon-color: var(--panux-alert-status-text);
  --panux-alert-radius: var(--panux-radius-md);
  --panux-alert-padding-block: var(--panux-space-3);
  --panux-alert-padding-inline: var(--panux-space-4);
  --panux-alert-gap: var(--panux-space-3);
  --panux-alert-font-size: var(--panux-font-size-md);
  --panux-alert-icon-size: 1.25rem;
  --panux-alert-ring: var(--panux-color-focusring);
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: var(--panux-alert-gap);
  padding-block: var(--panux-alert-padding-block);
  padding-inline: var(--panux-alert-padding-inline);
  border: var(--panux-borderwidth-hairline) solid var(--panux-alert-border-color);
  border-radius: var(--panux-alert-radius);
  background-color: var(--panux-alert-bg);
  color: var(--panux-alert-fg);
  font-size: var(--panux-alert-font-size);
}
.root[data-status=info] {
  --panux-alert-status-solid: var(--panux-color-accent-solid);
  --panux-alert-status-on-solid: var(--panux-color-fg-onaccent);
  --panux-alert-status-bg: var(--panux-color-accent-bg);
  --panux-alert-status-text: var(--panux-color-accent-text);
}
.root[data-status=success] {
  --panux-alert-status-solid: var(--panux-color-success-solid);
  --panux-alert-status-on-solid: var(--panux-color-fg-onsuccess);
  --panux-alert-status-bg: var(--panux-color-success-bg);
  --panux-alert-status-text: var(--panux-color-success-text);
}
.root[data-status=warning] {
  --panux-alert-status-solid: var(--panux-color-warning-solid);
  --panux-alert-status-on-solid: var(--panux-color-fg-onwarning);
  --panux-alert-status-bg: var(--panux-color-warning-bg);
  --panux-alert-status-text: var(--panux-color-warning-text);
}
.root[data-status=error] {
  --panux-alert-status-solid: var(--panux-color-danger-solid);
  --panux-alert-status-on-solid: var(--panux-color-fg-ondanger);
  --panux-alert-status-bg: var(--panux-color-danger-bg);
  --panux-alert-status-text: var(--panux-color-danger-text);
}
.icon[data-panux-alert-icon] {
  inline-size: var(--panux-alert-icon-size);
  block-size: var(--panux-alert-icon-size);
  color: var(--panux-alert-icon-color);
}
.close[data-panux-alert-close] {
  min-block-size: var(--panux-target-min);
  min-inline-size: var(--panux-target-min);
  margin-inline-end: calc(var(--panux-alert-padding-inline) * -0.5);
  color: inherit;
}
.close[data-panux-alert-close]:focus-visible {
  outline: var(--panux-focusring-width) solid currentColor;
  outline-offset: calc(var(--panux-focusring-width) * -1);
}
@media (forced-colors: active) {
  .root {
    border-color: CanvasText;
  }
}
`;

const REFERENCES: Record<FbName, string> = {
  spinner: SPINNER_REFERENCE,
  skeleton: SKELETON_REFERENCE,
  progress: PROGRESS_REFERENCE,
  alert: ALERT_REFERENCE,
};

describe('FB1 CSS: the reference fixtures pass every rule', () => {
  for (const { name } of FB_RECIPES) {
    it(`${name}: the reference stylesheet has no problem`, () => {
      expect(fbCssProblems(REFERENCES[name], name)).toEqual([]);
    });
  }
});

describe('FB1 CSS: every rule goes red on a mutated stylesheet (each rule bites)', () => {
  type Mutation = [label: string, id: string, name: FbName, mutate: (css: string) => string];
  const append = (rule: string) => (css: string) => `${css}\n${rule}\n`;
  const dropForced = (css: string) =>
    css.replace(/@media \(forced-colors: active\)\s*\{[\s\S]*\}\s*$/, '');
  const dropReducedStop = (css: string) => css.replace('animation: none;', '');
  const mutations: Mutation[] = [
    ['a physical property', 'physical', 'spinner', append('.x { margin-left: 4px; }')],
    ['a physical size', 'physical', 'skeleton', append('.x { min-width: 4px; }')],
    ['a left value', 'physical', 'alert', append('.x { text-align: left; }')],
    ['a :dir() selector', 'rtl', 'progress', append('.x:dir(rtl) { margin-inline: 0; }')],
    ['a hex colour', 'hex', 'alert', append('.x { background-color: #ff0000; }')],
    ['a :has() selector', 'has', 'alert', append('.x:has(.y) { opacity: 1; }')],
    ['a data-state rule', 'data-attrs', 'progress', append('.x[data-state=open] { opacity: 1; }')],
    [
      'the data-loading rule renamed',
      'data-attrs',
      'skeleton',
      (css) => css.replaceAll('[data-loading]', '[data-busy]'),
    ],
    [
      'the data-indeterminate rule renamed',
      'data-attrs',
      'progress',
      (css) => css.replaceAll('[data-indeterminate]', '[data-unknown]'),
    ],
    [
      'the data-status rules renamed',
      'data-attrs',
      'alert',
      (css) => css.replaceAll('[data-status=', '[data-kind='),
    ],
    [
      'a spinner variable outside the list',
      'vars',
      'spinner',
      append('.x { --panux-spinner-speed: 1; }'),
    ],
    [
      'a skeleton variable outside the list',
      'vars',
      'skeleton',
      append('.x { --panux-skeleton-shimmer: 1; }'),
    ],
    [
      'a progress variable outside the list',
      'vars',
      'progress',
      append('.x { --panux-progress-label-gap: 1; }'),
    ],
    [
      'an alert variable outside the list',
      'vars',
      'alert',
      append('.x { --panux-alert-shadow: 1; }'),
    ],
    ['a foreign variable', 'vars', 'alert', append('.x { --panux-card-bg: 1; }')],
    ['the skeleton forced-colors block removed', 'forced-colors', 'skeleton', dropForced],
    [
      'the skeleton edge not GrayText',
      'forced-colors',
      'skeleton',
      (css) => css.replace('GrayText', 'red'),
    ],
    ['the progress forced-colors block removed', 'forced-colors', 'progress', dropForced],
    [
      'the progress indicator without forced-color-adjust none',
      'forced-colors',
      'progress',
      (css) => css.replace('forced-color-adjust: none;', ''),
    ],
    [
      'the progress indicator not Highlight',
      'forced-colors',
      'progress',
      (css) => css.replace('background-color: Highlight;', 'background-color: red;'),
    ],
    [
      'the progress track edge not CanvasText',
      'forced-colors',
      'progress',
      (css) => css.replace('border-color: CanvasText;', 'border-color: red;'),
    ],
    ['the alert forced-colors block removed', 'forced-colors', 'alert', dropForced],
    [
      'the alert border not CanvasText',
      'forced-colors',
      'alert',
      (css) => css.replace('border-color: CanvasText;', 'border-color: red;'),
    ],
    ['the spinner reduced-motion override removed', 'motion', 'spinner', dropReducedStop],
    ['the skeleton reduced-motion override removed', 'motion', 'skeleton', dropReducedStop],
    ['the progress reduced-motion override removed', 'motion', 'progress', dropReducedStop],
    [
      'an animation period from a duration token',
      'motion',
      'spinner',
      (css) => css.replace('0.8s', 'var(--panux-duration-slow)'),
    ],
    [
      'an animation with no period',
      'motion',
      'skeleton',
      (css) =>
        css.replace('animation: pulse 1.6s ease-in-out infinite;', 'animation: pulse infinite;'),
    ],
    [
      'a transition on the alert',
      'transition',
      'alert',
      append('.x { transition: opacity 0.2s; }'),
    ],
    [
      'a transition on the spinner',
      'transition',
      'spinner',
      append('.x { transition-duration: 1s; }'),
    ],
    [
      'a progress transition on every property',
      'transition',
      'progress',
      (css) => css.replace('transition-property: inline-size;', 'transition-property: all;'),
    ],
    [
      'a progress transition with a literal duration',
      'transition',
      'progress',
      (css) => css.replace('var(--panux-duration-normal)', '0.3s'),
    ],
    [
      'the indicator fill rule removed',
      'fill',
      'progress',
      (css) => css.replace('inline-size: calc(var(--panux-progress-value, 0) * 100%);', ''),
    ],
    ['an indicator width', 'fill', 'progress', append('.x { width: 50%; }')],
    ['an indicator transform', 'fill', 'progress', append('.x { transform: scaleX(0.5); }')],
    [
      'a skeleton gradient shimmer',
      'skeleton',
      'skeleton',
      append('.x { background-image: linear-gradient(90deg, red, blue); }'),
    ],
    [
      'a target claim on the spinner',
      'target',
      'spinner',
      append('.x { min-block-size: var(--panux-target-min); }'),
    ],
    [
      'a target claim on the progress',
      'target',
      'progress',
      append('.x { min-block-size: var(--panux-target-min); }'),
    ],
    [
      'a target claim on the alert Root',
      'target',
      'alert',
      append('.root { min-block-size: var(--panux-target-min); }'),
    ],
    [
      'the alert close button without the target floor',
      'target',
      'alert',
      (css) => css.replace('min-block-size: var(--panux-target-min);', ''),
    ],
    [
      'an alert status rule renamed',
      'status',
      'alert',
      (css) => css.replace('.root[data-status=warning]', '.root[data-status=caution]'),
    ],
    [
      'an alert status rule that assigns no status variables',
      'status',
      'alert',
      (css) => css.replace(/(\.root\[data-status=error\] \{)[^}]*\}/, '$1\n  color: red;\n}'),
    ],
  ];

  for (const [label, id, name, mutate] of mutations) {
    it(`${name}: ${label} fails the ${id} rule`, () => {
      const mutated = mutate(REFERENCES[name]);
      expect(mutated, 'the mutation changed nothing').not.toBe(REFERENCES[name]);
      const problems = fbCssProblems(mutated, name);
      expect(
        problems.some((line) => line.startsWith(`${id}:`)),
        problems.join('\n'),
      ).toBe(true);
    });
  }
});

describe('FB1 CSS: the real recipes (pending until present, completeness red when they should exist)', () => {
  const recipePath = (entry: FbEntry) => join(srcDir, entry.dir, `${entry.dir}.css.ts`);
  const present = FB_RECIPES.filter((entry) => existsSync(recipePath(entry)));
  let realDir = '';
  let realError: unknown;

  beforeAll(async () => {
    if (present.length === 0) return;
    realDir = mkdtempSync(join(tmpdir(), 'panux-ui-react-fb1-real-'));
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

  for (const entry of FB_RECIPES) {
    it.skipIf(!existsSync(recipePath(entry)))(
      `${entry.dir}: the built ${entry.name}.css passes every FB1 rule (PENDING until ${entry.dir}.css.ts exists)`,
      () => {
        expect(realError, `build threw: ${String(realError)}`).toBeUndefined();
        const own = stripComments(readFileSync(join(realDir, `${entry.name}.css`), 'utf8'));
        expect(fbCssProblems(own, entry.name), `${entry.name}.css`).toEqual([]);
      },
    );
  }

  // The ring and its keyframes are shared: Spinner builds its ring from the Button fragment and declares no
  // keyframes of its own, so index.css holds one rotate-360 keyframes (the row in verify-css-scoping.test.ts).
  it.skipIf(!existsSync(recipePath({ dir: 'Spinner', name: 'spinner' })))(
    'Spinner: the ring comes from styles/spinnerRing.css.ts and the recipe declares no keyframes of its own (PENDING until Spinner.css.ts exists)',
    () => {
      const source = readFileSync(join(srcDir, 'Spinner', 'Spinner.css.ts'), 'utf8');
      expect(source).toContain("from '../styles/spinnerRing.css'");
      expect(source).toContain('spinnerRingRule');
      expect(source).not.toMatch(/\bkeyframes\s*\(/);
    },
  );

  it('every Feedback component has a recipe whose built CSS the FB1 rules ran against, and no recipe is orphaned', () => {
    const problems: string[] = [];
    for (const entry of FB_RECIPES) {
      const hasComponent = existsSync(join(srcDir, entry.dir, `${entry.dir}.tsx`));
      const hasRecipe = existsSync(recipePath(entry));
      if (hasComponent && !hasRecipe)
        problems.push(`${entry.dir} has a component file but no ${entry.dir}.css.ts recipe`);
      if (hasRecipe && !hasComponent)
        problems.push(`${entry.dir}.css.ts exists without ${entry.dir}.tsx`);
      // Order-independent: the row builds its own verdict from the real build (no state shared with the rows above).
      if (hasRecipe) {
        const builtPath = join(realDir, `${entry.name}.css`);
        if (realError !== undefined || !existsSync(builtPath))
          problems.push(`${entry.dir}.css.ts exists but its built ${entry.name}.css is missing`);
        else if (
          fbCssProblems(stripComments(readFileSync(builtPath, 'utf8')), entry.name).length > 0
        )
          problems.push(`${entry.dir}: the built ${entry.name}.css breaks an FB1 CSS rule`);
      }
    }
    expect(problems).toEqual([]);
  });
});
