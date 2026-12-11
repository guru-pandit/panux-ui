import { colorVars, staticVars } from '@panux-ui/tokens';
import { createGlobalThemeContract, style } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { toggleSchemes } from '../styles/toggle';

/**
 * Component-tier CSS variable contract for `Slider`: the ten values a consumer can override per
 * instance (`style`, a class, or a wrapper). `createGlobalThemeContract` (not `createThemeContract`)
 * for the same reason as `Switch`: the documented names stay hash-free. The variables are declared
 * on the ROOT and inherited by the Track, Range and Thumb, so one override on the Root restyles
 * the whole slider. `length` is the length of a VERTICAL slider only.
 *
 * The position of each thumb is NOT part of this contract: the core parts write the unitless
 * fractions `--panux-slider-position-0` and `-1` (Root), `-start` and `-end` (Range) and
 * `--panux-slider-position` (Thumb) inline, and the rules below read them. They are internal.
 */
const SLIDER_VAR_NAMES = {
  trackSize: 'panux-slider-track-size',
  trackBg: 'panux-slider-track-bg',
  trackBorderColor: 'panux-slider-track-border-color',
  rangeBg: 'panux-slider-range-bg',
  thumbSize: 'panux-slider-thumb-size',
  thumbBg: 'panux-slider-thumb-bg',
  thumbBorderColor: 'panux-slider-thumb-border-color',
  radius: 'panux-slider-radius',
  accent: 'panux-slider-accent',
  length: 'panux-slider-length',
} as const;

export const sliderVars = createGlobalThemeContract(SLIDER_VAR_NAMES);

/**
 * The single source of the default axis values: `defaultVariants` below reads it, so the two can
 * never drift. Defaults live in the recipe, never as a prop default. There is no `variant` axis:
 * a slider has one look.
 */
export const SLIDER_DEFAULTS = {
  size: 'md',
  radius: 'md',
  colorScheme: 'accent',
} as const;

const { hairline, thin } = staticVars.borderWidth;
const target = staticVars.target.min;
const position = 'var(--panux-slider-position)';
const positionStart = 'var(--panux-slider-position-start)';
const positionEnd = 'var(--panux-slider-position-end)';
const thumb = sliderVars.thumbSize;

/**
 * The distance of a thumb centre along the track: `calc(p * (100% - thumbSize) + thumbSize / 2)`,
 * so a thumb at the minimum or the maximum sits flush with the track ends. The Range starts and
 * ends at the same centres.
 */
const centre = (fraction: string): string => `calc(${fraction} * (100% - ${thumb}) + ${thumb} / 2)`;
const centreFromEnd = (fraction: string): string =>
  `calc((1 - ${fraction}) * (100% - ${thumb}) + ${thumb} / 2)`;

/**
 * The Root: the positioning context of the Thumbs, the scope of the variables and the layout of a
 * horizontal slider (a flex row whose Track grows) or a vertical one (a column of `length`). The
 * hit area floors at `--panux-target-min` across the track (`min-block-size`; `min-inline-size`
 * when vertical), and the Track extends its press area to the same size with a pseudo element.
 *
 * State is by data attribute only. An invalid slider moves the accent, the track edge and the
 * thumb edge to the danger colors (and the Track edge gets thicker); a disabled one fades the fill
 * to the border colors. Under forced colors the fill is `Highlight`, the Thumb is `ButtonFace`
 * with a `ButtonText` edge and a disabled slider is `GrayText`.
 */
const root = style({
  position: 'relative',
  isolation: 'isolate',
  boxSizing: 'border-box',
  display: 'flex',
  alignItems: 'center',
  inlineSize: '100%',
  minBlockSize: target,
  margin: 0,
  cursor: 'pointer',
  vars: {
    [sliderVars.trackSize]: `calc(${staticVars.space['1']} * 1.5)`,
    [sliderVars.trackBg]: colorVars.bg.subtle,
    [sliderVars.trackBorderColor]: colorVars.border.control,
    [sliderVars.rangeBg]: sliderVars.accent,
    [sliderVars.thumbSize]: staticVars.space['5'],
    [sliderVars.thumbBg]: sliderVars.accent,
    [sliderVars.thumbBorderColor]: toggleSchemes.accent.mark,
    [sliderVars.radius]: staticVars.radius.md,
    [sliderVars.accent]: toggleSchemes.accent.fill,
    [sliderVars.length]: '12rem',
  },
  selectors: {
    // A vertical slider is a column of `length`; the hit area floor moves to the inline axis.
    "&[data-orientation='vertical']": {
      display: 'inline-flex',
      flexDirection: 'column',
      inlineSize: 'auto',
      minBlockSize: 0,
      minInlineSize: target,
      blockSize: sliderVars.length,
    },
    '&[data-readonly]': { cursor: 'default' },
    '&[data-dragging]': { userSelect: 'none' },
    '&[data-invalid]': {
      vars: {
        [sliderVars.accent]: colorVars.danger.solid,
        [sliderVars.trackBorderColor]: colorVars.danger.solid,
        [sliderVars.thumbBorderColor]: colorVars.fg.onDanger,
      },
    },
    '&[data-disabled]': {
      cursor: 'not-allowed',
      vars: {
        [sliderVars.rangeBg]: colorVars.border.default,
        [sliderVars.thumbBg]: colorVars.neutral.bg,
        [sliderVars.thumbBorderColor]: colorVars.border.default,
        [sliderVars.trackBorderColor]: colorVars.border.default,
      },
    },
  },
  '@media': {
    '(forced-colors: active)': {
      vars: {
        [sliderVars.rangeBg]: 'Highlight',
        [sliderVars.thumbBg]: 'ButtonFace',
        [sliderVars.thumbBorderColor]: 'ButtonText',
      },
      selectors: {
        '&[data-invalid]': {
          vars: { [sliderVars.thumbBorderColor]: 'ButtonText' },
        },
        '&[data-disabled]': {
          vars: {
            [sliderVars.rangeBg]: 'GrayText',
            [sliderVars.thumbBg]: 'ButtonFace',
            [sliderVars.thumbBorderColor]: 'GrayText',
          },
        },
      },
    },
  },
});

/**
 * ORDER MATTERS, as in `Switch.css.ts`: the base rule seeds every variable at one class, so the
 * axis steps (size, then radius, then colorScheme) must follow it. `scripts/verify-css-forms.test.ts`
 * pins that the compiled order holds. The scheme colors are the toggle ones (`toggleSchemes`): the
 * fill and the mark, so a slider of a scheme matches its Switch.
 */
const schemeVars = (scheme: keyof typeof toggleSchemes) => ({
  vars: {
    [sliderVars.accent]: toggleSchemes[scheme].fill,
    [sliderVars.thumbBorderColor]: toggleSchemes[scheme].mark,
  },
});

export const sliderRecipe = recipe(
  {
    base: root,
    variants: {
      size: {
        sm: {
          vars: {
            [sliderVars.trackSize]: staticVars.space['1'],
            [sliderVars.thumbSize]: staticVars.space['4'],
          },
        },
        md: {
          vars: {
            [sliderVars.trackSize]: `calc(${staticVars.space['1']} * 1.5)`,
            [sliderVars.thumbSize]: staticVars.space['5'],
          },
        },
        lg: {
          vars: {
            [sliderVars.trackSize]: staticVars.space['2'],
            [sliderVars.thumbSize]: staticVars.space['6'],
          },
        },
      },
      radius: {
        none: { vars: { [sliderVars.radius]: staticVars.radius.none } },
        sm: { vars: { [sliderVars.radius]: staticVars.radius.sm } },
        md: { vars: { [sliderVars.radius]: staticVars.radius.md } },
        lg: { vars: { [sliderVars.radius]: staticVars.radius.lg } },
        full: { vars: { [sliderVars.radius]: staticVars.radius.full } },
      },
      colorScheme: {
        accent: schemeVars('accent'),
        neutral: schemeVars('neutral'),
        danger: schemeVars('danger'),
        success: schemeVars('success'),
        warning: schemeVars('warning'),
      },
    },
    defaultVariants: SLIDER_DEFAULTS,
  },
  // A debug id: without one the variant class names are generated as `undefined_...`.
  'slider',
);

/**
 * The Track: the bar the thumbs travel along. The edge is an inset shadow (not a border) so the
 * Track's padding box equals its border box and the Range's percentages line up with the Thumb's
 * (the Thumb is positioned against the Root, which is as long as the Track); forced colors, which
 * drop shadows, get a real `outline` edge. The `::before` is an invisible press area as tall as
 * the target floor (as wide when vertical): a pointer event on it is a Track event.
 * `touch-action: pan-y` (`pan-x` when vertical) lets the page keep the scroll on the other axis.
 */
export const sliderTrack = style({
  position: 'relative',
  boxSizing: 'border-box',
  flex: '1 1 auto',
  minInlineSize: 0,
  blockSize: sliderVars.trackSize,
  borderRadius: sliderVars.radius,
  backgroundColor: sliderVars.trackBg,
  boxShadow: `inset 0 0 0 ${hairline} ${sliderVars.trackBorderColor}`,
  touchAction: 'pan-y',
  selectors: {
    '&::before': {
      content: '""',
      position: 'absolute',
      insetInline: 0,
      insetBlockStart: '50%',
      marginBlockStart: `calc(${target} / -2)`,
      blockSize: target,
      minBlockSize: target,
    },
    "&[data-orientation='vertical']": {
      flex: '1 1 auto',
      minBlockSize: 0,
      blockSize: 'auto',
      inlineSize: sliderVars.trackSize,
      touchAction: 'pan-x',
    },
    "&[data-orientation='vertical']::before": {
      insetInline: 'auto',
      insetBlock: 0,
      insetInlineStart: '50%',
      marginBlockStart: 0,
      marginInlineStart: `calc(${target} / -2)`,
      blockSize: 'auto',
      minBlockSize: 0,
      inlineSize: target,
      minInlineSize: target,
    },
    // An invalid track has a thicker edge, so the cue is not colour alone.
    [`${root}[data-invalid] &`]: {
      boxShadow: `inset 0 0 0 ${thin} ${sliderVars.trackBorderColor}`,
    },
  },
  '@media': {
    '(forced-colors: active)': {
      boxShadow: 'none',
      outline: `${hairline} solid FieldText`,
      outlineOffset: `calc(${hairline} * -1)`,
      selectors: {
        [`${root}[data-invalid] &`]: {
          outlineWidth: thin,
          outlineOffset: `calc(${thin} * -1)`,
        },
        [`${root}[data-disabled] &`]: { outlineColor: 'GrayText' },
      },
    },
  },
});

/**
 * The Range: the filled part, from the first thumb centre to the second (from the track start for
 * one thumb). No transition: it follows the pointer at once.
 */
export const sliderRange = style({
  position: 'absolute',
  insetBlock: 0,
  insetInlineStart: centre(positionStart),
  insetInlineEnd: centreFromEnd(positionEnd),
  borderRadius: 'inherit',
  backgroundColor: sliderVars.rangeBg,
  selectors: {
    "&[data-orientation='vertical']": {
      insetInline: 0,
      insetBlockEnd: centre(positionStart),
      insetBlockStart: centreFromEnd(positionEnd),
    },
  },
});

/**
 * The Thumb: a square-ish rounded rectangle (half the track radius, as the Switch thumb), filled
 * with the scheme color and edged with the mark color, so it reads on the Range and on the Track.
 * It is positioned (the hidden input inside is `position: absolute`) and centred on its fraction
 * by `centre()` plus a half-size negative margin, with logical properties only. No transition on
 * any position property. The focus ring shows when the hidden input inside has focus.
 */
export const sliderThumb = style({
  position: 'absolute',
  zIndex: 1,
  boxSizing: 'border-box',
  inlineSize: thumb,
  blockSize: thumb,
  insetInlineStart: centre(position),
  marginInlineStart: `calc(${thumb} / -2)`,
  insetBlockStart: '50%',
  marginBlockStart: `calc(${thumb} / -2)`,
  borderStyle: 'solid',
  borderWidth: thin,
  borderColor: sliderVars.thumbBorderColor,
  borderRadius: `calc(${sliderVars.radius} / 2)`,
  backgroundColor: sliderVars.thumbBg,
  cursor: 'grab',
  touchAction: 'pan-y',
  transitionProperty: 'background-color, border-color, box-shadow',
  transitionDuration: staticVars.duration.fast,
  transitionTimingFunction: staticVars.easing.standard,
  selectors: {
    "&[data-orientation='vertical']": {
      insetInlineStart: '50%',
      marginInlineStart: `calc(${thumb} / -2)`,
      insetBlockStart: 'auto',
      marginBlockStart: 0,
      insetBlockEnd: centre(position),
      marginBlockEnd: `calc(${thumb} / -2)`,
      touchAction: 'pan-x',
    },
    '&[data-dragging]': { cursor: 'grabbing' },
    '&[data-readonly]': { cursor: 'default' },
    '&[data-disabled]': { cursor: 'not-allowed' },
    '&:focus-within': {
      outline: `${staticVars.focusRing.width} solid ${sliderVars.accent}`,
      outlineOffset: staticVars.focusRing.offset,
    },
    // A disabled thumb in the contrast theme gets a dashed edge: the faded colors alone are no cue there.
    ":where([data-theme='contrast']) &[data-disabled]": {
      borderStyle: 'dashed',
      borderColor: colorVars.fg.default,
    },
  },
  '@media': {
    '(prefers-reduced-motion: reduce)': { transition: 'none' },
    '(forced-colors: active)': {
      selectors: {
        '&:focus-within': { outlineColor: 'Highlight' },
        '&[data-disabled]': { borderColor: 'GrayText' },
      },
    },
  },
});
