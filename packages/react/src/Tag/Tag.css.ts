import { colorVars, staticVars } from '@panux-ui/tokens';
import { createGlobalThemeContract, fallbackVar, globalStyle, style } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';

/**
 * Component-tier CSS variable contract for `Tag`. The public ten (`bg`, `fg`,
 * `borderColor`, `radius`, `height`, `paddingInline`, `gap`, `fontSize`,
 * `maxInlineSize`, `removeSize`) plus `ring` (the remove button's focus-ring colour)
 * and four SCHEME variables (`schemeSolid`, `schemeOnSolid`, `schemeBg`,
 * `schemeText`): the colour scheme only assigns those four, and the variant only maps
 * them onto `bg`, `fg`, `borderColor` and `ring`. Two levels, so five scheme classes
 * and three variant classes (about eight rules) cover fifteen looks.
 *
 * Same `createGlobalThemeContract` (NOT `createThemeContract`) reasoning as every other
 * component: `createThemeContract` would append a hash to the variable names.
 *
 * The Root recipe SEEDS every component variable in its base rule (a nested Root never
 * inherits an outer one) and the parts read through `fallbackVar(var, <the same default>)`,
 * so a part rendered outside a Root keeps the default look and never breaks.
 *
 * Shape: the Root is an inline flex box with a hairline border box that is always
 * present (a variant switch never shifts layout, a `transparent` border becomes
 * `CanvasText` under forced colours so the Tag keeps an edge). The label truncates with an
 * ellipsis at `--panux-tag-max-inline-size` (default 100%). The remove button floors at
 * `--panux-target-min` (visual growth, like IconButton: a small removable Tag grows) and
 * pulls in by a small negative inline-end margin; its focus ring is `currentColor` on
 * `solid` (the focus-ring token would vanish on a solid accent fill) and the token
 * colour otherwise, drawn INSIDE the button (negative offset equal to the ring width) so it
 * never leaves the Tag or touches a neighbour; under forced colours it is `Highlight`, the
 * glyph `ButtonText`, a disabled one `GrayText`. The Root is never dimmed (a dimmed Root
 * fails colour contrast): only a disabled remove button shows the disabled state, and no
 * rule depends on `:has()`. The label has a line height above 1 so descenders are not
 * clipped by its ellipsis `overflow`; the Root keeps the fixed height and centres it.
 *
 * Everything is logical, so the layout flips with the text direction; the X is never
 * mirrored. The public unions are hand-declared in `Tag.tsx`, not derived via
 * `RecipeVariants`, which breaks `react-docgen-typescript`'s prop extraction.
 */
const TAG_VAR_NAMES = {
  bg: 'panux-tag-bg',
  fg: 'panux-tag-fg',
  borderColor: 'panux-tag-border-color',
  radius: 'panux-tag-radius',
  height: 'panux-tag-height',
  paddingInline: 'panux-tag-padding-inline',
  gap: 'panux-tag-gap',
  fontSize: 'panux-tag-font-size',
  maxInlineSize: 'panux-tag-max-inline-size',
  removeSize: 'panux-tag-remove-size',
  ring: 'panux-tag-ring',
  schemeSolid: 'panux-tag-scheme-solid',
  schemeOnSolid: 'panux-tag-scheme-on-solid',
  schemeBg: 'panux-tag-scheme-bg',
  schemeText: 'panux-tag-scheme-text',
} as const;

export const tagVars = createGlobalThemeContract(TAG_VAR_NAMES);

/** The seeded defaults, one place: the Root seeds them and every part reads them back as fallbacks. */
export const tagSeeds = {
  bg: colorVars.neutral.bg,
  fg: colorVars.fg.default,
  borderColor: 'transparent',
  radius: staticVars.radius.md,
  height: '1.5rem',
  paddingInline: staticVars.space['2'],
  gap: staticVars.space['1'],
  fontSize: staticVars.font.size.sm,
  maxInlineSize: '100%',
  removeSize: '0.875rem',
  ring: colorVars.focusRing,
} as const;

/** Recipe defaults, declared once and exported so the component never repeats them as prop defaults. */
export const TAG_DEFAULTS = {
  variant: 'subtle',
  size: 'md',
  colorScheme: 'neutral',
  radius: 'md',
} as const;

const read = {
  bg: fallbackVar(tagVars.bg, tagSeeds.bg),
  fg: fallbackVar(tagVars.fg, tagSeeds.fg),
  borderColor: fallbackVar(tagVars.borderColor, tagSeeds.borderColor),
  radius: fallbackVar(tagVars.radius, tagSeeds.radius),
  height: fallbackVar(tagVars.height, tagSeeds.height),
  paddingInline: fallbackVar(tagVars.paddingInline, tagSeeds.paddingInline),
  gap: fallbackVar(tagVars.gap, tagSeeds.gap),
  fontSize: fallbackVar(tagVars.fontSize, tagSeeds.fontSize),
  maxInlineSize: fallbackVar(tagVars.maxInlineSize, tagSeeds.maxInlineSize),
  removeSize: fallbackVar(tagVars.removeSize, tagSeeds.removeSize),
  ring: fallbackVar(tagVars.ring, tagSeeds.ring),
};

const scheme = (
  name: 'accent' | 'neutral' | 'danger' | 'success' | 'warning',
  onSolid: string,
) => ({
  vars: {
    [tagVars.schemeSolid]: colorVars[name].solid,
    [tagVars.schemeOnSolid]: onSolid,
    [tagVars.schemeBg]: colorVars[name].bg,
    [tagVars.schemeText]: colorVars[name].text,
  },
});

export const tagRootRecipe = recipe(
  {
    base: {
      boxSizing: 'border-box',
      display: 'inline-flex',
      alignItems: 'center',
      gap: read.gap,
      maxInlineSize: '100%',
      minInlineSize: 0,
      minBlockSize: read.height,
      paddingInline: read.paddingInline,
      border: `${staticVars.borderWidth.hairline} solid ${read.borderColor}`,
      borderRadius: read.radius,
      backgroundColor: read.bg,
      color: read.fg,
      fontSize: read.fontSize,
      fontWeight: staticVars.font.weight.medium,
      lineHeight: 1,
      // A link tag (asChild onto an anchor) shows no browser underline.
      textDecoration: 'none',
      whiteSpace: 'nowrap',
      verticalAlign: 'middle',
      vars: {
        [tagVars.bg]: tagSeeds.bg,
        [tagVars.fg]: tagSeeds.fg,
        [tagVars.borderColor]: tagSeeds.borderColor,
        [tagVars.radius]: tagSeeds.radius,
        [tagVars.height]: tagSeeds.height,
        [tagVars.paddingInline]: tagSeeds.paddingInline,
        [tagVars.gap]: tagSeeds.gap,
        [tagVars.fontSize]: tagSeeds.fontSize,
        [tagVars.maxInlineSize]: tagSeeds.maxInlineSize,
        [tagVars.removeSize]: tagSeeds.removeSize,
        [tagVars.ring]: tagSeeds.ring,
      },
      '@media': {
        // Colours are replaced; the border box stays and becomes visible.
        '(forced-colors: active)': {
          backgroundColor: 'Canvas',
          color: 'CanvasText',
          borderColor: 'CanvasText',
        },
      },
    },
    variants: {
      // Variants only map the scheme variables onto the paint variables.
      variant: {
        solid: {
          vars: {
            [tagVars.bg]: tagVars.schemeSolid,
            [tagVars.fg]: tagVars.schemeOnSolid,
            [tagVars.borderColor]: tagVars.schemeSolid,
            // The token ring would vanish on a solid fill: the ring follows the text colour.
            [tagVars.ring]: 'currentColor',
          },
        },
        subtle: {
          vars: {
            [tagVars.bg]: tagVars.schemeBg,
            [tagVars.fg]: colorVars.fg.default,
            [tagVars.borderColor]: 'transparent',
            [tagVars.ring]: colorVars.focusRing,
          },
        },
        outline: {
          vars: {
            [tagVars.bg]: 'transparent',
            [tagVars.fg]: tagVars.schemeText,
            [tagVars.borderColor]: tagVars.schemeSolid,
            [tagVars.ring]: colorVars.focusRing,
          },
        },
      },
      size: {
        sm: {
          vars: {
            [tagVars.height]: '1.25rem',
            [tagVars.paddingInline]: `calc(${staticVars.space['1']} * 1.5)`,
            [tagVars.fontSize]: staticVars.font.size.xs,
            [tagVars.removeSize]: '0.75rem',
          },
        },
        md: {
          vars: {
            [tagVars.height]: '1.5rem',
            [tagVars.paddingInline]: staticVars.space['2'],
            [tagVars.fontSize]: staticVars.font.size.sm,
            [tagVars.removeSize]: '0.875rem',
          },
        },
        lg: {
          vars: {
            [tagVars.height]: '2rem',
            [tagVars.paddingInline]: staticVars.space['3'],
            [tagVars.fontSize]: staticVars.font.size.md,
            [tagVars.removeSize]: '1rem',
          },
        },
      },
      colorScheme: {
        accent: scheme('accent', colorVars.fg.onAccent),
        neutral: scheme('neutral', colorVars.fg.onNeutral),
        danger: scheme('danger', colorVars.fg.onDanger),
        success: scheme('success', colorVars.fg.onSuccess),
        warning: scheme('warning', colorVars.fg.onWarning),
      },
      radius: {
        none: { vars: { [tagVars.radius]: staticVars.radius.none } },
        sm: { vars: { [tagVars.radius]: staticVars.radius.sm } },
        md: { vars: { [tagVars.radius]: staticVars.radius.md } },
        lg: { vars: { [tagVars.radius]: staticVars.radius.lg } },
        full: { vars: { [tagVars.radius]: staticVars.radius.full } },
      },
    },
    defaultVariants: TAG_DEFAULTS,
  },
  'tag',
);

export const tagLabelRecipe = recipe(
  {
    base: {
      minInlineSize: 0,
      maxInlineSize: read.maxInlineSize,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      // Above 1, or `overflow: hidden` clips descenders (g, p, y); the Root centres the label.
      lineHeight: 1.3,
    },
  },
  'tag-label',
);

const removeBase = style(
  {
    boxSizing: 'border-box',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    // The hit area floors at the pointer-target minimum (visual growth), pulled in so a
    // small Tag does not gain a full extra gap beside the glyph.
    minInlineSize: staticVars.target.min,
    minBlockSize: staticVars.target.min,
    marginInlineEnd: `calc(${staticVars.space['1']} * -1)`,
    padding: 0,
    border: 0,
    borderRadius: staticVars.radius.full,
    background: 'transparent',
    color: 'inherit',
    font: 'inherit',
    cursor: 'pointer',
    selectors: {
      '&:focus-visible': {
        outline: `${staticVars.focusRing.width} solid ${read.ring}`,
        // Inside the button: the ring sits on the tag fill, never on the canvas or a neighbour.
        outlineOffset: `calc(${staticVars.focusRing.width} * -1)`,
      },
      '&[data-disabled]': { opacity: 0.5, cursor: 'not-allowed' },
      '&:hover:not([data-disabled])': { opacity: 0.75 },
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
  },
  'tag-remove',
);

// The glyph takes the Tag's remove size; the button box itself floors at the target minimum.
globalStyle(`${removeBase} > svg`, { inlineSize: read.removeSize, blockSize: read.removeSize });

export const tagRemoveRecipe = recipe({ base: [removeBase] });

export const tagGroupRecipe = recipe(
  {
    base: {
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      // Equal row and column gap: wrapped rows sit the same distance apart as neighbours.
      gap: staticVars.space['2'],
      minInlineSize: 0,
    },
  },
  'tag-group',
);
