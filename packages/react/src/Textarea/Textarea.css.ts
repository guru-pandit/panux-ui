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
import { multilineFullRadius } from '../styles/multilineRadius';

/**
 * Component-tier CSS variable contract for `Textarea`: the eleven values a
 * consumer can override per instance (`style`, a class, or a wrapper). Same
 * `createGlobalThemeContract` (not `createThemeContract`) reasoning as `Input`:
 * the contract returns `var(--<name>)` for exactly the literal written, so the
 * documented names stay hash-free.
 *
 * Every default is seeded by the shared text-control fragment
 * (`../styles/control.ts`) from SEMANTIC tokens, never a primitive. There is no
 * height variable: a textarea is as tall as its rows (or its content, with
 * `autoGrow`); `min-block-size` and `max-block-size` bound it.
 */
const TEXTAREA_VAR_NAMES = {
  bg: 'panux-textarea-bg',
  fg: 'panux-textarea-fg',
  placeholder: 'panux-textarea-placeholder',
  borderColor: 'panux-textarea-border-color',
  radius: 'panux-textarea-radius',
  paddingInline: 'panux-textarea-padding-inline',
  paddingBlock: 'panux-textarea-padding-block',
  fontSize: 'panux-textarea-font-size',
  accent: 'panux-textarea-accent',
  minBlockSize: 'panux-textarea-min-block-size',
  maxBlockSize: 'panux-textarea-max-block-size',
} as const;

export const textareaVars = createGlobalThemeContract(TEXTAREA_VAR_NAMES);

/**
 * The root class: the shared control fragment plus what only a multi-line box
 * needs. `display: block` removes the inline descender gap under a standalone
 * textarea, `max-inline-size: 100%` keeps a horizontal drag inside its container,
 * and the line height is snug (a paragraph reads badly at the tight single-line
 * value). The block padding variable, the min and max block size variables and
 * the Field slot reads come from the fragment.
 */
const root = style([
  ...controlStyle(textareaVars),
  {
    display: 'block',
    maxInlineSize: '100%',
    lineHeight: staticVars.font.lineHeight.snug,
  },
]);

/**
 * ORDER MATTERS. The base rule seeds every variable at one class (0,1,0); each
 * axis step reassigns the variables it owns at the same specificity, so it must
 * come AFTER `root`: variant (fill), size (padding, font size), radius, colorScheme
 * (the accent variable), then resize and autoGrow (plain properties, no variable).
 * The subtle tint of a scheme is a compound variant (subtle x scheme), emitted after
 * every axis. vanilla-extract emits the recipe base first and the variant axes in
 * declaration order, and `Textarea.css.test.ts` pins that order.
 */

/**
 * The single source of the default axis values: `defaultVariants` below reads it
 * and so does `Textarea.tsx` (the internal `data-panux-control` hook names the
 * resolved values), so the two can never drift. `autoGrow` is a boolean flag, off
 * unless set, so it is not a default.
 */
export const TEXTAREA_DEFAULTS = {
  variant: 'outline',
  size: 'md',
  radius: 'md',
  colorScheme: 'accent',
  resize: 'vertical',
} as const;

const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const satisfies readonly ControlScheme[];
export const textareaRecipe = recipe(
  {
    base: root,
    variants: {
      variant: {
        outline: controlVariant(textareaVars, 'outline'),
        subtle: controlVariant(textareaVars, 'subtle'),
      },
      size: {
        sm: controlSizeVars(textareaVars, 'sm'),
        md: controlSizeVars(textareaVars, 'md'),
        lg: controlSizeVars(textareaVars, 'lg'),
      },
      radius: {
        none: { vars: { [textareaVars.radius]: staticVars.radius.none } },
        sm: { vars: { [textareaVars.radius]: staticVars.radius.sm } },
        md: { vars: { [textareaVars.radius]: staticVars.radius.md } },
        lg: { vars: { [textareaVars.radius]: staticVars.radius.lg } },
        // Not the 9999px pill token: a multi-line box would become a lozenge a Field's label band
        // cannot follow, so `full` is capped (see ../styles/multilineRadius.ts).
        full: { vars: { [textareaVars.radius]: multilineFullRadius } },
      },
      // The accent variable (focus ring and hover edge), one value per scheme.
      colorScheme: {
        accent: controlScheme(textareaVars, 'accent'),
        neutral: controlScheme(textareaVars, 'neutral'),
        danger: controlScheme(textareaVars, 'danger'),
        success: controlScheme(textareaVars, 'success'),
        warning: controlScheme(textareaVars, 'warning'),
      },
      // Which edges the user's drag handle may move. RTL needs no rule: the browser mirrors the
      // handle with the writing direction, and `horizontal` still resizes the inline axis.
      resize: {
        none: { resize: 'none' },
        vertical: { resize: 'vertical' },
        horizontal: { resize: 'horizontal' },
        both: { resize: 'both' },
      },
      // Grow with the content. Only where `field-sizing: content` exists: elsewhere the textarea is
      // its native rows (no script measures anything) and keeps the resize axis above, so a browser
      // that cannot auto-grow still lets the user drag. Where it does grow, the drag handle is
      // removed, because a manual size would stop the growing. It sits after `resize` so it wins.
      autoGrow: {
        true: {
          '@supports': {
            '(field-sizing: content)': { fieldSizing: 'content', resize: 'none' },
          },
        },
      },
    },
    // The scheme tint applies to the subtle variant only; the disabled fill
    // (controlVariant, 0,2,0) still beats it.
    compoundVariants: SCHEMES.map((colorScheme) => ({
      variants: { variant: 'subtle' as const, colorScheme },
      style: controlSchemeTint(textareaVars, colorScheme),
    })),
    defaultVariants: TEXTAREA_DEFAULTS,
  },
  // A debug id: without one the variant class names are generated as
  // `undefined_...`. Class names are not API.
  'textarea',
);

// No exported `TextareaVariants = RecipeVariants<typeof textareaRecipe>`: every
// RecipeVariants-derived shape breaks react-docgen-typescript's prop-table
// extraction, so `Textarea.tsx` hand-declares its unions and `Textarea.css.test.ts`
// pins them to the recipe keys.
