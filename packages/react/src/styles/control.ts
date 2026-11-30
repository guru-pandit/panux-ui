import { colorVars, staticVars } from '@panux-ui/tokens';
import { fallbackVar, type StyleRule } from '@vanilla-extract/css';
import { CONTROL_SIZES } from './controlSizes';
import { fieldSlot } from './fieldSlot.css';
import { focusRingStyle } from './focusRing.css';

/**
 * Shared text-control box for `Input` and `Textarea`: plain style-rule
 * FACTORIES, not `style()` calls and not a recipe, in the same spirit as
 * `focusRingStyle`. Each component recipe calls them with its OWN
 * `createGlobalThemeContract` vars object, so the documented names stay
 * `--panux-input-*` and `--panux-textarea-*` and no generated class name is
 * shared between the two.
 *
 * The vars object carries the `var(--name)` strings that contract returns.
 * `bg`, `fg`, `placeholder`, `borderColor`, `radius`, `paddingInline`,
 * `fontSize` and `accent` are required. `height` is optional (a single-line control has it,
 * `Textarea` does not). `paddingBlock`, `minBlockSize` and `maxBlockSize` are
 * optional and used by `Textarea` only: a key that is absent emits no
 * declaration for that property.
 *
 * State is expressed through data attributes only (`data-invalid`,
 * `data-disabled`, `data-readonly`, `data-validating`), never `:invalid`,
 * `:user-invalid` or `:-moz-ui-invalid`: the component owns its validity, and
 * `box-shadow: none` neutralises Firefox's native glow without a pseudo-class.
 *
 * The invalid state has a non-colour cue: the border thickens from hairline to
 * thin and the inline (and block, when present) padding shrinks by the
 * difference, so the text does not move; its focus ring turns danger (outline
 * colour only, forced colors keep the system Highlight). Disabled is exempt from WCAG 1.4.11,
 * so its edge falls back to `border.default`; under the contrast theme it also
 * gets a dashed `fg.default` edge, because the theme maps muted text to the
 * default text colour and the fade is no longer a cue.
 */
export interface ControlVars {
  bg: string;
  fg: string;
  placeholder: string;
  borderColor: string;
  radius: string;
  paddingInline: string;
  fontSize: string;
  /**
   * The colour of the focus ring and of the hover edge: the one variable a
   * `colorScheme` assigns (see `controlScheme`) and a consumer can override.
   */
  accent: string;
  height?: string;
  paddingBlock?: string;
  minBlockSize?: string;
  maxBlockSize?: string;
}

export type ControlVariant = 'outline' | 'subtle';
export type ControlSize = 'sm' | 'md' | 'lg';
export type ControlScheme = 'accent' | 'neutral' | 'danger' | 'success' | 'warning';

/**
 * What each `colorScheme` paints, from semantic tokens only (no new token):
 * `accent` is the colour of the focus ring AND of the hover edge (one variable,
 * so a consumer override moves both) and `tint` is the fill of the subtle
 * variant. The accent scheme keeps `focusRing`, so the default ring is the
 * ring the control always had (`accent.solid`, the hover edge now, resolves to
 * the same colour in every mode; `colors.forms.test.ts` pins that). Neutral has
 * no hue, so it follows Button: `fg.muted` for the edge and `bg.subtle` for the
 * tint. Warning uses `warning.text`, the darker step: `warning.solid` is 2.97:1
 * on `bg.subtle` in light and contrast, under the 3:1 non-text bound (measured
 * in `packages/tokens/src/primitives/colors.forms.test.ts`).
 */
export const controlSchemes: Record<ControlScheme, { accent: string; tint: string }> = {
  accent: { accent: colorVars.focusRing, tint: colorVars.accent.bg },
  neutral: { accent: colorVars.fg.muted, tint: colorVars.bg.subtle },
  danger: { accent: colorVars.danger.solid, tint: colorVars.danger.bg },
  success: { accent: colorVars.success.solid, tint: colorVars.success.bg },
  warning: { accent: colorVars.warning.text, tint: colorVars.warning.bg },
};

// The extra border width an invalid control gains, as a CSS length.
const invalidExtra = `(${staticVars.borderWidth.thin} - ${staticVars.borderWidth.hairline})`;

// The slot padding, read with a fallback so a control outside a Field (or in a
// Field that does not float its label) has no block padding at all, as before. A
// multi-line control (one with its own block padding variable) falls back to that
// variable instead, so it keeps its own padding outside a Field and takes the slot
// padding (room for the label over the first line) inside one that overlays it.
const slotFallback = (v: ControlVars): string => v.paddingBlock ?? '0rem';

export function controlStyle(v: ControlVars): StyleRule[] {
  const optionalVars: Record<string, string> = {};
  if (v.height) optionalVars[v.height] = staticVars.control.height.md;
  if (v.paddingBlock) optionalVars[v.paddingBlock] = staticVars.space['2'];
  if (v.minBlockSize) optionalVars[v.minBlockSize] = staticVars.target.min;
  if (v.maxBlockSize) optionalVars[v.maxBlockSize] = 'none';

  const invalid: Record<string, string> = {
    borderColor: colorVars.danger.solid,
    borderWidth: staticVars.borderWidth.thin,
    paddingInline: `calc(${v.paddingInline} - ${invalidExtra})`,
  };
  if (v.paddingBlock) {
    // Longhands, because the slot may replace either side: the invalid edge takes the same
    // difference off whichever padding the control paints.
    invalid.paddingBlockStart = `calc(${fallbackVar(fieldSlot.paddingBlockStart, slotFallback(v))} - ${invalidExtra})`;
    invalid.paddingBlockEnd = `calc(${fallbackVar(fieldSlot.paddingBlockEnd, slotFallback(v))} - ${invalidExtra})`;
  }

  const forcedInvalid: Record<string, string> = {
    borderColor: 'FieldText',
    borderWidth: staticVars.borderWidth.thin,
  };

  return [
    focusRingStyle,
    {
      boxSizing: 'border-box',
      inlineSize: '100%',
      // The block size never falls under what a floating or inside label needs:
      // the larger of the control height and the slot padding plus one line plus
      // the two edges. With no slot value the second term is smaller than every
      // height token, so the height token is the size, as before.
      ...(v.height
        ? {
            blockSize: `max(${v.height}, calc(${fallbackVar(fieldSlot.paddingBlockStart, slotFallback(v))} + ${fallbackVar(fieldSlot.paddingBlockEnd, slotFallback(v))} + ${v.fontSize} * ${staticVars.font.lineHeight.tight} + 2 * ${staticVars.borderWidth.hairline}))`,
          }
        : {}),
      minBlockSize: v.minBlockSize
        ? `max(${v.minBlockSize}, ${staticVars.target.min})`
        : staticVars.target.min,
      ...(v.maxBlockSize ? { maxBlockSize: v.maxBlockSize } : {}),
      paddingInline: v.paddingInline,
      paddingBlockStart: fallbackVar(fieldSlot.paddingBlockStart, slotFallback(v)),
      paddingBlockEnd: fallbackVar(fieldSlot.paddingBlockEnd, slotFallback(v)),
      margin: 0,
      appearance: 'none',
      fontFamily: staticVars.font.family.ui,
      fontSize: v.fontSize,
      lineHeight: staticVars.font.lineHeight.tight,
      color: v.fg,
      backgroundColor: v.bg,
      borderStyle: 'solid',
      borderWidth: staticVars.borderWidth.hairline,
      borderColor: v.borderColor,
      borderRadius: v.radius,
      boxShadow: 'none',
      vars: {
        [v.bg]: 'transparent',
        [v.fg]: colorVars.fg.default,
        [v.placeholder]: colorVars.fg.muted,
        [v.borderColor]: colorVars.border.control,
        [v.radius]: staticVars.radius.md,
        [v.paddingInline]: staticVars.space['3'],
        [v.fontSize]: staticVars.font.size.md,
        [v.accent]: controlSchemes.accent.accent,
        ...optionalVars,
      },
      selectors: {
        '&::placeholder': {
          color: v.placeholder,
          opacity: fallbackVar(fieldSlot.placeholderOpacity, '1'),
        },
        // The scheme ring: only the colour, from the accent variable, in a rule
        // after the shared ring at the same specificity (0,2,0). The invalid ring
        // below (0,3,0) still wins; the forced-colors Highlight rule is in the
        // media block, which is emitted after every selector.
        '&:focus-visible': { outlineColor: v.accent },
        '&:hover:not([data-disabled]):not([data-readonly]):not([data-invalid])': {
          borderColor: v.accent,
        },
        '&[data-validating]': { cursor: 'progress' },
        '&[data-readonly]': { cursor: 'default' },
        '&[data-invalid]': invalid,
        // The ring of an invalid control is danger, not the teal focus colour.
        // Only the colour is overridden: the width and the offset come from
        // `focusRingStyle`, so the offset gap keeps the ring apart from the thick
        // danger edge. (0,3,0) beats the base `:focus-visible` rule at (0,2,0).
        '&[data-invalid]:focus-visible': { outlineColor: colorVars.danger.solid },
        '&[data-disabled]': {
          cursor: 'not-allowed',
          color: colorVars.fg.muted,
          borderColor: colorVars.border.default,
        },
        // Contrast theme only: a dashed fg.default edge replaces the faded text.
        // `:where()` keeps the ancestor at zero specificity.
        ":where([data-theme='contrast']) &[data-disabled]": {
          borderStyle: 'dashed',
          borderColor: colorVars.fg.default,
        },
      },
      '@media': {
        // iOS Safari zooms a focused control under 16px: never go below 1rem.
        // The height stays token-driven; the target floor is --panux-target-min.
        '(pointer: coarse)': {
          fontSize: `max(1rem, ${v.fontSize})`,
        },
        '(forced-colors: active)': {
          borderColor: 'FieldText',
          selectors: {
            // Restores the system ring colour over the scheme ring above.
            '&:focus-visible': { outlineColor: 'Highlight' },
            '&:hover:not([data-disabled]):not([data-readonly]):not([data-invalid])': {
              borderColor: 'Highlight',
            },
            '&[data-invalid]': forcedInvalid,
            // The danger override above (0,3,0) would otherwise beat the
            // forced-colors ring at (0,2,0): restore the system colour.
            '&[data-invalid]:focus-visible': { outlineColor: 'Highlight' },
            '&[data-disabled]': { color: 'GrayText', borderColor: 'GrayText' },
          },
        },
      },
    },
  ];
}

export function controlVariant(v: ControlVars, variant: ControlVariant): StyleRule {
  const fill = variant === 'subtle' ? colorVars.bg.subtle : 'transparent';
  const disabledFill = variant === 'subtle' ? colorVars.neutral.bg : 'transparent';
  return {
    vars: { [v.bg]: fill },
    selectors: {
      // Reassigns the var at (0,2,0), above the variant class at (0,1,0).
      '&[data-disabled]': { vars: { [v.bg]: disabledFill } },
    },
  };
}

/**
 * The `colorScheme` axis step: assigns the accent variable (focus ring and hover
 * edge) at one class, after the base rule that seeds it, so a per-instance
 * `--panux-<control>-accent` override still wins. The subtle tint depends on the
 * variant too, so it is a separate rule (`controlSchemeTint`) that a recipe
 * applies as a compound variant of the subtle variant and this scheme.
 */
export function controlScheme(v: ControlVars, scheme: ControlScheme): StyleRule {
  return { vars: { [v.accent]: controlSchemes[scheme].accent } };
}

/** The subtle variant's fill for a scheme (compound variant: subtle x scheme). */
export function controlSchemeTint(v: ControlVars, scheme: ControlScheme): StyleRule {
  return { vars: { [v.bg]: controlSchemes[scheme].tint } };
}

export function controlSizeVars(v: ControlVars, size: ControlSize): StyleRule {
  const s = CONTROL_SIZES[size];
  const vars: Record<string, string> = {
    [v.paddingInline]: staticVars.space[s.padInline],
    [v.fontSize]: staticVars.font.size[s.font],
  };
  if (v.height) vars[v.height] = staticVars.control.height[s.height];
  if (v.paddingBlock) vars[v.paddingBlock] = staticVars.space[s.padBlock];
  return { vars };
}
