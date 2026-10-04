import { createGlobalTheme, globalStyle } from '@vanilla-extract/css';
import {
  borderWidth,
  duration,
  durationReducedMotion,
  easing,
  focusRing,
  fontFamily,
  fontSize,
  fontWeight,
  letterSpacing,
  lineHeight,
  measure,
  radii,
  shadows,
  space,
  underlineOffset,
  zIndex,
} from '../primitives/scale';

/**
 * Mode-independent tokens (same in light/dark/contrast) — applied once to
 * `.panux-ui-theme` rather than per `data-theme`, unlike colorVars.css.ts.
 *
 * `font.letterSpacing` and `font.underlineOffset` nest under `font` —
 * siblings of `size`/`weight`/`lineHeight` — since both are properties of
 * the text itself.
 *
 * `measure` is top-level, deliberately NOT nested under `font` — it's a
 * layout max-width (readable line length), not a font property, even though
 * it's typography-adjacent.
 *
 * `focusRing` here holds only `width`/`offset` (geometry), top-level,
 * mirroring the top-level `focusRing` *color* key in
 * semantic/colorVars.css.ts. The split is deliberate, not an oversight:
 * `colorVars.focusRing` is theme-mode dependent (light/dark/contrast each
 * pick a different accent step) so it lives in the per-mode color contract;
 * width/offset don't vary by mode, so they live in this mode-independent
 * contract instead. Do not unify these into one token — doing so would
 * either hardcode a single color across all modes (breaking dark mode) or
 * force geometry to be redeclared per mode for no reason.
 *
 * `borderWidth` is also top-level, deliberately NOT nested under `font`,
 * same split as `measure` above — a border/underline width is geometry, not
 * a font property. See `primitives/scale.ts`'s comment on `borderWidth` for
 * why it was added and which consumers read it.
 */
export const staticVars = createGlobalTheme('.panux-ui-theme', {
  space,
  radius: radii,
  shadow: shadows,
  zIndex,
  duration,
  easing,
  font: {
    family: fontFamily,
    size: fontSize,
    weight: fontWeight,
    lineHeight,
    letterSpacing,
    underlineOffset,
  },
  measure,
  focusRing,
  borderWidth,
});

// prefers-reduced-motion: every duration collapses to near-instant so
// components never have to special-case this per animation — see
// .claude/context/design-system.md §Accessibility Baseline.
globalStyle('.panux-ui-theme', {
  '@media': {
    '(prefers-reduced-motion: reduce)': {
      vars: {
        [staticVars.duration.fast]: durationReducedMotion.fast,
        [staticVars.duration.normal]: durationReducedMotion.normal,
        [staticVars.duration.slow]: durationReducedMotion.slow,
      },
    },
  },
});
