import { colorVars, staticVars } from '@panux-ui/tokens';
import { createGlobalThemeContract, globalStyle, style } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { controlSchemes, type ControlScheme } from '../styles/control';
import { toggleSchemes } from '../styles/toggle';

/**
 * Component-tier CSS variable contract for `SegmentedControl`: the eleven values a
 * consumer can override per instance (`style`, a class, or a wrapper). It is
 * `createGlobalThemeContract` (not `createThemeContract`) so the documented names stay
 * hash-free. The two dynamic variables, `--panux-segmented-control-indicator-start` and
 * `--panux-segmented-control-indicator-size`, are written by the headless layer at runtime
 * (CSSOM) and only READ here: they are not part of this contract.
 */
const SEGMENTED_CONTROL_VAR_NAMES = {
  bg: 'panux-segmented-control-bg',
  borderColor: 'panux-segmented-control-border-color',
  radius: 'panux-segmented-control-radius',
  height: 'panux-segmented-control-height',
  padding: 'panux-segmented-control-padding',
  gap: 'panux-segmented-control-gap',
  fontSize: 'panux-segmented-control-font-size',
  accent: 'panux-segmented-control-accent',
  indicatorBg: 'panux-segmented-control-indicator-bg',
  indicatorFg: 'panux-segmented-control-indicator-fg',
  itemFg: 'panux-segmented-control-item-fg',
} as const;

export const segmentedControlVars = createGlobalThemeContract(SEGMENTED_CONTROL_VAR_NAMES);

/** The dynamic variables core writes (read-only here). */
const INDICATOR_START = 'var(--panux-segmented-control-indicator-start, 0px)';
const INDICATOR_SIZE = 'var(--panux-segmented-control-indicator-size, 0px)';

/**
 * The default axis values, exported for the docs and the tests. They live in the recipe's
 * `defaultVariants` below (never as a prop default); `SegmentedControl.css.test.ts` pins this
 * object to the recipe's no-argument class string, so the two cannot drift.
 */
export const SEGMENTED_CONTROL_DEFAULTS = {
  variant: 'solid',
  size: 'md',
  radius: 'md',
  colorScheme: 'accent',
} as const;

const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const satisfies readonly ControlScheme[];
// The strip height and the text size are the same step of the control height and font size scales.
const SIZES = { sm: 'sm', md: 'md', lg: 'lg' } as const;

/**
 * The Root: a hairline-framed strip (the "slab"). The track holds the segments side by side
 * (a column when vertical); a scheme-filled block slides under the checked segment. Root
 * `min-block-size` (not `block-size`) so a segment floored at the target size, such as under
 * a coarse pointer, grows the strip instead of overflowing it. It seeds every variable; the
 * axis steps below reassign them at the same specificity, so they must come AFTER this rule.
 *
 * Invalid thickens the edge with an inset hairline shadow, never with a wider border: the
 * padding box stays put, so the measured indicator never drifts by the difference.
 */
const root = style(
  {
    position: 'relative',
    isolation: 'isolate',
    boxSizing: 'border-box',
    display: 'inline-flex',
    alignItems: 'stretch',
    gap: segmentedControlVars.gap,
    maxInlineSize: '100%',
    minBlockSize: segmentedControlVars.height,
    margin: 0,
    padding: segmentedControlVars.padding,
    borderStyle: 'solid',
    borderWidth: staticVars.borderWidth.hairline,
    borderColor: segmentedControlVars.borderColor,
    borderRadius: segmentedControlVars.radius,
    backgroundColor: segmentedControlVars.bg,
    fontFamily: staticVars.font.family.ui,
    fontSize: segmentedControlVars.fontSize,
    lineHeight: staticVars.font.lineHeight.tight,
    vars: {
      [segmentedControlVars.bg]: colorVars.bg.subtle,
      [segmentedControlVars.borderColor]: colorVars.border.control,
      [segmentedControlVars.radius]: staticVars.radius.md,
      [segmentedControlVars.height]: staticVars.control.height.md,
      [segmentedControlVars.padding]: `calc(${staticVars.space['1']} / 2)`,
      [segmentedControlVars.gap]: '0rem',
      [segmentedControlVars.fontSize]: staticVars.font.size.md,
      [segmentedControlVars.accent]: toggleSchemes.accent.fill,
      [segmentedControlVars.indicatorBg]: segmentedControlVars.accent,
      [segmentedControlVars.indicatorFg]: toggleSchemes.accent.mark,
      [segmentedControlVars.itemFg]: colorVars.fg.muted,
    },
    selectors: {
      "&[data-orientation='vertical']": { flexDirection: 'column', minBlockSize: 0 },
      '&[data-readonly]': { cursor: 'default' },
      '&[data-validating]': { cursor: 'progress' },
      // Invalid: a danger edge that is also thicker (an inset hairline on top of the border).
      '&[data-invalid]': {
        borderColor: colorVars.danger.solid,
        boxShadow: `inset 0 0 0 ${staticVars.borderWidth.hairline} ${colorVars.danger.solid}`,
      },
      // Disabled: a calm block (exempt from 1.4.11), a muted label, no scheme colour.
      '&[data-disabled]': {
        cursor: 'not-allowed',
        borderColor: colorVars.border.default,
        vars: {
          [segmentedControlVars.indicatorBg]: colorVars.neutral.bg,
          [segmentedControlVars.indicatorFg]: colorVars.fg.muted,
        },
      },
      // Contrast theme only: a dashed fg.default edge replaces the faded colour. `:where()`
      // keeps the ancestor at zero specificity; the doubled class beats the disabled edge above.
      ":where([data-theme='contrast']) &&[data-disabled]": {
        borderStyle: 'dashed',
        borderColor: colorVars.fg.default,
      },
    },
    '@media': {
      '(forced-colors: active)': {
        borderColor: 'FieldText',
        selectors: {
          '&[data-invalid]': {
            borderColor: 'FieldText',
            outline: `${staticVars.borderWidth.thin} solid FieldText`,
            outlineOffset: `calc(-1 * ${staticVars.borderWidth.thin})`,
          },
          '&[data-disabled]': { borderColor: 'GrayText' },
        },
      },
    },
  },
  'segmented-control-root',
);

/**
 * One segment. It is the hit area: never under the target floor in either axis (an icon-only
 * segment is as wide as it is tall at least), and the native radio is laid over all of it at
 * zero opacity, so a click anywhere on the segment reaches the real input. It paints no fill
 * of its own once the indicator is measured; before that (server HTML, no script) the checked
 * segment paints the indicator colour itself (the `:has()` rule), so nothing shifts when the
 * indicator appears. Segments share the free width equally (`flex: 1 1 auto`), which is how a
 * wide Root becomes a full-width control.
 */
const item = style(
  {
    position: 'relative',
    zIndex: 1,
    boxSizing: 'border-box',
    display: 'flex',
    flex: '1 1 auto',
    alignItems: 'center',
    justifyContent: 'center',
    minBlockSize: staticVars.target.min,
    minInlineSize: staticVars.target.min,
    margin: 0,
    paddingInline: '1em',
    borderRadius: `calc(${segmentedControlVars.radius} - ${segmentedControlVars.padding})`,
    color: segmentedControlVars.itemFg,
    fontWeight: staticVars.font.weight.medium,
    cursor: 'pointer',
    userSelect: 'none',
    transitionProperty: 'color',
    transitionDuration: staticVars.duration.fast,
    transitionTimingFunction: staticVars.easing.standard,
    selectors: {
      '&:hover:not([data-disabled]):not([data-readonly]):not([data-checked])': {
        color: colorVars.fg.default,
      },
      '&[data-checked]': { color: segmentedControlVars.indicatorFg },
      '&[data-disabled]': { cursor: 'not-allowed', color: colorVars.fg.muted },
      // The ring sits on the focused segment and is raised above its neighbours so they never cover it.
      '&:has(> input:focus-visible)': {
        zIndex: 2,
        outline: `${staticVars.focusRing.width} solid ${segmentedControlVars.accent}`,
        outlineOffset: staticVars.focusRing.offset,
      },
      '&[data-invalid]:has(> input:focus-visible)': { outlineColor: colorVars.danger.solid },
    },
    '@media': {
      '(prefers-reduced-motion: reduce)': { transition: 'none' },
      '(forced-colors: active)': {
        selectors: {
          // Not adjusted: forced colours paints a Canvas backplate behind adjusted text, which put HighlightText on white over the Highlight indicator.
          '&[data-checked]': { color: 'HighlightText', forcedColorAdjust: 'none' },
          '&:has(> input:focus-visible)': { outlineColor: 'Highlight' },
          '&[data-disabled]': { color: 'GrayText' },
        },
      },
    },
  },
  'segmented-control-item',
);

// The static fill: until the indicator has measured (no script yet, or the server HTML) the
// checked segment paints the indicator colour and edge itself.
globalStyle(`${root}:not(:has([data-measured])) ${item}[data-checked]`, {
  backgroundColor: segmentedControlVars.indicatorBg,
  boxShadow: `inset 0 0 0 ${staticVars.borderWidth.hairline} ${segmentedControlVars.accent}`,
});
globalStyle(`${root}[data-disabled]:not(:has([data-measured])) ${item}[data-checked]`, {
  boxShadow: `inset 0 0 0 ${staticVars.borderWidth.hairline} ${colorVars.border.default}`,
});
globalStyle(`${root}:not(:has([data-measured])) ${item}[data-checked]`, {
  '@media': {
    '(forced-colors: active)': {
      backgroundColor: 'Highlight',
      forcedColorAdjust: 'none',
      color: 'HighlightText',
    },
  },
});
globalStyle(`${root}[data-disabled]:not(:has([data-measured])) ${item}[data-checked]`, {
  '@media': {
    '(forced-colors: active)': { backgroundColor: 'Canvas', color: 'GrayText' },
  },
});

/** The native radio: laid over the whole segment at zero opacity, never removed (the shared toggle input recipe, written out). */
globalStyle(`${item} > input`, {
  position: 'absolute',
  inset: 0,
  zIndex: 1,
  boxSizing: 'border-box',
  inlineSize: '100%',
  blockSize: '100%',
  margin: 0,
  padding: 0,
  opacity: 0,
  appearance: 'none',
  cursor: 'inherit',
});

/** The label that carries the content: text, an icon, or both (an icon-only segment has no text). */
globalStyle(`${item} > label`, {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '0.5em',
  minInlineSize: 0,
  whiteSpace: 'nowrap',
  color: 'inherit',
  cursor: 'inherit',
  pointerEvents: 'none',
});

/**
 * The sliding block, the `aria-hidden` span core renders inside the Root (its hook is the
 * reserved `data-panux-segmented-control-indicator` attribute). It sits on the padding box,
 * `inset-inline-start` is a LOGICAL offset, so the measured start (from the inline-start edge,
 * in the Root's own direction) is correct in LTR, in RTL by `dir` and by CSS `direction`, with
 * no `dir` selector to keep in sync. It is hidden until core has measured (`data-measured`).
 * Vertical swaps the axis: the start offset runs down and the size is the height.
 */
const indicator = `${root} > [data-panux-segmented-control-indicator]`;
globalStyle(indicator, {
  position: 'absolute',
  zIndex: 0,
  boxSizing: 'border-box',
  insetBlock: segmentedControlVars.padding,
  insetInlineStart: INDICATOR_START,
  inlineSize: INDICATOR_SIZE,
  borderStyle: 'solid',
  borderWidth: staticVars.borderWidth.hairline,
  borderColor: segmentedControlVars.accent,
  borderRadius: `calc(${segmentedControlVars.radius} - ${segmentedControlVars.padding})`,
  backgroundColor: segmentedControlVars.indicatorBg,
  pointerEvents: 'none',
  transitionProperty: 'inset-inline-start, inset-block-start, inline-size, block-size, background-color',
  transitionDuration: staticVars.duration.normal,
  transitionTimingFunction: staticVars.easing.standard,
});
globalStyle(`${indicator}:not([data-measured])`, { display: 'none' });
globalStyle(`${root}[data-orientation='vertical'] > [data-panux-segmented-control-indicator]`, {
  insetBlockStart: INDICATOR_START,
  insetBlockEnd: 'auto',
  insetInline: segmentedControlVars.padding,
  blockSize: INDICATOR_SIZE,
  inlineSize: 'auto',
});
globalStyle(`${root}[data-disabled] > [data-panux-segmented-control-indicator]`, {
  borderColor: colorVars.border.default,
});
globalStyle(indicator, {
  '@media': {
    '(prefers-reduced-motion: reduce)': { transition: 'none' },
    '(forced-colors: active)': {
      backgroundColor: 'Highlight',
      borderColor: 'Highlight',
      forcedColorAdjust: 'none',
    },
  },
});
globalStyle(`${root}[data-disabled] > [data-panux-segmented-control-indicator]`, {
  '@media': {
    '(forced-colors: active)': { backgroundColor: 'Canvas', borderColor: 'GrayText' },
  },
});

/**
 * ORDER MATTERS, as for the other controls: the base rule seeds every variable at one class
 * (0,1,0); each axis step reassigns the variables it owns at the same specificity, so it must
 * come AFTER `root`: variant (the track), then size, then radius, then colorScheme (the accent
 * and the text on it). The outline indicator (tint fill, default text) is a compound variant
 * (outline x scheme), emitted after every axis. `SegmentedControl.css.test.ts` pins that order.
 */
export const segmentedControlRecipe = recipe(
  {
    base: root,
    variants: {
      variant: {
        // Solid: the track is the subtle surface, the block is the scheme fill with its mark.
        solid: { vars: { [segmentedControlVars.bg]: colorVars.bg.subtle } },
        // Outline: the track is the page canvas, the block a scheme tint with a scheme edge.
        outline: { vars: { [segmentedControlVars.bg]: colorVars.bg.canvas } },
      },
      size: {
        sm: {
          vars: {
            [segmentedControlVars.height]: staticVars.control.height[SIZES.sm],
            [segmentedControlVars.fontSize]: staticVars.font.size[SIZES.sm],
          },
        },
        md: {
          vars: {
            [segmentedControlVars.height]: staticVars.control.height[SIZES.md],
            [segmentedControlVars.fontSize]: staticVars.font.size[SIZES.md],
          },
        },
        lg: {
          vars: {
            [segmentedControlVars.height]: staticVars.control.height[SIZES.lg],
            [segmentedControlVars.fontSize]: staticVars.font.size[SIZES.lg],
          },
        },
      },
      radius: {
        none: { vars: { [segmentedControlVars.radius]: staticVars.radius.none } },
        sm: { vars: { [segmentedControlVars.radius]: staticVars.radius.sm } },
        md: { vars: { [segmentedControlVars.radius]: staticVars.radius.md } },
        lg: { vars: { [segmentedControlVars.radius]: staticVars.radius.lg } },
        full: { vars: { [segmentedControlVars.radius]: staticVars.radius.full } },
      },
      colorScheme: {
        accent: {
          vars: {
            [segmentedControlVars.accent]: toggleSchemes.accent.fill,
            [segmentedControlVars.indicatorFg]: toggleSchemes.accent.mark,
          },
        },
        neutral: {
          vars: {
            [segmentedControlVars.accent]: toggleSchemes.neutral.fill,
            [segmentedControlVars.indicatorFg]: toggleSchemes.neutral.mark,
          },
        },
        danger: {
          vars: {
            [segmentedControlVars.accent]: toggleSchemes.danger.fill,
            [segmentedControlVars.indicatorFg]: toggleSchemes.danger.mark,
          },
        },
        success: {
          vars: {
            [segmentedControlVars.accent]: toggleSchemes.success.fill,
            [segmentedControlVars.indicatorFg]: toggleSchemes.success.mark,
          },
        },
        warning: {
          vars: {
            [segmentedControlVars.accent]: toggleSchemes.warning.fill,
            [segmentedControlVars.indicatorFg]: toggleSchemes.warning.mark,
          },
        },
      },
    },
    compoundVariants: SCHEMES.map((colorScheme) => ({
      variants: { variant: 'outline' as const, colorScheme },
      style: {
        vars: {
          [segmentedControlVars.indicatorBg]: controlSchemes[colorScheme].tint,
          [segmentedControlVars.indicatorFg]: colorVars.fg.default,
        },
      },
    })),
    // Written out (the F4 source guard reads this literal); SEGMENTED_CONTROL_DEFAULTS above is pinned to it by SegmentedControl.css.test.ts.
    defaultVariants: { variant: 'solid', size: 'md', radius: 'md', colorScheme: 'accent' },
  },
  // A debug id: without one the variant class names are generated as `undefined_...`.
  'segmented-control',
);

/** The segment's class (the Item). */
export const segmentedControlItem = item;

// No exported `RecipeVariants`: it breaks react-docgen-typescript's prop-table extraction, so
// `SegmentedControl.tsx` hand-declares its unions and `SegmentedControl.css.test.ts` pins them
// to the recipe keys.
