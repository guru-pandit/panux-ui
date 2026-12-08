import { colorVars, staticVars } from '@panux-ui/tokens';
import {
  createGlobalThemeContract,
  globalStyle,
  keyframes,
  style,
  type StyleRule,
} from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import {
  toggleControl,
  toggleInput,
  toggleLabel,
  toggleLabelInteractiveRules,
  toggleRoot,
  toggleScheme,
  toggleSizeVars,
  toggleThumb,
  type ToggleVars,
} from '../styles/toggle';

/**
 * Component-tier CSS variable contract for `Switch`: the nine values a consumer can
 * override per instance (`style`, a class, or a wrapper). It is
 * `createGlobalThemeContract` (not `createThemeContract`) for the same reason as
 * `Checkbox`: the documented names stay hash-free. The shared toggle fragment calls
 * the thumb colour `mark`; the documented name is `--panux-switch-thumb`.
 *
 * Every default is seeded by the shared toggle fragment (`../styles/toggle.ts`) from
 * SEMANTIC tokens, never a primitive.
 */
const SWITCH_VAR_NAMES = {
  bg: 'panux-switch-bg',
  borderColor: 'panux-switch-border-color',
  accent: 'panux-switch-accent',
  thumb: 'panux-switch-thumb',
  size: 'panux-switch-size',
  width: 'panux-switch-width',
  gap: 'panux-switch-gap',
  fontSize: 'panux-switch-font-size',
  radius: 'panux-switch-radius',
} as const;

export const switchVars = createGlobalThemeContract(SWITCH_VAR_NAMES);

/** The contract in the shape the shared fragment reads (`thumb` is its `mark`). */
const toggleVars: ToggleVars = {
  bg: switchVars.bg,
  borderColor: switchVars.borderColor,
  accent: switchVars.accent,
  mark: switchVars.thumb,
  size: switchVars.size,
  width: switchVars.width,
  gap: switchVars.gap,
  fontSize: switchVars.fontSize,
  radius: switchVars.radius,
};

/**
 * The single source of the default axis values: `defaultVariants` below reads it, so
 * the two can never drift. Defaults live in the recipe, never as a prop default. The
 * radius default is `md`, a rounded rectangle: the toggle look decision (2026-12-06)
 * replaced the pill (`full`) as the default.
 */
export const SWITCH_DEFAULTS = {
  size: 'md',
  radius: 'md',
  colorScheme: 'accent',
} as const;

const root = style(toggleRoot(toggleVars, 'switch'));

/**
 * ORDER MATTERS, as in `Checkbox.css.ts`: the base rule seeds every variable at one
 * class, so the axis steps (size, then radius, then colorScheme) must follow it.
 * `scripts/verify-css-forms.test.ts` pins that order on the built CSS. There is no
 * `variant` axis: a switch has one look.
 */
export const switchRecipe = recipe(
  {
    base: root,
    variants: {
      size: {
        sm: toggleSizeVars(toggleVars, 'sm', 'switch'),
        md: toggleSizeVars(toggleVars, 'md', 'switch'),
        lg: toggleSizeVars(toggleVars, 'lg', 'switch'),
      },
      radius: {
        none: { vars: { [switchVars.radius]: staticVars.radius.none } },
        sm: { vars: { [switchVars.radius]: staticVars.radius.sm } },
        md: { vars: { [switchVars.radius]: staticVars.radius.md } },
        lg: { vars: { [switchVars.radius]: staticVars.radius.lg } },
        full: { vars: { [switchVars.radius]: staticVars.radius.full } },
      },
      colorScheme: {
        accent: toggleScheme(toggleVars, 'accent'),
        neutral: toggleScheme(toggleVars, 'neutral'),
        danger: toggleScheme(toggleVars, 'danger'),
        success: toggleScheme(toggleVars, 'success'),
        warning: toggleScheme(toggleVars, 'warning'),
      },
    },
    defaultVariants: SWITCH_DEFAULTS,
  },
  // A debug id: without one the variant class names are generated as `undefined_...`.
  'switch',
);

/** The native input laid over the Root at zero opacity (the hit area). */
export const switchInput = style(toggleInput());

/**
 * The track. The shared fragment draws it; the lifecycle adds one cue: an `error`
 * track keeps the thicker danger edge of an invalid toggle (so the cue is not colour
 * alone), also under forced colors. Pending and success show on the Thumb.
 */
function switchControlRule(): StyleRule {
  const base = toggleControl(toggleVars, root, 'switch');
  const forced = base['@media']?.['(forced-colors: active)'];
  const errorEdge = {
    borderColor: colorVars.danger.solid,
    borderWidth: staticVars.borderWidth.thin,
  };
  return {
    ...base,
    selectors: { ...base.selectors, "&[data-state='error']": errorEdge },
    '@media': {
      ...base['@media'],
      '(forced-colors: active)': {
        ...forced,
        selectors: {
          ...forced?.selectors,
          "&[data-state='error']": {
            borderColor: 'FieldText',
            borderWidth: staticVars.borderWidth.thin,
          },
        },
      },
    },
  };
}

export const switchControl = style(switchControlRule());

const pulse = keyframes({ '50%': { opacity: 0.45 } });

/**
 * The knob. The shared fragment moves it with logical offsets only (so RTL mirrors it).
 * Two changes for the toggle look: it is square-ish (half the track radius, not a
 * circle), and it holds the lifecycle glyph. A pending action dims it and, unless the
 * user prefers reduced motion, pulses it; success shows a check on it; the check is
 * the accent on an on thumb and the canvas on an off one (never colour alone: the
 * glyph is the cue). Forced colors keep Canvas/Highlight for the glyph.
 */
function switchThumbRule(): StyleRule {
  const base = toggleThumb(toggleVars);
  const forced = base['@media']?.['(forced-colors: active)'];
  return {
    ...base,
    display: 'grid',
    placeItems: 'center',
    borderRadius: `calc(${switchVars.radius} / 2)`,
    color: colorVars.bg.canvas,
    selectors: {
      ...base.selectors,
      '&[data-checked]': { ...base.selectors?.['&[data-checked]'], color: switchVars.accent },
      "&[data-state='pending']": {
        opacity: 0.6,
        animation: `${pulse} calc(${staticVars.duration.slow} * 4) ease-in-out infinite`,
      },
    },
    '@media': {
      ...base['@media'],
      '(prefers-reduced-motion: reduce)': { transition: 'none', animation: 'none' },
      '(forced-colors: active)': {
        ...forced,
        color: 'Canvas',
        selectors: {
          ...forced?.selectors,
          '&[data-checked]': { backgroundColor: 'HighlightText', color: 'Highlight' },
          '&[data-disabled][data-checked]': { backgroundColor: 'Canvas', color: 'GrayText' },
        },
      },
    },
  };
}

export const switchThumb = style(switchThumbRule());

// The success check, rendered always so the server HTML is right, shown only after a successful action.
globalStyle(`${switchThumb} [data-panux-toggle-glyph]`, {
  display: 'none',
  inlineSize: '75%',
  blockSize: '75%',
});
globalStyle(`${switchThumb}[data-state='success'] [data-panux-toggle-glyph]`, { display: 'block' });

export const switchLabel = style(toggleLabel());
// A link or button inside the label is lifted above the Input overlay so it takes its own click.
for (const [selector, rule] of toggleLabelInteractiveRules(switchLabel)) {
  globalStyle(selector, rule);
}

// No exported `RecipeVariants`: it breaks react-docgen-typescript's prop-table extraction, so
// `Switch.tsx` hand-declares its unions and `Switch.css.test.ts` pins them to the recipe keys.
