import { describe, expect, expectTypeOf, it } from 'vitest';
import * as inputCss from './Input.css';
import { INPUT_DEFAULTS, inputRecipe, inputVars } from './Input.css';
import type { InputProps } from './Input';

/**
 * Static recipe-contract test for `Input`, same shape as `Button.css.test.ts`.
 * The real-build proof (compiled declarations, cascade order, no `:invalid`,
 * logical properties, forced colors) lives in
 * `../../scripts/verify-css-scoping.test.ts`: the tests whose titles begin
 * "Input's built CSS" (I-G1 to I-G7, I-G9 to I-G11: the colorScheme steps, the
 * accent ring and hover, and the Field slot reads) and the test titled 'input.js carries no
 * "use client" directive ... (I-G8)'.
 */
const VARIANTS = ['outline', 'subtle'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

describe('Input component-token contract (Input.css.ts)', () => {
  it('emits exactly the nine approved --panux-input-* vars, hash-free', () => {
    expect(Object.keys(inputVars).sort()).toEqual(
      [
        'accent',
        'bg',
        'borderColor',
        'fg',
        'fontSize',
        'height',
        'paddingInline',
        'placeholder',
        'radius',
      ].sort(),
    );
    expect(inputVars.bg).toBe('var(--panux-input-bg)');
    expect(inputVars.placeholder).toBe('var(--panux-input-placeholder)');
    expect(inputVars.paddingInline).toBe('var(--panux-input-padding-inline)');
    expect(inputVars.accent).toBe('var(--panux-input-accent)');
  });

  it('every var name matches --panux-input-<kebab-token>, no hash suffix', () => {
    for (const value of Object.values(inputVars)) {
      expect(value).toMatch(/^var\(--panux-input-[a-z]+(-[a-z]+)*\)$/);
    }
  });

  it('exports exactly the defaults, the recipe and the vars', () => {
    expect(Object.keys(inputCss).sort()).toEqual(['INPUT_DEFAULTS', 'inputRecipe', 'inputVars']);
  });

  it('INPUT_DEFAULTS is the single source of the default axis values', () => {
    expect(INPUT_DEFAULTS).toEqual({
      variant: 'outline',
      size: 'md',
      radius: 'md',
      colorScheme: 'accent',
    });
  });
});

describe('Input recipe variant keys (Input.css.ts)', () => {
  it('axes are exactly variant, size, radius, colorScheme, in that order (the cascade order of the axes)', () => {
    expect(Object.keys(inputRecipe.classNames.variants)).toEqual([
      'variant',
      'size',
      'radius',
      'colorScheme',
    ]);
  });

  it('each axis has exactly its approved steps', () => {
    const v = inputRecipe.classNames.variants;
    expect(Object.keys(v.variant).sort()).toEqual([...VARIANTS].sort());
    expect(Object.keys(v.size).sort()).toEqual([...SIZES].sort());
    expect(Object.keys(v.radius).sort()).toEqual([...RADII].sort());
    expect(Object.keys(v.colorScheme).sort()).toEqual([...SCHEMES].sort());
  });

  it('the scheme tint is a compound variant of subtle x each scheme (an extra class on subtle only)', () => {
    for (const colorScheme of SCHEMES) {
      const outline = inputRecipe({ variant: 'outline', colorScheme }).split(' ');
      const subtle = inputRecipe({ variant: 'subtle', colorScheme }).split(' ');
      // The subtle variant class replaces the outline one; the compound adds exactly one more.
      expect(subtle.length, colorScheme).toBe(outline.length + 1);
    }
  });

  // The public unions are hand-declared in Input.tsx (a RecipeVariants-derived
  // type breaks react-docgen-typescript); these pin each one to its recipe axis.
  it('the hand-declared prop unions equal the recipe keys', () => {
    expectTypeOf<NonNullable<InputProps['variant']>>().toEqualTypeOf<
      keyof typeof inputRecipe.classNames.variants.variant
    >();
    expectTypeOf<NonNullable<InputProps['size']>>().toEqualTypeOf<
      keyof typeof inputRecipe.classNames.variants.size
    >();
    expectTypeOf<NonNullable<InputProps['radius']>>().toEqualTypeOf<
      keyof typeof inputRecipe.classNames.variants.radius
    >();
    expectTypeOf<NonNullable<InputProps['colorScheme']>>().toEqualTypeOf<
      keyof typeof inputRecipe.classNames.variants.colorScheme
    >();
  });

  it('the type union is exactly the twelve text-entry types', () => {
    expectTypeOf<NonNullable<InputProps['type']>>().toEqualTypeOf<
      | 'text'
      | 'email'
      | 'password'
      | 'search'
      | 'tel'
      | 'url'
      | 'number'
      | 'date'
      | 'datetime-local'
      | 'month'
      | 'time'
      | 'week'
    >();
  });
});

describe('Input recipe defaultVariants (behavioral)', () => {
  it('a no-args call equals outline / md / md / accent', () => {
    expect(inputRecipe()).toBe(
      inputRecipe({ variant: 'outline', size: 'md', radius: 'md', colorScheme: 'accent' }),
    );
    expect(inputRecipe()).toBe(inputRecipe(INPUT_DEFAULTS));
  });

  it('each default differs from every other step of its axis', () => {
    for (const variant of VARIANTS.filter((x) => x !== 'outline'))
      expect(inputRecipe()).not.toBe(inputRecipe({ variant }));
    for (const size of SIZES.filter((x) => x !== 'md'))
      expect(inputRecipe()).not.toBe(inputRecipe({ size }));
    for (const radius of RADII.filter((x) => x !== 'md'))
      expect(inputRecipe()).not.toBe(inputRecipe({ radius }));
    for (const colorScheme of SCHEMES.filter((x) => x !== 'accent'))
      expect(inputRecipe()).not.toBe(inputRecipe({ colorScheme }));
  });

  it('every variant x size x radius x colorScheme combination is a distinct class string (150)', () => {
    const all = VARIANTS.flatMap((variant) =>
      SIZES.flatMap((size) =>
        RADII.flatMap((radius) =>
          SCHEMES.map((colorScheme) => inputRecipe({ variant, size, radius, colorScheme })),
        ),
      ),
    );
    expect(all).toHaveLength(150);
    expect(new Set(all).size).toBe(150);
  });

  it('every class string carries the variant, size and radius step classes', () => {
    for (const variant of VARIANTS)
      for (const size of SIZES)
        for (const radius of RADII) {
          const classes = inputRecipe({ variant, size, radius }).split(' ');
          expect(classes).toContain(inputRecipe.classNames.variants.variant[variant]);
          expect(classes).toContain(inputRecipe.classNames.variants.size[size]);
          expect(classes).toContain(inputRecipe.classNames.variants.radius[radius]);
          for (const colorScheme of SCHEMES) {
            const withScheme = inputRecipe({ variant, size, radius, colorScheme }).split(' ');
            expect(withScheme).toContain(inputRecipe.classNames.variants.colorScheme[colorScheme]);
          }
        }
  });
});
