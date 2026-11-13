/**
 * Non-color primitive scales — space, radii, shadows, z-index, motion, type.
 * See .claude/context/architecture.md §Design Token System.
 */

/** space.1 – space.24 on a 4px base grid, expressed in rem. */
export const space = Object.fromEntries(
  Array.from({ length: 24 }, (_, i) => [String(i + 1), `${((i + 1) * 0.25).toString()}rem`]),
) as Record<
  | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10'
  | '11' | '12' | '13' | '14' | '15' | '16' | '17' | '18' | '19' | '20'
  | '21' | '22' | '23' | '24',
  string
>;

export const radii = {
  none: '0',
  sm: '0.25rem',
  md: '0.5rem',
  lg: '0.75rem',
  full: '9999px',
};

export const shadows = {
  sm: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
  md: '0 4px 8px -2px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.06)',
  lg: '0 12px 24px -4px rgb(0 0 0 / 0.12), 0 4px 8px -4px rgb(0 0 0 / 0.08)',
  xl: '0 24px 48px -8px rgb(0 0 0 / 0.18), 0 8px 16px -8px rgb(0 0 0 / 0.1)',
};

/** Semantic z-index scale — components reference these, never a raw number. */
export const zIndex = {
  dropdown: '1000',
  sticky: '1100',
  overlay: '1200',
  modal: '1300',
  popover: '1400',
  toast: '1500',
  tooltip: '1600',
};

export const duration = {
  fast: '120ms',
  normal: '200ms',
  slow: '320ms',
};

export const easing = {
  standard: 'cubic-bezier(0.4, 0, 0.2, 1)',
  decelerate: 'cubic-bezier(0, 0, 0.2, 1)',
  accelerate: 'cubic-bezier(0.4, 0, 1, 1)',
};

/**
 * Reduced-motion fallback — every duration collapses to near-instant so
 * consumers don't have to special-case `prefers-reduced-motion` per
 * component (see .claude/context/design-system.md §Accessibility Baseline).
 */
export const durationReducedMotion = {
  fast: '0.01ms',
  normal: '0.01ms',
  slow: '0.01ms',
};

export const fontFamily = {
  ui: 'Inter, system-ui, sans-serif',
  mono: '"Geist Mono", "JetBrains Mono", ui-monospace, monospace',
  display: '"Inter Display", Inter, system-ui, sans-serif',
};

// xs–3xl are additive-only per Phase 2 Typography Step 0 (see
// .claude/context/architecture.md §Execution Order); '4xl' was the only new
// step then, appended so it doesn't renumber/rename any existing key. '5xl'
// was appended the same way in the Prose pass (the approved decision to add a
// fifth-extra-large size so h1 can step up at Prose `lg`, an additive
// token-contract change): it is the h1 size of Prose's `lg` step, one
// step above the 4xl that Heading's largest size and Prose's `md` h1 use.
export const fontSize = {
  xs: '0.75rem',
  sm: '0.875rem',
  md: '1rem',
  lg: '1.125rem',
  xl: '1.25rem',
  '2xl': '1.5rem',
  '3xl': '1.875rem',
  '4xl': '2.25rem',
  '5xl': '3rem',
};

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
};

// tight–relaxed are additive-only, matching fontSize above; 'snug' is new,
// inserted in source order between 'tight' and 'normal' (tight → snug →
// normal → relaxed) since object key order isn't semver-load-bearing for
// consumers (they reference by name, not position) but keeping the visual
// scale's own ordering readable in source matters for the next person
// editing this file.
export const lineHeight = {
  tight: '1.2',
  snug: '1.35',
  normal: '1.5',
  relaxed: '1.7',
};

// New for Phase 2 Typography Step 0 — nests under `font` in
// semantic/staticVars.css.ts (sibling of size/weight/lineHeight) since it's a
// font property, unlike `measure`/`focusRing` below.
export const letterSpacing = {
  tighter: '-0.025em',
  tight: '-0.0125em',
  normal: '0em',
  wide: '0.025em',
};

// Underline offset — the distance between a text baseline and its underline
// (`text-underline-offset`). Nests under `font` in
// semantic/staticVars.css.ts (sibling of letterSpacing) since it is a
// typographic property of the text itself, unlike `borderWidth` below, which
// is box geometry. Em-based, so it scales with the rendered font size; a
// px/rem value would sit too close on large text and too far on small text.
// `normal` is the only step today (Link is its first and only consumer); add
// steps only when a second consumer needs one.
export const underlineOffset = {
  normal: '0.15em',
};

// Max text-measure (line length) in ch units — ~65ch is the commonly cited
// readable-line-length sweet spot. Top-level in staticVars.css.ts (NOT
// nested under `font`) because it's a layout width applied to a container's
// `max-width`, not a font property — see the split documented in
// semantic/staticVars.css.ts.
export const measure = {
  narrow: '45ch',
  default: '65ch',
  wide: '80ch',
};

// Border-width scale — geometry only, mirroring `focusRing`'s
// width/offset-only split below (no color tier here; a border's color is
// always a semantic color token applied directly by the consuming recipe,
// e.g. `colorVars.border.default`). Added in Phase 2 Typography's `Text`
// pass (the component-token template pass) to close two self-flagged
// `staticVars.space['1']` placeholders in
// packages/react/src/styles/typography.css.ts (`blockquote.borderLeftWidth` (now `borderInlineStartWidth`)
// and `link.textUnderlineOffset`). Later passes added consumers: `Code`
// reads `hairline` as its border width, and `Link` reads `hairline`/`thin`
// as its text-decoration thickness, and `Blockquote` reads `thick` as the
// width of its inline-start rule (seeded into `--panux-blockquote-rule-width`
// from the shared `blockquote` object). `link.textUnderlineOffset` itself no
// longer reads this scale: it moved to the dedicated `underlineOffset`
// scale above in the `Link` pass. Top-level in staticVars.css.ts (NOT nested under `font`), same
// reasoning as `measure` above: a border width is geometry, not a font
// property, even though its first consumers are typography-adjacent.
export const borderWidth = {
  hairline: '1px',
  thin: '2px',
  thick: '4px',
};

// Focus ring geometry — width/offset only. The ring *color* is
// colorVars.focusRing (semantic/colorVars.css.ts), which is theme-mode
// dependent (light/dark/contrast each pick their own accent step) and so
// must live in the per-mode color contract, not here. Width/offset don't
// vary by theme mode, so they live in the mode-independent staticVars
// contract instead — see the matching comment in semantic/staticVars.css.ts.
// Do not "unify" these into one contract; that would either force a color
// into the mode-independent tier or force geometry to be redeclared per mode.
export const focusRing = {
  width: '2px',
  offset: '2px',
};

// --- FD0 M1b (additive only; see .claude/context/architecture.md §Design Token System) ---

// Base control heights (rem). Components read the *semantic*
// `staticVars.control.height.*`, which is `max(24px, 1.5rem, base * density)`;
// these are only the bases. Nested under `control.height` in staticVars (not a
// camelCase `controlHeight` key) because the identifier function lowercases a
// debugId and would emit `--panux-controlheight-md`.
export const controlHeight = {
  sm: '2rem',
  md: '2.5rem',
  lg: '3rem',
};

// Pointer-target sizes. The floor is `max(<px>, <rem>)`: the px term is the
// exact WCAG 2.2 AA 2.5.8 minimum (24px) and holds even when the root font
// size is below 16px (e.g. `html { font-size: 62.5% }`, where 1.5rem is only
// 15px); the rem term makes it grow with a larger user font size. `min` is the
// floor; `coarse` (44px floor, same shape) is what `target.min` becomes under
// `@media (pointer: coarse)`. The px/rem parts are exported so no literal is
// repeated where the control-height floor is built.
const minPx = '24px';
const minRem = '1.5rem';
const coarsePx = '44px';
const coarseRem = '2.75rem';
export const targetSize = {
  minPx,
  minRem,
  coarsePx,
  coarseRem,
  min: `max(${minPx}, ${minRem})`,
  coarse: `max(${coarsePx}, ${coarseRem})`,
};

// Unitless factors multiplied into the control heights through
// `--panux-density`. `comfortable` is the default (1).
export const density = {
  compact: '0.875',
  comfortable: '1',
  spacious: '1.125',
};

// Breakpoints are TS-only: deliberately NOT emitted as CSS variables, because
// `var()` is invalid inside `@media` / `@container` conditions, so a variable
// could never be consumed where a breakpoint is used. Author queries with the
// `media` map (../media.ts). `staticVars.size.container.*` reuses these values
// as widths, where a variable is valid.
export const breakpoint = {
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
};
