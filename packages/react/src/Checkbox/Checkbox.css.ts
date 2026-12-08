import { staticVars } from '@panux-ui/tokens';
import { createGlobalThemeContract, globalStyle, style } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import {
  toggleControl,
  toggleGlyphRules,
  toggleGroup,
  toggleInput,
  toggleLabel,
  toggleLabelInteractiveRules,
  toggleMark,
  toggleRoot,
  toggleScheme,
  toggleSizeVars,
  toggleVariant,
} from '../styles/toggle';

/**
 * Component-tier CSS variable contract for `Checkbox`: the nine values a consumer
 * can override per instance (`style`, a class, or a wrapper). It is
 * `createGlobalThemeContract` (not `createThemeContract`) for the same reason as
 * `Input` and `Button`: the contract returns `var(--<name>)` for exactly the
 * literal written, so the documented names stay hash-free.
 *
 * Every default is seeded by the shared toggle fragment (`../styles/toggle.ts`)
 * from SEMANTIC tokens, never a primitive, so a theme change moves the checkbox
 * with no edit here.
 */
const CHECKBOX_VAR_NAMES = {
  bg: 'panux-checkbox-bg',
  borderColor: 'panux-checkbox-border-color',
  accent: 'panux-checkbox-accent',
  mark: 'panux-checkbox-mark',
  size: 'panux-checkbox-size',
  gap: 'panux-checkbox-gap',
  fontSize: 'panux-checkbox-font-size',
  radius: 'panux-checkbox-radius',
  markSize: 'panux-checkbox-mark-size',
} as const;

export const checkboxVars = createGlobalThemeContract(CHECKBOX_VAR_NAMES);

/**
 * The single source of the default axis values: `defaultVariants` below reads it,
 * so the two can never drift. Defaults live in the recipe, never as a prop default.
 */
export const CHECKBOX_DEFAULTS = {
  variant: 'solid',
  size: 'md',
  radius: 'sm',
  colorScheme: 'accent',
} as const;

const root = style(toggleRoot(checkboxVars, 'checkbox'));

/**
 * ORDER MATTERS. The fragment's base rule seeds every variable at one class
 * (0,1,0); each axis step below reassigns the variables it owns at the same
 * specificity, so it must come AFTER `root`: variant (unchecked fill), then size,
 * then radius, then colorScheme. vanilla-extract emits the recipe base first and
 * the variant axes in declaration order, and `scripts/verify-css-forms.test.ts`
 * pins that order on the built CSS.
 */
export const checkboxRecipe = recipe(
  {
    base: root,
    variants: {
      variant: {
        solid: toggleVariant(checkboxVars, 'solid'),
        outline: toggleVariant(checkboxVars, 'outline'),
      },
      size: {
        sm: toggleSizeVars(checkboxVars, 'sm', 'checkbox'),
        md: toggleSizeVars(checkboxVars, 'md', 'checkbox'),
        lg: toggleSizeVars(checkboxVars, 'lg', 'checkbox'),
      },
      radius: {
        none: { vars: { [checkboxVars.radius]: staticVars.radius.none } },
        sm: { vars: { [checkboxVars.radius]: staticVars.radius.sm } },
        md: { vars: { [checkboxVars.radius]: staticVars.radius.md } },
        lg: { vars: { [checkboxVars.radius]: staticVars.radius.lg } },
        full: { vars: { [checkboxVars.radius]: staticVars.radius.full } },
      },
      colorScheme: {
        accent: toggleScheme(checkboxVars, 'accent'),
        neutral: toggleScheme(checkboxVars, 'neutral'),
        danger: toggleScheme(checkboxVars, 'danger'),
        success: toggleScheme(checkboxVars, 'success'),
        warning: toggleScheme(checkboxVars, 'warning'),
      },
    },
    defaultVariants: CHECKBOX_DEFAULTS,
  },
  // A debug id: without one the variant class names are generated as `undefined_...`.
  'checkbox',
);

/** The native input laid over the Root at zero opacity (the hit area). */
export const checkboxInput = style(toggleInput());

/** The visible box. Takes the Root's class for the focus-ring and hover selectors. */
export const checkboxControl = style(toggleControl(checkboxVars, root, 'checkbox'));

/** The glyph holder, with the check-or-dash choice made by CSS from `data-indeterminate`. */
export const checkboxIndicator = style(toggleMark(checkboxVars));
for (const [selector, rule] of toggleGlyphRules(checkboxIndicator)) globalStyle(selector, rule);

export const checkboxLabel = style(toggleLabel());
// A link or button inside the label is lifted above the Input overlay so it takes its own click.
for (const [selector, rule] of toggleLabelInteractiveRules(checkboxLabel)) {
  globalStyle(selector, rule);
}

/**
 * The group wrapper: a flex column, or a row (wrapping) for a horizontal group.
 * Layout only; the state is read from `data-orientation`.
 */
export const checkboxGroup = style(toggleGroup());

// No exported `RecipeVariants`: it breaks react-docgen-typescript's prop-table extraction, so
// `Checkbox.tsx` hand-declares its unions and `Checkbox.css.test.ts` pins them to the recipe keys.
