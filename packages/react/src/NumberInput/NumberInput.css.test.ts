import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, expectTypeOf, it } from 'vitest';
import * as numberInputCss from './NumberInput.css';
import { NUMBER_INPUT_DEFAULTS, numberInputRecipe, numberInputVars } from './NumberInput.css';
import type { NumberInputInputProps } from './NumberInput';

/**
 * Static recipe-contract test for `NumberInput`, same shape as `Input.css.test.ts`. The
 * real-build proof (compiled declarations, the hit area, the coarse reservation, the forced-colours
 * block) lives in `../../scripts/verify-css-forms.test.ts` (the F3 rules, run on the built
 * number-input.css).
 */
const VARIANTS = ['outline', 'subtle'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

const source = readFileSync(resolve(__dirname, 'NumberInput.css.ts'), 'utf8');

describe('NumberInput component-token contract (NumberInput.css.ts)', () => {
  it('emits exactly the eleven approved --panux-number-input-* vars, hash-free', () => {
    expect(Object.keys(numberInputVars).sort()).toEqual(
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
        'stepperColor',
        'stepperSize',
      ].sort(),
    );
    expect(numberInputVars.stepperSize).toBe('var(--panux-number-input-stepper-size)');
    expect(numberInputVars.stepperColor).toBe('var(--panux-number-input-stepper-color)');
    for (const value of Object.values(numberInputVars)) {
      expect(value).toMatch(/^var\(--panux-number-input-[a-z]+(-[a-z]+)*\)$/);
    }
  });

  it('exports exactly the defaults, the recipe, the vars and the part classes', () => {
    expect(Object.keys(numberInputCss).sort()).toEqual([
      'NUMBER_INPUT_DEFAULTS',
      'numberInputDecrement',
      'numberInputGlyph',
      'numberInputIncrement',
      'numberInputRecipe',
      'numberInputRoot',
      'numberInputStepper',
      'numberInputVars',
    ]);
  });

  it('NUMBER_INPUT_DEFAULTS is the single source of the default axis values', () => {
    expect(NUMBER_INPUT_DEFAULTS).toEqual({
      variant: 'outline',
      size: 'md',
      radius: 'md',
      colorScheme: 'accent',
    });
  });
});

describe('NumberInput recipe variant keys', () => {
  it('axes are exactly variant, size, radius, colorScheme, in that order (the cascade order)', () => {
    expect(Object.keys(numberInputRecipe.classNames.variants)).toEqual([
      'variant',
      'size',
      'radius',
      'colorScheme',
    ]);
  });

  it('each axis has exactly its approved steps', () => {
    const v = numberInputRecipe.classNames.variants;
    expect(Object.keys(v.variant).sort()).toEqual([...VARIANTS].sort());
    expect(Object.keys(v.size).sort()).toEqual([...SIZES].sort());
    expect(Object.keys(v.radius).sort()).toEqual([...RADII].sort());
    expect(Object.keys(v.colorScheme).sort()).toEqual([...SCHEMES].sort());
  });

  it('the scheme tint is a compound variant of subtle x each scheme (an extra class on subtle only)', () => {
    for (const colorScheme of SCHEMES) {
      const outline = numberInputRecipe({ variant: 'outline', colorScheme }).split(' ');
      const subtle = numberInputRecipe({ variant: 'subtle', colorScheme }).split(' ');
      expect(subtle.length, colorScheme).toBe(outline.length + 1);
    }
  });

  it('the hand-declared prop unions equal the recipe keys', () => {
    expectTypeOf<NonNullable<NumberInputInputProps['variant']>>().toEqualTypeOf<
      keyof typeof numberInputRecipe.classNames.variants.variant
    >();
    expectTypeOf<NonNullable<NumberInputInputProps['size']>>().toEqualTypeOf<
      keyof typeof numberInputRecipe.classNames.variants.size
    >();
    expectTypeOf<NonNullable<NumberInputInputProps['radius']>>().toEqualTypeOf<
      keyof typeof numberInputRecipe.classNames.variants.radius
    >();
    expectTypeOf<NonNullable<NumberInputInputProps['colorScheme']>>().toEqualTypeOf<
      keyof typeof numberInputRecipe.classNames.variants.colorScheme
    >();
  });
});

describe('NumberInput recipe defaultVariants (behavioral)', () => {
  it('a no-args call equals outline / md / md / accent', () => {
    expect(numberInputRecipe()).toBe(
      numberInputRecipe({ variant: 'outline', size: 'md', radius: 'md', colorScheme: 'accent' }),
    );
  });

  it('each default differs from every other step of its axis', () => {
    for (const variant of VARIANTS.filter((x) => x !== 'outline'))
      expect(numberInputRecipe()).not.toBe(numberInputRecipe({ variant }));
    for (const size of SIZES.filter((x) => x !== 'md'))
      expect(numberInputRecipe()).not.toBe(numberInputRecipe({ size }));
    for (const radius of RADII.filter((x) => x !== 'md'))
      expect(numberInputRecipe()).not.toBe(numberInputRecipe({ radius }));
    for (const colorScheme of SCHEMES.filter((x) => x !== 'accent'))
      expect(numberInputRecipe()).not.toBe(numberInputRecipe({ colorScheme }));
  });

  it('every variant x size x radius x colorScheme combination is a distinct class string (150)', () => {
    const all = VARIANTS.flatMap((variant) =>
      SIZES.flatMap((size) =>
        RADII.flatMap((radius) =>
          SCHEMES.map((colorScheme) => numberInputRecipe({ variant, size, radius, colorScheme })),
        ),
      ),
    );
    expect(new Set(all).size).toBe(150);
  });
});

describe('NumberInput recipe source rules (the exact written selectors)', () => {
  it('reuses the shared control box and writes no hex colour and no physical property', () => {
    expect(source).toContain('...controlStyle(numberInputVars)');
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(source).not.toMatch(/\b(margin|padding|border)(Left|Right|Top|Bottom)\b/);
    expect(source).not.toMatch(/\b(left|right|top|bottom):/);
  });

  it('floors the stepper hit area at the target token on both axes', () => {
    expect(source).toContain('minInlineSize: staticVars.target.min');
    expect(source).toContain('minBlockSize: staticVars.target.min');
  });

  it('reserves the stepper room on the inline-end of the input, again under a coarse pointer and when invalid', () => {
    expect(source).toContain('paddingInlineEnd: `calc(${numberInputVars.stepperSize} * 2)`');
    expect(source).toMatch(/'\(pointer: coarse\)': \{\s*paddingInlineEnd/);
    expect(source).toMatch(/'&\[data-invalid\]': \{\s*paddingInlineEnd/);
  });

  it('draws the steppers in ButtonText under forced colours with no fill (a ButtonFace corner clipped the rounded border), the disabled one in GrayText', () => {
    expect(source).toMatch(
      /forced-colors: active[\s\S]*ButtonText[\s\S]*backgroundColor: 'transparent'[\s\S]*GrayText/,
    );
    expect(source).not.toContain('ButtonFace\'');
  });

  it('makes the input a block so the Root is exactly as tall as the input (no inline-block descender gap under it)', () => {
    // The steppers fill the Root's height: an inline-block input left a gap below it, so the steppers and their
    // dividers overshot the input's bottom border and the glyphs sat low (CP-S, measured in a real browser).
    const input = source.slice(source.indexOf('const input = style(['), source.indexOf('/**', source.indexOf('const input = style([')));
    expect(input).toMatch(/display: 'block'/);
  });

  it('stops a stretching parent (a grid row, a row flex) from making the Root taller than the input: block-size fit-content', () => {
    expect(source).toContain("blockSize: 'fit-content'");
  });

  it('keeps the steppers inside the input border box: inset-block is the hairline edge, never negative', () => {
    expect(source).toContain('insetBlock: hairline');
  });

  it('centres the glyph in the stepper: the start divider hairline is matched by a hairline of end padding (ISSUE-F3-4: half a hairline off centre)', () => {
    expect(source).toContain('borderInlineStart: `${hairline} solid ${colorVars.border.default}`');
    expect(source).toMatch(/paddingInlineEnd: hairline,\n/);
  });

  it('places the steppers with logical offsets, the increment on the end edge', () => {
    expect(source).toContain('insetInlineEnd');
    expect(source).toContain('insetBlock');
  });
});
