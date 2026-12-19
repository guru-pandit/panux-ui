import { colorVars, staticVars } from '@panux-ui/tokens';
import { createGlobalThemeContract, fallbackVar } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { kbdRule } from '../styles/kbd';

/**
 * Component-tier CSS variable contract for `Kbd`: eight variables, fixed by the
 * approved D1 plan: `color`, `background`, `borderColor`, `borderWidth`,
 * `edgeWidth` (the block-end edge, thicker than the others so a key reads as
 * raised), `radius`, `paddingInline` and `fontSize`. There is no `radius` AXIS
 * (the variable is the escape hatch) and no colour axis.
 *
 * Same `createGlobalThemeContract` (NOT `createThemeContract`) reasoning as every
 * other component: `createThemeContract` routes through this package's `identifiers`
 * option, which appends a hash and would turn `--panux-kbd-color` into an
 * undocumentable `--panux-kbd-color-<hash>`.
 *
 * The base rule SEEDS every variable (so a nested key never inherits an outer
 * override by accident) and reads each one through `fallbackVar(var, <the same
 * default>)`. The properties come from the shared `kbdRule` factory in
 * `../styles/kbd`, which `Prose` also calls with its own token values: the factory
 * emits the `border` SHORTHAND and then thickens the block-end edge, so the G-P11
 * cascade-subset guard sees every property Prose declares for `kbd` declared here
 * too (a shorthand covers its longhands, not the reverse). Variant and size steps
 * only reassign variables; they never declare a property.
 *
 * Everything is logical (`padding-inline`, `border-block-end-width`), so a key flips
 * with the text direction. Symbols are never mirrored. Under forced colours the key
 * takes `Canvas` and `CanvasText` and keeps its edge (the border widths are not
 * touched), so a key stays visible when every authored colour is replaced.
 *
 * The public unions are hand-declared in `Kbd.tsx`, not derived via
 * `RecipeVariants`, which breaks `react-docgen-typescript`'s prop extraction.
 */
const KBD_VAR_NAMES = {
  color: 'panux-kbd-color',
  background: 'panux-kbd-background',
  borderColor: 'panux-kbd-border-color',
  borderWidth: 'panux-kbd-border-width',
  edgeWidth: 'panux-kbd-edge-width',
  radius: 'panux-kbd-radius',
  paddingInline: 'panux-kbd-padding-inline',
  fontSize: 'panux-kbd-font-size',
} as const;

export const kbdVars = createGlobalThemeContract(KBD_VAR_NAMES);

/**
 * The seeded defaults, one place: the base rule seeds them into the variables and
 * reads them back as the `fallbackVar` fallbacks. Exported so the recipe test can
 * pin them to the tokens `Prose` uses for the same element.
 */
export const kbdSeeds = {
  color: colorVars.fg.default,
  background: colorVars.bg.subtle,
  borderColor: colorVars.border.default,
  borderWidth: staticVars.borderWidth.hairline,
  edgeWidth: staticVars.borderWidth.thin,
  radius: staticVars.radius.sm,
  paddingInline: staticVars.space['1'],
  // em-relative so a key fits any surrounding text size; `size` reassigns it.
  fontSize: '0.875em',
} as const;

/**
 * Recipe defaults, declared once and exported so the component never repeats them
 * as prop defaults.
 */
export const KBD_DEFAULTS = {
  variant: 'raised',
  size: 'md',
} as const;

export const kbdRecipe = recipe({
  base: [
    kbdRule({
      fontFamily: staticVars.font.family.mono,
      paddingInline: fallbackVar(kbdVars.paddingInline, kbdSeeds.paddingInline),
      border: `${fallbackVar(kbdVars.borderWidth, kbdSeeds.borderWidth)} solid ${fallbackVar(
        kbdVars.borderColor,
        kbdSeeds.borderColor,
      )}`,
      borderBlockEndWidth: fallbackVar(kbdVars.edgeWidth, kbdSeeds.edgeWidth),
      borderRadius: fallbackVar(kbdVars.radius, kbdSeeds.radius),
      backgroundColor: fallbackVar(kbdVars.background, kbdSeeds.background),
      color: fallbackVar(kbdVars.color, kbdSeeds.color),
    }),
    {
      boxSizing: 'border-box',
      fontSize: fallbackVar(kbdVars.fontSize, kbdSeeds.fontSize),
      lineHeight: 'inherit',
      whiteSpace: 'nowrap',
      vars: {
        [kbdVars.color]: kbdSeeds.color,
        [kbdVars.background]: kbdSeeds.background,
        [kbdVars.borderColor]: kbdSeeds.borderColor,
        [kbdVars.borderWidth]: kbdSeeds.borderWidth,
        [kbdVars.edgeWidth]: kbdSeeds.edgeWidth,
        [kbdVars.radius]: kbdSeeds.radius,
        [kbdVars.paddingInline]: kbdSeeds.paddingInline,
        [kbdVars.fontSize]: kbdSeeds.fontSize,
      },
      // Forced colours replace authored colours: the key takes the system pair and
      // keeps its edge (no width is touched here).
      '@media': {
        '(forced-colors: active)': {
          backgroundColor: 'Canvas',
          color: 'CanvasText',
          borderColor: 'CanvasText',
        },
      },
    },
  ],
  variants: {
    // Every step below ONLY reassigns variables; the properties that read them are
    // declared once in `base`.
    variant: {
      // Default: today's Prose key, a filled surface with a thicker block-end edge.
      raised: {
        vars: {
          [kbdVars.background]: kbdSeeds.background,
          [kbdVars.borderColor]: kbdSeeds.borderColor,
          [kbdVars.edgeWidth]: kbdSeeds.edgeWidth,
        },
      },
      // Transparent surface and an even border: flat, on any background.
      outline: {
        vars: {
          [kbdVars.background]: 'transparent',
          [kbdVars.borderColor]: kbdSeeds.borderColor,
          [kbdVars.edgeWidth]: kbdVars.borderWidth,
        },
      },
      // Filled surface with an invisible, even border: the border box stays, so
      // switching variant never reflows text.
      subtle: {
        vars: {
          [kbdVars.background]: kbdSeeds.background,
          [kbdVars.borderColor]: 'transparent',
          [kbdVars.edgeWidth]: kbdVars.borderWidth,
        },
      },
    },
    size: {
      sm: { vars: { [kbdVars.fontSize]: '0.75em' } },
      md: { vars: { [kbdVars.fontSize]: '0.875em' } },
      lg: { vars: { [kbdVars.fontSize]: '1em' } },
    },
  },
  defaultVariants: KBD_DEFAULTS,
});
