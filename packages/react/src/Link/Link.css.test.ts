import { describe, expect, it } from 'vitest';
import * as linkCss from './Link.css';
import { linkRecipe, linkVars } from './Link.css';

/**
 * Static recipe-contract test for `Link` — same shape as `Code.css.test.ts`,
 * for the two-axis recipe (`variant`, `colorScheme`) and the four-token
 * `linkVars` contract the approved plan fixes (D5 ("no visited token, no visited color") and
 * D6 ("hover never changes color")). The real-build proof lives in
 * `../../scripts/verify-css-scoping.test.ts`: the eight tests whose titles
 * begin "Link's built CSS" and end in (G1) through (G8), plus the test titled
 * "link.js carries no "use client" directive (Link stays RSC-safe — no client-only hooks or browser APIs) (G9)".
 */
describe('Link component-token contract (Link.css.ts)', () => {
  it('emits exactly the four approved --panux-link-* vars, hash-free', () => {
    expect(linkVars.color).toBe('var(--panux-link-color)');
    expect(linkVars.decorationThickness).toBe('var(--panux-link-decoration-thickness)');
    expect(linkVars.decorationThicknessHover).toBe('var(--panux-link-decoration-thickness-hover)');
    expect(linkVars.underlineOffset).toBe('var(--panux-link-underline-offset)');
  });

  it('has no extra keys beyond the approved four-token set', () => {
    expect(Object.keys(linkVars).sort()).toEqual(
      ['color', 'decorationThickness', 'decorationThicknessHover', 'underlineOffset'].sort(),
    );
  });

  it('every var name matches --panux-link-<kebab-token>, no hash suffix', () => {
    // Alpha-segments-only, deliberately NOT `[a-z0-9-]+` — a permissive
    // segment class would incorrectly PASS a hash-suffixed name like
    // `--panux-link-color-11alkb5a` (same tightening as Code.css.test.ts).
    for (const value of Object.values(linkVars)) {
      expect(value).toMatch(/^var\(--panux-link-[a-z]+(-[a-z]+)*\)$/);
    }
  });

  it('exports exactly linkRecipe and linkVars — no stray public surface', () => {
    expect(Object.keys(linkCss).sort()).toEqual(['linkRecipe', 'linkVars']);
  });
});

describe('Link recipe variant keys (Link.css.ts)', () => {
  it('variant keys are exactly [variant, colorScheme]', () => {
    expect(Object.keys(linkRecipe.classNames.variants).sort()).toEqual(
      ['colorScheme', 'variant'].sort(),
    );
  });

  it('variant steps are exactly inline/standalone', () => {
    expect(Object.keys(linkRecipe.classNames.variants.variant).sort()).toEqual(
      ['inline', 'standalone'].sort(),
    );
  });

  it('colorScheme steps are exactly the six approved values', () => {
    expect(Object.keys(linkRecipe.classNames.variants.colorScheme).sort()).toEqual(
      ['neutral', 'muted', 'accent', 'danger', 'success', 'warning'].sort(),
    );
  });
});

// `@vanilla-extract/recipes`' runtime function does not re-expose
// `defaultVariants`, so the strongest available proof through the public API
// is behavioral: a no-args call must resolve to the exact same class string
// as an explicit call with the default value, and differ from every other value.
describe('Link recipe defaultVariants (behavioral)', () => {
  it('a no-args call equals an explicit variant="inline" colorScheme="accent" call', () => {
    expect(linkRecipe()).toBe(linkRecipe({ variant: 'inline', colorScheme: 'accent' }));
  });

  it('defaultVariants.variant is inline, not standalone', () => {
    expect(linkRecipe()).toBe(linkRecipe({ variant: 'inline' }));
    expect(linkRecipe()).not.toBe(linkRecipe({ variant: 'standalone' }));
  });

  it('defaultVariants.colorScheme is accent, not any other step', () => {
    expect(linkRecipe()).toBe(linkRecipe({ colorScheme: 'accent' }));
    for (const colorScheme of ['neutral', 'muted', 'danger', 'success', 'warning'] as const) {
      expect(linkRecipe()).not.toBe(linkRecipe({ colorScheme }));
    }
  });

  it('every variant x colorScheme combination produces a distinct class string (12 combos)', () => {
    const combos = (['inline', 'standalone'] as const).flatMap((variant) =>
      (['neutral', 'muted', 'accent', 'danger', 'success', 'warning'] as const).map(
        (colorScheme) => linkRecipe({ variant, colorScheme }),
      ),
    );
    expect(combos).toHaveLength(12);
    expect(new Set(combos).size).toBe(12);
  });
});
