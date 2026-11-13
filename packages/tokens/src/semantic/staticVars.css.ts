import {
  createGlobalTheme,
  createGlobalThemeContract,
  fallbackVar,
  globalStyle,
} from '@vanilla-extract/css';
import {
  borderWidth,
  breakpoint,
  controlHeight,
  density,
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
  targetSize,
  underlineOffset,
  zIndex,
} from '../primitives/scale';

/**
 * `--panux-density`, the unitless factor `ThemeProvider density` multiplies
 * into the control heights. A SEPARATE global contract (name only), and
 * deliberately NOT declared by the `.panux-ui-theme` block below: a nested
 * provider that sets no `density` must inherit the outer one, which a
 * declaration on the theme class would reset on every provider. Unset, every
 * consumer falls back to `1` (comfortable).
 *
 * Set it only through `ThemeProvider density` or a `data-density` attribute.
 * Hand-setting it is unsupported: it only has an effect on an element that
 * also re-declares the control heights (a `var()` inside a custom property
 * resolves where that property is declared), it has no upper bound, and a
 * non-number value makes every `height: var(--panux-control-height-*)` invalid
 * at computed-value time, so the height falls back to `auto`.
 */
export const densityVars = createGlobalThemeContract({ density: 'panux-density' });

/**
 * `max(24px, 1.5rem, base * density)`: density can never take a control under
 * the 24px target floor (WCAG 2.2 AA 2.5.8). The px term is an exact minimum
 * (it holds under a sub-16px root font size); the rem term lets the floor grow
 * with the user's font size.
 */
const scaledHeight = (base: string) =>
  `max(${targetSize.minPx}, ${targetSize.minRem}, calc(${base} * ${fallbackVar(densityVars.density, '1')}))`;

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
 *
 * `size.container` holds layout widths (a container's `max-width`); it is not
 * `font.size`, which is the type scale.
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
  control: {
    height: {
      sm: scaledHeight(controlHeight.sm),
      md: scaledHeight(controlHeight.md),
      lg: scaledHeight(controlHeight.lg),
    },
  },
  target: { min: targetSize.min },
  // Equal to the breakpoints by decision (OQ6); a copy so the two may diverge later.
  size: { container: { ...breakpoint } },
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

// Minimum pointer target: 44px on coarse pointers. A `[data-density]` rule
// below never re-declares `target.min` (it does not depend on density), so
// this rule stays effective inside every density.
globalStyle('.panux-ui-theme', {
  '@media': {
    '(pointer: coarse)': {
      vars: {
        [staticVars.target.min]: targetSize.coarse,
      },
    },
  },
});

// Density. A `var()` inside a custom property resolves where that property is
// DECLARED, so the control heights must be re-declared on the very element
// that sets `--panux-density`; setting the factor alone on a descendant would
// change nothing. Scoped to the theme root (never global): the root itself
// (`ThemeProvider density`) or any descendant carrying `data-density`.
for (const [name, factor] of Object.entries(density)) {
  globalStyle(`.panux-ui-theme[data-density="${name}"], .panux-ui-theme [data-density="${name}"]`, {
    vars: {
      [densityVars.density]: factor,
      [staticVars.control.height.sm]: scaledHeight(controlHeight.sm),
      [staticVars.control.height.md]: scaledHeight(controlHeight.md),
      [staticVars.control.height.lg]: scaledHeight(controlHeight.lg),
    },
  });
}
