import { colorVars, densityVars, staticVars } from '@panux-ui/tokens';
import { fallbackVar, type StyleRule } from '@vanilla-extract/css';
import { controlSchemes, type ControlScheme } from './control';

/**
 * Shared toggle box for `Checkbox`, `Radio` and `Switch` (decision D11): plain
 * style-rule FACTORIES, not `style()` calls and not a recipe, in the same spirit
 * as `styles/control.ts`. Each component recipe calls them with its OWN
 * `createGlobalThemeContract` vars object, so the documented names stay
 * `--panux-checkbox-*`, `--panux-radio-*` and `--panux-switch-*` and no generated
 * class name is shared between the three.
 *
 * Anatomy the fragment styles: a Root (`<span>`, the whole hit area), a native
 * `Input` laid over the Root at zero opacity (so a click anywhere on the Root, the
 * label included, reaches the real input; an interactive descendant of the Label
 * is lifted above it, see `toggleLabelInteractive`), a `Control` (the box, the circle or
 * the Switch track), an `Indicator` (the glyph) or a `Thumb` inside it, and a
 * `Label`. The Control and the Label are siblings of the Input, so the focus ring
 * reads the input's own `:focus-visible` through the Root: the selector pattern
 * `.root:has(> input:focus-visible) .control`, which is why `toggleControl` takes
 * the class name of the Root.
 *
 * The variable list per component (the keys of `ToggleVars` that a contract
 * supplies): Checkbox has nine (`bg`, `border-color`, `accent`, `mark`, `radius`,
 * `size`, `gap`, `font-size`, `mark-size`), Radio has eight (the same without
 * `radius`: a radio is always round) and Switch has nine (`bg`, `border-color`,
 * `accent`, `thumb`, `radius`, `size`, `width`, `gap`, `font-size`). `bg` is the
 * unchecked fill, `border-color` the unchecked edge, `accent` the scheme colour
 * (the checked fill, the hover edge and the focus ring: one variable, so an
 * override moves all three) and `mark` (`thumb` for the Switch) what is drawn on
 * that fill. In `ToggleVars` the Switch's `thumb` is the `mark` key.
 *
 * State is expressed through data attributes only (`data-checked`,
 * `data-indeterminate`, `data-invalid`, `data-disabled`, `data-readonly`), never
 * `:checked`, `:indeterminate`, `:invalid` or `:user-invalid`: the component owns
 * its state. Toggles do NOT emit `data-panux-control`: that hook belongs to the
 * text controls and would make a Field float a label over a box.
 *
 * Non-colour cues: a checked box carries a glyph (the check, the dash, the dot)
 * and a Switch moves its Thumb; an invalid toggle thickens its edge (thicker still
 * under the contrast theme); a disabled toggle gets a dashed `fg.default` edge
 * under the contrast theme, because that theme maps muted text to the default
 * text colour and the fade is no longer a cue. Under forced colors the checked
 * fill is `Highlight` with a `HighlightText` mark, the unchecked edge is
 * `FieldText`, the Switch Thumb is `CanvasText` off and `HighlightText` on, and a
 * disabled toggle is `GrayText`: a real border and a real mark, never a background
 * colour alone.
 *
 * Sizes follow density: the box is `max(12px, 0.75rem, calc(base * var(--panux-density, 1)))`,
 * so a compact density never takes a box under 12px (the 24px target floor is met
 * by the Root's `min-block-size: var(--panux-target-min)`, which density does not
 * scale; and `min-inline-size` takes the same token, so a toggle with no visible
 * label is a 24px target on a fine pointer too). Motion uses the duration and easing tokens, which collapse under
 * `prefers-reduced-motion`; a media block also drops the transitions outright.
 */
export interface ToggleVars {
  /** The unchecked fill. */
  bg: string;
  /** The unchecked edge (`border.control`, at least 3:1, so an off toggle has a visible boundary). */
  borderColor: string;
  /** The scheme colour: the checked fill, the hover edge and the focus ring. */
  accent: string;
  /** What is drawn on the checked fill: the glyph colour, or the Switch Thumb colour when on. */
  mark: string;
  /** The box edge length (the track height for the Switch). */
  size: string;
  gap: string;
  fontSize: string;
  /** The corner radius. Absent for the Radio, which is always round. */
  radius?: string;
  /** The glyph edge length (Checkbox and Radio). */
  markSize?: string;
  /** The Switch track length. */
  width?: string;
}

export type ToggleKind = 'checkbox' | 'radio' | 'switch';
export type ToggleVariant = 'solid' | 'outline';
export type ToggleSize = 'sm' | 'md' | 'lg';

/**
 * What each `colorScheme` paints: `fill` is the checked fill, the hover edge and
 * the focus ring (the SAME colour `controlSchemes` already gives the text
 * controls, so the toggles and the inputs of a scheme match), `mark` what is
 * drawn on it. Semantic tokens only, no new token (decision D13). Accent, danger
 * and success use their `solid` step with the matching `fg.onX`. Neutral and
 * warning use the text-step colours `fg.muted` and `warning.text` with a
 * `bg.canvas` mark: `warning.solid` is 2.97:1 on `bg.subtle` in light and
 * contrast and `neutral.solid` is 2.80:1 on `bg.subtle` in dark, under the 3:1
 * non-text bound (`packages/tokens/src/primitives/colors.forms.test.ts`, the
 * "Toggles contrast" rows, which also pin that the remedy colours clear it).
 */
export const toggleSchemes: Record<ControlScheme, { fill: string; mark: string }> = {
  accent: { fill: controlSchemes.accent.accent, mark: colorVars.fg.onAccent },
  neutral: { fill: controlSchemes.neutral.accent, mark: colorVars.bg.canvas },
  danger: { fill: controlSchemes.danger.accent, mark: colorVars.fg.onDanger },
  success: { fill: controlSchemes.success.accent, mark: colorVars.fg.onSuccess },
  warning: { fill: controlSchemes.warning.accent, mark: colorVars.bg.canvas },
};

/**
 * The size steps as token KEYS (a step of `staticVars.space` and
 * `staticVars.font.size`): `box` is the Checkbox and Radio edge length, `track`
 * the Switch track height. Radio and Checkbox share a column, the Switch has its
 * own.
 */
export const TOGGLE_SIZES = {
  sm: { box: '4', track: '5', gap: '2', font: 'sm' },
  md: { box: '5', track: '6', gap: '2', font: 'md' },
  lg: { box: '6', track: '7', gap: '3', font: 'lg' },
} as const;

/** The box floor, an exact px minimum like the density floor of `staticVars.control.height`. */
const BOX_FLOOR_PX = '12px';
const BOX_FLOOR_REM = '0.75rem';

const density = fallbackVar(densityVars.density, '1');
const scaled = (base: string): string =>
  `max(${BOX_FLOOR_PX}, ${BOX_FLOOR_REM}, calc(${base} * ${density}))`;

// The Switch Thumb sits this far inside the track, on top of the hairline edge.
const thumbInset = `calc(${staticVars.space['1']} / 2)`;
const thumbSize = (v: ToggleVars): string =>
  `calc(${v.size} - 2 * (${thumbInset} + ${staticVars.borderWidth.hairline}))`;
// The edge an invalid toggle gets under the contrast theme: thicker than `thin`.
const contrastInvalidWidth = `calc(${staticVars.borderWidth.thin} + ${staticVars.borderWidth.hairline})`;

const FOCUS_WITHIN = ':has(> input:focus-visible)';

/**
 * The selector of the shared checked fill in `toggleControl`. `Radio.css.ts` replaces the rule
 * under this exact key (a ring with a dot, not a filled disc), so both read this one constant
 * and a rename cannot silently leave the filled look in place.
 */
export const TOGGLE_CHECKED_FILL_SELECTOR = '&[data-checked], &[data-indeterminate]';

/**
 * The Root: the hit area, the layout and the seeds of every variable. Axis steps
 * reassign the variables on this same element at the same specificity, so a recipe
 * must emit them AFTER this base rule (variant, size, radius, scheme; the
 * recipes' `.css.test.ts` pin the order).
 */
export function toggleRoot(v: ToggleVars, kind: ToggleKind): StyleRule {
  const vars: Record<string, string> = {
    [v.bg]: 'transparent',
    [v.borderColor]: colorVars.border.control,
    [v.accent]: toggleSchemes.accent.fill,
    [v.mark]: toggleSchemes.accent.mark,
    [v.size]: scaled(
      kind === 'switch'
        ? staticVars.space[TOGGLE_SIZES.md.track]
        : staticVars.space[TOGGLE_SIZES.md.box],
    ),
    [v.gap]: staticVars.space[TOGGLE_SIZES.md.gap],
    [v.fontSize]: staticVars.font.size.md,
  };
  // The Switch track is a rounded rectangle (toggle look, 2026-12-06), not a pill: `md`, where the box is `sm`.
  if (v.radius) vars[v.radius] = kind === 'switch' ? staticVars.radius.md : staticVars.radius.sm;
  if (v.markSize) vars[v.markSize] = `calc(${v.size} * 0.75)`;
  if (v.width) vars[v.width] = `calc(${v.size} * 1.75)`;

  return {
    position: 'relative',
    isolation: 'isolate',
    boxSizing: 'border-box',
    display: 'inline-flex',
    alignItems: 'center',
    gap: v.gap,
    // The hit area: never under the target floor in either axis (a toggle with no visible label
    // is only the 16 to 20 px box otherwise), and the coarse-pointer value of the token (44px)
    // when the pointer is coarse; the Input overlay fills all of it.
    minBlockSize: staticVars.target.min,
    minInlineSize: staticVars.target.min,
    // The hit area is the control and its label, not the row: as a flex or grid item (inside a Field, a Fieldset or a group) the Root is blockified and would stretch across the container, and the Input overlay with it, so a click on the empty space beside the label would toggle the control.
    inlineSize: 'fit-content',
    margin: 0,
    fontFamily: staticVars.font.family.ui,
    fontSize: v.fontSize,
    lineHeight: staticVars.font.lineHeight.tight,
    color: colorVars.fg.default,
    cursor: 'pointer',
    vars,
    selectors: {
      '&[data-readonly]': { cursor: 'default' },
      '&[data-disabled]': { cursor: 'not-allowed', color: colorVars.fg.muted },
      // The Switch lifecycle: a pending action shows the progress cursor (the other states have no
      // style of their own, the optimistic flip already moved the Thumb).
      ...(kind === 'switch' ? { "&[data-state='pending']": { cursor: 'progress' } } : {}),
    },
    '@media': {
      '(forced-colors: active)': {
        selectors: { '&[data-disabled]': { color: 'GrayText' } },
      },
    },
  };
}

/**
 * The native input, laid over the whole Root at zero opacity: it stays focusable,
 * clickable and the target of the label's `for`, and its `:focus-visible` is what
 * the Control's ring reads. `z-index: 1` inside the Root's `isolation: isolate`
 * puts it above the Control and the Label so a click anywhere reaches it.
 */
export function toggleInput(): StyleRule {
  return {
    position: 'absolute',
    inset: 0,
    zIndex: 1,
    boxSizing: 'border-box',
    inlineSize: '100%',
    blockSize: '100%',
    margin: 0,
    padding: 0,
    opacity: 0,
    appearance: 'none',
    cursor: 'inherit',
  };
}

/**
 * The Control: the box (Checkbox), the circle (Radio) or the track (Switch).
 * `root` is the class name of the Root rule, for the sibling-driven selectors
 * (focus ring and hover edge). The glyph colour is `color`; the Switch has no
 * glyph and draws its Thumb as a child.
 */
export function toggleControl(v: ToggleVars, root: string, kind: ToggleKind): StyleRule {
  const edge = staticVars.borderWidth.hairline;
  const invalidEdge = staticVars.borderWidth.thin;
  const radius = kind === 'radio' ? staticVars.radius.full : (v.radius ?? staticVars.radius.sm);
  const ring = `${root}${FOCUS_WITHIN} &`;
  const hover = `${root}:hover:not([data-disabled]):not([data-readonly]) &`;
  const track = kind === 'switch';

  return {
    position: 'relative',
    boxSizing: 'border-box',
    display: 'inline-grid',
    placeItems: 'center',
    flex: 'none',
    inlineSize: track ? (v.width ?? v.size) : v.size,
    blockSize: v.size,
    borderStyle: 'solid',
    borderWidth: edge,
    borderColor: v.borderColor,
    borderRadius: radius,
    backgroundColor: v.bg,
    color: v.mark,
    transitionProperty: 'background-color, border-color',
    transitionDuration: staticVars.duration.fast,
    transitionTimingFunction: staticVars.easing.standard,
    selectors: {
      // Checked and indeterminate paint the scheme fill; the mark takes the `color`.
      [TOGGLE_CHECKED_FILL_SELECTOR]: {
        backgroundColor: v.accent,
        borderColor: v.accent,
      },
      // An unchecked toggle's edge takes the scheme colour on hover (the text controls' hover edge).
      [`${hover}:not([data-checked]):not([data-indeterminate]):not([data-invalid])`]: {
        borderColor: v.accent,
      },
      // The ring: the colour is the accent variable, the width and offset are the shared tokens.
      [ring]: {
        outline: `${staticVars.focusRing.width} solid ${v.accent}`,
        outlineOffset: staticVars.focusRing.offset,
      },
      // Invalid: a danger edge that is also thicker, so the cue is not colour alone.
      '&[data-invalid]': { borderColor: colorVars.danger.solid, borderWidth: invalidEdge },
      [`${ring}[data-invalid]`]: { outlineColor: colorVars.danger.solid },
      '&[data-disabled]': {
        borderColor: colorVars.border.default,
        color: colorVars.fg.muted,
      },
      '&[data-disabled][data-checked], &[data-disabled][data-indeterminate]': {
        backgroundColor: colorVars.neutral.bg,
        borderColor: colorVars.border.default,
      },
      // Contrast theme only: a dashed fg.default edge replaces the faded colour for a disabled
      // toggle, and an invalid edge is thicker still. `:where()` keeps the ancestor at zero
      // specificity.
      ":where([data-theme='contrast']) &[data-disabled]": {
        borderStyle: 'dashed',
        borderColor: colorVars.fg.default,
      },
      ":where([data-theme='contrast']) &[data-invalid]": { borderWidth: contrastInvalidWidth },
    },
    '@media': {
      '(prefers-reduced-motion: reduce)': { transition: 'none' },
      '(forced-colors: active)': {
        borderColor: 'FieldText',
        selectors: {
          '&[data-checked], &[data-indeterminate]': {
            backgroundColor: 'Highlight',
            borderColor: 'Highlight',
            color: 'HighlightText',
          },
          [`${hover}:not([data-checked]):not([data-indeterminate]):not([data-invalid])`]: {
            borderColor: 'Highlight',
          },
          [ring]: { outlineColor: 'Highlight' },
          '&[data-invalid]': { borderColor: 'FieldText', borderWidth: invalidEdge },
          [`${ring}[data-invalid]`]: { outlineColor: 'Highlight' },
          '&[data-disabled]': { borderColor: 'GrayText', color: 'GrayText' },
          '&[data-disabled][data-checked], &[data-disabled][data-indeterminate]': {
            backgroundColor: 'GrayText',
            borderColor: 'GrayText',
            color: 'Canvas',
          },
        },
      },
    },
  };
}

/**
 * The Indicator: the box that holds the glyph (the check, the dash or the dot). It
 * is hidden while the toggle is neither checked nor indeterminate, and the glyph
 * inside takes its colour from `currentColor` (the Control's `color`). A Checkbox
 * Indicator renders BOTH the check and the dash (the part has no state hook, so the
 * choice cannot be made in JavaScript on the server); `toggleGlyphRules` picks one
 * from `data-indeterminate`.
 */
export function toggleMark(v: ToggleVars): StyleRule {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    inlineSize: v.markSize ?? v.size,
    blockSize: v.markSize ?? v.size,
    color: 'inherit',
    pointerEvents: 'none',
    selectors: {
      '&:not([data-checked]):not([data-indeterminate])': { display: 'none' },
    },
  };
}

/**
 * The check-or-dash choice of a Checkbox Indicator, as `[selector, rule]` pairs for
 * `globalStyle` (a style rule cannot target a descendant). `mark` is the class of
 * the Indicator rule. Both glyphs are in the markup, tagged
 * `data-panux-toggle-glyph`; the dash is hidden, and the check is hidden and the dash
 * shown while `data-indeterminate` is present, so the first paint of a server render
 * is already right. While the toggle is neither checked nor indeterminate the whole
 * Indicator is `display: none` (`toggleMark`), which hides both.
 */
export function toggleGlyphRules(mark: string): Array<[selector: string, rule: StyleRule]> {
  return [
    [`${mark} [data-panux-toggle-glyph='dash']`, { display: 'none' }],
    [`${mark}[data-indeterminate] [data-panux-toggle-glyph='check']`, { display: 'none' }],
    [`${mark}[data-indeterminate] [data-panux-toggle-glyph='dash']`, { display: 'block' }],
  ];
}

/**
 * The Switch Thumb: positioned with logical offsets only (so RTL mirrors it), centred
 * on the block axis by auto margins, and moved by `inset-inline-start`, not a
 * transform. Off it is the `border.control` colour, on it is the `mark` colour.
 */
export function toggleThumb(v: ToggleVars): StyleRule {
  const size = thumbSize(v);
  return {
    position: 'absolute',
    insetBlock: 0,
    marginBlock: 'auto',
    insetInlineStart: thumbInset,
    inlineSize: size,
    blockSize: size,
    borderRadius: v.radius
      ? `calc(${v.radius} - ${staticVars.borderWidth.hairline})`
      : staticVars.radius.full,
    backgroundColor: v.borderColor,
    pointerEvents: 'none',
    transitionProperty: 'inset-inline-start, background-color',
    transitionDuration: staticVars.duration.fast,
    transitionTimingFunction: staticVars.easing.standard,
    selectors: {
      '&[data-checked]': {
        insetInlineStart: `calc(100% - ${size} - ${thumbInset})`,
        backgroundColor: v.mark,
      },
      '&[data-disabled]': { backgroundColor: colorVars.border.default },
      '&[data-disabled][data-checked]': { backgroundColor: colorVars.fg.muted },
    },
    '@media': {
      '(prefers-reduced-motion: reduce)': { transition: 'none' },
      '(forced-colors: active)': {
        backgroundColor: 'CanvasText',
        selectors: {
          '&[data-checked]': { backgroundColor: 'HighlightText' },
          '&[data-disabled]': { backgroundColor: 'GrayText' },
          '&[data-disabled][data-checked]': { backgroundColor: 'Canvas' },
        },
      },
    },
  };
}

/** The Label: it inherits the Root's cursor, colour and font so the whole Root reads as one target. */
export function toggleLabel(): StyleRule {
  return { cursor: 'inherit', color: 'inherit', userSelect: 'none' };
}

/** The descendants of a Label that take their own pointer clicks: a link, a button, a form control or anything focusable by `tabindex`. */
export const TOGGLE_LABEL_INTERACTIVE = [
  'a',
  'button',
  'input',
  'select',
  'textarea',
  '[tabindex]',
] as const;

/**
 * The rule for an interactive descendant of the Label. The Input overlay
 * (`z-index: 1`) covers the whole Root, the Label included, so a click on the label
 * text reaches the box; a link to the terms or a button inside the Label would be
 * covered too and could never be clicked. This lifts it above the overlay
 * (`position: relative`, `z-index: 2`, in the Root's own stacking context) so it
 * takes its own pointer clicks and a click on it does not toggle the box. A
 * style rule cannot target a descendant, so a recipe applies it with
 * `globalStyle` once per entry of `TOGGLE_LABEL_INTERACTIVE`, scoped under the
 * Label's own class (`globalStyle(`${label} ${tag}`, toggleLabelInteractive())`).
 */
export function toggleLabelInteractive(): StyleRule {
  return { position: 'relative', zIndex: 2 };
}

/**
 * The `[selector, rule]` pairs that lift every interactive descendant of a Label above the Input
 * overlay, for `globalStyle`: one pair per entry of `TOGGLE_LABEL_INTERACTIVE`, scoped under the
 * Label's own class (`label`). A recipe file loops over the pairs and calls `globalStyle`, since
 * only a `.css.ts` file can.
 */
export function toggleLabelInteractiveRules(
  label: string,
): Array<[selector: string, rule: StyleRule]> {
  return TOGGLE_LABEL_INTERACTIVE.map((tag) => [`${label} ${tag}`, toggleLabelInteractive()]);
}

/**
 * The group wrapper of `Checkbox.Group` and `Radio.Group`: a flex column, or a row (wrapping) for a
 * horizontal group. Layout only; the state is read from `data-orientation`.
 */
export function toggleGroup(): StyleRule {
  return {
    display: 'flex',
    flexDirection: 'column',
    gap: staticVars.space['2'],
    selectors: {
      "&[data-orientation='horizontal']": {
        flexDirection: 'row',
        flexWrap: 'wrap',
        columnGap: staticVars.space['4'],
      },
    },
  };
}

/**
 * The `variant` axis step: the unchecked fill (`outline` is transparent, `solid`
 * is `bg.subtle`); a checked toggle is the scheme fill in both. A disabled toggle
 * keeps a calm fill (`neutral.bg` for solid). Reassigned at (0,2,0) for the
 * disabled case, above the variant class at (0,1,0).
 */
export function toggleVariant(v: ToggleVars, variant: ToggleVariant): StyleRule {
  const fill = variant === 'solid' ? colorVars.bg.subtle : 'transparent';
  const disabledFill = variant === 'solid' ? colorVars.neutral.bg : 'transparent';
  return {
    vars: { [v.bg]: fill },
    selectors: { '&[data-disabled]': { vars: { [v.bg]: disabledFill } } },
  };
}

/** The `colorScheme` axis step: assigns the accent and the mark from `toggleSchemes`. */
export function toggleScheme(v: ToggleVars, scheme: ControlScheme): StyleRule {
  return { vars: { [v.accent]: toggleSchemes[scheme].fill, [v.mark]: toggleSchemes[scheme].mark } };
}

/** The `size` axis step: the box (or track), the gap and the label font size. */
export function toggleSizeVars(v: ToggleVars, size: ToggleSize, kind: ToggleKind): StyleRule {
  const s = TOGGLE_SIZES[size];
  return {
    vars: {
      [v.size]: scaled(staticVars.space[kind === 'switch' ? s.track : s.box]),
      [v.gap]: staticVars.space[s.gap],
      [v.fontSize]: staticVars.font.size[s.font],
    },
  };
}
