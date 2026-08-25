import { describe, expect, it } from 'vitest';
import { codeRecipe, codeVars } from './Code.css';

/**
 * Static recipe-contract test for `Code` — same shape as `Text.css.test.ts`/
 * `Mark.css.test.ts`, narrowed to the single `variant` axis (D2 in the
 * approved plan). Pins the exact 3-value `variant` set as a verified fact,
 * and the six-token `codeVars` contract as a verified fact — not just
 * something the plan/comments assert.
 */
describe('Code component-token contract (Code.css.ts)', () => {
  it('emits exactly the six approved --panux-code-* vars, hash-free', () => {
    expect(codeVars.color).toBe('var(--panux-code-color)');
    expect(codeVars.background).toBe('var(--panux-code-background)');
    expect(codeVars.borderColor).toBe('var(--panux-code-border-color)');
    expect(codeVars.borderWidth).toBe('var(--panux-code-border-width)');
    expect(codeVars.borderRadius).toBe('var(--panux-code-border-radius)');
    expect(codeVars.paddingInline).toBe('var(--panux-code-padding-inline)');
  });

  it('has no extra keys beyond the approved six-token set', () => {
    expect(Object.keys(codeVars).sort()).toEqual(
      ['color', 'background', 'borderColor', 'borderWidth', 'borderRadius', 'paddingInline'].sort(),
    );
  });

  it('every var name matches --panux-code-<kebab-token>, no hash suffix', () => {
    // Alpha-segments-only, deliberately NOT `[a-z0-9-]+` — mirrors
    // Text.css.test.ts's/Mark.css.test.ts's tightened pattern: a permissive
    // `[a-z0-9-]+` segment class would incorrectly PASS a hash-suffixed name
    // like `--panux-code-color-11alkb5a`.
    for (const value of Object.values(codeVars)) {
      expect(value).toMatch(/^var\(--panux-code-[a-z]+(-[a-z]+)*\)$/);
    }
  });
});

describe('Code recipe variant keys (Code.css.ts)', () => {
  it('variant keys are exactly [variant]', () => {
    expect(Object.keys(codeRecipe.classNames.variants)).toEqual(['variant']);
  });

  it('variant steps are exactly the 3 approved values — subtle/outline/plain', () => {
    expect(Object.keys(codeRecipe.classNames.variants.variant).sort()).toEqual(
      ['subtle', 'outline', 'plain'].sort(),
    );
  });

  it('every variant step produces a distinct class name', () => {
    const classNames = (['subtle', 'outline', 'plain'] as const).map((variant) =>
      codeRecipe({ variant }),
    );
    expect(new Set(classNames).size).toBe(classNames.length);
  });

  // `@vanilla-extract/recipes`' runtime function exposes `classNames`/
  // `variants()` only — `defaultVariants` isn't re-exposed on the built
  // `RuntimeFn` object (see its own .d.ts), so the strongest available proof
  // through the public API is behavioral: calling the recipe with no
  // `variant` argument must resolve to the exact same class name as calling
  // it with `variant: 'subtle'` explicitly.
  it('defaultVariants resolves variant to "subtle" (no-args call === explicit subtle call)', () => {
    expect(codeRecipe()).toBe(codeRecipe({ variant: 'subtle' }));
  });

  it('defaultVariants is NOT "outline" or "plain"', () => {
    expect(codeRecipe()).not.toBe(codeRecipe({ variant: 'outline' }));
    expect(codeRecipe()).not.toBe(codeRecipe({ variant: 'plain' }));
  });
});
