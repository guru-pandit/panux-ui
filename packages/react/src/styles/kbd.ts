import type { StyleRule } from '@vanilla-extract/css';

/**
 * The shared keyboard-key box for `Prose`'s `kbd` rule and the `Kbd` component (D1).
 * A plain style-rule FACTORY, not a `style()` call and not a recipe, in the same spirit
 * as `./toggle.ts`: the caller passes the values (a literal token, or a `var()` read of
 * its own `createGlobalThemeContract`), so no generated class name is shared and the
 * documented variable names stay per component.
 *
 * The edge is declared as the `border` SHORTHAND (width, style and colour in one
 * declaration), then the bottom edge is thickened with its own longhand. A shorthand
 * covers its longhands in the G-P11 cascade-subset guard but not the reverse, so a
 * component that declared only the longhands would leave a Prose `border` showing
 * through. Variant steps reassign variables and never add a declaration. The property
 * ORDER below is the order Prose has always emitted: `dist/prose.css` is hashed before
 * and after a move into this file and must stay byte-identical.
 */
export interface KbdValues {
  fontFamily: string;
  paddingInline: string;
  /** The `border` shorthand value, for example `1px solid <colour>`. */
  border: string;
  /** The bottom edge, thicker than the others so the key reads as raised. */
  borderBlockEndWidth: string;
  borderRadius: string;
  backgroundColor: string;
  color: string;
}

export function kbdRule(v: KbdValues): StyleRule {
  return {
    fontFamily: v.fontFamily,
    paddingInline: v.paddingInline,
    border: v.border,
    borderBlockEndWidth: v.borderBlockEndWidth,
    borderRadius: v.borderRadius,
    backgroundColor: v.backgroundColor,
    color: v.color,
  };
}
