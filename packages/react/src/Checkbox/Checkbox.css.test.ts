import { describe, expect, expectTypeOf, it } from 'vitest';
import * as checkboxCss from './Checkbox.css';
import { CHECKBOX_DEFAULTS, checkboxRecipe, checkboxVars } from './Checkbox.css';
import type { CheckboxRootProps } from './Checkbox';

/**
 * Static recipe-contract test for `Checkbox`. The real-build proof (variables, hit area,
 * state attributes, logical properties, forced colors, reduced motion, contrast theme) lives in
 * `scripts/verify-css-forms.test.ts`, whose test titled "Checkbox: the built checkbox.css and
 * index.css pass every toggle rule" runs on the compiled stylesheet.
 */
const VARIANTS = ['solid', 'outline'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

describe('Checkbox component-token contract (Checkbox.css.ts)', () => {
  it('emits exactly the nine approved --panux-checkbox-* vars, hash-free', () => {
    expect(Object.keys(checkboxVars).sort()).toEqual(
      [
        'accent',
        'bg',
        'borderColor',
        'fontSize',
        'gap',
        'mark',
        'markSize',
        'radius',
        'size',
      ].sort(),
    );
    expect(checkboxVars.bg).toBe('var(--panux-checkbox-bg)');
    expect(checkboxVars.markSize).toBe('var(--panux-checkbox-mark-size)');
    for (const value of Object.values(checkboxVars)) {
      expect(value).toMatch(/^var\(--panux-checkbox-[a-z]+(-[a-z]+)*\)$/);
    }
  });

  it('exports the defaults, the recipe, the vars and the part classes', () => {
    expect(Object.keys(checkboxCss).sort()).toEqual(
      [
        'CHECKBOX_DEFAULTS',
        'checkboxControl',
        'checkboxGroup',
        'checkboxIndicator',
        'checkboxInput',
        'checkboxLabel',
        'checkboxRecipe',
        'checkboxVars',
      ].sort(),
    );
  });

  it('CHECKBOX_DEFAULTS is the single source of the default axis values (solid, md, sm, accent)', () => {
    expect(CHECKBOX_DEFAULTS).toEqual({
      variant: 'solid',
      size: 'md',
      radius: 'sm',
      colorScheme: 'accent',
    });
  });
});

describe('Checkbox recipe variant keys (Checkbox.css.ts)', () => {
  it('axes are exactly variant, size, radius, colorScheme, in that order (the cascade order)', () => {
    expect(Object.keys(checkboxRecipe.classNames.variants)).toEqual([
      'variant',
      'size',
      'radius',
      'colorScheme',
    ]);
  });

  it('each axis has exactly its approved steps', () => {
    const v = checkboxRecipe.classNames.variants;
    expect(Object.keys(v.variant).sort()).toEqual([...VARIANTS].sort());
    expect(Object.keys(v.size).sort()).toEqual([...SIZES].sort());
    expect(Object.keys(v.radius).sort()).toEqual([...RADII].sort());
    expect(Object.keys(v.colorScheme).sort()).toEqual([...SCHEMES].sort());
  });

  it('the hand-declared prop unions equal the recipe keys', () => {
    expectTypeOf<NonNullable<CheckboxRootProps['variant']>>().toEqualTypeOf<
      keyof typeof checkboxRecipe.classNames.variants.variant
    >();
    expectTypeOf<NonNullable<CheckboxRootProps['size']>>().toEqualTypeOf<
      keyof typeof checkboxRecipe.classNames.variants.size
    >();
    expectTypeOf<NonNullable<CheckboxRootProps['radius']>>().toEqualTypeOf<
      keyof typeof checkboxRecipe.classNames.variants.radius
    >();
    expectTypeOf<NonNullable<CheckboxRootProps['colorScheme']>>().toEqualTypeOf<
      keyof typeof checkboxRecipe.classNames.variants.colorScheme
    >();
  });
});

describe('Checkbox recipe defaultVariants (behavioral)', () => {
  it('a no-args call equals solid / md / sm / accent', () => {
    expect(checkboxRecipe()).toBe(
      checkboxRecipe({ variant: 'solid', size: 'md', radius: 'sm', colorScheme: 'accent' }),
    );
    expect(checkboxRecipe()).toBe(checkboxRecipe(CHECKBOX_DEFAULTS));
  });

  it('each default differs from every other step of its axis', () => {
    for (const variant of VARIANTS.filter((x) => x !== 'solid'))
      expect(checkboxRecipe()).not.toBe(checkboxRecipe({ variant }));
    for (const size of SIZES.filter((x) => x !== 'md'))
      expect(checkboxRecipe()).not.toBe(checkboxRecipe({ size }));
    for (const radius of RADII.filter((x) => x !== 'sm'))
      expect(checkboxRecipe()).not.toBe(checkboxRecipe({ radius }));
    for (const colorScheme of SCHEMES.filter((x) => x !== 'accent'))
      expect(checkboxRecipe()).not.toBe(checkboxRecipe({ colorScheme }));
  });
});
