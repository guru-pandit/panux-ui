import { describe, expect, expectTypeOf, it } from 'vitest';
import { buttonRecipe } from '../Button/Button.css';
import type { ButtonProps } from '../Button/Button';
import * as iconButtonCss from './IconButton.css';
import { iconButtonRecipe } from './IconButton.css';
import type { IconButtonProps } from './IconButton';

/**
 * Static recipe-contract test for `IconButton`. The real-build proof (the
 * compiled square, the doubled-class cascade, logical properties, the debug id,
 * the absence of status text) lives in `../../scripts/verify-css-scoping.test.ts`:
 * the tests whose titles begin "IconButton's" (I-G1 to I-G6) and the test titled
 * 'icon-button.js carries no "use client" directive ... (I-G7)'.
 */
describe('IconButton recipe contract (IconButton.css.ts)', () => {
  it('exports exactly the recipe and declares no component-tier variables', () => {
    expect(Object.keys(iconButtonCss)).toEqual(['iconButtonRecipe']);
  });

  it('has no variant axes of its own: size, variant, colorScheme and radius are Button axes', () => {
    expect(Object.keys(iconButtonRecipe.classNames.variants)).toEqual([]);
    expect(iconButtonRecipe.variants()).toEqual([]);
  });

  it('is a single stable class carrying the recipe debug id', () => {
    const classes = iconButtonRecipe().split(' ');
    expect(classes).toHaveLength(1);
    expect(classes[0]).toMatch(/^panux-icon-button-[a-z0-9]+$/);
    expect(iconButtonRecipe()).toBe(iconButtonRecipe.classNames.base);
  });

  it('shares no class with Button: it composes Button, it does not copy its rules', () => {
    const own = new Set(iconButtonRecipe().split(' '));
    for (const c of buttonRecipe().split(' ')) expect(own.has(c)).toBe(false);
  });
});

describe('IconButtonProps (types)', () => {
  it('is ButtonProps without aria-label, plus a required string label', () => {
    expectTypeOf<IconButtonProps['label']>().toEqualTypeOf<string>();
    expectTypeOf<IconButtonProps['variant']>().toEqualTypeOf<ButtonProps['variant']>();
    expectTypeOf<IconButtonProps['size']>().toEqualTypeOf<ButtonProps['size']>();
    expectTypeOf<IconButtonProps['colorScheme']>().toEqualTypeOf<ButtonProps['colorScheme']>();
    expectTypeOf<IconButtonProps['radius']>().toEqualTypeOf<ButtonProps['radius']>();
    expectTypeOf<IconButtonProps['state']>().toEqualTypeOf<ButtonProps['state']>();
    expectTypeOf<IconButtonProps['onAction']>().toEqualTypeOf<ButtonProps['onAction']>();
    expectTypeOf<IconButtonProps['aria-labelledby']>().toEqualTypeOf<
      ButtonProps['aria-labelledby']
    >();
    expectTypeOf<IconButtonProps>().not.toHaveProperty('aria-label');
    expectTypeOf<IconButtonProps>().not.toHaveProperty('as');
  });
});
