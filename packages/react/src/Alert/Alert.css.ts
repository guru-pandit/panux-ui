import { colorVars, staticVars } from '@panux-ui/tokens';
import { createGlobalThemeContract, fallbackVar, globalStyle, style } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { statusSchemeVars, statusTokens } from '../styles/statusScheme';

/**
 * Component-tier CSS variable contract for `Alert`. The public eleven (`bg`, `fg`,
 * `borderColor`, `iconColor`, `radius`, `paddingBlock`, `paddingInline`, `gap`,
 * `fontSize`, `iconSize`, `ring`) plus four STATUS variables (`statusSolid`,
 * `statusOnSolid`, `statusBg`, `statusText`): the status only assigns those four (through
 * the Root's `data-status` attribute, see `statusSchemeVars`), and the variant only maps
 * them onto `bg`, `fg`, `borderColor`, `iconColor` and `ring`. Two levels, so four status
 * rules and three variant classes cover twelve looks (Tag's pattern).
 *
 * Same `createGlobalThemeContract` (NOT `createThemeContract`) reasoning as every other
 * component: `createThemeContract` would append a hash to the variable names. The Root
 * recipe SEEDS every paint and size variable in its base rule (a nested Root never
 * inherits an outer one) and the parts read through `fallbackVar(var, <the same default>)`,
 * so a part rendered outside a Root keeps the default (info, subtle, md) look and never
 * breaks.
 *
 * Shape: the Root is a three-column grid (icon, content, close button) whose empty tracks
 * collapse to nothing, so every part is optional and the spacing comes from margins on the
 * icon and the close button, never from a track gap. The Icon box is exactly one line of
 * the text tall (`LINE_HEIGHT` em), so a glyph of any size centres on the Title's first
 * line. The hairline border box is always present (a variant switch never shifts layout);
 * under forced colours it becomes `CanvasText`, so every variant keeps an edge. The close
 * button floors at `--panux-target-min` (the ONLY rule that claims it, through the reserved
 * `data-panux-alert-close` attribute), centred on the first text line by a block margin so a
 * small Alert does not grow around it; its focus ring is `currentColor` on `solid` (the token ring would
 * vanish on a solid fill) and the token colour otherwise, drawn INSIDE the button so it
 * never leaves the Alert; under forced colours the glyph is `ButtonText` and the ring
 * `Highlight`. There is no motion and no `:has()`.
 *
 * Everything is logical, so the layout flips with the text direction; the X is never
 * mirrored. The public unions are hand-declared in `Alert.tsx`, not derived via
 * `RecipeVariants`, which breaks `react-docgen-typescript`'s prop extraction.
 */
const ALERT_VAR_NAMES = {
  bg: 'panux-alert-bg',
  fg: 'panux-alert-fg',
  borderColor: 'panux-alert-border-color',
  iconColor: 'panux-alert-icon-color',
  radius: 'panux-alert-radius',
  paddingBlock: 'panux-alert-padding-block',
  paddingInline: 'panux-alert-padding-inline',
  gap: 'panux-alert-gap',
  fontSize: 'panux-alert-font-size',
  iconSize: 'panux-alert-icon-size',
  ring: 'panux-alert-ring',
  statusSolid: 'panux-alert-status-solid',
  statusOnSolid: 'panux-alert-status-on-solid',
  statusBg: 'panux-alert-status-bg',
  statusText: 'panux-alert-status-text',
} as const;

export const alertVars = createGlobalThemeContract(ALERT_VAR_NAMES);

/** The seeded defaults, one place: the Root seeds them and every part reads them back as fallbacks. */
export const alertSeeds = {
  bg: statusTokens.info.bg,
  fg: colorVars.fg.default,
  borderColor: 'transparent',
  iconColor: statusTokens.info.text,
  radius: staticVars.radius.md,
  paddingBlock: staticVars.space['3'],
  paddingInline: staticVars.space['4'],
  gap: staticVars.space['3'],
  fontSize: staticVars.font.size.md,
  iconSize: '1.25rem',
  ring: colorVars.focusRing,
} as const;

/** Recipe defaults, declared once and exported so the component never repeats them as prop defaults. */
export const ALERT_DEFAULTS = {
  status: 'info',
  variant: 'subtle',
  size: 'md',
  radius: 'md',
} as const;

/** The unitless line height of the Root: the Icon box is this many `em` tall (one line of text). */
const LINE_HEIGHT = staticVars.font.lineHeight.normal;

const read = {
  bg: fallbackVar(alertVars.bg, alertSeeds.bg),
  fg: fallbackVar(alertVars.fg, alertSeeds.fg),
  borderColor: fallbackVar(alertVars.borderColor, alertSeeds.borderColor),
  iconColor: fallbackVar(alertVars.iconColor, alertSeeds.iconColor),
  radius: fallbackVar(alertVars.radius, alertSeeds.radius),
  paddingBlock: fallbackVar(alertVars.paddingBlock, alertSeeds.paddingBlock),
  paddingInline: fallbackVar(alertVars.paddingInline, alertSeeds.paddingInline),
  gap: fallbackVar(alertVars.gap, alertSeeds.gap),
  fontSize: fallbackVar(alertVars.fontSize, alertSeeds.fontSize),
  iconSize: fallbackVar(alertVars.iconSize, alertSeeds.iconSize),
  ring: fallbackVar(alertVars.ring, alertSeeds.ring),
};

const status = statusSchemeVars({
  solid: alertVars.statusSolid,
  onSolid: alertVars.statusOnSolid,
  bg: alertVars.statusBg,
  text: alertVars.statusText,
});

export const alertRootRecipe = recipe(
  {
    base: {
      boxSizing: 'border-box',
      display: 'grid',
      // Icon, content, close button. An empty track is zero wide and there is no column gap:
      // the icon and the close button carry their own margins.
      gridTemplateColumns: 'auto minmax(0, 1fr) auto',
      alignItems: 'start',
      minInlineSize: 0,
      paddingBlock: read.paddingBlock,
      paddingInline: read.paddingInline,
      border: `${staticVars.borderWidth.hairline} solid ${read.borderColor}`,
      borderRadius: read.radius,
      backgroundColor: read.bg,
      color: read.fg,
      fontSize: read.fontSize,
      lineHeight: LINE_HEIGHT,
      vars: {
        [alertVars.bg]: alertSeeds.bg,
        [alertVars.fg]: alertSeeds.fg,
        [alertVars.borderColor]: alertSeeds.borderColor,
        [alertVars.iconColor]: alertSeeds.iconColor,
        [alertVars.radius]: alertSeeds.radius,
        [alertVars.paddingBlock]: alertSeeds.paddingBlock,
        [alertVars.paddingInline]: alertSeeds.paddingInline,
        [alertVars.gap]: alertSeeds.gap,
        [alertVars.fontSize]: alertSeeds.fontSize,
        [alertVars.iconSize]: alertSeeds.iconSize,
        [alertVars.ring]: alertSeeds.ring,
      },
      selectors: {
        // The status only assigns the four status variables; the Root always emits data-status.
        '&[data-status="info"]': status.info,
        '&[data-status="success"]': status.success,
        '&[data-status="warning"]': status.warning,
        '&[data-status="error"]': status.error,
      },
      '@media': {
        // Colours are replaced; the border box stays and becomes visible.
        '(forced-colors: active)': {
          borderColor: 'CanvasText',
        },
      },
    },
    variants: {
      // Variants only map the status variables onto the paint variables.
      variant: {
        subtle: {
          vars: {
            [alertVars.bg]: alertVars.statusBg,
            [alertVars.fg]: alertSeeds.fg,
            [alertVars.borderColor]: 'transparent',
            [alertVars.iconColor]: alertVars.statusText,
            [alertVars.ring]: alertSeeds.ring,
          },
        },
        solid: {
          vars: {
            [alertVars.bg]: alertVars.statusSolid,
            [alertVars.fg]: alertVars.statusOnSolid,
            [alertVars.borderColor]: alertVars.statusSolid,
            [alertVars.iconColor]: alertVars.statusOnSolid,
            // The token ring would vanish on a solid fill: the ring follows the text colour.
            [alertVars.ring]: 'currentColor',
          },
        },
        outline: {
          vars: {
            [alertVars.bg]: 'transparent',
            [alertVars.fg]: alertVars.statusText,
            [alertVars.borderColor]: alertVars.statusSolid,
            [alertVars.iconColor]: alertVars.statusText,
            [alertVars.ring]: alertSeeds.ring,
          },
        },
      },
      size: {
        sm: {
          vars: {
            [alertVars.paddingBlock]: staticVars.space['2'],
            [alertVars.paddingInline]: staticVars.space['3'],
            [alertVars.gap]: staticVars.space['2'],
            [alertVars.fontSize]: staticVars.font.size.sm,
            [alertVars.iconSize]: '1rem',
          },
        },
        md: {
          vars: {
            [alertVars.paddingBlock]: staticVars.space['3'],
            [alertVars.paddingInline]: staticVars.space['4'],
            [alertVars.gap]: staticVars.space['3'],
            [alertVars.fontSize]: staticVars.font.size.md,
            [alertVars.iconSize]: '1.25rem',
          },
        },
        lg: {
          vars: {
            [alertVars.paddingBlock]: staticVars.space['4'],
            [alertVars.paddingInline]: staticVars.space['5'],
            [alertVars.gap]: staticVars.space['4'],
            [alertVars.fontSize]: staticVars.font.size.lg,
            [alertVars.iconSize]: '1.5rem',
          },
        },
      },
      radius: {
        none: { vars: { [alertVars.radius]: staticVars.radius.none } },
        sm: { vars: { [alertVars.radius]: staticVars.radius.sm } },
        md: { vars: { [alertVars.radius]: staticVars.radius.md } },
        lg: { vars: { [alertVars.radius]: staticVars.radius.lg } },
      },
    },
    defaultVariants: {
      variant: ALERT_DEFAULTS.variant,
      size: ALERT_DEFAULTS.size,
      radius: ALERT_DEFAULTS.radius,
    },
  },
  'alert',
);

/** The icon box: one text line tall, so the glyph centres on the Title's first line. */
export const alertIconStyle = style({
  gridColumn: 1,
  gridRow: 1,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  boxSizing: 'border-box',
  flexShrink: 0,
  inlineSize: read.iconSize,
  blockSize: `calc(1em * ${LINE_HEIGHT})`,
  marginInlineEnd: read.gap,
  color: read.iconColor,
});

// The default glyph (and an svg a consumer passes) takes the icon size.
globalStyle(`${alertIconStyle} > svg`, { inlineSize: read.iconSize, blockSize: read.iconSize });

export const alertTitleStyle = style({
  gridColumn: 2,
  minInlineSize: 0,
  // Reset so an `asChild` heading (h3) keeps the one-line icon and close alignment, as Card.Title does.
  margin: 0,
  fontSize: 'inherit',
  lineHeight: 'inherit',
  fontWeight: staticVars.font.weight.semibold,
  overflowWrap: 'anywhere',
});

export const alertDescriptionStyle = style({
  gridColumn: 2,
  minInlineSize: 0,
  overflowWrap: 'anywhere',
});

// A Description after a Title sits a small step below it.
globalStyle(`${alertTitleStyle} + ${alertDescriptionStyle}`, {
  marginBlockStart: staticVars.space['1'],
});

export const alertCloseStyle = style({
  gridColumn: 3,
  gridRow: 1,
  boxSizing: 'border-box',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  alignSelf: 'start',
  marginInlineStart: read.gap,
  marginInlineEnd: `calc(${read.paddingInline} * -0.5)`,
  padding: 0,
  border: 0,
  borderRadius: staticVars.radius.sm,
  background: 'transparent',
  color: 'inherit',
  font: 'inherit',
  cursor: 'pointer',
  selectors: {
    // The reserved attribute is the only place the pointer-target minimum is claimed, for the floor
    // and for the margin that offsets it.
    '&[data-panux-alert-close]': {
      minInlineSize: staticVars.target.min,
      minBlockSize: staticVars.target.min,
      // Centred on the first text line (the same one-line box as the Icon), so the X sits level with
      // the Title; the margin box is then one line tall and a small Alert does not grow around the
      // button. Never pulled further than the padding.
      marginBlock: `max(calc(${read.paddingBlock} * -1), calc((1em * ${LINE_HEIGHT} - ${staticVars.target.min}) / 2))`,
    },
    '&:hover:not([data-disabled])': { opacity: 0.75 },
    '&[data-disabled]': { opacity: 0.5, cursor: 'not-allowed' },
    '&:focus-visible': {
      outline: `${staticVars.focusRing.width} solid ${read.ring}`,
      // Inside the button: the ring sits on the alert fill, never on the canvas or a neighbour.
      outlineOffset: `calc(${staticVars.focusRing.width} * -1)`,
    },
  },
  '@media': {
    '(forced-colors: active)': {
      color: 'ButtonText',
      selectors: {
        '&:focus-visible': { outlineColor: 'Highlight' },
        '&[data-disabled]': { color: 'GrayText', opacity: 1 },
      },
    },
  },
});

// The X takes the icon size; the button box itself floors at the target minimum.
globalStyle(`${alertCloseStyle} > svg`, { inlineSize: read.iconSize, blockSize: read.iconSize });
