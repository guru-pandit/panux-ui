import { describe, expect, it } from 'vitest';
import { headingLineClampVarName, headingRecipe, headingVars } from './Heading.css';

/**
 * Static contract test for Heading's component-tier CSS variables — direct
 * structural copy of Text.css.test.ts's approach (see that file's header
 * comment for the full rationale). `Heading` is the second Typography
 * component to copy `Text`'s component-token shape, so this file pins the
 * exact var name strings, asserts there's no hash suffix, and keeps the set
 * 1:1 with heading.mdx's CSS Variables table.
 */
describe('Heading component-token contract (Heading.css.ts)', () => {
  it('emits exactly the six approved --panux-heading-* vars, hash-free', () => {
    expect(headingVars.color).toBe('var(--panux-heading-color)');
    expect(headingVars.fontSize).toBe('var(--panux-heading-font-size)');
    expect(headingVars.fontWeight).toBe('var(--panux-heading-font-weight)');
    expect(headingVars.lineHeight).toBe('var(--panux-heading-line-height)');
    expect(headingVars.letterSpacing).toBe('var(--panux-heading-letter-spacing)');
    expect(headingVars.lineClamp).toBe('var(--panux-heading-line-clamp)');
  });

  it('has no extra keys beyond the approved six-token set', () => {
    expect(Object.keys(headingVars).sort()).toEqual(
      ['color', 'fontSize', 'fontWeight', 'letterSpacing', 'lineClamp', 'lineHeight'].sort(),
    );
  });

  it('exposes the raw --panux-heading-line-clamp custom-property name for Heading.tsx inline-style use', () => {
    expect(headingLineClampVarName).toBe('--panux-heading-line-clamp');
  });

  it('every var name matches --panux-heading-<kebab-token>, no hash suffix', () => {
    // Alpha-segments-only, deliberately NOT `[a-z0-9-]+` — mirrors the
    // tightened (strict, not permissive) pattern in
    // ../scripts/verify-css-scoping.test.ts and Text.css.test.ts: a
    // permissive `[a-z0-9-]+` segment class would incorrectly PASS a
    // hash-suffixed name like `--panux-heading-color-11alkb5a`.
    for (const value of Object.values(headingVars)) {
      expect(value).toMatch(/^var\(--panux-heading-[a-z]+(-[a-z]+)*\)$/);
    }
  });
});

/**
 * Recipe-keys-match-unions pin — `Heading.tsx`'s public prop unions are
 * hand-declared literal string unions, not derived via
 * `RecipeVariants<typeof headingRecipe>` (see Heading.tsx's header comment).
 * This test pins the recipe's actual variant steps 1:1 against what
 * `Heading.tsx` documents/accepts, same as Text.css.test.ts's equivalent
 * pin.
 */
describe('Heading recipe variant keys pinned to the public prop unions (Heading.tsx)', () => {
  it('size', () => {
    expect(Object.keys(headingRecipe.classNames.variants.size).sort()).toEqual(
      ['xs', 'sm', 'md', 'lg', 'xl', '2xl'].sort(),
    );
  });

  it('weight', () => {
    expect(Object.keys(headingRecipe.classNames.variants.weight).sort()).toEqual(
      ['semibold', 'bold'].sort(),
    );
  });

  it('colorScheme', () => {
    expect(Object.keys(headingRecipe.classNames.variants.colorScheme).sort()).toEqual(
      ['neutral', 'muted', 'accent', 'danger', 'success', 'warning'].sort(),
    );
  });

  it('align', () => {
    expect(Object.keys(headingRecipe.classNames.variants.align).sort()).toEqual(
      ['start', 'center', 'end', 'justify'].sort(),
    );
  });
});
