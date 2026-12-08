import { describe, expect, expectTypeOf, it } from 'vitest';
import * as switchCss from './Switch.css';
import { SWITCH_DEFAULTS, switchRecipe, switchVars } from './Switch.css';
import type { SwitchRootProps } from './Switch';

/**
 * Static recipe-contract test for `Switch`. The real-build proof (variables, hit area,
 * state attributes, logical properties, forced colors, reduced motion, contrast theme) lives in
 * `scripts/verify-css-forms.test.ts`, whose rows for the real Switch recipe run on the compiled stylesheet.
 */
const SIZES = ['sm', 'md', 'lg'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

describe('Switch component-token contract (Switch.css.ts)', () => {
  it('emits exactly the nine approved --panux-switch-* vars, hash-free', () => {
    expect(Object.keys(switchVars).sort()).toEqual(
      ['accent', 'bg', 'borderColor', 'fontSize', 'gap', 'radius', 'size', 'thumb', 'width'].sort(),
    );
    expect(switchVars.thumb).toBe('var(--panux-switch-thumb)');
    for (const value of Object.values(switchVars)) {
      expect(value).toMatch(/^var\(--panux-switch-[a-z]+(-[a-z]+)*\)$/);
    }
  });

  it('exports the defaults, the recipe, the vars and the part classes', () => {
    expect(Object.keys(switchCss).sort()).toEqual(
      [
        'SWITCH_DEFAULTS',
        'switchControl',
        'switchInput',
        'switchLabel',
        'switchRecipe',
        'switchThumb',
        'switchVars',
      ].sort(),
    );
  });

  it('SWITCH_DEFAULTS is the single source of the default axis values (md, md, accent: a rounded rectangle, not a pill)', () => {
    expect(SWITCH_DEFAULTS).toEqual({ size: 'md', radius: 'md', colorScheme: 'accent' });
  });
});

describe('Switch recipe variant keys (Switch.css.ts)', () => {
  it('axes are exactly size, radius, colorScheme, in that order (the cascade order), with no variant', () => {
    expect(Object.keys(switchRecipe.classNames.variants)).toEqual([
      'size',
      'radius',
      'colorScheme',
    ]);
  });

  it('each axis has exactly its approved steps', () => {
    const v = switchRecipe.classNames.variants;
    expect(Object.keys(v.size).sort()).toEqual([...SIZES].sort());
    expect(Object.keys(v.radius).sort()).toEqual([...RADII].sort());
    expect(Object.keys(v.colorScheme).sort()).toEqual([...SCHEMES].sort());
  });

  it('the hand-declared prop unions equal the recipe keys', () => {
    expectTypeOf<NonNullable<SwitchRootProps['size']>>().toEqualTypeOf<
      keyof typeof switchRecipe.classNames.variants.size
    >();
    expectTypeOf<NonNullable<SwitchRootProps['radius']>>().toEqualTypeOf<
      keyof typeof switchRecipe.classNames.variants.radius
    >();
    expectTypeOf<NonNullable<SwitchRootProps['colorScheme']>>().toEqualTypeOf<
      keyof typeof switchRecipe.classNames.variants.colorScheme
    >();
  });
});

describe('Switch recipe defaultVariants (behavioral)', () => {
  it('a no-args call equals md / md / accent', () => {
    expect(switchRecipe()).toBe(switchRecipe({ size: 'md', radius: 'md', colorScheme: 'accent' }));
    expect(switchRecipe()).toBe(switchRecipe(SWITCH_DEFAULTS));
  });

  it('each default differs from every other step of its axis', () => {
    for (const size of SIZES.filter((x) => x !== 'md'))
      expect(switchRecipe()).not.toBe(switchRecipe({ size }));
    for (const radius of RADII.filter((x) => x !== 'md'))
      expect(switchRecipe()).not.toBe(switchRecipe({ radius }));
    for (const colorScheme of SCHEMES.filter((x) => x !== 'accent'))
      expect(switchRecipe()).not.toBe(switchRecipe({ colorScheme }));
  });
});
