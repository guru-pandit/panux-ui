import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, expectTypeOf, it } from 'vitest';
import type { SegmentedControlRootProps } from './SegmentedControl';
import * as segmentedControlCss from './SegmentedControl.css';
import {
  SEGMENTED_CONTROL_DEFAULTS,
  segmentedControlItem,
  segmentedControlRecipe,
  segmentedControlVars,
} from './SegmentedControl.css';

/**
 * Static recipe-contract test for `SegmentedControl`, same shape as `NativeSelect.css.test.ts`. The
 * real-build proof (compiled declarations, the indicator variables, the `:has()` fallback, the hit
 * area, the forced-colours block, the motion rule, the scoping) lives in
 * `../../scripts/verify-css-forms.test.ts` (the F4 rules, run on the built segmented-control.css) and
 * `../../scripts/verify-css-scoping.test.ts`.
 */
const VARIANTS = ['solid', 'outline'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

const raw = readFileSync(resolve(__dirname, 'SegmentedControl.css.ts'), 'utf8');
// Comments removed, so a prose word in a comment (a `dashed` edge, a `height:` in a sentence) is never a rule.
const source = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('SegmentedControl component-token contract (SegmentedControl.css.ts)', () => {
  it('declares exactly the eleven approved --panux-segmented-control-* vars, hash-free, and not the two dynamic ones', () => {
    expect(Object.keys(segmentedControlVars).sort()).toEqual(
      [
        'accent',
        'bg',
        'borderColor',
        'fontSize',
        'gap',
        'height',
        'indicatorBg',
        'indicatorFg',
        'itemFg',
        'padding',
        'radius',
      ].sort(),
    );
    expect(segmentedControlVars.bg).toBe('var(--panux-segmented-control-bg)');
    expect(segmentedControlVars.indicatorFg).toBe('var(--panux-segmented-control-indicator-fg)');
    for (const value of Object.values(segmentedControlVars)) {
      expect(value).toMatch(/^var\(--panux-segmented-control-[a-z]+(-[a-z]+)*\)$/);
      expect(value).not.toMatch(/indicator-(start|size)/);
    }
  });

  it('exports exactly the defaults, the recipe, the item class and the vars', () => {
    expect(Object.keys(segmentedControlCss).sort()).toEqual([
      'SEGMENTED_CONTROL_DEFAULTS',
      'segmentedControlItem',
      'segmentedControlRecipe',
      'segmentedControlVars',
    ]);
  });

  it('SEGMENTED_CONTROL_DEFAULTS equals the defaultVariants the recipe applies (the recipe holds the real defaults)', () => {
    expect(SEGMENTED_CONTROL_DEFAULTS).toEqual({
      variant: 'solid',
      size: 'md',
      radius: 'md',
      colorScheme: 'accent',
    });
  });

  it('the item class is one class carrying the debug id, never an undefined name', () => {
    expect(segmentedControlItem).toMatch(/^panux-segmented-control-item-[a-z0-9]+$/);
  });
});

describe('SegmentedControl recipe variant keys', () => {
  it('axes are exactly variant, size, radius, colorScheme, in that order (the cascade order)', () => {
    expect(Object.keys(segmentedControlRecipe.classNames.variants)).toEqual([
      'variant',
      'size',
      'radius',
      'colorScheme',
    ]);
  });

  it('each axis has exactly its approved steps', () => {
    const v = segmentedControlRecipe.classNames.variants;
    expect(Object.keys(v.variant).sort()).toEqual([...VARIANTS].sort());
    expect(Object.keys(v.size).sort()).toEqual([...SIZES].sort());
    expect(Object.keys(v.radius).sort()).toEqual([...RADII].sort());
    expect(Object.keys(v.colorScheme).sort()).toEqual([...SCHEMES].sort());
  });

  it('the outline indicator is a compound variant of outline x each scheme (an extra class on outline only)', () => {
    for (const colorScheme of SCHEMES) {
      const solid = segmentedControlRecipe({ variant: 'solid', colorScheme }).split(' ');
      const outline = segmentedControlRecipe({ variant: 'outline', colorScheme }).split(' ');
      expect(outline.length, colorScheme).toBe(solid.length + 1);
    }
  });

  it('the hand-declared prop unions equal the recipe keys', () => {
    expectTypeOf<NonNullable<SegmentedControlRootProps['variant']>>().toEqualTypeOf<
      keyof typeof segmentedControlRecipe.classNames.variants.variant
    >();
    expectTypeOf<NonNullable<SegmentedControlRootProps['size']>>().toEqualTypeOf<
      keyof typeof segmentedControlRecipe.classNames.variants.size
    >();
    expectTypeOf<NonNullable<SegmentedControlRootProps['radius']>>().toEqualTypeOf<
      keyof typeof segmentedControlRecipe.classNames.variants.radius
    >();
    expectTypeOf<NonNullable<SegmentedControlRootProps['colorScheme']>>().toEqualTypeOf<
      keyof typeof segmentedControlRecipe.classNames.variants.colorScheme
    >();
  });
});

describe('SegmentedControl recipe defaultVariants (behavioral)', () => {
  it('a no-args call equals solid / md / md / accent', () => {
    expect(segmentedControlRecipe()).toBe(
      segmentedControlRecipe({ variant: 'solid', size: 'md', radius: 'md', colorScheme: 'accent' }),
    );
  });

  it('each default differs from every other step of its axis', () => {
    for (const variant of VARIANTS.filter((x) => x !== 'solid'))
      expect(segmentedControlRecipe()).not.toBe(segmentedControlRecipe({ variant }));
    for (const size of SIZES.filter((x) => x !== 'md'))
      expect(segmentedControlRecipe()).not.toBe(segmentedControlRecipe({ size }));
    for (const radius of RADII.filter((x) => x !== 'md'))
      expect(segmentedControlRecipe()).not.toBe(segmentedControlRecipe({ radius }));
    for (const colorScheme of SCHEMES.filter((x) => x !== 'accent'))
      expect(segmentedControlRecipe()).not.toBe(segmentedControlRecipe({ colorScheme }));
  });

  it('every variant x size x radius x colorScheme combination is a distinct class string (150)', () => {
    const all = VARIANTS.flatMap((variant) =>
      SIZES.flatMap((size) =>
        RADII.flatMap((radius) =>
          SCHEMES.map((colorScheme) => segmentedControlRecipe({ variant, size, radius, colorScheme })),
        ),
      ),
    );
    expect(new Set(all).size).toBe(150);
  });
});

describe('SegmentedControl recipe source rules (the exact written selectors)', () => {
  it('paints the checked segment itself until the indicator is measured, with the exact :has() selector', () => {
    expect(source).toContain('${root}:not(:has([data-measured])) ${item}[data-checked]');
    expect(source).toMatch(/:not\(:has\(\[data-measured\]\)\) \$\{item\}\[data-checked\]`, \{\s*backgroundColor: segmentedControlVars\.indicatorBg/);
  });

  it('reads both dynamic variables through the logical start and the size, with a vertical swap of the axis', () => {
    expect(source).toContain("const INDICATOR_START = 'var(--panux-segmented-control-indicator-start, 0px)'");
    expect(source).toContain("const INDICATOR_SIZE = 'var(--panux-segmented-control-indicator-size, 0px)'");
    expect(source).toContain('insetInlineStart: INDICATOR_START');
    expect(source).toContain('inlineSize: INDICATOR_SIZE');
    expect(source).toContain('insetBlockStart: INDICATOR_START');
    expect(source).toContain('blockSize: INDICATOR_SIZE');
    expect(source).toContain("[data-orientation='vertical'] > [data-panux-segmented-control-indicator]");
  });

  it('positions by a LOGICAL offset, so no dir selector and no transform mirror exist', () => {
    expect(source).not.toMatch(/\[dir=/);
    expect(source).not.toMatch(/:dir\(/);
    expect(source).not.toMatch(/\btransform\b|\btranslate/);
  });

  it('hides the indicator until it is measured', () => {
    expect(source).toContain('`${indicator}:not([data-measured])`, { display: \'none\' }');
  });

  it('transitions only the documented variable-driven properties of the indicator, on duration tokens', () => {
    expect(source).toContain(
      "transitionProperty: 'inset-inline-start, inset-block-start, inline-size, block-size, background-color'",
    );
    expect(source).toContain('transitionDuration: staticVars.duration.normal');
    expect(source).not.toMatch(/transitionDuration: '/);
    expect(source).not.toMatch(/transition: '(?!none)/);
  });

  it('lays the native radio over the segment at zero opacity and never removes or display-none-s it', () => {
    expect(source).toMatch(/\$\{item\} > input`, \{[^}]*position: 'absolute'[^}]*opacity: 0/s);
    expect(source).not.toMatch(/\$\{item\} > input`, \{[^}]*display: 'none'/s);
  });

  it('draws the focus ring on the segment whose radio has :focus-visible, raised above its neighbours', () => {
    expect(source).toContain("'&:has(> input:focus-visible)': {\n        zIndex: 2,");
    expect(source).toContain('outlineOffset: staticVars.focusRing.offset');
    expect(source).toContain("'&[data-invalid]:has(> input:focus-visible)': { outlineColor: colorVars.danger.solid }");
  });

  it('floors the hit area at the target token on both axes of the segment', () => {
    expect(source).toContain('minBlockSize: staticVars.target.min');
    expect(source).toContain('minInlineSize: staticVars.target.min');
  });

  it('sizes the strip with min-block-size, so a floored segment grows it instead of overflowing', () => {
    expect(source).toContain('minBlockSize: segmentedControlVars.height');
    expect(source).not.toMatch(/\bblockSize: segmentedControlVars\.height/);
  });

  it('keeps the invalid edge thick with an inset shadow, not a wider border, so the measured box never moves', () => {
    expect(source).toMatch(/'&\[data-invalid\]': \{\s*borderColor: colorVars\.danger\.solid,\s*boxShadow: `inset 0 0 0/);
  });

  it('draws the contrast-theme dashed disabled edge in exactly one rule', () => {
    expect(source.match(/dashed/g)).toHaveLength(1);
    expect(source).toContain(`":where([data-theme='contrast']) &&[data-disabled]": {\n        borderStyle: 'dashed'`);
  });

  it('writes no hex colour, no physical property and no browser state pseudo-class', () => {
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(source).not.toMatch(/\b(margin|padding)(Left|Right|Top|Bottom)\b/);
    // `height` is also a key of the variable contract (its value is a var name), so only a CSS value is refused.
    expect(source).not.toMatch(/\b(left|right|top|bottom|width|minHeight|maxHeight):|\bheight: (?!'panux-)/);
    expect(source).not.toMatch(/:(checked|disabled|invalid|user-invalid|required|read-only|indeterminate)\b/);
  });

  it('keeps the state in data attributes and never in a class name', () => {
    for (const attribute of ['data-checked', 'data-disabled', 'data-invalid', 'data-orientation', 'data-readonly', 'data-measured']) {
      expect(source, attribute).toContain(attribute);
    }
  });

  it('draws the indicator, the checked text and the disabled state in system colours under forced colours', () => {
    const forced = source.slice(source.indexOf("'(forced-colors: active)'"));
    for (const keyword of ['Highlight', 'HighlightText', 'GrayText', 'FieldText', 'Canvas']) {
      expect(forced, keyword).toContain(`'${keyword}'`);
    }
    // On the indicator, on the checked segment's static fill and on the checked segment itself (ISSUE-F4-2): all three are system-coloured, not adjusted.
    expect(source.match(/forcedColorAdjust: 'none'/g)).toHaveLength(3);
  });

  it('keeps the checked segment out of the forced-colours text backplate, so its HighlightText label stays readable on the Highlight indicator (ISSUE-F4-2)', () => {
    expect(source).toMatch(/'&\[data-checked\]': \{ color: 'HighlightText', forcedColorAdjust: 'none' \}/);
  });

  it('drops the transitions outright under reduced motion on the item and the indicator, besides the collapsing tokens', () => {
    expect(source.match(/prefers-reduced-motion: reduce/g)).toHaveLength(2);
  });

  it('reuses the shared scheme colours and adds no colour of its own', () => {
    expect(source).toContain("import { controlSchemes, type ControlScheme } from '../styles/control'");
    expect(source).toContain("import { toggleSchemes } from '../styles/toggle'");
  });
});
