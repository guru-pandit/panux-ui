import { describe, expect, it } from 'vitest';
import { textLineClampVarName, textRecipe, textVars } from './Text.css';

/**
 * Static contract test for Text's component-tier CSS variables — separate
 * from Text.test.tsx's jsdom-render tests. `Text` is the template the other
 * 8 Typography components copy this convention from (see CLAUDE.md's
 * component-token naming row and Text.css.ts's header comment), so this
 * file pins the exact var name strings, asserts there's no hash suffix
 * (the whole point of `createGlobalThemeContract` over `createThemeContract`
 * — see Text.css.ts), and keeps the set 1:1 with text.mdx's CSS Variables
 * table.
 */
describe('Text component-token contract (Text.css.ts)', () => {
  it('emits exactly the six approved --panux-text-* vars, hash-free', () => {
    expect(textVars.color).toBe('var(--panux-text-color)');
    expect(textVars.fontSize).toBe('var(--panux-text-font-size)');
    expect(textVars.fontWeight).toBe('var(--panux-text-font-weight)');
    expect(textVars.lineHeight).toBe('var(--panux-text-line-height)');
    expect(textVars.letterSpacing).toBe('var(--panux-text-letter-spacing)');
    expect(textVars.lineClamp).toBe('var(--panux-text-line-clamp)');
  });

  it('has no extra keys beyond the approved six-token set', () => {
    expect(Object.keys(textVars).sort()).toEqual(
      ['color', 'fontSize', 'fontWeight', 'letterSpacing', 'lineClamp', 'lineHeight'].sort(),
    );
  });

  it('exposes the raw --panux-text-line-clamp custom-property name for Text.tsx inline-style use', () => {
    expect(textLineClampVarName).toBe('--panux-text-line-clamp');
  });

  it('every var name matches --panux-text-<kebab-token>, no hash suffix', () => {
    // Alpha-segments-only, deliberately NOT `[a-z0-9-]+` — mirrors the
    // tightened pattern in ../scripts/verify-css-scoping.test.ts (that file's
    // header comment explains why: a permissive `[a-z0-9-]+` segment class
    // would incorrectly PASS a hash-suffixed name like
    // `--panux-text-color-11alkb5a`, the exact class of bug that guard
    // exists to catch). This file is the copyable template for the other 8
    // Typography components' own `.css.test.ts` — kept in sync deliberately
    // so a copier lifts the stricter pattern, not the old permissive one.
    for (const value of Object.values(textVars)) {
      expect(value).toMatch(/^var\(--panux-text-[a-z]+(-[a-z]+)*\)$/);
    }
  });
});

/**
 * Recipe-keys-match-unions pin — `Text.tsx`'s public prop unions are
 * hand-declared literal string unions, not derived via
 * `RecipeVariants<typeof textRecipe>` (see Text.tsx's header comment for
 * why: every `RecipeVariants`-derived shape breaks
 * `react-docgen-typescript`'s prop-table extraction). That tradeoff means
 * nothing at the type level stops `textRecipe`'s actual variant steps from
 * drifting away from what `Text.tsx` documents/accepts — e.g. adding a
 * `2xl` step to the recipe without also adding it to `TextProps['size']`
 * would compile cleanly and silently produce an underdocumented value. This
 * test pins the two lists equal so that drift fails a test instead. This is
 * what makes the hand-declared-unions shape safe for the other 8 Typography
 * components to copy.
 */
describe('Text recipe variant keys pinned to the public prop unions (Text.tsx)', () => {
  it('size', () => {
    expect(Object.keys(textRecipe.classNames.variants.size).sort()).toEqual(
      ['xs', 'sm', 'md', 'lg', 'xl'].sort(),
    );
  });

  it('weight', () => {
    expect(Object.keys(textRecipe.classNames.variants.weight).sort()).toEqual(
      ['regular', 'medium', 'semibold', 'bold'].sort(),
    );
  });

  it('colorScheme', () => {
    expect(Object.keys(textRecipe.classNames.variants.colorScheme).sort()).toEqual(
      ['neutral', 'muted', 'accent', 'danger', 'success', 'warning'].sort(),
    );
  });

  it('align', () => {
    expect(Object.keys(textRecipe.classNames.variants.align).sort()).toEqual(
      ['start', 'center', 'end', 'justify'].sort(),
    );
  });
});
