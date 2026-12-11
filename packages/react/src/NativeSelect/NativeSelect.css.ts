import { colorVars, staticVars } from '@panux-ui/tokens';
import { createGlobalThemeContract, globalStyle, style } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import {
  controlScheme,
  controlSchemeTint,
  controlSizeVars,
  controlStyle,
  controlVariant,
  type ControlScheme,
} from '../styles/control';

/**
 * Component-tier CSS variable contract for `NativeSelect`: the ten values a
 * consumer can override per instance (`style`, a class, or a wrapper). It is
 * `createGlobalThemeContract` (not `createThemeContract`) for the same reason as
 * `Input`: the contract returns `var(--<name>)` for exactly the literal written,
 * so the documented names stay hash-free. `Input`'s nine, plus the colour of the
 * chevron.
 */
const NATIVE_SELECT_VAR_NAMES = {
  bg: 'panux-native-select-bg',
  fg: 'panux-native-select-fg',
  placeholder: 'panux-native-select-placeholder',
  borderColor: 'panux-native-select-border-color',
  radius: 'panux-native-select-radius',
  height: 'panux-native-select-height',
  paddingInline: 'panux-native-select-padding-inline',
  fontSize: 'panux-native-select-font-size',
  accent: 'panux-native-select-accent',
  indicatorColor: 'panux-native-select-indicator-color',
} as const;

export const nativeSelectVars = createGlobalThemeContract(NATIVE_SELECT_VAR_NAMES);

// The chevron: one 10px by 5px down-pointing triangle, drawn by a single conic gradient on the
// select itself (no wrapper element, no image, no icon import). The wedge opens upward from
// the bottom centre and spans 90 degrees, so both edges are the same 45 degree line mirrored:
// the glyph is symmetric by construction, with no join and no seam. A 2 degree feather keeps
// the two edges anti-aliased alike at fractional device scales. CHEVRON_GAP is the space
// between the glyph and the padding edge.
const CHEVRON_HEIGHT = '0.3125rem';
const CHEVRON_GAP = '0.3125rem';
const CHEVRON_WIDTH = '0.625rem';
// The glyph's inline-end edge sits paddingInline + CHEVRON_GAP from the select's end edge, in either direction.
const chevronAt = (edge: 'left' | 'right'): string =>
  `${edge} calc(${nativeSelectVars.paddingInline} + ${CHEVRON_GAP}) top 50%`;

/**
 * The select-specific rules, on top of the shared control box (`controlStyle`:
 * the ring, hover, invalid, disabled and read-only states, the hit area floor
 * `min-block-size: var(--panux-target-min)`, the forced-colors edge and the
 * coarse-pointer text size).
 *
 * Padding: the inline-end side makes room for the chevron (the start padding, the
 * glyph and the end padding). The shared invalid rule shrinks `padding-inline` by the
 * edge growth at (0,2,0), which would reset the end padding, so it is repeated here
 * with the chevron room added back. Position: a background position cannot be logical, so
 * the chevron is placed by an EDGE offset (`right X` in a left-to-right select, `left X` in a
 * right-to-left one), which measures the glyph's own edge from the select's edge, so both
 * directions leave the same gap (a bare percentage would subtract the glyph width from the
 * free space and shift the LTR side). The right-to-left form is chosen by the `dir`
 * attribute, never by `:dir()`: the docs build (Lightning CSS) rewrites `:dir(rtl)` to a
 * `:lang()` list, which ignores a `dir="rtl"` pane. The select's own `dir`, then the nearest
 * `[dir]` ancestor win, alternating down three levels of nested `dir` attributes; a
 * direction set only through the CSS `direction` property carries no attribute, so it keeps
 * the left-to-right position. These are the only physical values in the file.
 *
 * Placeholder: a select has no `:placeholder-shown`, so the muted colour is on the
 * select itself while its first option (the one with an empty value, which `placeholder`
 * renders) is checked: `:has(option[value='']:checked)`. No data attribute carries it.
 * The options keep their own colours (rules below) so the open list is not muted.
 *
 * Native picker: `color-scheme: dark` under the dark theme only, so the open list and the
 * scrollbars follow the theme. It is local to the select (no site-wide `color-scheme`).
 */
const root = style([
  ...controlStyle(nativeSelectVars),
  {
    vars: { [nativeSelectVars.indicatorColor]: colorVars.fg.muted },
    cursor: 'pointer',
    textOverflow: 'ellipsis',
    paddingInlineEnd: `calc(${nativeSelectVars.paddingInline} * 2 + ${CHEVRON_WIDTH})`,
    backgroundImage: `conic-gradient(from -45deg at 50% 100%, ${nativeSelectVars.indicatorColor} 89deg, transparent 91deg)`,
    backgroundPosition: chevronAt('right'),
    backgroundSize: `${CHEVRON_WIDTH} ${CHEVRON_HEIGHT}`,
    backgroundRepeat: 'no-repeat',
    selectors: {
      '&:has(option[value=\'\']:checked)': { color: nativeSelectVars.placeholder },
      // The invalid edge is thicker, and the shared rule takes the difference off padding-inline.
      '&[data-invalid]': {
        paddingInlineEnd: `calc(${nativeSelectVars.paddingInline} * 2 + ${CHEVRON_WIDTH} - (${staticVars.borderWidth.thin} - ${staticVars.borderWidth.hairline}))`,
      },
      ':where([dir=rtl]) &': { backgroundPosition: chevronAt('left') },
      ':where([dir=rtl] [dir=ltr]) &': { backgroundPosition: chevronAt('right') },
      ':where([dir=rtl] [dir=ltr] [dir=rtl]) &': { backgroundPosition: chevronAt('left') },
      '&[dir=rtl]': { backgroundPosition: chevronAt('left') },
      '&[dir=ltr]': { backgroundPosition: chevronAt('right') },
      ":where([data-theme='dark']) &": { colorScheme: 'dark' },
    },
    '@media': {
      '(forced-colors: active)': {
        vars: { [nativeSelectVars.indicatorColor]: 'FieldText' },
        selectors: {
          '&[data-disabled]': { vars: { [nativeSelectVars.indicatorColor]: 'GrayText' } },
        },
      },
    },
  },
]);

// The options carry their own pair, so the open list is never muted by the closed select's
// placeholder colour and reads on a canvas in every theme. Descendant rules, so globalStyle.
globalStyle(`${root} option, ${root} optgroup`, {
  color: colorVars.fg.default,
  backgroundColor: colorVars.bg.canvas,
});
globalStyle(`${root} option[value='']`, { color: nativeSelectVars.placeholder });
globalStyle(`${root} option:disabled`, { color: colorVars.fg.muted });

/**
 * ORDER MATTERS, as for `Input`: the shared base seeds every variable at one
 * class (0,1,0); each axis step below reassigns the variables it owns at the same
 * specificity, so it must come AFTER `root` in the stylesheet: variant (fill), then
 * size (height, padding, font size), then radius, then colorScheme (the accent
 * variable). The subtle tint of a scheme is a compound variant (subtle x scheme),
 * emitted after every axis. `NativeSelect.css.test.ts` pins that order.
 */

/**
 * The single source of the default axis values: `defaultVariants` below reads it
 * and so does `NativeSelect.tsx` (the internal `data-panux-control` hook names the
 * resolved values), so the two can never drift.
 */
export const NATIVE_SELECT_DEFAULTS = {
  variant: 'outline',
  size: 'md',
  radius: 'md',
  colorScheme: 'accent',
} as const;

const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const satisfies readonly ControlScheme[];
export const nativeSelectRecipe = recipe(
  {
    base: root,
    variants: {
      variant: {
        outline: controlVariant(nativeSelectVars, 'outline'),
        subtle: controlVariant(nativeSelectVars, 'subtle'),
      },
      size: {
        sm: controlSizeVars(nativeSelectVars, 'sm'),
        md: controlSizeVars(nativeSelectVars, 'md'),
        lg: controlSizeVars(nativeSelectVars, 'lg'),
      },
      radius: {
        none: { vars: { [nativeSelectVars.radius]: staticVars.radius.none } },
        sm: { vars: { [nativeSelectVars.radius]: staticVars.radius.sm } },
        md: { vars: { [nativeSelectVars.radius]: staticVars.radius.md } },
        lg: { vars: { [nativeSelectVars.radius]: staticVars.radius.lg } },
        full: { vars: { [nativeSelectVars.radius]: staticVars.radius.full } },
      },
      // The accent variable (focus ring and hover edge), one value per scheme.
      colorScheme: {
        accent: controlScheme(nativeSelectVars, 'accent'),
        neutral: controlScheme(nativeSelectVars, 'neutral'),
        danger: controlScheme(nativeSelectVars, 'danger'),
        success: controlScheme(nativeSelectVars, 'success'),
        warning: controlScheme(nativeSelectVars, 'warning'),
      },
    },
    // The scheme tint applies to the subtle variant only; the disabled fill
    // (controlVariant, 0,2,0) still beats it.
    compoundVariants: SCHEMES.map((colorScheme) => ({
      variants: { variant: 'subtle' as const, colorScheme },
      style: controlSchemeTint(nativeSelectVars, colorScheme),
    })),
    defaultVariants: NATIVE_SELECT_DEFAULTS,
  },
  // A debug id: without one the variant class names are generated as `undefined_...`.
  'native-select',
);

// No exported `RecipeVariants`: every derived shape breaks react-docgen-typescript's
// prop-table extraction, so `NativeSelect.tsx` hand-declares its unions and
// `NativeSelect.css.test.ts` pins them to the recipe keys.
