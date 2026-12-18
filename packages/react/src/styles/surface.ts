import { colorVars, staticVars } from '@panux-ui/tokens';
import type { StyleRule } from '@vanilla-extract/css';

/**
 * Shared container surface for `Card` (D1) and, later, any bordered or raised panel:
 * plain style-rule FACTORIES, not `style()` calls and not a recipe, in the same spirit
 * as `./toggle.ts`. A component recipe calls them with its OWN
 * `createGlobalThemeContract` vars object (`--panux-card-*`), so no generated class
 * name is shared and the documented names stay per component.
 *
 * Three variants, all of them a surface that always has a border box (so a variant
 * switch never shifts layout and forced colours always has an edge to paint):
 * `outline` is `bg.canvas` with the decorative `border.default` hairline, `subtle` is
 * `bg.subtle` with a transparent border, and `elevated` is `bg.canvas` with the
 * `shadow.md` token and a transparent border. A shadow is invisible on a dark canvas,
 * so under the dark and contrast themes `elevated` also gets a `border.subtle` hairline
 * (the same shape as the NativeSelect dark-mode fallback: an ancestor selector under
 * `:where()`, which keeps its specificity at zero). The edge is decorative, not a
 * control boundary, so it uses `border.default` and `border.subtle` and is recorded
 * but not gated in `colors.dataDisplay.test.ts`.
 *
 * Forced colours: the border becomes `CanvasText` and the shadow is dropped
 * (`box-shadow` is not painted in that mode), so every variant keeps a visible edge.
 *
 * Order: a recipe must emit the variant step AFTER the base rule, because both
 * reassign the same variables at the same specificity.
 */
export interface SurfaceVars {
  /** The fill. */
  bg: string;
  /** The border colour. */
  borderColor: string;
  /** The `box-shadow` value. */
  shadow: string;
}

export type SurfaceVariant = 'outline' | 'subtle' | 'elevated';

/** The dark-mode fallback ancestor: themes in which a shadow alone does not separate a surface. */
export const SURFACE_DARK_ANCESTOR = ":where([data-theme='dark'], [data-theme='contrast']) &";

/**
 * The base rule: seeds the variables with the `outline` look (so a part outside its
 * variant step still renders) and paints them. The border is always present.
 */
export function surfaceRule(v: SurfaceVars): StyleRule {
  return {
    backgroundColor: v.bg,
    border: `${staticVars.borderWidth.hairline} solid ${v.borderColor}`,
    boxShadow: v.shadow,
    vars: {
      [v.bg]: colorVars.bg.canvas,
      [v.borderColor]: colorVars.border.default,
      [v.shadow]: 'none',
    },
    '@media': {
      '(forced-colors: active)': {
        borderColor: 'CanvasText',
        boxShadow: 'none',
      },
    },
  };
}

/** The `variant` axis steps. Each only reassigns the variables, never a property. */
export function surfaceVariants(v: SurfaceVars): Record<SurfaceVariant, StyleRule> {
  return {
    outline: {
      vars: {
        [v.bg]: colorVars.bg.canvas,
        [v.borderColor]: colorVars.border.default,
        [v.shadow]: 'none',
      },
    },
    subtle: {
      vars: {
        [v.bg]: colorVars.bg.subtle,
        [v.borderColor]: 'transparent',
        [v.shadow]: 'none',
      },
    },
    elevated: {
      vars: {
        [v.bg]: colorVars.bg.canvas,
        [v.borderColor]: 'transparent',
        [v.shadow]: staticVars.shadow.md,
      },
      selectors: {
        [SURFACE_DARK_ANCESTOR]: { vars: { [v.borderColor]: colorVars.border.subtle } },
      },
    },
  };
}
