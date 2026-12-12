/**
 * The private glyphs of the toggles (decision D9): the check and the dash for
 * `Checkbox`, the dot for `Radio`. They are original geometry on a 16 by 16 grid,
 * drawn in `currentColor` so they follow the Control's colour in every mode and
 * under forced colors (`HighlightText` on `Highlight`), `aria-hidden` and not
 * focusable because the accessible state comes from the native input. They are
 * rendered by the react `Indicator` as its children: not slots, not props, and
 * `@panux-ui/react` takes no dependency on `@panux-ui/icons`.
 *
 * The Select adds a fourth, the chevron on its trigger (and reuses the check on its selected
 * item); it shares the stroke, the caps and the grid.
 *
 * The strokes are 1.75 wide with round caps and joins, the same weight and
 * ending as the Close button's X, and they fill the box through `width` and
 * `height` of 100% (the Indicator sets the box size from the recipe variable).
 * The geometry lives in `TOGGLE_GLYPHS` so a drift test can pin it.
 *
 * No `'use client'`: these are plain elements with no hooks, so a Server
 * Component can render them.
 */

export const TOGGLE_GLYPH_STROKE = 1.75;

export const TOGGLE_GLYPHS = {
  /** A three-point tick on two exact 45 degree strokes (the brand angle set is 0, 45 and 90), its elbow low and left of centre. */
  check: { viewBox: '0 0 16 16', d: 'M3.5 8.25 6.5 11.25 12.5 5.25' },
  /** One horizontal stroke through the centre, for the mixed state. */
  dash: { viewBox: '0 0 16 16', d: 'M4 8H12' },
  /** A filled disc centred on the grid, half the grid wide. */
  dot: { viewBox: '0 0 16 16', cx: 8, cy: 8, r: 4 },
  /** A downward chevron on two exact 45 degree strokes, centred on the grid (the Select trigger mark). */
  chevron: { viewBox: '0 0 16 16', d: 'M4 6 8 10 12 6' },
} as const;

const common = {
  'aria-hidden': true,
  focusable: false,
  width: '100%',
  height: '100%',
} as const;

export function ToggleCheckGlyph() {
  return (
    <svg
      {...common}
      data-panux-toggle-glyph="check"
      viewBox={TOGGLE_GLYPHS.check.viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth={TOGGLE_GLYPH_STROKE}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={TOGGLE_GLYPHS.check.d} />
    </svg>
  );
}

export function ToggleDashGlyph() {
  return (
    <svg
      {...common}
      data-panux-toggle-glyph="dash"
      viewBox={TOGGLE_GLYPHS.dash.viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth={TOGGLE_GLYPH_STROKE}
      strokeLinecap="round"
    >
      <path d={TOGGLE_GLYPHS.dash.d} />
    </svg>
  );
}

export function ToggleDotGlyph() {
  return (
    <svg
      {...common}
      data-panux-toggle-glyph="dot"
      viewBox={TOGGLE_GLYPHS.dot.viewBox}
      fill="currentColor"
      stroke="none"
    >
      <circle cx={TOGGLE_GLYPHS.dot.cx} cy={TOGGLE_GLYPHS.dot.cy} r={TOGGLE_GLYPHS.dot.r} />
    </svg>
  );
}

export function ToggleChevronGlyph() {
  return (
    <svg
      {...common}
      data-panux-toggle-glyph="chevron"
      viewBox={TOGGLE_GLYPHS.chevron.viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth={TOGGLE_GLYPH_STROKE}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={TOGGLE_GLYPHS.chevron.d} />
    </svg>
  );
}
