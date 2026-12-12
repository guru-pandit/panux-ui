import { colorVars, staticVars } from '@panux-ui/tokens';
import { createGlobalThemeContract, fallbackVar, globalStyle, keyframes, style } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { CONTROL_SIZES } from '../styles/controlSizes';
import {
  controlScheme,
  controlSchemeTint,
  controlSchemes,
  controlSizeVars,
  controlStyle,
  controlVariant,
  type ControlScheme,
} from '../styles/control';
import { fieldSlot } from '../styles/fieldSlot.css';
import { toggleSchemes } from '../styles/toggle';

/**
 * Component-tier CSS variable contract for `Select`: the twenty-one values a consumer can override
 * (`style`, a class, or a wrapper). It is `createGlobalThemeContract` (not `createThemeContract`)
 * so the documented names stay hash-free. Ten belong to the trigger (the control box, as `Input`,
 * plus the chevron colour), six to the list (`content-*`) and five to its rows (`item-*`). The list
 * is portaled out of the trigger, so the list and row variables are declared on the list itself:
 * set them on `Select.Content` (a class), or on the theme element the list is mounted in. The
 * trigger's `font-size` and `accent` are also declared on the list (they follow the trigger's size
 * and scheme through its hook), so the rows read the same names. The three dynamic variables
 * `--panux-select-trigger-width`, `--panux-select-available-height` and
 * `--panux-select-available-width` are written by the headless layer at runtime and only READ here:
 * they are not part of this contract.
 */
const SELECT_VAR_NAMES = {
  bg: 'panux-select-bg',
  fg: 'panux-select-fg',
  placeholder: 'panux-select-placeholder',
  borderColor: 'panux-select-border-color',
  radius: 'panux-select-radius',
  height: 'panux-select-height',
  paddingInline: 'panux-select-padding-inline',
  fontSize: 'panux-select-font-size',
  accent: 'panux-select-accent',
  indicatorColor: 'panux-select-indicator-color',
  contentBg: 'panux-select-content-bg',
  contentBorderColor: 'panux-select-content-border-color',
  contentRadius: 'panux-select-content-radius',
  contentShadow: 'panux-select-content-shadow',
  contentPadding: 'panux-select-content-padding',
  contentMaxHeight: 'panux-select-content-max-height',
  itemHeight: 'panux-select-item-height',
  itemPaddingInline: 'panux-select-item-padding-inline',
  itemHighlightBg: 'panux-select-item-highlight-bg',
  itemHighlightFg: 'panux-select-item-highlight-fg',
  itemIndicatorColor: 'panux-select-item-indicator-color',
} as const;

export const selectVars = createGlobalThemeContract(SELECT_VAR_NAMES);

/**
 * The default axis values, exported for the docs and the tests. They live in the recipe's
 * `defaultVariants` below (never as a prop default); `Select.css.test.ts` pins this object to the
 * recipe's no-argument class string, so the two cannot drift.
 */
export const SELECT_DEFAULTS = {
  variant: 'outline',
  size: 'md',
  radius: 'md',
  colorScheme: 'accent',
} as const;

const { hairline } = staticVars.borderWidth;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const satisfies readonly ControlScheme[];
const SIZES = ['sm', 'md', 'lg'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;

// The dynamic variables core writes (read-only here).
const TRIGGER_WIDTH = 'var(--panux-select-trigger-width)';
const AVAILABLE_HEIGHT = 'var(--panux-select-available-height, 100dvh)';
const AVAILABLE_WIDTH = 'var(--panux-select-available-width)';

/**
 * Row height per trigger size: one step under the trigger (`sm` and `md` rows are the `sm` control
 * height, `lg` rows the `md` one). A row never falls under `--panux-target-min`, which is the real
 * floor (24px, 44px under a coarse pointer), so the density can shrink the rows only that far.
 */
const ITEM_HEIGHT = { sm: 'sm', md: 'sm', lg: 'md' } as const;

/**
 * The trigger: the shared control box (`controlStyle`: the ring, the hover edge, the invalid,
 * disabled and read-only states, the hit area floor `min-block-size: var(--panux-target-min)`, the
 * forced-colors edge, the contrast-theme dashed disabled edge and the coarse-pointer text size)
 * laid out as a row: the value takes the free width and truncates, and the chevron sits at the
 * inline end, so a right-to-left trigger mirrors with no `dir` selector. An open trigger keeps the
 * scheme edge (an invalid one keeps its danger edge). The chevron turns over while open.
 */
const trigger = style(
  [
    ...controlStyle(selectVars),
    {
      // The shared box height with the target floor written into it (a button has the hit area of the
      // whole trigger, so the block size itself never falls under `--panux-target-min`).
      blockSize: `max(${selectVars.height}, ${staticVars.target.min}, calc(${fallbackVar(fieldSlot.paddingBlockStart, '0rem')} + ${fallbackVar(fieldSlot.paddingBlockEnd, '0rem')} + ${selectVars.fontSize} * ${staticVars.font.lineHeight.tight} + 2 * ${hairline}))`,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: staticVars.space['2'],
      textAlign: 'start',
      cursor: 'pointer',
      vars: { [selectVars.indicatorColor]: colorVars.fg.muted },
      selectors: {
        '&[data-placeholder]': { color: selectVars.placeholder },
        "&[data-state='open']:not([data-invalid])": { borderColor: selectVars.accent },
      },
      '@media': {
        '(forced-colors: active)': {
          vars: { [selectVars.indicatorColor]: 'FieldText' },
          selectors: {
            '&[data-disabled]': { vars: { [selectVars.indicatorColor]: 'GrayText' } },
            "&[data-state='open']:not([data-invalid])": { borderColor: 'Highlight' },
          },
        },
      },
    },
  ],
  'select-trigger',
);

/** The text of the selected item (or the placeholder): takes the free width and truncates. */
export const selectValue = style(
  {
    flex: '1 1 auto',
    minInlineSize: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    textAlign: 'start',
  },
  'select-value',
);

/** The chevron slot: one rem square at the inline end, drawn in the indicator colour. */
export const selectIcon = style(
  {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 'none',
    inlineSize: '1rem',
    blockSize: '1rem',
    color: selectVars.indicatorColor,
    pointerEvents: 'none',
  },
  'select-icon',
);

// The default glyph turns over while the list is open. Instant (no transition, so nothing to
// collapse under reduced motion); a consumer glyph passed as children is left as it is.
globalStyle(`${trigger}[data-state='open'] ${selectIcon} [data-panux-toggle-glyph='chevron']`, {
  transform: 'rotate(180deg)',
});

/** The row and size hooks, written once: the list follows the trigger's size, scheme and radius. */
const contentHooks: Record<string, { vars: Record<string, string> }> = {};
for (const size of SIZES) {
  const s = CONTROL_SIZES[size];
  contentHooks[`&:where([data-panux-select-trigger~=${size}])`] = {
    vars: {
      [selectVars.fontSize]: staticVars.font.size[s.font],
      [selectVars.itemHeight]: staticVars.control.height[ITEM_HEIGHT[size]],
      [selectVars.itemPaddingInline]: staticVars.space[s.padInline],
    },
  };
}
for (const scheme of SCHEMES) {
  contentHooks[`&:where([data-panux-select-trigger~=${scheme}])`] = {
    vars: {
      [selectVars.accent]: controlSchemes[scheme].accent,
      [selectVars.itemHighlightBg]: controlSchemes[scheme].tint,
      [selectVars.itemIndicatorColor]: toggleSchemes[scheme].fill,
    },
  };
}
for (const radius of RADII) {
  // `full` is a 9999px pill on a trigger: a list takes the largest real radius instead.
  contentHooks[`&:where([data-panux-select-trigger~=radius-${radius}])`] = {
    vars: { [selectVars.contentRadius]: staticVars.radius[radius === 'full' ? 'lg' : radius] },
  };
}

const enter = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }, 'select-enter');

/**
 * The list surface (the portaled, positioned `Select.Content`): a hairline-framed tray on the page
 * canvas with the medium shadow, on the popover layer. `position: fixed` is the one positioning
 * declaration written here: the offsets and the transform are written by the headless layer
 * (CSSOM), so nothing animates a position. The width is at least the trigger's
 * (`min-inline-size`) and at most the room the viewport has; the height is the smaller of the
 * consumer cap (`--panux-select-content-max-height`, by default 8.5 rows so a half row hints at
 * more) and the available height. It is a flex column so the Viewport, a flex child with
 * `min-block-size: 0`, is the one element that scrolls: overflow never sits on this element. The
 * list is always mounted and `hidden` while closed, so `display: flex` must not defeat the
 * attribute (the `[hidden]` rule). Its look follows the trigger through the reserved
 * `data-panux-select-trigger` hook (size, scheme, radius), written inside `:where()` so the hook
 * rules keep the specificity of the class and a consumer class still wins.
 */
export const selectContent = style(
  {
    position: 'fixed',
    zIndex: staticVars.zIndex.popover,
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    minInlineSize: TRIGGER_WIDTH,
    maxInlineSize: AVAILABLE_WIDTH,
    maxBlockSize: `min(${selectVars.contentMaxHeight}, ${AVAILABLE_HEIGHT})`,
    margin: 0,
    padding: 0,
    borderStyle: 'solid',
    borderWidth: hairline,
    borderColor: selectVars.contentBorderColor,
    borderRadius: selectVars.contentRadius,
    backgroundColor: selectVars.contentBg,
    boxShadow: selectVars.contentShadow,
    color: colorVars.fg.default,
    fontFamily: staticVars.font.family.ui,
    fontSize: selectVars.fontSize,
    lineHeight: staticVars.font.lineHeight.tight,
    vars: {
      [selectVars.contentBg]: colorVars.bg.canvas,
      [selectVars.contentBorderColor]: colorVars.border.control,
      [selectVars.contentRadius]: staticVars.radius.md,
      [selectVars.contentShadow]: staticVars.shadow.md,
      [selectVars.contentPadding]: staticVars.space['1'],
      [selectVars.contentMaxHeight]: `calc(max(${selectVars.itemHeight}, ${staticVars.target.min}) * 8.5 + ${selectVars.contentPadding} * 2 + ${hairline} * 2)`,
      [selectVars.itemHeight]: staticVars.control.height.sm,
      [selectVars.itemPaddingInline]: staticVars.space['3'],
      [selectVars.itemHighlightBg]: controlSchemes.accent.tint,
      [selectVars.itemHighlightFg]: colorVars.fg.default,
      [selectVars.itemIndicatorColor]: toggleSchemes.accent.fill,
      [selectVars.fontSize]: staticVars.font.size.md,
      [selectVars.accent]: controlSchemes.accent.accent,
    },
    selectors: {
      '&[hidden]': { display: 'none' },
      ...contentHooks,
      "&[data-state='open']": {
        animationName: enter,
        animationDuration: staticVars.duration.fast,
        animationTimingFunction: staticVars.easing.decelerate,
      },
    },
    '@media': {
      // iOS Safari zooms a focused control under 16px: the rows follow the trigger.
      '(pointer: coarse)': { fontSize: `max(1rem, ${selectVars.fontSize})` },
      // Reduced motion: the list appears at once, on top of the collapsing duration tokens.
      '(prefers-reduced-motion: reduce)': {
        selectors: { "&[data-state='open']": { animation: 'none' } },
      },
      '(forced-colors: active)': {
        backgroundColor: 'Canvas',
        color: 'CanvasText',
        borderColor: 'CanvasText',
      },
    },
  },
  'select-content',
);

/**
 * The scroll box (`role="listbox"`): the ONLY element that scrolls. It carries the list padding (so
 * the scrollbar sits on the list edge), keeps wheel scrolling from chaining to the page, and takes
 * the dark native scrollbar under the dark theme (the one `data-theme` selector, as the Native
 * Select).
 */
export const selectViewport = style(
  {
    boxSizing: 'border-box',
    flex: '1 1 auto',
    minBlockSize: 0,
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    padding: selectVars.contentPadding,
    borderRadius: `max(0px, calc(${selectVars.contentRadius} - ${hairline}))`,
    selectors: {
      ":where([data-theme='dark']) &": { colorScheme: 'dark' },
    },
  },
  'select-viewport',
);

/**
 * One row. Never under the target floor (24px, 44px under a coarse pointer). The highlighted row
 * is the keyboard focus of a combobox, so it is drawn twice: the scheme tint AND an inset ring in
 * the scheme colour (WCAG 2.4.11: a tint alone is not a focus indicator). The selected row is
 * heavier and carries the check at the inline end; the disabled row is muted. The corner radius is
 * concentric with the list.
 */
export const selectItem = style(
  {
    position: 'relative',
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: staticVars.space['2'],
    minBlockSize: `max(${selectVars.itemHeight}, ${staticVars.target.min})`,
    paddingInline: selectVars.itemPaddingInline,
    borderRadius: `max(0px, calc(${selectVars.contentRadius} - ${selectVars.contentPadding} - ${hairline}))`,
    color: colorVars.fg.default,
    cursor: 'pointer',
    userSelect: 'none',
    outlineStyle: 'solid',
    outlineWidth: 0,
    selectors: {
      '&[data-highlighted]': {
        backgroundColor: selectVars.itemHighlightBg,
        color: selectVars.itemHighlightFg,
        outlineWidth: staticVars.focusRing.width,
        outlineColor: selectVars.accent,
        outlineOffset: `calc(-1 * ${staticVars.focusRing.width})`,
      },
      '&[data-selected]': { fontWeight: staticVars.font.weight.semibold },
      '&[data-disabled]': { color: colorVars.fg.muted, cursor: 'not-allowed' },
    },
    '@media': {
      '(forced-colors: active)': {
        selectors: {
          '&[data-highlighted]': {
            backgroundColor: 'Highlight',
            color: 'HighlightText',
            outlineColor: 'HighlightText',
            forcedColorAdjust: 'none',
          },
          '&[data-disabled]': { color: 'GrayText' },
        },
      },
    },
  },
  'select-item',
);

/** The label of a row: takes the free width and truncates. */
export const selectItemText = style(
  {
    flex: '1 1 auto',
    minInlineSize: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  'select-item-text',
);

/** The check slot of the selected row: one rem square at the inline end. */
export const selectItemIndicator = style(
  {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 'none',
    inlineSize: '1rem',
    blockSize: '1rem',
    color: selectVars.itemIndicatorColor,
    pointerEvents: 'none',
    '@media': {
      '(forced-colors: active)': { color: 'CanvasText' },
    },
  },
  'select-item-indicator',
);
// A highlighted row is Highlight under forced colours, so its check is HighlightText.
globalStyle(`${selectItem}[data-highlighted] ${selectItemIndicator}`, {
  '@media': { '(forced-colors: active)': { color: 'HighlightText' } },
});

/** A labelled set of rows. It paints nothing; the class exists so the label and rows stay scoped. */
export const selectGroup = style({ display: 'block' }, 'select-group');

/** The heading of a group: small, muted, aligned with the row text. */
export const selectLabel = style(
  {
    boxSizing: 'border-box',
    paddingInline: selectVars.itemPaddingInline,
    paddingBlockStart: staticVars.space['2'],
    paddingBlockEnd: staticVars.space['1'],
    color: colorVars.fg.muted,
    fontSize: staticVars.font.size.xs,
    fontWeight: staticVars.font.weight.semibold,
    letterSpacing: staticVars.font.letterSpacing.wide,
    textTransform: 'uppercase',
    userSelect: 'none',
    '@media': {
      '(forced-colors: active)': { color: 'CanvasText' },
    },
  },
  'select-label',
);

/** A rule between rows: a border, not a fill, so forced colours keep it. */
export const selectSeparator = style(
  {
    boxSizing: 'border-box',
    blockSize: 0,
    marginBlock: staticVars.space['1'],
    borderBlockStart: `${hairline} solid ${colorVars.border.default}`,
    '@media': {
      '(forced-colors: active)': { borderBlockStartColor: 'CanvasText' },
    },
  },
  'select-separator',
);

/**
 * ORDER MATTERS, as for `Input`: the shared base seeds every variable at one class (0,1,0); each
 * axis step below reassigns the variables it owns at the same specificity, so it must come AFTER
 * `trigger` in the stylesheet: variant (fill), then size (height, padding, font size), then radius,
 * then colorScheme (the accent variable). The subtle tint of a scheme is a compound variant
 * (subtle x scheme), emitted after every axis. `Select.css.test.ts` pins that order.
 */
export const selectTriggerRecipe = recipe(
  {
    base: trigger,
    variants: {
      variant: {
        outline: controlVariant(selectVars, 'outline'),
        subtle: controlVariant(selectVars, 'subtle'),
      },
      size: {
        sm: controlSizeVars(selectVars, 'sm'),
        md: controlSizeVars(selectVars, 'md'),
        lg: controlSizeVars(selectVars, 'lg'),
      },
      radius: {
        none: { vars: { [selectVars.radius]: staticVars.radius.none } },
        sm: { vars: { [selectVars.radius]: staticVars.radius.sm } },
        md: { vars: { [selectVars.radius]: staticVars.radius.md } },
        lg: { vars: { [selectVars.radius]: staticVars.radius.lg } },
        full: { vars: { [selectVars.radius]: staticVars.radius.full } },
      },
      // The accent variable (focus ring, hover and open edge), one value per scheme.
      colorScheme: {
        accent: controlScheme(selectVars, 'accent'),
        neutral: controlScheme(selectVars, 'neutral'),
        danger: controlScheme(selectVars, 'danger'),
        success: controlScheme(selectVars, 'success'),
        warning: controlScheme(selectVars, 'warning'),
      },
    },
    // The scheme tint applies to the subtle variant only; the disabled fill
    // (controlVariant, 0,2,0) still beats it.
    compoundVariants: SCHEMES.map((colorScheme) => ({
      variants: { variant: 'subtle' as const, colorScheme },
      style: controlSchemeTint(selectVars, colorScheme),
    })),
    // Written out (the F4 source guard reads this literal); SELECT_DEFAULTS above is pinned to it by Select.css.test.ts.
    defaultVariants: { variant: 'outline', size: 'md', radius: 'md', colorScheme: 'accent' },
  },
  // A debug id: without one the variant class names are generated as `undefined_...`.
  'select-trigger',
);

// No exported `RecipeVariants`: it breaks react-docgen-typescript's prop-table extraction, so
// `Select.tsx` hand-declares its unions and `Select.css.test.ts` pins them to the recipe keys.
