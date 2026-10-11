import { describe, expect, expectTypeOf, it } from 'vitest';
import * as proseCss from './Prose.css';
import { proseRecipe, proseVars } from './Prose.css';
import type { ProseProps } from './Prose';

/**
 * Static recipe-contract test for `Prose`, same shape as `Blockquote.css.test.ts`.
 * `Prose` is a cascade over descendants it does not render, which jsdom cannot
 * observe, so everything about its selectors, specificity, spacing and
 * containment is pinned by the real-build guards in
 * `../../scripts/verify-css-scoping.test.ts` (G-P1 to G-P15, each titled with
 * its tag). This file pins only what is checkable from the recipe object: the
 * variable names, the variant keys and the defaults.
 */
describe('Prose component-token contract (Prose.css.ts)', () => {
  const approved = {
    measure: 'var(--panux-prose-measure)',
    color: 'var(--panux-prose-color)',
    fontSize: 'var(--panux-prose-font-size)',
    lineHeight: 'var(--panux-prose-line-height)',
    flowSpace: 'var(--panux-prose-flow-space)',
    headingSpace: 'var(--panux-prose-heading-space)',
    headingGap: 'var(--panux-prose-heading-gap)',
    listIndent: 'var(--panux-prose-list-indent)',
    h1FontSize: 'var(--panux-prose-h1-font-size)',
    h2FontSize: 'var(--panux-prose-h2-font-size)',
    h3FontSize: 'var(--panux-prose-h3-font-size)',
    h4FontSize: 'var(--panux-prose-h4-font-size)',
    h5FontSize: 'var(--panux-prose-h5-font-size)',
    h6FontSize: 'var(--panux-prose-h6-font-size)',
  };

  it('emits exactly the fourteen approved --panux-prose-* vars, hash-free', () => {
    expect({ ...proseVars }).toEqual(approved);
    expect(Object.keys(proseVars)).toHaveLength(14);
  });

  it('every var name matches --panux-prose-<token>, where a segment is lowercase letters or an exact h1 to h6, with no hash suffix', () => {
    for (const value of Object.values(proseVars)) {
      expect(value).toMatch(/^var\(--panux-prose-(?:[a-z]+|h[1-6])(?:-(?:[a-z]+|h[1-6]))*\)$/);
    }
  });

  it('exports exactly the recipe and the vars, nothing else', () => {
    expect(Object.keys(proseCss).sort()).toEqual(['proseRecipe', 'proseVars']);
  });
});

describe('Prose recipe variant keys (Prose.css.ts)', () => {
  it('variant keys are exactly [size, measure] — no variant, colorScheme, radius or other axis', () => {
    expect(Object.keys(proseRecipe.classNames.variants).sort()).toEqual(['measure', 'size']);
  });

  it('size steps are exactly md/lg', () => {
    expect(Object.keys(proseRecipe.classNames.variants.size).sort()).toEqual(['lg', 'md']);
  });

  it('measure steps are exactly narrow/default/wide/none', () => {
    expect(Object.keys(proseRecipe.classNames.variants.measure).sort()).toEqual([
      'default',
      'narrow',
      'none',
      'wide',
    ]);
  });

  it('the hand-declared ProseProps unions are 1:1 with the recipe keys', () => {
    expectTypeOf<NonNullable<ProseProps['size']>>().toEqualTypeOf<
      keyof typeof proseRecipe.classNames.variants.size
    >();
    expectTypeOf<NonNullable<ProseProps['measure']>>().toEqualTypeOf<
      keyof typeof proseRecipe.classNames.variants.measure
    >();
  });

  // `@vanilla-extract/recipes`' runtime function does not re-expose
  // `defaultVariants`, so the strongest public-API proof is behavioural: a
  // no-args call must resolve to the exact class list of the explicit defaults,
  // and differ from every other step of each axis.
  it('defaultVariants resolves to size "md" and measure "default" (no-args call === explicit call)', () => {
    expect(proseRecipe()).toBe(proseRecipe({ size: 'md', measure: 'default' }));
  });

  it('defaultVariants is NOT any other step of each axis', () => {
    expect(proseRecipe()).not.toBe(proseRecipe({ size: 'lg' }));
    for (const measure of ['narrow', 'wide', 'none'] as const) {
      expect(proseRecipe()).not.toBe(proseRecipe({ measure }));
    }
  });
});
