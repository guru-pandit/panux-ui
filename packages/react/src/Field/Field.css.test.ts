import { describe, expect, expectTypeOf, it } from 'vitest';
import * as fieldCss from './Field.css';
import { FIELD_DEFAULTS, fieldRecipe, fieldVars } from './Field.css';
import type { FieldRootProps } from './Field';

/**
 * Static recipe-contract test for `Field`, same shape as `Input.css.test.ts`. The
 * real-build proof (compiled declarations, the `:has` resting rule, logical
 * properties, container query, forced colors, reduced motion) lives in
 * `../../scripts/verify-css-scoping.test.ts`: the tests whose titles begin
 * "Field's built CSS" (F-G1 to F-G10) and the test titled 'field.js carries no
 * "use client" directive ... (F-G11)'.
 */
const PLACEMENTS = ['stacked', 'floating', 'inline', 'inside'] as const;

describe('Field component-token contract (Field.css.ts)', () => {
  it('emits exactly the six approved --panux-field-* vars, hash-free', () => {
    expect(Object.keys(fieldVars).sort()).toEqual(
      ['descriptionColor', 'errorColor', 'gap', 'labelBg', 'labelColor', 'labelInlineSize'].sort(),
    );
    expect(fieldVars.gap).toBe('var(--panux-field-gap)');
    expect(fieldVars.labelInlineSize).toBe('var(--panux-field-label-inline-size)');
    expect(fieldVars.labelBg).toBe('var(--panux-field-label-bg)');
  });

  it('every var name matches --panux-field-<kebab-token>, never --panux-fieldset', () => {
    for (const value of Object.values(fieldVars)) {
      expect(value).toMatch(/^var\(--panux-field-[a-z]+(-[a-z]+)*\)$/);
      expect(value).not.toContain('--panux-fieldset');
    }
  });

  it('exports exactly the defaults, the recipe, the vars and the part classes', () => {
    expect(Object.keys(fieldCss).sort()).toEqual(
      [
        'FIELD_DEFAULTS',
        'fieldDescription',
        'fieldError',
        'fieldLabel',
        'fieldLabelIndicator',
        'fieldLabelText',
        'fieldRecipe',
        'fieldVars',
      ].sort(),
    );
  });

  it('FIELD_DEFAULTS is the single source of the default placement', () => {
    expect(FIELD_DEFAULTS).toEqual({ labelPlacement: 'stacked' });
  });
});

describe('Field recipe variant keys (Field.css.ts)', () => {
  it('the only axis is labelPlacement (there is no orientation axis)', () => {
    expect(Object.keys(fieldRecipe.classNames.variants)).toEqual(['labelPlacement']);
  });

  it('labelPlacement has exactly the four approved steps', () => {
    expect(Object.keys(fieldRecipe.classNames.variants.labelPlacement).sort()).toEqual(
      [...PLACEMENTS].sort(),
    );
  });

  it('the hand-declared prop union equals the recipe keys', () => {
    expectTypeOf<NonNullable<FieldRootProps['labelPlacement']>>().toEqualTypeOf<
      keyof typeof fieldRecipe.classNames.variants.labelPlacement
    >();
  });
});

describe('Field recipe defaultVariants (behavioral)', () => {
  it('a no-args call equals stacked', () => {
    expect(fieldRecipe()).toBe(fieldRecipe({ labelPlacement: 'stacked' }));
    // Literal expectations, not the defaults object compared with itself: the no-args class string
    // carries the stacked step class and none of the three other placements' classes.
    const classes = fieldRecipe().split(' ');
    expect(classes).toContain(fieldRecipe.classNames.base);
    expect(classes).toContain(fieldRecipe.classNames.variants.labelPlacement.stacked);
    for (const other of ['floating', 'inline', 'inside'] as const)
      expect(classes).not.toContain(fieldRecipe.classNames.variants.labelPlacement[other]);
  });

  it('each placement is a distinct class string, and the default differs from the other three', () => {
    const all = PLACEMENTS.map((labelPlacement) => fieldRecipe({ labelPlacement }));
    expect(new Set(all).size).toBe(4);
    for (const labelPlacement of PLACEMENTS.filter((x) => x !== 'stacked'))
      expect(fieldRecipe()).not.toBe(fieldRecipe({ labelPlacement }));
  });

  it('every class string carries the root class and its placement step class', () => {
    for (const labelPlacement of PLACEMENTS) {
      const classes = fieldRecipe({ labelPlacement }).split(' ');
      expect(classes).toContain(fieldRecipe.classNames.base);
      expect(classes).toContain(fieldRecipe.classNames.variants.labelPlacement[labelPlacement]);
    }
  });
});
