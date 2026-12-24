import { colorVars, staticVars } from '@panux-ui/tokens';
import { createGlobalThemeContract, fallbackVar, globalStyle, keyframes } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';

/**
 * Component-tier CSS variable contract for `Skeleton`: `bg`, the fill
 * (`--panux-skeleton-bg`), `radius`, the corner radius (`--panux-skeleton-radius`),
 * `inlineSize` (`--panux-skeleton-inline-size`) and `blockSize`
 * (`--panux-skeleton-block-size`). The sizes only apply while the skeleton is
 * loading (`[data-loading]`); once loaded the box is whatever its children make it.
 *
 * Same `createGlobalThemeContract` (NOT `createThemeContract`) reasoning as every
 * other component: `createThemeContract` would append a hash and turn
 * `--panux-skeleton-bg` into an undocumentable `--panux-skeleton-bg-<hash>`.
 *
 * The fill is `neutral.bg` (about 1.11:1 on the canvas, decorative and not
 * contrast-gated). The pulse is an opacity animation with its own keyframes and a
 * literal period (a duration token would collapse to 0.01ms under reduced motion
 * and turn the infinite loop into a flicker); reduced motion leaves the static
 * fill. There is no gradient shimmer, so a right-to-left layout needs no rule. In
 * forced colours the fill is flattened by the system, so a 1px GrayText edge marks
 * the box.
 *
 * The public `variant` and `radius` unions are hand-declared in `Skeleton.tsx`, not
 * derived via `RecipeVariants`, which breaks `react-docgen-typescript`'s prop
 * extraction.
 */
const SKELETON_VAR_NAMES = {
  bg: 'panux-skeleton-bg',
  radius: 'panux-skeleton-radius',
  inlineSize: 'panux-skeleton-inline-size',
  blockSize: 'panux-skeleton-block-size',
} as const;

export const skeletonVars = createGlobalThemeContract(SKELETON_VAR_NAMES);

/** The seeded defaults: the neutral fill, the md radius and a full-width, one-line box. */
export const skeletonSeeds = {
  bg: colorVars.neutral.bg,
  radius: staticVars.radius.md,
  inlineSize: '100%',
  blockSize: '1em',
} as const;

/** Recipe defaults, declared once and exported so the component never repeats them as prop defaults. */
export const SKELETON_DEFAULTS = {
  variant: 'rect',
  radius: 'md',
} as const;

/** The opacity pulse: its own keyframes (an opacity animation, not the shared rotate-360). */
const pulse = keyframes({ '50%': { opacity: 0.5 } });

const read = {
  bg: fallbackVar(skeletonVars.bg, skeletonSeeds.bg),
  radius: fallbackVar(skeletonVars.radius, skeletonSeeds.radius),
  inlineSize: fallbackVar(skeletonVars.inlineSize, skeletonSeeds.inlineSize),
  blockSize: fallbackVar(skeletonVars.blockSize, skeletonSeeds.blockSize),
};

export const skeletonRecipe = recipe(
  {
    base: {
      vars: {
        [skeletonVars.bg]: skeletonSeeds.bg,
        [skeletonVars.radius]: skeletonSeeds.radius,
        [skeletonVars.inlineSize]: skeletonSeeds.inlineSize,
        [skeletonVars.blockSize]: skeletonSeeds.blockSize,
      },
      display: 'block',
      boxSizing: 'border-box',
      borderRadius: read.radius,
      selectors: {
        '&[data-loading]': {
          position: 'relative',
          inlineSize: read.inlineSize,
          blockSize: read.blockSize,
          backgroundColor: read.bg,
          // Bare text children paint nothing (`> *` below only reaches elements).
          color: 'transparent',
          animation: `${pulse} 1.6s ease-in-out infinite`,
        },
      },
      '@media': {
        '(prefers-reduced-motion: reduce)': {
          selectors: {
            '&[data-loading]': { animation: 'none' },
          },
        },
        '(forced-colors: active)': {
          selectors: {
            '&[data-loading]': {
              // Keep the transparent text colour: forced colours would otherwise restore the system one.
              forcedColorAdjust: 'none',
              backgroundColor: 'transparent',
              border: '1px solid GrayText',
            },
          },
        },
      },
    },
    variants: {
      variant: {
        // A one-line text box: the seeded 1em block size, full width.
        text: {},
        // A block that fills the inline axis; its children (or a height) size it.
        rect: {
          vars: { [skeletonVars.blockSize]: 'auto' },
          selectors: { '&[data-loading]': { minBlockSize: '1em' } },
        },
        // A square: the block size follows the inline size.
        circle: {
          vars: {
            [skeletonVars.inlineSize]: '2.5rem',
            [skeletonVars.blockSize]: 'auto',
            [skeletonVars.radius]: staticVars.radius.full,
          },
          selectors: { '&[data-loading]': { aspectRatio: '1' } },
        },
      },
      radius: {
        none: { vars: { [skeletonVars.radius]: staticVars.radius.none } },
        sm: { vars: { [skeletonVars.radius]: staticVars.radius.sm } },
        md: { vars: { [skeletonVars.radius]: staticVars.radius.md } },
        lg: { vars: { [skeletonVars.radius]: staticVars.radius.lg } },
        full: { vars: { [skeletonVars.radius]: staticVars.radius.full } },
      },
    },
    defaultVariants: SKELETON_DEFAULTS,
  },
  'skeleton',
);

// The children keep their layout (they size the box) but paint nothing: elements through visibility,
// bare text through the transparent colour on the box itself.
globalStyle(`${skeletonRecipe.classNames.base}[data-loading] > *`, {
  visibility: 'hidden',
});
