// @vitest-environment node
//
// Real-build guard for the FD0 M1b density / target / container rules. Unit
// tests see only the contract's `var()` strings; what the compiled stylesheet
// actually contains can only be read from a real build, so this builds the
// package's REAL tsup config (ESM only, no dts/sourcemaps) into a temp dir, as
// packages/react's verify-css-scoping.test.ts does for its own output. A
// brace-aware parse asserts selector shape, specificity, source order, per-size
// height mapping and at-rule wrapping on the rule that actually carries them,
// not on "the string appears somewhere in the file" (the density rules repeat
// the root's height declarations, so a bare `toContain` of those strings cannot
// tell the root block from a density block). Numeric checks evaluate the
// emitted `max(24px, 1.5rem, calc(base * var(--panux-density, 1)))` expression
// with a small evaluator that takes the root font size as a parameter.
//
// What this does NOT prove: that a browser resolves it. jsdom implements
// neither `var()` inside custom properties nor media queries, so the computed
// heights (35px / 40px / 45px ...) were verified in a real Chromium during the
// M1b Phase 3 review, not here.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'tsup';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { media } from './media';
import { breakpoint, controlHeight, density, targetSize } from './primitives/scale';

const packageRoot = join(__dirname, '..');
const outDir = mkdtempSync(join(tmpdir(), 'panux-ui-tokens-cascade-'));
const originalCwd = process.cwd();

const SIZES = ['sm', 'md', 'lg'] as const;
const heightVar = (s: string) => `--panux-control-height-${s}`;

interface Rule {
  /** Enclosing at-rule preludes, outermost first (e.g. `@media (pointer: coarse)`). */
  at: string[];
  selector: string;
  decls: Map<string, string>;
  /** Source order among rules. */
  order: number;
}

/** Brace-aware parse of the flat-or-one-level-nested CSS vanilla-extract emits. */
function parseCss(source: string): Rule[] {
  const css = source.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules: Rule[] = [];
  const stack: { kind: 'at' | 'rule'; prelude: string; bodyStart: number }[] = [];
  let boundary = 0;
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    if (ch === '{') {
      const prelude = css.slice(boundary, i).trim().replace(/\s+/g, ' ');
      stack.push({ kind: prelude.startsWith('@') ? 'at' : 'rule', prelude, bodyStart: i + 1 });
      boundary = i + 1;
    } else if (ch === '}') {
      const top = stack.pop();
      if (top && top.kind === 'rule') {
        const decls = new Map<string, string>();
        for (const part of css.slice(top.bodyStart, i).split(';')) {
          const colon = part.indexOf(':');
          if (colon > 0) decls.set(part.slice(0, colon).trim(), part.slice(colon + 1).trim());
        }
        rules.push({
          at: stack.filter((s) => s.kind === 'at').map((s) => s.prelude),
          selector: top.prelude,
          decls,
          order: rules.length,
        });
      }
      boundary = i + 1;
    }
  }
  return rules;
}

/** Class + attribute + pseudo-class count of one compound-or-complex selector (all that these selectors use). */
function specificity(selector: string): number {
  return (selector.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g) ?? []).length;
}

/**
 * Evaluates `max(Apx, Brem, calc(Crem * var(--panux-density, 1)))` to px for a
 * density factor and a root font size (1rem = `rootPx`). Throws on any other
 * shape, so a changed expression cannot silently evaluate to something else.
 */
function evalHeight(expr: string, factor: number, rootPx = 16): number {
  const m =
    /^max\(([\d.]+)px, ([\d.]+)rem, calc\(([\d.]+)rem \* var\(--panux-density, 1\)\)\)$/.exec(expr);
  if (!m) throw new Error(`unexpected control-height expression: ${expr}`);
  return Math.max(Number(m[1]), Number(m[2]) * rootPx, Number(m[3]) * factor * rootPx);
}

/** Evaluates `max(Apx, Brem)` (the `--panux-target-min` floor) to px for a root font size. */
function evalTarget(expr: string, rootPx = 16): number {
  const m = /^max\(([\d.]+)px, ([\d.]+)rem\)$/.exec(expr);
  if (!m) throw new Error(`unexpected target-min expression: ${expr}`);
  return Math.max(Number(m[1]), Number(m[2]) * rootPx);
}

let rules: Rule[] = [];
let rawCss = '';
let buildError: unknown;

beforeAll(async () => {
  try {
    process.chdir(packageRoot);
    await build({
      config: join(packageRoot, 'tsup.config.ts'),
      format: ['esm'],
      dts: false,
      sourcemap: false,
      clean: true,
      outDir,
      silent: true,
    });
    rawCss = readFileSync(join(outDir, 'index.css'), 'utf-8');
    rules = parseCss(rawCss);
  } catch (error) {
    buildError = error;
  }
}, 60_000);

afterAll(() => {
  process.chdir(originalCwd);
  rmSync(outDir, { recursive: true, force: true });
});

const baseRule = () =>
  rules.filter(
    (r) =>
      r.selector === '.panux-ui-theme' && r.at.length === 0 && r.decls.has('--panux-target-min'),
  );
const densityRules = () => rules.filter((r) => r.selector.includes('[data-density'));
const coarseRule = () =>
  rules.filter(
    (r) => r.selector === '.panux-ui-theme' && r.at.join('|') === '@media (pointer: coarse)',
  );

describe('density cascade (parsed real-build CSS)', () => {
  it('the build completed and parsed rules', () => {
    expect(buildError, `build threw: ${String(buildError)}`).toBeUndefined();
    expect(rules.length).toBeGreaterThanOrEqual(9);
  });

  it('exactly one unconditional .panux-ui-theme rule carries the heights, target.min and container sizes, each size mapped to its own base', () => {
    const [root, ...extra] = baseRule();
    expect(root).toBeDefined();
    expect(extra).toHaveLength(0);
    for (const s of SIZES) {
      expect(root!.decls.get(heightVar(s)), heightVar(s)).toBe(
        `max(${targetSize.minPx}, ${targetSize.minRem}, calc(${controlHeight[s]} * var(--panux-density, 1)))`,
      );
    }
    expect(root!.decls.get('--panux-target-min')).toBe(targetSize.min);
    for (const k of ['sm', 'md', 'lg', 'xl'] as const) {
      // Compared against the primitive, not a restated literal: they cannot drift apart.
      expect(root!.decls.get(`--panux-size-container-${k}`), k).toBe(breakpoint[k]);
    }
  });

  it('the media map is exactly min-width of the breakpoint primitive, per key', () => {
    for (const k of ['sm', 'md', 'lg', 'xl'] as const) {
      expect(media[k]).toBe(`(min-width: ${breakpoint[k]})`);
    }
    expect(Object.keys(media)).toEqual(Object.keys(breakpoint));
  });

  it('every density rule is scoped to the theme root in BOTH shapes (root element itself, and a descendant), unconditional, and is not wrapped in an at-rule', () => {
    const found = densityRules();
    expect(found).toHaveLength(3);
    for (const [name] of Object.entries(density)) {
      const rule = found.find((r) => r.selector.includes(`[data-density=${name}]`));
      expect(rule, name).toBeDefined();
      expect(rule!.at).toEqual([]);
      expect(rule!.selector.split(',').map((p) => p.trim())).toEqual([
        `.panux-ui-theme[data-density=${name}]`,
        `.panux-ui-theme [data-density=${name}]`,
      ]);
    }
  });

  it('every density selector out-specifies the bare theme rule, so no source-order dependence exists between them', () => {
    const base = specificity(baseRule()[0]!.selector);
    for (const rule of densityRules()) {
      for (const part of rule.selector.split(',')) {
        expect(specificity(part.trim()), part).toBeGreaterThan(base);
      }
    }
  });

  it('each density rule sets its own factor and re-declares each height identically to the root (sm uses the sm base, not md)', () => {
    const root = baseRule()[0]!;
    for (const [name, factor] of Object.entries(density)) {
      const rule = densityRules().find((r) => r.selector.includes(`[data-density=${name}]`))!;
      expect(rule.decls.get('--panux-density'), name).toBe(factor);
      for (const s of SIZES)
        expect(rule.decls.get(heightVar(s)), `${name} ${s}`).toBe(root.decls.get(heightVar(s)));
      expect([...rule.decls.keys()].sort(), name).toEqual(
        ['--panux-density', ...SIZES.map(heightVar)].sort(),
      );
    }
  });

  it('--panux-density is declared by the three density rules only (never by the theme root, a media block or anything else)', () => {
    const declarers = rules.filter((r) => r.decls.has('--panux-density'));
    expect(declarers).toHaveLength(3);
    for (const r of declarers) expect(r.selector).toContain('[data-density=');
  });

  it('--panux-target-min is declared only by the unconditional theme rule and the coarse-pointer theme rule, and the latter comes later in the source (equal specificity, so order decides)', () => {
    const declarers = rules.filter((r) => r.decls.has('--panux-target-min'));
    expect(declarers).toHaveLength(2);
    const [coarse] = coarseRule();
    expect(coarse).toBeDefined();
    expect(coarse!.decls.get('--panux-target-min')).toBe(targetSize.coarse);
    expect(specificity(coarse!.selector)).toBe(specificity(baseRule()[0]!.selector));
    expect(coarse!.order).toBeGreaterThan(baseRule()[0]!.order);
    // And no density rule (any at-rule wrapper included) can shadow it.
    for (const r of densityRules()) expect(r.decls.has('--panux-target-min')).toBe(false);
  });

  it('the emitted height expression evaluates to the documented pixel values per density, and never goes under 24px even for a factor below the shipped range', () => {
    const root = baseRule()[0]!;
    const px = (s: (typeof SIZES)[number], f: number) =>
      evalHeight(root.decls.get(heightVar(s))!, f);
    expect(SIZES.map((s) => px(s, Number(density.compact)))).toEqual([28, 35, 42]);
    expect(SIZES.map((s) => px(s, Number(density.comfortable)))).toEqual([32, 40, 48]);
    expect(SIZES.map((s) => px(s, Number(density.spacious)))).toEqual([36, 45, 54]);
    // A consumer setting --panux-density to something extreme hits the floor, not 16px.
    for (const s of SIZES) expect(px(s, 0.5)).toBeGreaterThanOrEqual(24);
    expect(px('sm', 0.5)).toBe(24);
    expect(px('sm', 0)).toBe(24);
    // Unset falls back to 1: the root expression's fallback is the comfortable factor.
    expect(root.decls.get(heightVar('md'))).toContain('var(--panux-density, 1)');
  });

  // The px term of the floor is what keeps it at 24 CSS px when the root font
  // size is below 16px; a pure-rem floor (1.5rem) is only 15px at
  // `html { font-size: 62.5% }`. Mutation-tested: dropping `24px` from the
  // control-height expression and from `target.min` turns this red.
  it('the 24px floor holds under a 10px root font size (html { font-size: 62.5% }): control heights stay >= 24px, target-min is 24px (44px coarse), and 16px-root numbers are unchanged', () => {
    const root = baseRule()[0]!;
    const factors = Object.values(density).map(Number);
    for (const s of SIZES) {
      for (const f of factors) {
        expect(
          evalHeight(root.decls.get(heightVar(s))!, f, 10),
          `${s} x${f} @10px`,
        ).toBeGreaterThanOrEqual(24);
      }
    }
    // The compact md height is below the floor at a 10px root (2.5rem * 0.875 = 21.875px) and is lifted to exactly 24.
    expect(evalHeight(root.decls.get(heightVar('md'))!, 0.875, 10)).toBe(24);
    // Larger bases are not affected by the floor: comfortable lg is 3rem = 30px at a 10px root.
    expect(evalHeight(root.decls.get(heightVar('lg'))!, 1, 10)).toBe(30);

    expect(root.decls.get('--panux-target-min')).toBe('max(24px, 1.5rem)');
    expect(coarseRule()[0]!.decls.get('--panux-target-min')).toBe('max(44px, 2.75rem)');
    expect(evalTarget(root.decls.get('--panux-target-min')!, 10)).toBe(24);
    expect(evalTarget(coarseRule()[0]!.decls.get('--panux-target-min')!, 10)).toBe(44);

    // At the default 16px root the rem terms win, so the shipped numbers stay as they were.
    expect(evalTarget(root.decls.get('--panux-target-min')!, 16)).toBe(24);
    expect(evalTarget(coarseRule()[0]!.decls.get('--panux-target-min')!, 16)).toBe(44);
    const at16 = (f: string) =>
      SIZES.map((s) => evalHeight(root.decls.get(heightVar(s))!, Number(f), 16));
    expect(at16(density.compact)).toEqual([28, 35, 42]);
    expect(at16(density.comfortable)).toEqual([32, 40, 48]);
    expect(at16(density.spacious)).toEqual([36, 45, 54]);
  });

  it('emits no breakpoint CSS variable (var() is invalid in @media and @container conditions)', () => {
    expect(rawCss).not.toMatch(/--panux-breakpoint/);
  });
});
