import { describe, expect, expectTypeOf, it } from 'vitest';
import * as radioCss from './Radio.css';
import { RADIO_DEFAULTS, radioRecipe, radioVars } from './Radio.css';
import type { RadioItemProps } from './Radio';

/**
 * Static recipe-contract test for `Radio`. The real-build proof (variables, hit area,
 * state attributes, logical properties, forced colors, reduced motion, contrast theme) lives in
 * `scripts/verify-css-forms.test.ts`, whose rows for the real Radio recipe run on the compiled stylesheet.
 */
const VARIANTS = ['solid', 'outline'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

describe('Radio component-token contract (Radio.css.ts)', () => {
  it('emits exactly the eight approved --panux-radio-* vars (no radius), hash-free', () => {
    expect(Object.keys(radioVars).sort()).toEqual(
      ['accent', 'bg', 'borderColor', 'fontSize', 'gap', 'mark', 'markSize', 'size'].sort(),
    );
    expect(radioVars.bg).toBe('var(--panux-radio-bg)');
    for (const value of Object.values(radioVars)) {
      expect(value).toMatch(/^var\(--panux-radio-[a-z]+(-[a-z]+)*\)$/);
    }
  });

  it('exports the defaults, the recipe, the vars and the part classes', () => {
    expect(Object.keys(radioCss).sort()).toEqual(
      [
        'RADIO_DEFAULTS',
        'radioControl',
        'radioGroup',
        'radioIndicator',
        'radioInput',
        'radioLabel',
        'radioRecipe',
        'radioVars',
      ].sort(),
    );
  });

  it('RADIO_DEFAULTS is the single source of the default axis values (outline, md, accent)', () => {
    expect(RADIO_DEFAULTS).toEqual({ variant: 'outline', size: 'md', colorScheme: 'accent' });
  });
});

describe('Radio recipe variant keys (Radio.css.ts)', () => {
  it('axes are exactly variant, size, colorScheme, in that order (the cascade order), with no radius', () => {
    expect(Object.keys(radioRecipe.classNames.variants)).toEqual([
      'variant',
      'size',
      'colorScheme',
    ]);
  });

  it('each axis has exactly its approved steps', () => {
    const v = radioRecipe.classNames.variants;
    expect(Object.keys(v.variant).sort()).toEqual([...VARIANTS].sort());
    expect(Object.keys(v.size).sort()).toEqual([...SIZES].sort());
    expect(Object.keys(v.colorScheme).sort()).toEqual([...SCHEMES].sort());
  });

  it('the hand-declared prop unions equal the recipe keys', () => {
    expectTypeOf<NonNullable<RadioItemProps['variant']>>().toEqualTypeOf<
      keyof typeof radioRecipe.classNames.variants.variant
    >();
    expectTypeOf<NonNullable<RadioItemProps['size']>>().toEqualTypeOf<
      keyof typeof radioRecipe.classNames.variants.size
    >();
    expectTypeOf<NonNullable<RadioItemProps['colorScheme']>>().toEqualTypeOf<
      keyof typeof radioRecipe.classNames.variants.colorScheme
    >();
  });
});

describe('Radio recipe defaultVariants (behavioral)', () => {
  it('a no-args call equals outline / md / accent', () => {
    expect(radioRecipe()).toBe(
      radioRecipe({ variant: 'outline', size: 'md', colorScheme: 'accent' }),
    );
    expect(radioRecipe()).toBe(radioRecipe(RADIO_DEFAULTS));
  });

  it('each default differs from every other step of its axis', () => {
    for (const variant of VARIANTS.filter((x) => x !== 'outline'))
      expect(radioRecipe()).not.toBe(radioRecipe({ variant }));
    for (const size of SIZES.filter((x) => x !== 'md'))
      expect(radioRecipe()).not.toBe(radioRecipe({ size }));
    for (const colorScheme of SCHEMES.filter((x) => x !== 'accent'))
      expect(radioRecipe()).not.toBe(radioRecipe({ colorScheme }));
  });
});
