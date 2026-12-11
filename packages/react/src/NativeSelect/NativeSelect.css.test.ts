import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, expectTypeOf, it } from 'vitest';
import * as nativeSelectCss from './NativeSelect.css';
import { NATIVE_SELECT_DEFAULTS, nativeSelectRecipe, nativeSelectVars } from './NativeSelect.css';
import type { NativeSelectProps } from './NativeSelect';

/**
 * Static recipe-contract test for `NativeSelect`, same shape as `Input.css.test.ts`. The
 * real-build proof (compiled declarations, the chevron, the placeholder rule, the hit area, the
 * forced-colours block, the RTL mirror, the dark `color-scheme`) lives in
 * `../../scripts/verify-css-forms.test.ts` (the F3 rules, run on the built native-select.css).
 */
const VARIANTS = ['outline', 'subtle'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

const source = readFileSync(resolve(__dirname, 'NativeSelect.css.ts'), 'utf8');

describe('NativeSelect component-token contract (NativeSelect.css.ts)', () => {
  it('emits exactly the ten approved --panux-native-select-* vars, hash-free', () => {
    expect(Object.keys(nativeSelectVars).sort()).toEqual(
      [
        'accent',
        'bg',
        'borderColor',
        'fg',
        'fontSize',
        'height',
        'indicatorColor',
        'paddingInline',
        'placeholder',
        'radius',
      ].sort(),
    );
    expect(nativeSelectVars.bg).toBe('var(--panux-native-select-bg)');
    expect(nativeSelectVars.indicatorColor).toBe('var(--panux-native-select-indicator-color)');
    for (const value of Object.values(nativeSelectVars)) {
      expect(value).toMatch(/^var\(--panux-native-select-[a-z]+(-[a-z]+)*\)$/);
    }
  });

  it('exports exactly the defaults, the recipe and the vars', () => {
    expect(Object.keys(nativeSelectCss).sort()).toEqual([
      'NATIVE_SELECT_DEFAULTS',
      'nativeSelectRecipe',
      'nativeSelectVars',
    ]);
  });

  it('NATIVE_SELECT_DEFAULTS is the single source of the default axis values', () => {
    expect(NATIVE_SELECT_DEFAULTS).toEqual({
      variant: 'outline',
      size: 'md',
      radius: 'md',
      colorScheme: 'accent',
    });
  });
});

describe('NativeSelect recipe variant keys', () => {
  it('axes are exactly variant, size, radius, colorScheme, in that order (the cascade order)', () => {
    expect(Object.keys(nativeSelectRecipe.classNames.variants)).toEqual([
      'variant',
      'size',
      'radius',
      'colorScheme',
    ]);
  });

  it('each axis has exactly its approved steps', () => {
    const v = nativeSelectRecipe.classNames.variants;
    expect(Object.keys(v.variant).sort()).toEqual([...VARIANTS].sort());
    expect(Object.keys(v.size).sort()).toEqual([...SIZES].sort());
    expect(Object.keys(v.radius).sort()).toEqual([...RADII].sort());
    expect(Object.keys(v.colorScheme).sort()).toEqual([...SCHEMES].sort());
  });

  it('the scheme tint is a compound variant of subtle x each scheme (an extra class on subtle only)', () => {
    for (const colorScheme of SCHEMES) {
      const outline = nativeSelectRecipe({ variant: 'outline', colorScheme }).split(' ');
      const subtle = nativeSelectRecipe({ variant: 'subtle', colorScheme }).split(' ');
      expect(subtle.length, colorScheme).toBe(outline.length + 1);
    }
  });

  it('the hand-declared prop unions equal the recipe keys', () => {
    expectTypeOf<NonNullable<NativeSelectProps['variant']>>().toEqualTypeOf<
      keyof typeof nativeSelectRecipe.classNames.variants.variant
    >();
    expectTypeOf<NonNullable<NativeSelectProps['size']>>().toEqualTypeOf<
      keyof typeof nativeSelectRecipe.classNames.variants.size
    >();
    expectTypeOf<NonNullable<NativeSelectProps['radius']>>().toEqualTypeOf<
      keyof typeof nativeSelectRecipe.classNames.variants.radius
    >();
    expectTypeOf<NonNullable<NativeSelectProps['colorScheme']>>().toEqualTypeOf<
      keyof typeof nativeSelectRecipe.classNames.variants.colorScheme
    >();
  });
});

describe('NativeSelect recipe defaultVariants (behavioral)', () => {
  it('a no-args call equals outline / md / md / accent', () => {
    expect(nativeSelectRecipe()).toBe(
      nativeSelectRecipe({ variant: 'outline', size: 'md', radius: 'md', colorScheme: 'accent' }),
    );
  });

  it('each default differs from every other step of its axis', () => {
    for (const variant of VARIANTS.filter((x) => x !== 'outline'))
      expect(nativeSelectRecipe()).not.toBe(nativeSelectRecipe({ variant }));
    for (const size of SIZES.filter((x) => x !== 'md'))
      expect(nativeSelectRecipe()).not.toBe(nativeSelectRecipe({ size }));
    for (const radius of RADII.filter((x) => x !== 'md'))
      expect(nativeSelectRecipe()).not.toBe(nativeSelectRecipe({ radius }));
    for (const colorScheme of SCHEMES.filter((x) => x !== 'accent'))
      expect(nativeSelectRecipe()).not.toBe(nativeSelectRecipe({ colorScheme }));
  });

  it('every variant x size x radius x colorScheme combination is a distinct class string (150)', () => {
    const all = VARIANTS.flatMap((variant) =>
      SIZES.flatMap((size) =>
        RADII.flatMap((radius) =>
          SCHEMES.map((colorScheme) => nativeSelectRecipe({ variant, size, radius, colorScheme })),
        ),
      ),
    );
    expect(new Set(all).size).toBe(150);
  });
});

describe('NativeSelect recipe source rules (the exact written selectors)', () => {
  it("mutes the placeholder with :has(option[value='']:checked), with no data attribute", () => {
    expect(source).toContain(String.raw`'&:has(option[value=\'\']:checked)'`);
    expect(source).not.toMatch(/data-placeholder/);
  });

  it('draws the chevron as one symmetric conic-gradient wedge that reads the indicator variable', () => {
    expect(source.match(/conic-gradient\(/g)).toHaveLength(1);
    expect(source).not.toMatch(/linear-gradient\(/);
    expect(source).toContain('nativeSelectVars.indicatorColor');
    // A 90 degree wedge centred on straight up: from -45deg, bottom centre apex.
    expect(source).toContain('from -45deg at 50% 100%');
    expect(source).toContain('89deg');
    expect(source).toContain('91deg');
  });

  it('sizes the glyph 10px by 5px (a 2:1 wedge of 45 degree edges)', () => {
    const rem = (name: string): number => {
      const value = new RegExp(`const ${name} = '([0-9.]+)rem'`).exec(source)?.[1];
      expect(value, name).toBeDefined();
      return Number(value) * 16;
    };
    expect(rem('CHEVRON_WIDTH')).toBe(10);
    expect(rem('CHEVRON_HEIGHT')).toBe(5);
  });

  it('mirrors the chevron with the dir attribute, never :dir() (the docs CSS build rewrites :dir() to :lang())', () => {
    expect(source).not.toMatch(/^\s*['"][^'"]*:dir\(/m);
    expect(source).toContain("':where([dir=rtl]) &': { backgroundPosition: chevronAt('left') }");
    expect(source).toContain("':where([dir=rtl] [dir=ltr]) &': { backgroundPosition: chevronAt('right') }");
    expect(source).toContain("'&[dir=rtl]': { backgroundPosition: chevronAt('left') }");
    expect(source).toContain("'&[dir=ltr]': { backgroundPosition: chevronAt('right') }");
  });

  it('places the chevron by an edge offset in both directions, so the gap is equal (a bare percentage is not)', () => {
    expect(source).toContain('backgroundPosition: chevronAt(\'right\')');
    expect(source).toMatch(/`\$\{edge\} calc\(\$\{nativeSelectVars.paddingInline\} \+ \$\{CHEVRON_GAP\}\) top 50%`/);
    expect(source).not.toMatch(/backgroundPosition: `calc\(100%/);
  });

  it('sets color-scheme only under the dark data-theme, once', () => {
    const matches = source.match(/\{ colorScheme: '/g) ?? [];
    expect(matches).toHaveLength(1);
    expect(source).toContain(`":where([data-theme='dark']) &": { colorScheme: 'dark' }`);
  });

  it('reuses the shared control box and writes no hex colour and no physical property', () => {
    expect(source).toContain('...controlStyle(nativeSelectVars)');
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(source).not.toMatch(/\b(margin|padding)(Left|Right|Top|Bottom)\b/);
  });

  it('draws the chevron in a system colour under forced colours', () => {
    expect(source).toMatch(/forced-colors: active[\s\S]*FieldText[\s\S]*GrayText/);
  });
});
