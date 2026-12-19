import { colorVars, staticVars } from '@panux-ui/tokens';
import { createGlobalThemeContract, fallbackVar, globalStyle, style } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { listItem, listMarker, listMarkerType, listRoot } from '../styles/list';
import { bodyMetrics } from '../styles/typography.css';

/**
 * Component-tier CSS variable contract for `List`: seven variables, fixed by the
 * approved D1 plan: `gap` (the space between items), `indent` (the inline-start
 * padding that holds the markers), `markerColor`, `dividerColor`, `indicatorGap`
 * (the space between an Indicator and its item content), `fontSize` and
 * `lineHeight`. There is no `colorScheme` and no `radius`.
 *
 * Same `createGlobalThemeContract` (NOT `createThemeContract`) reasoning as every
 * other component: `createThemeContract` routes through this package's `identifiers`
 * option, which appends a hash and would turn `--panux-list-gap` into an
 * undocumentable `--panux-list-gap-<hash>`.
 *
 * Root SEEDS every variable (so a nested list never inherits an outer override by
 * accident) and reads each through `fallbackVar(var, <the same default>)`; Item and
 * Indicator read through `fallbackVar` with the same defaults, so a part used outside
 * a Root keeps the default look. The Root, Item and marker base rules come from the
 * shared `../styles/list` factories that `Prose` also calls with its own token values
 * (so the G-P11 cascade-subset guard sees every property Prose declares for `ul, ol`,
 * `li` and `li::marker` declared here too). Variant and size steps only reassign
 * variables or add one property, never re-declare what the factories declare.
 *
 * Everything is logical (`padding-inline-start`, `border-block-start`, `margin-block`),
 * so a list flips with the text direction. Under forced colours the dividers stay as
 * borders and take `CanvasText`.
 *
 * The public unions are hand-declared in `List.tsx`, not derived via `RecipeVariants`,
 * which breaks `react-docgen-typescript`'s prop extraction.
 */
const LIST_VAR_NAMES = {
  gap: 'panux-list-gap',
  indent: 'panux-list-indent',
  markerColor: 'panux-list-marker-color',
  dividerColor: 'panux-list-divider-color',
  indicatorGap: 'panux-list-indicator-gap',
  fontSize: 'panux-list-font-size',
  lineHeight: 'panux-list-line-height',
} as const;

export const listVars = createGlobalThemeContract(LIST_VAR_NAMES);

/**
 * The seeded defaults, one place: Root seeds them into the variables and every part
 * reads them back as the `fallbackVar` fallbacks. Exported so the recipe test can pin
 * them to the tokens `Prose` uses for the same elements.
 */
export const listSeeds = {
  gap: staticVars.space['2'],
  indent: staticVars.space['6'],
  markerColor: colorVars.fg.muted,
  dividerColor: colorVars.border.default,
  indicatorGap: staticVars.space['2'],
  fontSize: bodyMetrics.fontSize as string,
  lineHeight: bodyMetrics.lineHeight as string,
} as const;

/**
 * Recipe defaults, declared once and exported so the component never repeats them as
 * prop defaults.
 */
export const LIST_DEFAULTS = {
  ordered: false,
  variant: 'plain',
  size: 'md',
  marker: 'default',
} as const;

const read = {
  gap: fallbackVar(listVars.gap, listSeeds.gap),
  indent: fallbackVar(listVars.indent, listSeeds.indent),
  markerColor: fallbackVar(listVars.markerColor, listSeeds.markerColor),
  dividerColor: fallbackVar(listVars.dividerColor, listSeeds.dividerColor),
  indicatorGap: fallbackVar(listVars.indicatorGap, listSeeds.indicatorGap),
  fontSize: fallbackVar(listVars.fontSize, listSeeds.fontSize),
  lineHeight: fallbackVar(listVars.lineHeight, listSeeds.lineHeight),
};

// ---------------------------------------------------------------------------
// Indicator: defined first, because the Item grid mode keys off its class.
// ---------------------------------------------------------------------------

const indicatorBase = style({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  // One line box tall, so the glyph sits on the first line of a multi-line item.
  minBlockSize: '1lh',
  color: read.markerColor,
});

export const listIndicatorRecipe = recipe({ base: [indicatorBase] });

// ---------------------------------------------------------------------------
// Item
// ---------------------------------------------------------------------------

const itemBase = style([
  // The `li` margin reset (also what keeps Prose's `li + li` rule off a List.Item) and
  // the marker colour, both from the factories Prose calls.
  listItem({ margin: 0 }),
  {
    selectors: {
      '&::marker': listMarker({ color: read.markerColor }),
      // Indicator mode: an item that holds an Indicator becomes a two-column row and the
      // native marker is hidden. `:has()` is a progressive enhancement (R7): without it the
      // item keeps its native marker and the Indicator sits inline. Docs say use
      // `marker="none"` together with indicators.
      [`&:has(> ${indicatorBase})`]: {
        display: 'grid',
        gridTemplateColumns: 'auto minmax(0, 1fr)',
        columnGap: read.indicatorGap,
        alignItems: 'start',
        listStyleType: 'none',
      },
    },
  },
]);

// R3: Prose's rhythm rule `:where(li, blockquote, dd) > :where(* + *)` adds a block-start
// margin to every sibling after the first inside an `li`. In indicator mode the children
// are grid cells, so that margin would push the content down out of line with its
// Indicator. A class beats Prose's zero-specificity rule; only this mode resets.
globalStyle(`${itemBase}:has(> ${indicatorBase}) > *`, { marginBlock: 0 });

export const listItemRecipe = recipe({ base: [itemBase] });

// ---------------------------------------------------------------------------
// Root
// ---------------------------------------------------------------------------

const rootBase = style([
  listRoot({ margin: 0, paddingInlineStart: read.indent }),
  listMarkerType('disc'),
  {
    boxSizing: 'border-box',
    // A column of items with a gap, so the space between items is one value that every
    // size step and the divided variant control. `display: flex` keeps the `li` markers.
    display: 'flex',
    flexDirection: 'column',
    gap: read.gap,
    fontSize: read.fontSize,
    lineHeight: read.lineHeight,
    vars: {
      [listVars.gap]: listSeeds.gap,
      [listVars.indent]: listSeeds.indent,
      [listVars.markerColor]: listSeeds.markerColor,
      [listVars.dividerColor]: listSeeds.dividerColor,
      [listVars.indicatorGap]: listSeeds.indicatorGap,
      [listVars.fontSize]: listSeeds.fontSize,
      [listVars.lineHeight]: listSeeds.lineHeight,
    },
  },
]);

// Divided: the gap moves inside the items (half above, half below) so a divider sits
// exactly between two rows, and the divider is a real border so it survives forced
// colours. Global rules because the children are reached with a child combinator.
const dividedClass = style({ gap: 0 });
globalStyle(`${dividedClass} > *`, {
  paddingBlock: `calc(${read.gap} / 2)`,
});
globalStyle(`${dividedClass} > * + *`, {
  borderBlockStart: `${staticVars.borderWidth.hairline} solid ${read.dividerColor}`,
  '@media': { '(forced-colors: active)': { borderBlockStartColor: 'CanvasText' } },
});

export const listRootRecipe = recipe({
  base: [rootBase],
  variants: {
    // Declared before `marker` so `marker: 'none'` wins at equal specificity.
    ordered: {
      true: listMarkerType('decimal'),
      false: {},
    },
    variant: {
      plain: {},
      divided: dividedClass,
    },
    size: {
      sm: {
        vars: {
          [listVars.fontSize]: staticVars.font.size.sm,
          [listVars.gap]: staticVars.space['1'],
        },
      },
      md: {
        vars: {
          [listVars.fontSize]: listSeeds.fontSize,
          [listVars.gap]: staticVars.space['2'],
        },
      },
      lg: {
        vars: {
          [listVars.fontSize]: staticVars.font.size.lg,
          [listVars.gap]: staticVars.space['3'],
        },
      },
    },
    marker: {
      default: {},
      // No markers and no indent: the Safari/VoiceOver list-semantics fix (the component
      // adds `role="list"`) is in `List.tsx`.
      none: { listStyleType: 'none', paddingInlineStart: 0 },
    },
  },
  defaultVariants: LIST_DEFAULTS,
});
