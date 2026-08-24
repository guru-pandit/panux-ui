import { describe, expect, it } from 'vitest';
import { markRecipe, markVars } from './Mark.css';

/**
 * Static recipe-contract test for `Mark` — same shape as `Text.css.test.ts`,
 * narrowed to the single `colorScheme` axis (D2/D3/D4 in the approved plan).
 * Pins the exact 5-value `colorScheme` set as a verified fact — this is what
 * makes "no `muted`" a tested fact, not just an omission a future edit could
 * silently reintroduce or shrink further.
 */
describe('Mark component-token contract (Mark.css.ts)', () => {
  it('emits exactly the four approved --panux-mark-* vars, hash-free', () => {
    expect(markVars.background).toBe('var(--panux-mark-background)');
    expect(markVars.color).toBe('var(--panux-mark-color)');
    expect(markVars.borderRadius).toBe('var(--panux-mark-border-radius)');
    expect(markVars.paddingInline).toBe('var(--panux-mark-padding-inline)');
  });

  it('has no extra keys beyond the approved four-token set', () => {
    expect(Object.keys(markVars).sort()).toEqual(
      ['background', 'color', 'borderRadius', 'paddingInline'].sort(),
    );
  });

  it('every var name matches --panux-mark-<kebab-token>, no hash suffix', () => {
    // Alpha-segments-only, deliberately NOT `[a-z0-9-]+` — mirrors
    // Text.css.test.ts's tightened pattern (see that file's comment): a
    // permissive `[a-z0-9-]+` segment class would incorrectly PASS a
    // hash-suffixed name like `--panux-mark-color-11alkb5a`.
    for (const value of Object.values(markVars)) {
      expect(value).toMatch(/^var\(--panux-mark-[a-z]+(-[a-z]+)*\)$/);
    }
  });
});

describe('Mark recipe variant keys (Mark.css.ts)', () => {
  it('variant keys are exactly [colorScheme]', () => {
    expect(Object.keys(markRecipe.classNames.variants)).toEqual(['colorScheme']);
  });

  it('colorScheme steps are exactly the 5 approved values — no muted', () => {
    expect(Object.keys(markRecipe.classNames.variants.colorScheme).sort()).toEqual(
      ['neutral', 'accent', 'danger', 'success', 'warning'].sort(),
    );
  });

  // `@vanilla-extract/recipes`' runtime function exposes `classNames`/
  // `variants()` only — `defaultVariants` isn't re-exposed on the built
  // `RuntimeFn` object (see its own .d.ts), so the strongest available proof
  // through the public API is behavioral: calling the recipe with no
  // `colorScheme` argument must resolve to the exact same class name as
  // calling it with `colorScheme: 'warning'` explicitly.
  it('defaultVariants resolves colorScheme to "warning" (no-args call === explicit warning call)', () => {
    expect(markRecipe()).toBe(markRecipe({ colorScheme: 'warning' }));
  });

  it('defaultVariants is NOT any of the other 4 colorScheme values', () => {
    for (const colorScheme of ['neutral', 'accent', 'danger', 'success'] as const) {
      expect(markRecipe()).not.toBe(markRecipe({ colorScheme }));
    }
  });
});
