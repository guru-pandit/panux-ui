import { globalStyle } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { buttonVars } from '../Button/Button.css';

/**
 * `CloseButton` renders a real `IconButton` (which renders a real `Button`), so
 * it declares no component-tier variables and no variant axes: the colors,
 * radius, height and icon size are Button's `--panux-button-*` variables, and
 * the square box is IconButton's. Its `ghost` and `neutral` defaults are prop
 * defaults in `CloseButton.tsx`, not recipe `defaultVariants` (the recorded
 * composed-component exception, `api-conventions.md` B1 decisions), so this
 * recipe has nothing to default.
 *
 * What the recipe owns is the built-in X glyph. Button already sizes every
 * descendant `svg` to `--panux-button-icon-size`; the X is drawn a little
 * smaller than a general icon (seven eighths of that size) because two crossed
 * strokes fill their box more than a solid pictogram does, and at the full size
 * they look heavier than the text and icons around them. The rule is keyed on
 * the glyph's own `data-panux-close-glyph` attribute, so a consumer's custom
 * icon child is never touched, and it is `(0,2,1)` (a class, an attribute and
 * the `svg` type) against Button's `:where(svg)` rule at `(0,1,0)`, so it wins
 * in any stylesheet order. To resize the X, set `--panux-button-icon-size`,
 * which scales both the X and any other icon.
 *
 * Logical properties only, so `dir="rtl"` needs no rule (an X is symmetric).
 */
export const closeButtonRecipe = recipe(
  { base: {} },
  // A debug id, like Button: the class name reads `panux-close-button-<hash>`.
  // Class names are not API.
  'close-button',
);

globalStyle(`${closeButtonRecipe.classNames.base} svg[data-panux-close-glyph]`, {
  inlineSize: `calc(${buttonVars.iconSize} * 0.875)`,
  blockSize: `calc(${buttonVars.iconSize} * 0.875)`,
});
