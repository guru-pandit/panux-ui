import { describe, expect, expectTypeOf, it } from 'vitest';
import * as textareaCss from './Textarea.css';
import { TEXTAREA_DEFAULTS, textareaRecipe, textareaVars } from './Textarea.css';
import type { TextareaProps } from './Textarea';

/**
 * Static recipe-contract test for `Textarea`, same shape as `Input.css.test.ts`.
 * The real-build proof (compiled declarations, cascade order, no `:invalid`,
 * logical properties, forced colors, the autoGrow `@supports` wrapper, the resize
 * steps and the Field label band) lives in
 * `../../scripts/verify-css-scoping.test.ts`: the tests whose titles begin
 * "Textarea's built CSS" (T-G1 to T-G12) and the test titled 'textarea.js carries
 * no "use client" directive ... (T-G13)'.
 */
const VARIANTS = ['outline', 'subtle'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const RESIZES = ['none', 'vertical', 'horizontal', 'both'] as const;

describe('Textarea component-token contract (Textarea.css.ts)', () => {
  it('emits exactly the eleven approved --panux-textarea-* vars, hash-free, and no height var', () => {
    expect(Object.keys(textareaVars).sort()).toEqual(
      [
        'accent',
        'bg',
        'borderColor',
        'fg',
        'fontSize',
        'maxBlockSize',
        'minBlockSize',
        'paddingBlock',
        'paddingInline',
        'placeholder',
        'radius',
      ].sort(),
    );
    expect(textareaVars.bg).toBe('var(--panux-textarea-bg)');
    expect(textareaVars.placeholder).toBe('var(--panux-textarea-placeholder)');
    expect(textareaVars.paddingInline).toBe('var(--panux-textarea-padding-inline)');
    expect(textareaVars.paddingBlock).toBe('var(--panux-textarea-padding-block)');
    expect(textareaVars.minBlockSize).toBe('var(--panux-textarea-min-block-size)');
    expect(textareaVars.maxBlockSize).toBe('var(--panux-textarea-max-block-size)');
    expect(textareaVars.accent).toBe('var(--panux-textarea-accent)');
    expect(textareaVars).not.toHaveProperty('height');
  });

  it('every var name matches --panux-textarea-<kebab-token>, no hash suffix', () => {
    for (const value of Object.values(textareaVars)) {
      expect(value).toMatch(/^var\(--panux-textarea-[a-z]+(-[a-z]+)*\)$/);
    }
  });

  it('exports exactly the defaults, the recipe and the vars', () => {
    expect(Object.keys(textareaCss).sort()).toEqual(['TEXTAREA_DEFAULTS', 'textareaRecipe', 'textareaVars']);
  });

  it('TEXTAREA_DEFAULTS is the single source of the default axis values', () => {
    expect(TEXTAREA_DEFAULTS).toEqual({
      variant: 'outline',
      size: 'md',
      radius: 'md',
      colorScheme: 'accent',
      resize: 'vertical',
    });
  });
});

describe('Textarea recipe variant keys (Textarea.css.ts)', () => {
  it('axes are exactly variant, size, radius, colorScheme, resize, autoGrow, in that order (the cascade order of the axes)', () => {
    expect(Object.keys(textareaRecipe.classNames.variants)).toEqual([
      'variant',
      'size',
      'radius',
      'colorScheme',
      'resize',
      'autoGrow',
    ]);
  });

  it('each axis has exactly its approved steps', () => {
    const v = textareaRecipe.classNames.variants;
    expect(Object.keys(v.variant).sort()).toEqual([...VARIANTS].sort());
    expect(Object.keys(v.size).sort()).toEqual([...SIZES].sort());
    expect(Object.keys(v.radius).sort()).toEqual([...RADII].sort());
    expect(Object.keys(v.colorScheme).sort()).toEqual([...SCHEMES].sort());
    expect(Object.keys(v.resize).sort()).toEqual([...RESIZES].sort());
    expect(Object.keys(v.autoGrow)).toEqual(['true']);
  });

  it('the scheme tint is a compound variant of subtle x each scheme (an extra class on subtle only)', () => {
    for (const colorScheme of SCHEMES) {
      const outline = textareaRecipe({ variant: 'outline', colorScheme }).split(' ');
      const subtle = textareaRecipe({ variant: 'subtle', colorScheme }).split(' ');
      // The subtle variant class replaces the outline one; the compound adds exactly one more.
      expect(subtle.length, colorScheme).toBe(outline.length + 1);
    }
  });

  // The public unions are hand-declared in Textarea.tsx (a RecipeVariants-derived
  // type breaks react-docgen-typescript); these pin each one to its recipe axis.
  it('the hand-declared prop unions equal the recipe keys', () => {
    expectTypeOf<NonNullable<TextareaProps['variant']>>().toEqualTypeOf<
      keyof typeof textareaRecipe.classNames.variants.variant
    >();
    expectTypeOf<NonNullable<TextareaProps['size']>>().toEqualTypeOf<
      keyof typeof textareaRecipe.classNames.variants.size
    >();
    expectTypeOf<NonNullable<TextareaProps['radius']>>().toEqualTypeOf<
      keyof typeof textareaRecipe.classNames.variants.radius
    >();
    expectTypeOf<NonNullable<TextareaProps['colorScheme']>>().toEqualTypeOf<
      keyof typeof textareaRecipe.classNames.variants.colorScheme
    >();
    expectTypeOf<NonNullable<TextareaProps['resize']>>().toEqualTypeOf<
      keyof typeof textareaRecipe.classNames.variants.resize
    >();
  });
});

describe('Textarea recipe defaultVariants (behavioral)', () => {
  it('a no-args call equals outline / md / md / accent / vertical, with autoGrow off', () => {
    expect(textareaRecipe()).toBe(
      textareaRecipe({
        variant: 'outline',
        size: 'md',
        radius: 'md',
        colorScheme: 'accent',
        resize: 'vertical',
      }),
    );
    expect(textareaRecipe()).toBe(textareaRecipe(TEXTAREA_DEFAULTS));
    expect(textareaRecipe()).toBe(textareaRecipe({ autoGrow: false }));
  });

  it('each default differs from every other step of its axis', () => {
    for (const variant of VARIANTS.filter((x) => x !== 'outline'))
      expect(textareaRecipe()).not.toBe(textareaRecipe({ variant }));
    for (const size of SIZES.filter((x) => x !== 'md'))
      expect(textareaRecipe()).not.toBe(textareaRecipe({ size }));
    for (const radius of RADII.filter((x) => x !== 'md'))
      expect(textareaRecipe()).not.toBe(textareaRecipe({ radius }));
    for (const colorScheme of SCHEMES.filter((x) => x !== 'accent'))
      expect(textareaRecipe()).not.toBe(textareaRecipe({ colorScheme }));
    for (const resize of RESIZES.filter((x) => x !== 'vertical'))
      expect(textareaRecipe()).not.toBe(textareaRecipe({ resize }));
    expect(textareaRecipe()).not.toBe(textareaRecipe({ autoGrow: true }));
  });

  it('every variant x size x radius x colorScheme x resize combination is a distinct class string (600)', () => {
    const all = VARIANTS.flatMap((variant) =>
      SIZES.flatMap((size) =>
        RADII.flatMap((radius) =>
          SCHEMES.flatMap((colorScheme) =>
            RESIZES.map((resize) => textareaRecipe({ variant, size, radius, colorScheme, resize })),
          ),
        ),
      ),
    );
    expect(all).toHaveLength(600);
    expect(new Set(all).size).toBe(600);
  });

  it('every class string carries the variant, size, radius, scheme and resize step classes', () => {
    const v = textareaRecipe.classNames.variants;
    for (const variant of VARIANTS)
      for (const size of SIZES)
        for (const radius of RADII)
          for (const resize of RESIZES) {
            const classes = textareaRecipe({ variant, size, radius, resize }).split(' ');
            expect(classes).toContain(v.variant[variant]);
            expect(classes).toContain(v.size[size]);
            expect(classes).toContain(v.radius[radius]);
            expect(classes).toContain(v.resize[resize]);
            for (const colorScheme of SCHEMES) {
              const withScheme = textareaRecipe({ variant, size, radius, colorScheme, resize }).split(' ');
              expect(withScheme).toContain(v.colorScheme[colorScheme]);
            }
          }
  });

  it('autoGrow adds the autoGrow step class and nothing else', () => {
    const off = textareaRecipe().split(' ');
    const on = textareaRecipe({ autoGrow: true }).split(' ');
    expect(on.filter((name) => !off.includes(name))).toEqual([textareaRecipe.classNames.variants.autoGrow.true]);
    expect(off.filter((name) => !on.includes(name))).toEqual([]);
  });
});
