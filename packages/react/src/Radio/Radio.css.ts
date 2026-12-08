import { colorVars } from '@panux-ui/tokens';
import {
  createGlobalThemeContract,
  globalStyle,
  style,
  type StyleRule,
} from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import {
  TOGGLE_CHECKED_FILL_SELECTOR,
  toggleControl,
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
 * Component-tier CSS variable contract for `Radio`: the eight values a consumer can
 * override per instance (`style`, a class, or a wrapper). There is no radius variable:
 * a radio is always round. It is `createGlobalThemeContract` (not `createThemeContract`)
 * so the documented names stay hash-free, as for `Checkbox`.
 *
 * Every default is seeded by the shared toggle fragment (`../styles/toggle.ts`) from
 * SEMANTIC tokens, never a primitive.
 */
const RADIO_VAR_NAMES = {
  bg: 'panux-radio-bg',
  borderColor: 'panux-radio-border-color',
  accent: 'panux-radio-accent',
  mark: 'panux-radio-mark',
  size: 'panux-radio-size',
  gap: 'panux-radio-gap',
  fontSize: 'panux-radio-font-size',
  markSize: 'panux-radio-mark-size',
} as const;

export const radioVars = createGlobalThemeContract(RADIO_VAR_NAMES);

/**
 * The single source of the default axis values: `defaultVariants` below reads it, so
 * the two can never drift. Defaults live in the recipe, never as a prop default. The
 * variant default is `outline` (a transparent ring), unlike the Checkbox.
 */
export const RADIO_DEFAULTS = {
  variant: 'outline',
  size: 'md',
  colorScheme: 'accent',
} as const;

const root = style(toggleRoot(radioVars, 'radio'));

/**
 * ORDER MATTERS, as in `Checkbox.css.ts`: the base rule seeds every variable at one
 * class, so the axis steps (variant, then size, then colorScheme) must follow it.
 * `scripts/verify-css-forms.test.ts` pins that order on the built CSS.
 */
export const radioRecipe = recipe(
  {
    base: root,
    variants: {
      variant: {
        solid: toggleVariant(radioVars, 'solid'),
        outline: toggleVariant(radioVars, 'outline'),
      },
      size: {
        sm: toggleSizeVars(radioVars, 'sm', 'radio'),
        md: toggleSizeVars(radioVars, 'md', 'radio'),
        lg: toggleSizeVars(radioVars, 'lg', 'radio'),
      },
      colorScheme: {
        accent: toggleScheme(radioVars, 'accent'),
        neutral: toggleScheme(radioVars, 'neutral'),
        danger: toggleScheme(radioVars, 'danger'),
        success: toggleScheme(radioVars, 'success'),
        warning: toggleScheme(radioVars, 'warning'),
      },
    },
    defaultVariants: RADIO_DEFAULTS,
  },
  // A debug id: without one the variant class names are generated as `undefined_...`.
  'radio',
);

/** The native input laid over the Item at zero opacity (the hit area). */
export const radioInput = style(toggleInput());

/**
 * The visible ring. The toggle look decision (2026-12-06): a checked radio is a ring
 * with a smaller dot, not a filled disc. The shared control paints the scheme fill
 * behind a checked box, so the checked step is replaced here: the edge and the dot
 * take the accent and the unchecked fill stays. The dot is the shared glyph (half the
 * grid) at 0.75 of the ring, so it is about 37% of the ring's edge. Forced colors keep
 * the shared Highlight fill with a HighlightText dot.
 */
function radioControlRule(): StyleRule {
  const base = toggleControl(radioVars, root, 'radio');
  const selectors: NonNullable<StyleRule['selectors']> = {};
  for (const [key, value] of Object.entries(base.selectors ?? {})) {
    if (key === TOGGLE_CHECKED_FILL_SELECTOR) {
      selectors['&[data-checked]'] = { borderColor: radioVars.accent, color: radioVars.accent };
    } else {
      selectors[key] = value;
    }
  }
  // A checked radio that is invalid keeps the danger edge and gets the danger dot.
  selectors['&[data-checked][data-invalid]'] = { color: colorVars.danger.solid };
  if (!(TOGGLE_CHECKED_FILL_SELECTOR in (base.selectors ?? {}))) {
    throw new Error('toggleControl no longer emits the checked fill rule Radio replaces.');
  }
  return { ...base, selectors };
}

export const radioControl = style(radioControlRule());

/** The dot holder; the Indicator is hidden by the shared mark rule until `data-checked`. */
export const radioIndicator = style(toggleMark(radioVars));

export const radioLabel = style(toggleLabel());
// A link or button inside the label is lifted above the Input overlay so it takes its own click.
for (const [selector, rule] of toggleLabelInteractiveRules(radioLabel)) {
  globalStyle(selector, rule);
}

/**
 * The group wrapper: a flex column, or a row (wrapping) for a horizontal group.
 * Layout only; the state is read from `data-orientation`.
 */
export const radioGroup = style(toggleGroup());

// No exported `RecipeVariants`: it breaks react-docgen-typescript's prop-table extraction, so
// `Radio.tsx` hand-declares its unions and `Radio.css.test.ts` pins them to the recipe keys.
