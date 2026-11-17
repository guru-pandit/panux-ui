import { describe, expect, expectTypeOf, it } from 'vitest';
import { buttonRecipe } from '../Button/Button.css';
import { iconButtonRecipe } from '../IconButton/IconButton.css';
import type { IconButtonProps } from '../IconButton/IconButton';
import * as closeButtonCss from './CloseButton.css';
import { closeButtonRecipe } from './CloseButton.css';
import type { CloseButtonProps } from './CloseButton';

/**
 * Static recipe-contract test for `CloseButton`. The real-build proof (the
 * glyph rule, logical properties, the debug id, no own variables) lives in
 * `../../scripts/verify-css-scoping.test.ts`: the tests whose titles begin
 * "CloseButton's" (C-G1 to C-G4) and the test titled 'close-button.js carries no
 * "use client" directive ... (C-G5)'.
 */
describe('CloseButton recipe contract (CloseButton.css.ts)', () => {
  it('exports exactly the recipe and declares no component-tier variables', () => {
    expect(Object.keys(closeButtonCss)).toEqual(['closeButtonRecipe']);
  });

  it('has no variant axes: ghost and neutral are prop defaults in the .tsx, not recipe defaults', () => {
    expect(Object.keys(closeButtonRecipe.classNames.variants)).toEqual([]);
    expect(closeButtonRecipe.variants()).toEqual([]);
  });

  it('is a single stable class carrying the recipe debug id', () => {
    const classes = closeButtonRecipe().split(' ');
    expect(classes).toHaveLength(1);
    expect(classes[0]).toMatch(/^panux-close-button-[a-z0-9]+$/);
    expect(closeButtonRecipe()).toBe(closeButtonRecipe.classNames.base);
  });

  it('shares no class with Button or IconButton: it composes them, it does not copy their rules', () => {
    const own = new Set(closeButtonRecipe().split(' '));
    for (const c of [...buttonRecipe().split(' '), ...iconButtonRecipe().split(' ')])
      expect(own.has(c)).toBe(false);
  });
});

describe('CloseButtonProps (types)', () => {
  it('is IconButtonProps with optional children: label stays a required string', () => {
    expectTypeOf<CloseButtonProps['label']>().toEqualTypeOf<string>();
    expectTypeOf<CloseButtonProps['variant']>().toEqualTypeOf<IconButtonProps['variant']>();
    expectTypeOf<CloseButtonProps['colorScheme']>().toEqualTypeOf<IconButtonProps['colorScheme']>();
    expectTypeOf<CloseButtonProps['state']>().toEqualTypeOf<IconButtonProps['state']>();
    expectTypeOf<CloseButtonProps['onAction']>().toEqualTypeOf<IconButtonProps['onAction']>();
    expectTypeOf<CloseButtonProps>().not.toHaveProperty('aria-label');
    expectTypeOf<CloseButtonProps>().not.toHaveProperty('as');
    expectTypeOf<{ label: string }>().toMatchTypeOf<CloseButtonProps>();
  });
});
