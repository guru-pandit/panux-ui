import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, expectTypeOf, it } from 'vitest';
import * as sliderCss from './Slider.css';
import { SLIDER_DEFAULTS, sliderRecipe, sliderVars } from './Slider.css';
import type { SliderRootProps } from './Slider';

/**
 * Static recipe-contract test for `Slider`. The real-build proof (compiled declarations, the hit
 * area, the forced-colors block, the logical properties) lives in
 * `../../scripts/verify-css-forms.test.ts` (the F3 rules, run on the built slider.css).
 */
const SIZES = ['sm', 'md', 'lg'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

const source = readFileSync(resolve(__dirname, 'Slider.css.ts'), 'utf8');

describe('Slider component-token contract (Slider.css.ts)', () => {
  it('emits exactly the ten approved --panux-slider-* vars, hash-free', () => {
    expect(Object.keys(sliderVars).sort()).toEqual(
      [
        'accent',
        'length',
        'radius',
        'rangeBg',
        'thumbBg',
        'thumbBorderColor',
        'thumbSize',
        'trackBg',
        'trackBorderColor',
        'trackSize',
      ].sort(),
    );
    for (const value of Object.values(sliderVars)) {
      expect(value).toMatch(/^var\(--panux-slider-[a-z]+(-[a-z]+)*\)$/);
    }
    expect(sliderVars.thumbBorderColor).toBe('var(--panux-slider-thumb-border-color)');
  });

  it('exports exactly the defaults, the recipe, the vars and the part classes', () => {
    expect(Object.keys(sliderCss).sort()).toEqual([
      'SLIDER_DEFAULTS',
      'sliderRange',
      'sliderRecipe',
      'sliderThumb',
      'sliderTrack',
      'sliderVars',
    ]);
  });

  it('SLIDER_DEFAULTS is the single source of the default axis values (md, md, accent)', () => {
    expect(SLIDER_DEFAULTS).toEqual({ size: 'md', radius: 'md', colorScheme: 'accent' });
  });
});

describe('Slider recipe variant keys', () => {
  it('axes are exactly size, radius, colorScheme, in that order (the cascade order), with no variant', () => {
    expect(Object.keys(sliderRecipe.classNames.variants)).toEqual(['size', 'radius', 'colorScheme']);
  });

  it('each axis has exactly its approved steps', () => {
    const v = sliderRecipe.classNames.variants;
    expect(Object.keys(v.size).sort()).toEqual([...SIZES].sort());
    expect(Object.keys(v.radius).sort()).toEqual([...RADII].sort());
    expect(Object.keys(v.colorScheme).sort()).toEqual([...SCHEMES].sort());
  });

  it('the hand-declared prop unions equal the recipe keys, and there is no variant prop', () => {
    expectTypeOf<NonNullable<SliderRootProps['size']>>().toEqualTypeOf<
      keyof typeof sliderRecipe.classNames.variants.size
    >();
    expectTypeOf<NonNullable<SliderRootProps['radius']>>().toEqualTypeOf<
      keyof typeof sliderRecipe.classNames.variants.radius
    >();
    expectTypeOf<NonNullable<SliderRootProps['colorScheme']>>().toEqualTypeOf<
      keyof typeof sliderRecipe.classNames.variants.colorScheme
    >();
    expectTypeOf<SliderRootProps>().not.toHaveProperty('variant');
  });
});

describe('Slider recipe defaultVariants (behavioral)', () => {
  it('a no-args call equals md / md / accent', () => {
    expect(sliderRecipe()).toBe(sliderRecipe({ size: 'md', radius: 'md', colorScheme: 'accent' }));
    expect(sliderRecipe()).toBe(sliderRecipe(SLIDER_DEFAULTS));
  });

  it('each default differs from every other step of its axis', () => {
    for (const size of SIZES.filter((x) => x !== 'md')) expect(sliderRecipe()).not.toBe(sliderRecipe({ size }));
    for (const radius of RADII.filter((x) => x !== 'md')) expect(sliderRecipe()).not.toBe(sliderRecipe({ radius }));
    for (const colorScheme of SCHEMES.filter((x) => x !== 'accent'))
      expect(sliderRecipe()).not.toBe(sliderRecipe({ colorScheme }));
  });

  it('every size x radius x colorScheme combination is a distinct class string (75)', () => {
    const all = SIZES.flatMap((size) =>
      RADII.flatMap((radius) => SCHEMES.map((colorScheme) => sliderRecipe({ size, radius, colorScheme }))),
    );
    expect(new Set(all).size).toBe(75);
  });
});

describe('Slider recipe source rules (the exact written selectors)', () => {
  it('writes no hex colour and no physical property', () => {
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(source).not.toMatch(/\b(margin|padding|border)(Left|Right|Top|Bottom)\b/);
    expect(source).not.toMatch(/\b(left|right|top|bottom|width|height):/);
  });

  it('centres a thumb on its fraction so it sits flush with the track ends', () => {
    expect(source).toContain('`calc(${fraction} * (100% - ${thumb}) + ${thumb} / 2)`');
    expect(source).toContain('insetInlineStart: centre(position)');
    expect(source).toContain('insetBlockEnd: centre(position)');
    expect(source).toContain('marginInlineStart: `calc(${thumb} / -2)`');
  });

  it('starts and ends the Range at the thumb centres', () => {
    expect(source).toContain('insetInlineStart: centre(positionStart)');
    expect(source).toContain('insetInlineEnd: centreFromEnd(positionEnd)');
  });

  it('never transitions a position property, and every transition reads a duration token', () => {
    const transitions = [...source.matchAll(/transition(?:Property|Duration)?:\s*([^\n]+)/g)].map((m) => m[1] ?? '');
    expect(transitions.length).toBeGreaterThan(0);
    for (const value of transitions) {
      expect(value).not.toMatch(/\b(inset|margin|left|right|top|bottom|transform|translate|width|height|size|all)\b/i);
    }
    expect(source).toContain('transitionDuration: staticVars.duration.fast');
  });

  it('keeps the page scroll on the cross axis: pan-y on a horizontal Track, pan-x on a vertical one', () => {
    expect(source).toMatch(/touchAction: 'pan-y'/);
    expect(source).toMatch(/touchAction: 'pan-x'/);
    expect(source).toMatch(/"&\[data-orientation='vertical'\]": \{[^}]*touchAction: 'pan-x'/);
  });

  it('floors the press area at the target token on the block axis, and the inline axis when vertical', () => {
    expect(source).toContain('minBlockSize: target');
    expect(source).toContain('minInlineSize: target');
  });

  it('draws forced colors: the Range Highlight, the Thumb ButtonFace and ButtonText, the Track FieldText, disabled GrayText', () => {
    expect(source).toMatch(/forced-colors: active[\s\S]*Highlight[\s\S]*ButtonFace[\s\S]*ButtonText[\s\S]*FieldText[\s\S]*GrayText/);
  });

  it('shows the focus ring through :focus-within on the Thumb', () => {
    expect(source).toContain("'&:focus-within'");
  });

  it('seeds defaults only in the recipe, never as a prop default', () => {
    const component = readFileSync(resolve(__dirname, 'Slider.tsx'), 'utf8');
    expect(component).not.toMatch(/(size|radius|colorScheme)\s*=\s*'/);
  });

  it('marks the vertical orientation through the data attribute, not a class', () => {
    expect(source.match(/\[data-orientation='vertical'\]/g)?.length).toBeGreaterThanOrEqual(5);
  });
});
