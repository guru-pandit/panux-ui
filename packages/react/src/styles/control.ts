import { colorVars, staticVars } from '@panux-ui/tokens';
import type { StyleRule } from '@vanilla-extract/css';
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
 * `bg`, `fg`, `placeholder`, `borderColor`, `radius`, `paddingInline` and
 * `fontSize` are required. `height` is optional (a single-line control has it,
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
 * difference, so the text does not move. Disabled is exempt from WCAG 1.4.11,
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
  height?: string;
  paddingBlock?: string;
  minBlockSize?: string;
  maxBlockSize?: string;
}

export type ControlVariant = 'outline' | 'subtle';
export type ControlSize = 'sm' | 'md' | 'lg';

// The extra border width an invalid control gains, as a CSS length.
const invalidExtra = `(${staticVars.borderWidth.thin} - ${staticVars.borderWidth.hairline})`;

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
  if (v.paddingBlock) invalid.paddingBlock = `calc(${v.paddingBlock} - ${invalidExtra})`;

  const forcedInvalid: Record<string, string> = {
    borderColor: 'FieldText',
    borderWidth: staticVars.borderWidth.thin,
  };

  return [
    focusRingStyle,
    {
      boxSizing: 'border-box',
      inlineSize: '100%',
      ...(v.height ? { blockSize: v.height } : {}),
      minBlockSize: v.minBlockSize
        ? `max(${v.minBlockSize}, ${staticVars.target.min})`
        : staticVars.target.min,
      ...(v.maxBlockSize ? { maxBlockSize: v.maxBlockSize } : {}),
      paddingInline: v.paddingInline,
      ...(v.paddingBlock ? { paddingBlock: v.paddingBlock } : {}),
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
        ...optionalVars,
      },
      selectors: {
        '&::placeholder': { color: v.placeholder, opacity: 1 },
        '&:hover:not([data-disabled]):not([data-readonly]):not([data-invalid])': {
          borderColor: colorVars.fg.muted,
        },
        '&[data-validating]': { cursor: 'progress' },
        '&[data-readonly]': { cursor: 'default' },
        '&[data-invalid]': invalid,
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
            '&:hover:not([data-disabled]):not([data-readonly]):not([data-invalid])': {
              borderColor: 'Highlight',
            },
            '&[data-invalid]': forcedInvalid,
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

const SIZES = {
  sm: { height: 'sm', padInline: '2', padBlock: '1', font: 'sm' },
  md: { height: 'md', padInline: '3', padBlock: '2', font: 'md' },
  lg: { height: 'lg', padInline: '4', padBlock: '2', font: 'lg' },
} as const;

export function controlSizeVars(v: ControlVars, size: ControlSize): StyleRule {
  const s = SIZES[size];
  const vars: Record<string, string> = {
    [v.paddingInline]: staticVars.space[s.padInline],
    [v.fontSize]: staticVars.font.size[s.font],
  };
  if (v.height) vars[v.height] = staticVars.control.height[s.height];
  if (v.paddingBlock) vars[v.paddingBlock] = staticVars.space[s.padBlock];
  return { vars };
}
