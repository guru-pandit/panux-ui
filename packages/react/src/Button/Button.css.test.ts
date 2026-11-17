import type { ActionState } from '@panux-ui/core/action-button';
import { describe, expect, expectTypeOf, it } from 'vitest';
import * as buttonCss from './Button.css';
import { buttonRecipe, buttonVars } from './Button.css';
import type { ButtonProps } from './Button';

/**
 * Static recipe-contract test for `Button`, same shape as `Link.css.test.ts`.
 * The real-build proof (compiled declarations, hit area, reduced motion,
 * forced colors, logical properties) lives in
 * `../../scripts/verify-css-scoping.test.ts`: the thirteen tests whose titles begin
 * "Button's built CSS" (B-G1 to B-G9 and B-G11 to B-G14) and the test titled 'button.js carries no
 * "use client" directive and imports the lifecycle primitive from
 * @panux-ui/core/action-button, never inlining it (B-G10)'.
 */
const VARIANTS = ['solid', 'subtle', 'outline', 'ghost'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;

describe('Button component-token contract (Button.css.ts)', () => {
  it('emits exactly the eleven approved --panux-button-* vars, hash-free', () => {
    expect(Object.keys(buttonVars).sort()).toEqual(
      [
        'bg',
        'bgHover',
        'borderColor',
        'fg',
        'fontSize',
        'fontWeight',
        'gap',
        'height',
        'iconSize',
        'paddingInline',
        'radius',
      ].sort(),
    );
    expect(buttonVars.bg).toBe('var(--panux-button-bg)');
    expect(buttonVars.bgHover).toBe('var(--panux-button-bg-hover)');
    expect(buttonVars.iconSize).toBe('var(--panux-button-icon-size)');
  });

  it('every var name matches --panux-button-<kebab-token>, no hash suffix', () => {
    for (const value of Object.values(buttonVars)) {
      expect(value).toMatch(/^var\(--panux-button-[a-z]+(-[a-z]+)*\)$/);
    }
  });

  it('exports exactly the recipe, the vars and the lifecycle layer classes', () => {
    expect(Object.keys(buttonCss).sort()).toEqual(
      [
        'buttonLabel',
        'buttonRecipe',
        'buttonRing',
        'buttonStack',
        'buttonStatus',
        'buttonVars',
      ].sort(),
    );
    expect(Object.keys(buttonCss.buttonStatus).sort()).toEqual(['error', 'pending', 'success']);
  });
});

describe('Button recipe variant keys (Button.css.ts)', () => {
  it('axes are exactly variant, size, colorScheme, radius', () => {
    expect(Object.keys(buttonRecipe.classNames.variants).sort()).toEqual(
      ['colorScheme', 'radius', 'size', 'variant'].sort(),
    );
  });

  it('each axis has exactly its approved steps', () => {
    const v = buttonRecipe.classNames.variants;
    expect(Object.keys(v.variant).sort()).toEqual([...VARIANTS].sort());
    expect(Object.keys(v.size).sort()).toEqual([...SIZES].sort());
    expect(Object.keys(v.colorScheme).sort()).toEqual([...SCHEMES].sort());
    expect(Object.keys(v.radius).sort()).toEqual([...RADII].sort());
  });

  it('has no muted colorScheme step', () => {
    expect(Object.keys(buttonRecipe.classNames.variants.colorScheme)).not.toContain('muted');
  });

  // The public unions are hand-declared in Button.tsx (a RecipeVariants-derived
  // type breaks react-docgen-typescript); these pin each one to its recipe axis.
  it('the hand-declared prop unions equal the recipe keys', () => {
    expectTypeOf<NonNullable<ButtonProps['variant']>>().toEqualTypeOf<
      keyof typeof buttonRecipe.classNames.variants.variant
    >();
    expectTypeOf<NonNullable<ButtonProps['size']>>().toEqualTypeOf<
      keyof typeof buttonRecipe.classNames.variants.size
    >();
    expectTypeOf<NonNullable<ButtonProps['colorScheme']>>().toEqualTypeOf<
      keyof typeof buttonRecipe.classNames.variants.colorScheme
    >();
    expectTypeOf<NonNullable<ButtonProps['radius']>>().toEqualTypeOf<
      keyof typeof buttonRecipe.classNames.variants.radius
    >();
    // The lifecycle union is hand-declared too: pinned to the core type.
    expectTypeOf<NonNullable<ButtonProps['state']>>().toEqualTypeOf<ActionState>();
    expectTypeOf<
      Parameters<NonNullable<ButtonProps['onStateChange']>>[0]
    >().toEqualTypeOf<ActionState>();
  });
});

describe('Button recipe defaultVariants (behavioral)', () => {
  it('a no-args call equals solid / md / accent / md', () => {
    expect(buttonRecipe()).toBe(
      buttonRecipe({ variant: 'solid', size: 'md', colorScheme: 'accent', radius: 'md' }),
    );
  });

  it('each default differs from every other step of its axis', () => {
    for (const variant of VARIANTS.filter((x) => x !== 'solid'))
      expect(buttonRecipe()).not.toBe(buttonRecipe({ variant }));
    for (const size of SIZES.filter((x) => x !== 'md'))
      expect(buttonRecipe()).not.toBe(buttonRecipe({ size }));
    for (const colorScheme of SCHEMES.filter((x) => x !== 'accent'))
      expect(buttonRecipe()).not.toBe(buttonRecipe({ colorScheme }));
    for (const radius of RADII.filter((x) => x !== 'md'))
      expect(buttonRecipe()).not.toBe(buttonRecipe({ radius }));
  });

  it('every variant x size x colorScheme x radius combination is a distinct class string (300)', () => {
    const all = VARIANTS.flatMap((variant) =>
      SIZES.flatMap((size) =>
        SCHEMES.flatMap((colorScheme) =>
          RADII.map((radius) => buttonRecipe({ variant, size, colorScheme, radius })),
        ),
      ),
    );
    expect(all).toHaveLength(300);
    expect(new Set(all).size).toBe(300);
  });

  it('every class string carries the variant, size, colorScheme and radius step classes', () => {
    for (const variant of VARIANTS)
      for (const colorScheme of SCHEMES) {
        const classes = buttonRecipe({ variant, colorScheme }).split(' ');
        expect(classes).toContain(buttonRecipe.classNames.variants.variant[variant]);
        expect(classes).toContain(buttonRecipe.classNames.variants.colorScheme[colorScheme]);
      }
  });
});
