import { describe, expect, it } from 'vitest';
import * as fieldsetCss from './Fieldset.css';
import { fieldsetRecipe, fieldsetVars } from './Fieldset.css';

/**
 * Static recipe-contract test for `Fieldset`, same shape as `Field.css.test.ts`. The real-build
 * proof (compiled declarations, the disabled rule, logical properties, forced colors, the error
 * glyph) lives in `../../scripts/verify-css-scoping.test.ts`: the tests whose titles begin
 * "Fieldset's built CSS" (S-G1 to S-G6) and the test titled 'fieldset.js carries no "use
 * client" directive ... (S-G7)'.
 */
describe('Fieldset component-token contract (Fieldset.css.ts)', () => {
  it('emits exactly the five approved --panux-fieldset-* vars, hash-free', () => {
    expect(Object.keys(fieldsetVars).sort()).toEqual(
      ['errorColor', 'gap', 'legendColor', 'legendFontSize', 'padding'].sort(),
    );
    expect(fieldsetVars.gap).toBe('var(--panux-fieldset-gap)');
    expect(fieldsetVars.padding).toBe('var(--panux-fieldset-padding)');
    expect(fieldsetVars.legendColor).toBe('var(--panux-fieldset-legend-color)');
    expect(fieldsetVars.legendFontSize).toBe('var(--panux-fieldset-legend-font-size)');
    expect(fieldsetVars.errorColor).toBe('var(--panux-fieldset-error-color)');
  });

  it('every var name matches --panux-fieldset-<kebab-token>, never --panux-field-', () => {
    for (const value of Object.values(fieldsetVars)) {
      expect(value).toMatch(/^var\(--panux-fieldset-[a-z]+(-[a-z]+)*\)$/);
      expect(value).not.toMatch(/--panux-field-/);
    }
  });

  it('exports exactly the recipe, the vars and the part classes', () => {
    expect(Object.keys(fieldsetCss).sort()).toEqual(
      [
        'fieldsetDescription',
        'fieldsetError',
        'fieldsetLegend',
        'fieldsetRecipe',
        'fieldsetVars',
      ].sort(),
    );
  });
});

describe('Fieldset recipe (Fieldset.css.ts)', () => {
  it('has no variant axes and no defaultVariants: a group of fields has no size, variant, scheme or radius', () => {
    expect(Object.keys(fieldsetRecipe.classNames.variants)).toEqual([]);
    expect(fieldsetRecipe.variants()).toEqual([]);
  });

  it('is one stable class string that carries the base class', () => {
    expect(fieldsetRecipe()).toBe(fieldsetRecipe());
    expect(fieldsetRecipe().split(' ')).toContain(fieldsetRecipe.classNames.base);
  });

  it('gives each part its own class, none shared with the root', () => {
    const all = [
      fieldsetRecipe(),
      fieldsetCss.fieldsetLegend,
      fieldsetCss.fieldsetDescription,
      fieldsetCss.fieldsetError,
    ];
    expect(new Set(all).size).toBe(4);
  });
});
