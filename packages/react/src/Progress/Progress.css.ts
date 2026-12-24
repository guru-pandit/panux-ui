import { colorVars, staticVars } from '@panux-ui/tokens';
import {
  createGlobalThemeContract,
  fallbackVar,
  keyframes,
  style,
  type StyleRule,
} from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { controlSchemes, type ControlScheme } from '../styles/control';

/**
 * Component-tier CSS variable contract for `Progress`: `trackBg` (`--panux-progress-track-bg`),
 * `indicatorBg` (`--panux-progress-indicator-bg`), `height` (`--panux-progress-height`),
 * `radius` (`--panux-progress-radius`), `gap` (`--panux-progress-gap`, between the label row and
 * the track), `fontSize` (`--panux-progress-font-size`, the label and the value text) and `value`
 * (`--panux-progress-value`). The last is the filled fraction as a unitless 0 to 1 number and is
 * NOT seeded here: the Root writes it inline (the one genuinely dynamic value), and the Indicator
 * reads it with fallback 0 (`calc(var(--panux-progress-value, 0) * 100%)`).
 *
 * Same `createGlobalThemeContract` (NOT `createThemeContract`) reasoning as every other
 * component: `createThemeContract` would append a hash to the variable names. The Root recipe
 * SEEDS every component variable in its base rule (a nested Root never inherits an outer one) and
 * the parts read through `fallbackVar(var, <the same default>)`, so a part rendered outside a Root
 * keeps the default look and never breaks.
 *
 * The fill is `inline-size`, never `width` or a `transform`, so a right-to-left layout fills from
 * the inline-start edge with no rule; it eases on `inline-size` with the `duration.normal` token
 * (under reduced motion that token collapses, so the bar jumps). The indeterminate segment is a
 * 40% wide box that sweeps `inset-inline-start` with its own keyframes and a LITERAL period (a
 * duration token would collapse to 0.01ms under reduced motion and flicker an infinite loop);
 * reduced motion stops the animation and parks the segment centred. Paint: the indicator comes from
 * `controlSchemes[scheme].accent` (warning is `warning.text`, neutral is `fg.muted`, the pinned
 * control.test.ts rows), the track from `neutral.bg`. Forced colours flatten both, so the
 * Indicator opts out with `forced-color-adjust: none` and a `Highlight` fill and the Track gets a
 * `CanvasText` edge.
 *
 * The public unions are hand-declared in `Progress.tsx`, not derived via `RecipeVariants`, which
 * breaks `react-docgen-typescript`'s prop extraction.
 */
const PROGRESS_VAR_NAMES = {
  trackBg: 'panux-progress-track-bg',
  indicatorBg: 'panux-progress-indicator-bg',
  height: 'panux-progress-height',
  radius: 'panux-progress-radius',
  gap: 'panux-progress-gap',
  fontSize: 'panux-progress-font-size',
  value: 'panux-progress-value',
} as const;

export const progressVars = createGlobalThemeContract(PROGRESS_VAR_NAMES);

/** The seeded defaults, one place: the Root seeds them and every part reads them back as fallbacks. */
export const progressSeeds = {
  trackBg: colorVars.neutral.bg,
  indicatorBg: controlSchemes.accent.accent,
  height: '0.5rem',
  radius: staticVars.radius.full,
  gap: staticVars.space['2'],
  fontSize: staticVars.font.size.sm,
} as const;

/** Recipe defaults, declared once and exported so the component never repeats them as prop defaults. */
export const PROGRESS_DEFAULTS = {
  size: 'md',
  colorScheme: 'accent',
  radius: 'full',
} as const;

/** The indeterminate sweep: its own keyframes (not the shared rotate-360). */
const sweep = keyframes({
  from: { insetInlineStart: '-40%' },
  to: { insetInlineStart: '100%' },
});

const read = {
  trackBg: fallbackVar(progressVars.trackBg, progressSeeds.trackBg),
  indicatorBg: fallbackVar(progressVars.indicatorBg, progressSeeds.indicatorBg),
  height: fallbackVar(progressVars.height, progressSeeds.height),
  radius: fallbackVar(progressVars.radius, progressSeeds.radius),
  gap: fallbackVar(progressVars.gap, progressSeeds.gap),
  fontSize: fallbackVar(progressVars.fontSize, progressSeeds.fontSize),
};

const sizeHeights = { sm: '0.25rem', md: '0.5rem', lg: '0.75rem' } as const;

const schemeVariants = Object.fromEntries(
  (Object.keys(controlSchemes) as ControlScheme[]).map((scheme) => [
    scheme,
    { vars: { [progressVars.indicatorBg]: controlSchemes[scheme].accent } },
  ]),
) as Record<ControlScheme, StyleRule>;

/**
 * The Root: a grid with the label and the value text in a row above the track. Label and value
 * text are placed in the first row (columns one and two); the track spans both columns and falls
 * to the next free row, so a bar with no label has no empty row and no extra gap.
 */
export const progressRootRecipe = recipe(
  {
    base: {
      vars: {
        [progressVars.trackBg]: progressSeeds.trackBg,
        [progressVars.indicatorBg]: progressSeeds.indicatorBg,
        [progressVars.height]: progressSeeds.height,
        [progressVars.radius]: progressSeeds.radius,
        [progressVars.gap]: progressSeeds.gap,
        [progressVars.fontSize]: progressSeeds.fontSize,
      },
      display: 'grid',
      gridTemplateColumns: 'minmax(0, 1fr) auto',
      gap: read.gap,
      alignItems: 'baseline',
      fontSize: read.fontSize,
    },
    variants: {
      size: {
        sm: { vars: { [progressVars.height]: sizeHeights.sm } },
        md: { vars: { [progressVars.height]: sizeHeights.md } },
        lg: { vars: { [progressVars.height]: sizeHeights.lg } },
      },
      colorScheme: schemeVariants,
      radius: {
        none: { vars: { [progressVars.radius]: staticVars.radius.none } },
        sm: { vars: { [progressVars.radius]: staticVars.radius.sm } },
        md: { vars: { [progressVars.radius]: staticVars.radius.md } },
        lg: { vars: { [progressVars.radius]: staticVars.radius.lg } },
        full: { vars: { [progressVars.radius]: staticVars.radius.full } },
      },
    },
    defaultVariants: PROGRESS_DEFAULTS,
  },
  'progress',
);

const rootBase = progressRootRecipe.classNames.base;

/** The track: the groove the indicator fills. Clips the indicator to the rounded shape. */
export const progressTrackStyle = style({
  gridColumn: '1 / -1',
  position: 'relative',
  overflow: 'hidden',
  boxSizing: 'border-box',
  blockSize: read.height,
  borderRadius: read.radius,
  backgroundColor: read.trackBg,
  '@media': {
    '(forced-colors: active)': {
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: 'CanvasText',
    },
  },
});

/**
 * The indicator: fills the track from the inline-start edge. Indeterminate (the Root carries
 * `data-indeterminate`) it becomes a 40% segment that sweeps; the selector goes through the Root so
 * the Indicator needs no state of its own.
 */
export const progressIndicatorStyle = style({
  blockSize: '100%',
  inlineSize: `calc(${fallbackVar(progressVars.value, '0')} * 100%)`,
  borderRadius: 'inherit',
  backgroundColor: read.indicatorBg,
  transitionProperty: 'inline-size',
  transitionDuration: staticVars.duration.normal,
  transitionTimingFunction: staticVars.easing.standard,
  selectors: {
    [`.${rootBase}[data-indeterminate] &`]: {
      position: 'absolute',
      insetBlockStart: 0,
      inlineSize: '40%',
      animation: `${sweep} 1.4s ease-in-out infinite`,
    },
  },
  '@media': {
    '(prefers-reduced-motion: reduce)': {
      selectors: {
        [`.${rootBase}[data-indeterminate] &`]: {
          animation: 'none',
          insetInlineStart: '30%',
        },
      },
    },
    '(forced-colors: active)': {
      forcedColorAdjust: 'none',
      backgroundColor: 'Highlight',
    },
  },
});

/** The label: the visible name, first row, inline-start column. */
export const progressLabelStyle = style({
  gridRow: 1,
  gridColumn: 1,
  minInlineSize: 0,
  fontSize: read.fontSize,
  color: colorVars.fg.default,
});

/** The value text: first row, inline-end column, tabular figures so the width does not jitter. */
export const progressValueTextStyle = style({
  gridRow: 1,
  gridColumn: 2,
  fontSize: read.fontSize,
  color: colorVars.fg.muted,
  fontVariantNumeric: 'tabular-nums',
});
