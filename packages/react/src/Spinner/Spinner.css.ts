import { createGlobalThemeContract, fallbackVar } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { spinnerRingRule } from '../styles/spinnerRing.css';

/**
 * Component-tier CSS variable contract for `Spinner`: `size`, the edge length of
 * the ring (`--panux-spinner-size`), and `thickness`, the width of its stroke
 * (`--panux-spinner-thickness`). There is no colour variable: the ring is drawn in
 * `currentColor`, so it follows the text colour of whatever holds it in every theme
 * and, because the system maps the text colour, in forced-colors mode.
 *
 * Same `createGlobalThemeContract` (NOT `createThemeContract`) reasoning as every
 * other component: `createThemeContract` would append a hash and turn
 * `--panux-spinner-size` into an undocumentable `--panux-spinner-size-<hash>`.
 *
 * The ring itself (border, open inline-end edge, the rotation and its reduced-motion
 * stop) comes from the shared `spinnerRingRule` fragment; this file declares no
 * keyframes of its own, so the built `index.css` keeps exactly one rotate-360
 * keyframes. The thickness seed is one eighth of the size (at least 1px), so every
 * size step keeps the same proportions.
 *
 * The public `size` union is hand-declared in `Spinner.tsx`, not derived via
 * `RecipeVariants`, which breaks `react-docgen-typescript`'s prop extraction.
 */
const SPINNER_VAR_NAMES = {
  size: 'panux-spinner-size',
  thickness: 'panux-spinner-thickness',
} as const;

export const spinnerVars = createGlobalThemeContract(SPINNER_VAR_NAMES);

/** The seeded defaults: the size inherits the surrounding text (1em), the stroke is an eighth of it. */
export const spinnerSeeds = {
  size: '1em',
  thickness: `max(1px, calc(${spinnerVars.size} / 8))`,
} as const;

/** Recipe defaults, declared once and exported so the component never repeats them as prop defaults. */
export const SPINNER_DEFAULTS = {
  size: 'inherit',
} as const;

export const spinnerRecipe = recipe(
  {
    base: {
      ...spinnerRingRule({
        size: fallbackVar(spinnerVars.size, '1em'),
        thickness: fallbackVar(spinnerVars.thickness, spinnerSeeds.thickness),
      }),
      vars: {
        [spinnerVars.size]: spinnerSeeds.size,
        [spinnerVars.thickness]: spinnerSeeds.thickness,
      },
      // Inline, and centred on the text line whatever the size: the drop is 0.375em minus half the ring,
      // so the ring centre sits 0.375em above the baseline (the line centre for the 1em default, which
      // the old fixed -0.125em drop only matched at that size). A flex parent ignores vertical-align.
      display: 'inline-block',
      verticalAlign: `calc(0.375em - ${spinnerVars.size} / 2)`,
    },
    variants: {
      size: {
        // The default: the base seed (1em) sizes it.
        inherit: {},
        sm: { vars: { [spinnerVars.size]: '1rem' } },
        md: { vars: { [spinnerVars.size]: '1.25rem' } },
        lg: { vars: { [spinnerVars.size]: '1.5rem' } },
      },
    },
    defaultVariants: SPINNER_DEFAULTS,
  },
  'spinner',
);
