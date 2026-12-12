import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, expectTypeOf, it } from 'vitest';
import type { SelectTriggerProps } from './Select';
import * as selectCss from './Select.css';
import {
  SELECT_DEFAULTS,
  selectContent,
  selectGroup,
  selectIcon,
  selectItem,
  selectItemIndicator,
  selectItemText,
  selectLabel,
  selectSeparator,
  selectTriggerRecipe,
  selectValue,
  selectVars,
  selectViewport,
} from './Select.css';

/**
 * Static recipe-contract test for `Select`, same shape as `NativeSelect.css.test.ts` and
 * `SegmentedControl.css.test.ts`. The real-build proof (compiled declarations, the list height and
 * width, the popover layer, the scroll owner, the hit area, the forced-colours block, the motion
 * rules, the scoping) lives in `../../scripts/verify-css-forms.test.ts` (the F4 rules, run on the
 * built select.css) and `../../scripts/verify-css-scoping.test.ts`.
 */
const VARIANTS = ['outline', 'subtle'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

const raw = readFileSync(resolve(__dirname, 'Select.css.ts'), 'utf8');
// Comments removed, so a prose word in a comment (a `dashed` edge, a `height:` in a sentence) is never a rule.
const source = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/** The text of one `export const <name> = style(` block, up to its debug id. */
function block(name: string): string {
  const start = source.indexOf(`export const ${name} = style(`);
  expect(start, `${name} block`).toBeGreaterThanOrEqual(0);
  const next = source.indexOf('\nexport const ', start + 10);
  const end = source.indexOf('\n/**', start + 10);
  const stops = [next, end].filter((x) => x > 0);
  return source.slice(start, stops.length ? Math.min(...stops) : undefined);
}

describe('Select component-token contract (Select.css.ts)', () => {
  it('declares exactly the twenty-one approved --panux-select-* vars, hash-free, and not the three dynamic ones', () => {
    expect(Object.keys(selectVars).sort()).toEqual(
      [
        'bg',
        'fg',
        'placeholder',
        'borderColor',
        'radius',
        'height',
        'paddingInline',
        'fontSize',
        'accent',
        'indicatorColor',
        'contentBg',
        'contentBorderColor',
        'contentRadius',
        'contentShadow',
        'contentPadding',
        'contentMaxHeight',
        'itemHeight',
        'itemPaddingInline',
        'itemHighlightBg',
        'itemHighlightFg',
        'itemIndicatorColor',
      ].sort(),
    );
    expect(selectVars.bg).toBe('var(--panux-select-bg)');
    expect(selectVars.contentMaxHeight).toBe('var(--panux-select-content-max-height)');
    expect(selectVars.itemHighlightBg).toBe('var(--panux-select-item-highlight-bg)');
    for (const value of Object.values(selectVars)) {
      expect(value).toMatch(/^var\(--panux-select-[a-z]+(-[a-z]+)*\)$/);
      expect(value).not.toMatch(/trigger-width|available-(height|width)/);
    }
  });

  it('exports exactly the defaults, the recipe, the part classes and the vars', () => {
    expect(Object.keys(selectCss).sort()).toEqual([
      'SELECT_DEFAULTS',
      'selectContent',
      'selectGroup',
      'selectIcon',
      'selectItem',
      'selectItemIndicator',
      'selectItemText',
      'selectLabel',
      'selectSeparator',
      'selectTriggerRecipe',
      'selectValue',
      'selectVars',
      'selectViewport',
    ]);
  });

  it('SELECT_DEFAULTS equals the defaultVariants the recipe applies (the recipe holds the real defaults)', () => {
    expect(SELECT_DEFAULTS).toEqual({ variant: 'outline', size: 'md', radius: 'md', colorScheme: 'accent' });
    expect(selectTriggerRecipe()).toBe(selectTriggerRecipe(SELECT_DEFAULTS));
  });

  it('every part class is one class carrying its own debug id, never an undefined name', () => {
    const parts = {
      'select-value': selectValue,
      'select-icon': selectIcon,
      'select-content': selectContent,
      'select-viewport': selectViewport,
      'select-item': selectItem,
      'select-item-text': selectItemText,
      'select-item-indicator': selectItemIndicator,
      'select-group': selectGroup,
      'select-label': selectLabel,
      'select-separator': selectSeparator,
    };
    for (const [id, className] of Object.entries(parts)) {
      expect(className, id).toMatch(new RegExp(`^panux-${id}-[a-z0-9]+$`));
    }
  });
});

describe('Select recipe variant keys', () => {
  it('axes are exactly variant, size, radius, colorScheme, in that order (the cascade order)', () => {
    expect(Object.keys(selectTriggerRecipe.classNames.variants)).toEqual(['variant', 'size', 'radius', 'colorScheme']);
  });

  it('each axis has exactly its approved steps', () => {
    const v = selectTriggerRecipe.classNames.variants;
    expect(Object.keys(v.variant).sort()).toEqual([...VARIANTS].sort());
    expect(Object.keys(v.size).sort()).toEqual([...SIZES].sort());
    expect(Object.keys(v.radius).sort()).toEqual([...RADII].sort());
    expect(Object.keys(v.colorScheme).sort()).toEqual([...SCHEMES].sort());
  });

  it('the subtle tint is a compound variant of subtle x each scheme (an extra class on subtle only)', () => {
    for (const colorScheme of SCHEMES) {
      const outline = selectTriggerRecipe({ variant: 'outline', colorScheme }).split(' ');
      const subtle = selectTriggerRecipe({ variant: 'subtle', colorScheme }).split(' ');
      expect(subtle.length, colorScheme).toBe(outline.length + 1);
    }
  });

  it('the hand-declared prop unions equal the recipe keys', () => {
    expectTypeOf<NonNullable<SelectTriggerProps['variant']>>().toEqualTypeOf<
      keyof typeof selectTriggerRecipe.classNames.variants.variant
    >();
    expectTypeOf<NonNullable<SelectTriggerProps['size']>>().toEqualTypeOf<
      keyof typeof selectTriggerRecipe.classNames.variants.size
    >();
    expectTypeOf<NonNullable<SelectTriggerProps['radius']>>().toEqualTypeOf<
      keyof typeof selectTriggerRecipe.classNames.variants.radius
    >();
    expectTypeOf<NonNullable<SelectTriggerProps['colorScheme']>>().toEqualTypeOf<
      keyof typeof selectTriggerRecipe.classNames.variants.colorScheme
    >();
  });
});

describe('Select recipe defaultVariants (behavioral)', () => {
  it('each default differs from every other step of its axis', () => {
    for (const variant of VARIANTS.filter((x) => x !== 'outline'))
      expect(selectTriggerRecipe()).not.toBe(selectTriggerRecipe({ variant }));
    for (const size of SIZES.filter((x) => x !== 'md')) expect(selectTriggerRecipe()).not.toBe(selectTriggerRecipe({ size }));
    for (const radius of RADII.filter((x) => x !== 'md'))
      expect(selectTriggerRecipe()).not.toBe(selectTriggerRecipe({ radius }));
    for (const colorScheme of SCHEMES.filter((x) => x !== 'accent'))
      expect(selectTriggerRecipe()).not.toBe(selectTriggerRecipe({ colorScheme }));
  });

  it('every variant x size x radius x colorScheme combination is a distinct class string (150)', () => {
    const all = VARIANTS.flatMap((variant) =>
      SIZES.flatMap((size) =>
        RADII.flatMap((radius) => SCHEMES.map((colorScheme) => selectTriggerRecipe({ variant, size, radius, colorScheme }))),
      ),
    );
    expect(new Set(all).size).toBe(150);
  });
});

describe('Select recipe source rules (the exact written selectors)', () => {
  it('sizes the list as the smaller of the consumer cap and the available height, with a default of eight and a half rows', () => {
    expect(source).toContain("const AVAILABLE_HEIGHT = 'var(--panux-select-available-height, 100dvh)'");
    expect(source).toContain('maxBlockSize: `min(${selectVars.contentMaxHeight}, ${AVAILABLE_HEIGHT})`');
    expect(source).toContain(
      '[selectVars.contentMaxHeight]: `calc(max(${selectVars.itemHeight}, ${staticVars.target.min}) * 8.5 + ${selectVars.contentPadding} * 2 + ${hairline} * 2)`',
    );
  });

  it('makes the list at least as wide as the trigger and no wider than the room, through the two dynamic variables', () => {
    expect(source).toContain("const TRIGGER_WIDTH = 'var(--panux-select-trigger-width)'");
    expect(source).toContain("const AVAILABLE_WIDTH = 'var(--panux-select-available-width)'");
    expect(source).toContain('minInlineSize: TRIGGER_WIDTH');
    expect(source).toContain('maxInlineSize: AVAILABLE_WIDTH');
  });

  it('lays the list on the popover layer token, the only z-index above the page, and fixes its position', () => {
    expect(source.match(/zIndex:/g)).toHaveLength(1);
    expect(block('selectContent')).toContain('zIndex: staticVars.zIndex.popover');
    expect(block('selectContent')).toContain("position: 'fixed'");
  });

  it('puts the overflow on the Viewport and never on the Content', () => {
    expect(block('selectViewport')).toContain("overflowY: 'auto'");
    expect(block('selectViewport')).toContain("overscrollBehavior: 'contain'");
    expect(block('selectContent')).not.toMatch(/overflow/i);
    expect(source.match(/overflowY: 'auto'/g)).toHaveLength(1);
    // The Content is the flex column, so the Viewport is the flex child that shrinks and scrolls.
    expect(block('selectContent')).toContain("flexDirection: 'column'");
    expect(block('selectViewport')).toContain('minBlockSize: 0');
  });

  it('restores display none on the closed list, so display: flex never defeats the hidden attribute', () => {
    expect(block('selectContent')).toContain("'&[hidden]': { display: 'none' }");
  });

  it('follows the trigger hook through :where(), so a consumer class still wins, for size, scheme and radius', () => {
    expect(source).toContain('`&:where([data-panux-select-trigger~=${size}])`');
    expect(source).toContain('`&:where([data-panux-select-trigger~=${scheme}])`');
    expect(source).toContain('`&:where([data-panux-select-trigger~=radius-${radius}])`');
    expect(source).toContain("staticVars.radius[radius === 'full' ? 'lg' : radius]");
    expect(source).not.toMatch(/&\[data-panux-select-trigger/);
  });

  it('floors the row at the target token and sizes it by the row variable', () => {
    expect(block('selectItem')).toContain('minBlockSize: `max(${selectVars.itemHeight}, ${staticVars.target.min})`');
    expect(source).toContain('minBlockSize: `max(${selectVars.itemHeight}, ${staticVars.target.min})`');
  });

  it('floors the trigger block size at the target token inside the shared height', () => {
    expect(source).toContain('blockSize: `max(${selectVars.height}, ${staticVars.target.min}, calc(');
  });

  it('draws the highlighted row as a tint AND a ring in the scheme colour (a tint alone is no focus indicator)', () => {
    const highlighted = block('selectItem').slice(block('selectItem').indexOf("'&[data-highlighted]'"));
    expect(highlighted).toContain('backgroundColor: selectVars.itemHighlightBg');
    expect(highlighted).toContain('outlineWidth: staticVars.focusRing.width');
    expect(highlighted).toContain('outlineColor: selectVars.accent');
    expect(highlighted).toContain('outlineOffset: `calc(-1 * ${staticVars.focusRing.width})`');
  });

  it('states the row, the trigger and the list through data attributes only', () => {
    for (const attribute of [
      'data-highlighted',
      'data-selected',
      'data-disabled',
      'data-state',
      'data-placeholder',
      'data-invalid',
      'data-theme',
    ]) {
      expect(source, attribute).toContain(attribute);
    }
    expect(source).not.toMatch(/:(checked|disabled|invalid|user-invalid|required|read-only|indeterminate|open)\b/);
  });

  it('fades the list in with opacity only, on the duration and easing tokens, and drops it under reduced motion', () => {
    expect(source).toContain("keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }, 'select-enter')");
    expect(source).toContain('animationDuration: staticVars.duration.fast');
    expect(source).toContain('animationTimingFunction: staticVars.easing.decelerate');
    expect(source).toMatch(
      /'\(prefers-reduced-motion: reduce\)': \{\s*selectors: \{ "&\[data-state='open'\]": \{ animation: 'none' \} \},/,
    );
    // The headless layer owns the list's transform: nothing animates it, and nothing transitions at all.
    expect(source).not.toMatch(/transition/i);
    expect(source.match(/transform:/g)).toHaveLength(1);
    expect(source).toContain("transform: 'rotate(180deg)'");
  });

  it('turns the default chevron over while open, only the glyph the component draws', () => {
    expect(source).toContain("${trigger}[data-state='open'] ${selectIcon} [data-panux-toggle-glyph='chevron']");
  });

  it('truncates the value and the row text with an ellipsis inside a flexing span', () => {
    for (const name of ['selectValue', 'selectItemText']) {
      expect(block(name), name).toContain("textOverflow: 'ellipsis'");
      expect(block(name), name).toContain("flex: '1 1 auto'");
      expect(block(name), name).toContain('minInlineSize: 0');
    }
  });

  it('lays the trigger out as a logical row and mirrors under right-to-left with no dir selector and no transform mirror', () => {
    expect(source).not.toMatch(/\[dir=/);
    expect(source).not.toMatch(/:dir\(/);
    expect(source).toContain("justifyContent: 'space-between'");
    expect(source).toContain("textAlign: 'start'");
  });

  it('lifts the coarse-pointer text of the list to 16px and leaves the trigger to the shared control box', () => {
    expect(block('selectContent')).toContain("'(pointer: coarse)': { fontSize: `max(1rem, ${selectVars.fontSize})` }");
  });

  it('draws the trigger, the list, the rows, the check, the label and the rule in system colours under forced colours, each in its own rule', () => {
    const triggerBlock = source.slice(source.indexOf('const trigger = style('), source.indexOf('export const selectValue'));
    const forcedOf = (text: string) => text.slice(text.indexOf("'(forced-colors: active)'"));
    expect(forcedOf(triggerBlock)).toContain("'FieldText'");
    expect(forcedOf(triggerBlock)).toContain("'GrayText'");
    expect(forcedOf(triggerBlock)).toContain("'Highlight'");
    expect(forcedOf(block('selectContent'))).toContain("backgroundColor: 'Canvas'");
    expect(forcedOf(block('selectContent'))).toContain("color: 'CanvasText'");
    expect(forcedOf(block('selectContent'))).toContain("borderColor: 'CanvasText'");
    const item = forcedOf(block('selectItem'));
    expect(item).toContain("backgroundColor: 'Highlight'");
    expect(item).toContain("color: 'HighlightText'");
    expect(item).toContain("outlineColor: 'HighlightText'");
    expect(item).toContain("'&[data-disabled]': { color: 'GrayText' }");
    expect(forcedOf(block('selectItemIndicator'))).toContain("color: 'CanvasText'");
    expect(source).toMatch(/\[data-highlighted\] \$\{selectItemIndicator\}`, \{\s*'@media': \{ '\(forced-colors: active\)': \{ color: 'HighlightText' \} \},/);
    expect(forcedOf(block('selectLabel'))).toContain("color: 'CanvasText'");
    expect(forcedOf(block('selectSeparator'))).toContain("borderBlockStartColor: 'CanvasText'");
    // Highlight is painted by the system, so the row is not colour-adjusted away.
    expect(source.match(/forcedColorAdjust: 'none'/g)).toHaveLength(1);
  });

  it('draws the rule between rows as a border, which forced colours keep, and not as a fill', () => {
    expect(block('selectSeparator')).toContain('borderBlockStart: `${hairline} solid ${colorVars.border.default}`');
    expect(block('selectSeparator')).not.toMatch(/backgroundColor/);
  });

  it('takes the dark native scrollbar on the Viewport only (the one data-theme selector besides the shared contrast edge)', () => {
    expect(source.match(/data-theme/g)).toHaveLength(1);
    expect(block('selectViewport')).toContain(":where([data-theme='dark']) &");
    expect(block('selectViewport')).toContain("colorScheme: 'dark'");
  });

  it('adds no dashed edge of its own: the contrast-theme dashed disabled edge comes from the shared control box', () => {
    expect(source).not.toMatch(/dashed/);
    expect(source).toContain('...controlStyle(selectVars)');
  });

  it('writes no hex colour, no physical property and no physical value', () => {
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(source).not.toMatch(/\b(margin|padding|border)(Left|Right|Top|Bottom)\b/);
    // `height` is also a key of the variable contract (its value is a var name), so only a CSS value is refused.
    expect(source).not.toMatch(/\b(left|right|top|bottom|width|minHeight|maxHeight|minWidth|maxWidth):|\bheight: (?!'panux-)/);
    expect(source).not.toMatch(/:\s*'(left|right)'/);
  });

  it('reuses the shared control box and scheme colours and adds no colour of its own', () => {
    expect(source).toContain("from '../styles/control'");
    expect(source).toContain("import { toggleSchemes } from '../styles/toggle'");
    expect(source).toContain("import { CONTROL_SIZES } from '../styles/controlSizes'");
  });
});
