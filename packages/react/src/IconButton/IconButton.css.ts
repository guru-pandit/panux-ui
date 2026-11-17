import { colorVars, staticVars } from '@panux-ui/tokens';
import { recipe } from '@vanilla-extract/recipes';
import { buttonVars } from '../Button/Button.css';

/**
 * `IconButton` renders a real `Button`, so it declares no component-tier
 * variables of its own: the colors, radius, height and icon size are Button's
 * `--panux-button-*` variables, set by Button's own variant, size, colorScheme
 * and radius classes, which IconButton passes through unchanged. Only the box
 * is different: a square.
 *
 * The square: `inline-size` is the same `--panux-button-height` that sizes the
 * block, so every size step and the density scale give a square, and
 * `min-inline-size` is the target-size floor on the inline axis (Button only
 * floors `min-block-size`; an icon-only control has no label to widen it, so
 * without this a collapsed height token would leave a thin target).
 * `padding-inline` is zeroed because the icon is centered by the flex row.
 *
 * Cascade: Button's root class sets `padding-inline` and Button.css is built
 * ahead of this file in every output, but the guarantee must not depend on
 * stylesheet order (a consumer may load them in any order). The rule is keyed
 * `&&`, which compiles to the root class twice, specificity (0,2,0) against
 * Button's (0,1,0), so it wins in any order. The guard in
 * scripts/verify-css-scoping.test.ts (I-G3) pins the doubled selector.
 *
 * The status layers need no layout rule here: IconButton marks its Button as
 * icon-only, and Button then renders no label text in them, so each layer holds
 * only its fixed-size glyph (the layers are centered in the one grid cell, so
 * the square and the reserved size do not change between states).
 *
 * The error state is tinted. An icon-only button has no text to say what
 * failed, so on `[data-state='error']` it switches to the danger solid fill
 * with `fg.onDanger` (the pairing gated for a solid danger button, 4.5:1 in
 * light, dark and contrast) whatever its variant and colorScheme, together
 * with the exclamation glyph Button draws. It reassigns Button's own
 * `--panux-button-*` variables, so nothing else changes; the doubled root class
 * keeps it above every compound variant rule in any stylesheet order, and the
 * `:not([data-disabled])` leaves a disabled button its muted look. Forced colors discards the fill, and the glyph still differs.
 *
 * Logical properties only, so `dir="rtl"` needs no rule. Forced colors is
 * Button's (the transparent border becomes ButtonText).
 */
export const iconButtonRecipe = recipe(
  {
    base: {
      selectors: {
        '&&': {
          inlineSize: buttonVars.height,
          minInlineSize: staticVars.target.min,
          paddingInline: 0,
        },
        '&&[data-state="error"]:not([data-disabled])': {
          vars: {
            [buttonVars.bg]: colorVars.danger.solid,
            [buttonVars.bgHover]: colorVars.danger.solid,
            [buttonVars.fg]: colorVars.fg.onDanger,
            [buttonVars.borderColor]: 'transparent',
          },
        },
      },
    },
  },
  // A debug id, like Button: the class name reads `panux-icon-button-<hash>`.
  // Class names are not API.
  'icon-button',
);
