import { staticVars } from '@panux-ui/tokens';
import { createGlobalThemeContract, style } from '@vanilla-extract/css';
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
 * Component-tier CSS variable contract for `Input`: the nine values a consumer
 * can override per instance (`style`, a class, or a wrapper). Same
 * `createGlobalThemeContract` (not `createThemeContract`) reasoning as `Button`
 * and `Link`: the contract returns `var(--<name>)` for exactly the literal
 * written, so the documented names stay hash-free.
 *
 * Every default is seeded by the shared text-control fragment
 * (`../styles/control.ts`) from SEMANTIC tokens (`colorVars`/`staticVars`),
 * never a primitive, so a theme change moves the input with no edit here.
 * `Textarea` calls the same fragment with its own `--panux-textarea-*` contract.
 */
const INPUT_VAR_NAMES = {
  bg: 'panux-input-bg',
  fg: 'panux-input-fg',
  placeholder: 'panux-input-placeholder',
  borderColor: 'panux-input-border-color',
  radius: 'panux-input-radius',
  height: 'panux-input-height',
  paddingInline: 'panux-input-padding-inline',
  fontSize: 'panux-input-font-size',
  accent: 'panux-input-accent',
} as const;

export const inputVars = createGlobalThemeContract(INPUT_VAR_NAMES);

/**
 * The root class, a plain `style()` over the shared control fragment: the box,
 * the focus ring, every state selector (`data-invalid`, `data-disabled`,
 * `data-readonly`, `data-validating`), the forced-colors and coarse-pointer
 * rules, and the default values of the nine variables.
 */
const root = style(controlStyle(inputVars));

/**
 * ORDER MATTERS. The fragment's base rule seeds every variable at one class
 * (0,1,0); each axis step below reassigns the variables it owns at the same
 * specificity, so it must come AFTER `root` in the stylesheet: variant (fill),
 * then size (height, padding, font size), then radius, then colorScheme (the accent
 * variable). The subtle tint of a scheme is a compound variant (subtle x scheme),
 * emitted after every axis. vanilla-extract emits the recipe base first and the
 * variant axes in declaration order, and `Input.css.test.ts` pins that order.
 */

/**
 * The single source of the default axis values: `defaultVariants` below reads it
 * and so does `Input.tsx` (the internal `data-panux-control` hook names the
 * resolved values), so the two can never drift.
 */
export const INPUT_DEFAULTS = {
  variant: 'outline',
  size: 'md',
  radius: 'md',
  colorScheme: 'accent',
} as const;

const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const satisfies readonly ControlScheme[];
export const inputRecipe = recipe(
  {
    base: root,
    variants: {
      variant: {
        outline: controlVariant(inputVars, 'outline'),
        subtle: controlVariant(inputVars, 'subtle'),
      },
      size: {
        sm: controlSizeVars(inputVars, 'sm'),
        md: controlSizeVars(inputVars, 'md'),
        lg: controlSizeVars(inputVars, 'lg'),
      },
      radius: {
        none: { vars: { [inputVars.radius]: staticVars.radius.none } },
        sm: { vars: { [inputVars.radius]: staticVars.radius.sm } },
        md: { vars: { [inputVars.radius]: staticVars.radius.md } },
        lg: { vars: { [inputVars.radius]: staticVars.radius.lg } },
        full: { vars: { [inputVars.radius]: staticVars.radius.full } },
      },
      // The accent variable (focus ring and hover edge), one value per scheme.
      colorScheme: {
        accent: controlScheme(inputVars, 'accent'),
        neutral: controlScheme(inputVars, 'neutral'),
        danger: controlScheme(inputVars, 'danger'),
        success: controlScheme(inputVars, 'success'),
        warning: controlScheme(inputVars, 'warning'),
      },
    },
    // The scheme tint applies to the subtle variant only; the disabled fill
    // (controlVariant, 0,2,0) still beats it.
    compoundVariants: SCHEMES.map((colorScheme) => ({
      variants: { variant: 'subtle' as const, colorScheme },
      style: controlSchemeTint(inputVars, colorScheme),
    })),
    defaultVariants: INPUT_DEFAULTS,
  },
  // A debug id: without one the variant class names are generated as
  // `undefined_...`. Class names are not API.
  'input',
);

// No exported `InputVariants = RecipeVariants<typeof inputRecipe>`: every
// RecipeVariants-derived shape breaks react-docgen-typescript's prop-table
// extraction, so `Input.tsx` hand-declares its unions and `Input.css.test.ts`
// pins them to the recipe keys.
