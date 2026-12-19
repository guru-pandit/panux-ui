import { colorVars, staticVars } from '@panux-ui/tokens';
import { createGlobalThemeContract, fallbackVar, globalStyle, style } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { descriptionDetails, descriptionList, descriptionTerm } from '../styles/descriptionList';
import { bodyMetrics } from '../styles/typography.css';

/**
 * Component-tier CSS variable contract for `DataList`: seven variables, `gap` (the
 * space between items), `columnGap` (between a label and its value, horizontal only),
 * `rule` (the divider colour), `labelWidth` (the minimum width of the label column,
 * horizontal only), `labelColor`, `fontSize` and `lineHeight`. There is no
 * `colorScheme` and no `radius`.
 *
 * Same `createGlobalThemeContract` (NOT `createThemeContract`) reasoning as every
 * other component: `createThemeContract` would append a hash to the variable names.
 *
 * Root SEEDS every variable and reads each through `fallbackVar(var, <the same
 * default>)`; Item, Label and Value read through `fallbackVar` with the same defaults,
 * so a part used outside a Root keeps the default look. The Root, Label and Value base
 * rules come from the shared `../styles/descriptionList` factories that `Prose` also
 * calls with its own token values (so the G-P11 cascade-subset guard sees every
 * property Prose declares for `dl`, `dt` and `dd` declared here too).
 *
 * Horizontal layout is ONE grid on the Root with a subgrid per Item, so every label
 * column lines up across rows whatever the label lengths. `stackBelow` is opt-in: the
 * Root becomes a size container only when it is horizontal and its `data-stack-below`
 * attribute is present (a bare container-type would collapse the Root's inline size), and
 * below the breakpoint each Item drops to one column on its own row. A second Value in an
 * Item sits in the value column, under the first. A container query cannot read a variable,
 * so the breakpoints are literals: sm is 30rem, md is 40rem.
 *
 * Everything is logical, so the layout flips with the text direction. Under forced
 * colours the dividers stay as borders and take `CanvasText`.
 *
 * The public unions are hand-declared in `DataList.tsx`, not derived via
 * `RecipeVariants`, which breaks `react-docgen-typescript`'s prop extraction.
 */
const DATA_LIST_VAR_NAMES = {
  gap: 'panux-data-list-gap',
  columnGap: 'panux-data-list-column-gap',
  rule: 'panux-data-list-rule',
  labelWidth: 'panux-data-list-label-width',
  labelColor: 'panux-data-list-label-color',
  fontSize: 'panux-data-list-font-size',
  lineHeight: 'panux-data-list-line-height',
} as const;

export const dataListVars = createGlobalThemeContract(DATA_LIST_VAR_NAMES);

/** The seeded defaults, one place: Root seeds them and every part reads them back as fallbacks. */
export const dataListSeeds = {
  gap: staticVars.space['3'],
  columnGap: staticVars.space['4'],
  rule: colorVars.border.default,
  labelWidth: '8rem',
  labelColor: colorVars.fg.muted,
  fontSize: bodyMetrics.fontSize as string,
  lineHeight: bodyMetrics.lineHeight as string,
} as const;

/**
 * Recipe defaults, declared once and exported so the component never repeats them as
 * prop defaults. `stackBelow` has no default: absent means no stacking.
 */
export const DATA_LIST_DEFAULTS = {
  orientation: 'vertical',
  variant: 'plain',
  size: 'md',
} as const;

const read = {
  gap: fallbackVar(dataListVars.gap, dataListSeeds.gap),
  columnGap: fallbackVar(dataListVars.columnGap, dataListSeeds.columnGap),
  rule: fallbackVar(dataListVars.rule, dataListSeeds.rule),
  labelWidth: fallbackVar(dataListVars.labelWidth, dataListSeeds.labelWidth),
  labelColor: fallbackVar(dataListVars.labelColor, dataListSeeds.labelColor),
  fontSize: fallbackVar(dataListVars.fontSize, dataListSeeds.fontSize),
  lineHeight: fallbackVar(dataListVars.lineHeight, dataListSeeds.lineHeight),
};

// ---------------------------------------------------------------------------
// Item, Label, Value
// ---------------------------------------------------------------------------

const itemBase = style({
  display: 'grid',
  minInlineSize: 0,
  rowGap: staticVars.space['1'],
});

export const dataListItemRecipe = recipe({ base: [itemBase] });

const labelBase = style([
  descriptionTerm({ fontWeight: staticVars.font.weight.semibold }),
  { color: read.labelColor, minInlineSize: 0 },
]);

export const dataListLabelRecipe = recipe({ base: [labelBase] });

const valueBase = style([
  descriptionDetails({ margin: 0, paddingInlineStart: '0' }),
  { minInlineSize: 0, overflowWrap: 'anywhere' },
]);

// R3: Prose's rhythm rule `:where(li, blockquote, dd) > :where(* + *)` adds a block-start
// margin to every sibling after the first inside a `dd`. A class beats Prose's zero
// specificity, so the Value resets the block margins of its direct children and the
// layout of the content is the consumer's.
globalStyle(`${valueBase} > *`, { marginBlock: 0 });

export const dataListValueRecipe = recipe({ base: [valueBase] });

// ---------------------------------------------------------------------------
// Root
// ---------------------------------------------------------------------------

const rootBase = style([
  descriptionList({ margin: 0 }),
  {
    boxSizing: 'border-box',
    display: 'grid',
    rowGap: read.gap,
    columnGap: read.columnGap,
    fontSize: read.fontSize,
    lineHeight: read.lineHeight,
    vars: {
      [dataListVars.gap]: dataListSeeds.gap,
      [dataListVars.columnGap]: dataListSeeds.columnGap,
      [dataListVars.rule]: dataListSeeds.rule,
      [dataListVars.labelWidth]: dataListSeeds.labelWidth,
      [dataListVars.labelColor]: dataListSeeds.labelColor,
      [dataListVars.fontSize]: dataListSeeds.fontSize,
      [dataListVars.lineHeight]: dataListSeeds.lineHeight,
    },
  },
]);

// Horizontal: one two-column grid on the Root, every Item a subgrid spanning both
// columns, so the label column is as wide as the widest label (never narrower than
// `labelWidth`) and the values line up across rows.
const horizontalClass = style({
  gridTemplateColumns: `minmax(${read.labelWidth}, max-content) minmax(0, 1fr)`,
});
globalStyle(`${horizontalClass} > *`, {
  gridColumn: '1 / -1',
  gridTemplateColumns: 'subgrid',
  alignItems: 'baseline',
});
// A second Value in the same Item lands in the value column, under the first (DL-1),
// instead of auto-placing into the label column on the next row.
globalStyle(`${horizontalClass} > * > ${valueBase}`, { gridColumn: '2' });

// Opt-in stacking: the Root is a size container only with the attribute; below the
// breakpoint each Item is a plain single-column grid (label above value).
const stackBelowSm = '(max-inline-size: 30rem)';
const stackBelowMd = '(max-inline-size: 40rem)';
globalStyle(`${rootBase}[data-stack-below][data-orientation="horizontal"]`, {
  containerType: 'inline-size',
});
for (const [step, query] of [
  ['sm', stackBelowSm],
  ['md', stackBelowMd],
] as const) {
  // The Item keeps `grid-column: 1 / -1` (its own row across the Root's two columns) and
  // only its inner grid collapses to one column; the Value resets to auto placement.
  globalStyle(`${rootBase}[data-stack-below="${step}"][data-orientation="horizontal"] > *`, {
    '@container': {
      [query]: {
        gridTemplateColumns: 'minmax(0, 1fr)',
        alignItems: 'start',
      },
    },
  });
  globalStyle(
    `${rootBase}[data-stack-below="${step}"][data-orientation="horizontal"] > * > ${valueBase}`,
    { '@container': { [query]: { gridColumn: 'auto' } } },
  );
}

// Divided: the gap moves inside the items (half above, half below) so a divider sits
// exactly between two rows, and the divider is a real border so it survives forced
// colours.
const dividedClass = style({ rowGap: 0 });
globalStyle(`${dividedClass} > *`, { paddingBlock: `calc(${read.gap} / 2)` });
globalStyle(`${dividedClass} > * + *`, {
  borderBlockStart: `${staticVars.borderWidth.hairline} solid ${read.rule}`,
  '@media': { '(forced-colors: active)': { borderBlockStartColor: 'CanvasText' } },
});

export const dataListRootRecipe = recipe({
  base: [rootBase],
  variants: {
    orientation: {
      vertical: {},
      horizontal: horizontalClass,
    },
    variant: {
      plain: {},
      divided: dividedClass,
    },
    size: {
      sm: {
        vars: {
          [dataListVars.fontSize]: staticVars.font.size.sm,
          [dataListVars.gap]: staticVars.space['2'],
        },
      },
      md: {
        vars: {
          [dataListVars.fontSize]: dataListSeeds.fontSize,
          [dataListVars.gap]: staticVars.space['3'],
        },
      },
      lg: {
        vars: {
          [dataListVars.fontSize]: staticVars.font.size.lg,
          [dataListVars.gap]: staticVars.space['4'],
        },
      },
    },
  },
  defaultVariants: DATA_LIST_DEFAULTS,
});
