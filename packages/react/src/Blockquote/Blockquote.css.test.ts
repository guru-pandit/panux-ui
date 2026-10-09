import { describe, expect, it } from 'vitest';
import * as blockquoteCss from './Blockquote.css';
import {
  blockquoteCaptionRecipe,
  blockquoteContentRecipe,
  blockquoteRootRecipe,
  blockquoteVars,
} from './Blockquote.css';

/**
 * Static recipe-contract test for `Blockquote` — same shape as `Link.css.test.ts`,
 * for the three-axis root recipe and the two variant-less part recipes. The
 * real-build proof lives in `../../scripts/verify-css-scoping.test.ts`: every
 * guard test in its Blockquote block, (G1) through (G14), carries its tag in
 * its title, sometimes followed by a short reason (G11: every variant/colorScheme/size step's exact
 * assignments; G12: the Content/Caption fallbacks equal Root's seeds; G13:
 * Root owns the surface and Content alone paints the rule), plus the layout
 * test titled
 * "Blockquote's Root lays out as a one-column grid with a gap, and no rule uses :first-child or :last-child (D7)",
 * and the test titled
 * "blockquote.js carries no "use client" directive (no context, no hooks, no client-only API of its own) (G10)",
 * and the test titled "blockquote.js exports the namespace and the three named parts, and nothing else (G14)".
 */
describe('Blockquote component-token contract (Blockquote.css.ts)', () => {
  const approved = {
    ruleColor: 'var(--panux-blockquote-rule-color)',
    ruleWidth: 'var(--panux-blockquote-rule-width)',
    indent: 'var(--panux-blockquote-indent)',
    color: 'var(--panux-blockquote-color)',
    captionColor: 'var(--panux-blockquote-caption-color)',
    gap: 'var(--panux-blockquote-gap)',
    background: 'var(--panux-blockquote-background)',
    padding: 'var(--panux-blockquote-padding)',
    radius: 'var(--panux-blockquote-radius)',
    fontSize: 'var(--panux-blockquote-font-size)',
    lineHeight: 'var(--panux-blockquote-line-height)',
    captionFontSize: 'var(--panux-blockquote-caption-font-size)',
  };

  it('emits exactly the twelve approved --panux-blockquote-* vars, hash-free', () => {
    expect({ ...blockquoteVars }).toEqual(approved);
  });

  it('every var name matches --panux-blockquote-<kebab-token>, no hash suffix', () => {
    // Alpha-segments-only, deliberately NOT `[a-z0-9-]+` — a permissive segment
    // class would incorrectly PASS a hash-suffixed name like
    // `--panux-blockquote-gap-11alkb5a` (same tightening as Link.css.test.ts).
    for (const value of Object.values(blockquoteVars)) {
      expect(value).toMatch(/^var\(--panux-blockquote-[a-z]+(-[a-z]+)*\)$/);
    }
  });

  it('exports exactly the recipes, the vars and the seed record — no stray public surface', () => {
    expect(Object.keys(blockquoteCss).sort()).toEqual([
      'blockquoteCaptionRecipe',
      'blockquoteContentRecipe',
      'blockquoteRootRecipe',
      'blockquoteSeeds',
      'blockquoteVars',
    ]);
  });
});

describe('Blockquote Root recipe variant keys (Blockquote.css.ts)', () => {
  it('variant keys are exactly [variant, colorScheme, size] — no radius axis', () => {
    expect(Object.keys(blockquoteRootRecipe.classNames.variants).sort()).toEqual(
      ['colorScheme', 'size', 'variant'].sort(),
    );
  });

  it('variant steps are exactly rule/subtle/plain', () => {
    expect(Object.keys(blockquoteRootRecipe.classNames.variants.variant).sort()).toEqual(
      ['plain', 'rule', 'subtle'].sort(),
    );
  });

  it('colorScheme steps are exactly neutral/muted/accent/danger/success/warning', () => {
    expect(Object.keys(blockquoteRootRecipe.classNames.variants.colorScheme).sort()).toEqual(
      ['accent', 'danger', 'muted', 'neutral', 'success', 'warning'].sort(),
    );
  });

  it('size steps are exactly sm/md/lg', () => {
    expect(Object.keys(blockquoteRootRecipe.classNames.variants.size).sort()).toEqual(
      ['lg', 'md', 'sm'].sort(),
    );
  });

  // `@vanilla-extract/recipes`' runtime function does not re-expose
  // `defaultVariants`, so the strongest public-API proof is behavioural: a
  // no-args call must resolve to the exact class list of the explicit defaults,
  // and differ from every other step of each axis.
  it('defaultVariants resolves to variant "rule", colorScheme "neutral", size "md" (no-args call === explicit call)', () => {
    expect(blockquoteRootRecipe()).toBe(
      blockquoteRootRecipe({ variant: 'rule', colorScheme: 'neutral', size: 'md' }),
    );
  });

  it('defaultVariants is NOT any other step of each axis', () => {
    for (const variant of ['subtle', 'plain'] as const) {
      expect(blockquoteRootRecipe()).not.toBe(blockquoteRootRecipe({ variant }));
    }
    for (const colorScheme of ['muted', 'accent', 'danger', 'success', 'warning'] as const) {
      expect(blockquoteRootRecipe()).not.toBe(blockquoteRootRecipe({ colorScheme }));
    }
    for (const size of ['sm', 'lg'] as const) {
      expect(blockquoteRootRecipe()).not.toBe(blockquoteRootRecipe({ size }));
    }
  });
});

describe('Blockquote part recipes (Blockquote.css.ts)', () => {
  it.each([
    ['blockquoteContentRecipe', blockquoteContentRecipe],
    ['blockquoteCaptionRecipe', blockquoteCaptionRecipe],
  ] as const)('%s has no variants — every visual axis lives on Root', (_name, part) => {
    expect(Object.keys(part.classNames.variants)).toEqual([]);
  });

  it('the three recipes emit distinct base classes', () => {
    const classes = [blockquoteRootRecipe(), blockquoteContentRecipe(), blockquoteCaptionRecipe()];
    expect(new Set(classes.map((c) => c.split(' ')[0])).size).toBe(3);
  });
});
