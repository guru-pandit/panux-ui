import { colorVars, staticVars } from '@panux-ui/tokens';
import { createGlobalThemeContract, fallbackVar, globalStyle, style } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { COLLECTION_STATUSES, collectionStatusRules } from '../styles/collectionStatus';
import { tableCaption, tableCell, tableHeaderCell, tableRoot } from '../styles/table';

/**
 * Component-tier CSS variable contract for `Table`: exactly eleven variables (`bg`,
 * `borderColor`, `radius`, `cellPaddingBlock`, `cellPaddingInline`, `fontSize`,
 * `headerBg`, `rowBorderColor`, `stripeBg`, `stickyTop`, `scrollMaxBlockSize`), pinned
 * by `verify-css-data-display.test.ts`. The Root seeds the first nine in its base rule
 * (a nested Table never inherits an outer one) and every part reads them back through
 * `fallbackVar(var, <the same default>)`, so a part rendered outside a Root keeps the
 * default look. `stickyTop` (default 0) and `scrollMaxBlockSize` (default none) are
 * never declared by the library: they are read with a fallback, so a consumer sets them
 * on the Root, the ScrollArea or any ancestor.
 *
 * Same `createGlobalThemeContract` (NOT `createThemeContract`) reasoning as every other
 * component: `createThemeContract` would append a hash to the variable names.
 *
 * Shape: the Root is a `display: table` element with `border-collapse: separate` and a
 * zero spacing (so a radius, a hairline frame and a sticky header cell all paint
 * reliably), always carrying a hairline border box (transparent for `plain` and
 * `subtle`, so a variant switch never shifts layout and forced colours keeps an edge).
 * The corner cells round with the Root radius minus the hairline so a header or stripe
 * background never bleeds past the frame. The header band and the stripe sit on
 * `bg.subtle` (plain, outline) or `bg.overlay` (subtle, whose fill is `bg.subtle`); the
 * contrast rows in `colors.dataDisplay.test.ts` gate exactly these pairs. Status rows
 * are hidden by default and shown only while the Root `data-status` equals their own
 * status (child combinators, so a nested table never leaks). The sticky header exists
 * only under `[data-sticky-header]`. A data table has no motion and no `:has()` rule.
 *
 * Everything is logical, so the layout flips with the text direction (the sort glyph is
 * a vertical shape and needs no mirroring, so no `[dir=rtl]` rule is required). The
 * public unions are hand-declared in `Table.tsx`, not derived via `RecipeVariants`,
 * which breaks `react-docgen-typescript`'s prop extraction.
 */
const TABLE_VAR_NAMES = {
  bg: 'panux-table-bg',
  borderColor: 'panux-table-border-color',
  radius: 'panux-table-radius',
  cellPaddingBlock: 'panux-table-cell-padding-block',
  cellPaddingInline: 'panux-table-cell-padding-inline',
  fontSize: 'panux-table-font-size',
  headerBg: 'panux-table-header-bg',
  rowBorderColor: 'panux-table-row-border-color',
  stripeBg: 'panux-table-stripe-bg',
  stickyTop: 'panux-table-sticky-top',
  scrollMaxBlockSize: 'panux-table-scroll-max-block-size',
} as const;

export const tableVars = createGlobalThemeContract(TABLE_VAR_NAMES);

/** The seeded defaults, one place: the Root seeds them and every part reads them back as fallbacks. */
export const tableSeeds = {
  bg: colorVars.bg.canvas,
  borderColor: 'transparent',
  radius: staticVars.radius.md,
  cellPaddingBlock: staticVars.space['2'],
  cellPaddingInline: staticVars.space['3'],
  fontSize: staticVars.font.size.sm,
  headerBg: colorVars.bg.subtle,
  rowBorderColor: colorVars.border.default,
  stripeBg: colorVars.bg.subtle,
  stickyTop: '0',
  scrollMaxBlockSize: 'none',
} as const;

/** Recipe defaults, declared once and exported so the component never repeats them as prop defaults. */
export const TABLE_DEFAULTS = {
  variant: 'plain',
  size: 'md',
  radius: 'md',
} as const;

const read = {
  bg: fallbackVar(tableVars.bg, tableSeeds.bg),
  borderColor: fallbackVar(tableVars.borderColor, tableSeeds.borderColor),
  radius: fallbackVar(tableVars.radius, tableSeeds.radius),
  cellPaddingBlock: fallbackVar(tableVars.cellPaddingBlock, tableSeeds.cellPaddingBlock),
  cellPaddingInline: fallbackVar(tableVars.cellPaddingInline, tableSeeds.cellPaddingInline),
  fontSize: fallbackVar(tableVars.fontSize, tableSeeds.fontSize),
  headerBg: fallbackVar(tableVars.headerBg, tableSeeds.headerBg),
  rowBorderColor: fallbackVar(tableVars.rowBorderColor, tableSeeds.rowBorderColor),
  stripeBg: fallbackVar(tableVars.stripeBg, tableSeeds.stripeBg),
  stickyTop: fallbackVar(tableVars.stickyTop, tableSeeds.stickyTop),
  scrollMaxBlockSize: fallbackVar(tableVars.scrollMaxBlockSize, tableSeeds.scrollMaxBlockSize),
};

// A variant sets the four paint variables; the frame stays present in every variant.
const paint = (v: { bg: string; borderColor: string; band: string }) => ({
  vars: {
    [tableVars.bg]: v.bg,
    [tableVars.borderColor]: v.borderColor,
    [tableVars.headerBg]: v.band,
    [tableVars.stripeBg]: v.band,
  },
});

export const tableRootRecipe = recipe(
  {
    base: {
      ...tableRoot({ borderCollapse: 'separate', inlineSize: '100%' }),
      boxSizing: 'border-box',
      borderSpacing: 0,
      border: `${staticVars.borderWidth.hairline} solid ${read.borderColor}`,
      borderRadius: read.radius,
      backgroundColor: read.bg,
      fontSize: read.fontSize,
      fontVariantNumeric: 'tabular-nums',
      vars: {
        [tableVars.bg]: tableSeeds.bg,
        [tableVars.borderColor]: tableSeeds.borderColor,
        [tableVars.radius]: tableSeeds.radius,
        [tableVars.cellPaddingBlock]: tableSeeds.cellPaddingBlock,
        [tableVars.cellPaddingInline]: tableSeeds.cellPaddingInline,
        [tableVars.fontSize]: tableSeeds.fontSize,
        [tableVars.headerBg]: tableSeeds.headerBg,
        [tableVars.rowBorderColor]: tableSeeds.rowBorderColor,
        [tableVars.stripeBg]: tableSeeds.stripeBg,
      },
      '@media': {
        // The frame keeps an edge; every other colour is replaced by the system.
        '(forced-colors: active)': {
          borderColor: 'CanvasText',
        },
      },
    },
    variants: {
      variant: {
        plain: paint({
          bg: colorVars.bg.canvas,
          borderColor: 'transparent',
          band: colorVars.bg.subtle,
        }),
        outline: paint({
          bg: colorVars.bg.canvas,
          borderColor: colorVars.border.default,
          band: colorVars.bg.subtle,
        }),
        // The subtle fill is bg.subtle, so the header band and the stripe use bg.overlay.
        subtle: paint({
          bg: colorVars.bg.subtle,
          borderColor: 'transparent',
          band: colorVars.bg.overlay,
        }),
      },
      size: {
        sm: {
          vars: {
            [tableVars.cellPaddingBlock]: staticVars.space['1'],
            [tableVars.cellPaddingInline]: staticVars.space['2'],
            [tableVars.fontSize]: staticVars.font.size.xs,
          },
        },
        md: {
          vars: {
            [tableVars.cellPaddingBlock]: staticVars.space['2'],
            [tableVars.cellPaddingInline]: staticVars.space['3'],
            [tableVars.fontSize]: staticVars.font.size.sm,
          },
        },
        lg: {
          vars: {
            [tableVars.cellPaddingBlock]: staticVars.space['3'],
            [tableVars.cellPaddingInline]: staticVars.space['4'],
            [tableVars.fontSize]: staticVars.font.size.md,
          },
        },
      },
      radius: {
        none: { vars: { [tableVars.radius]: staticVars.radius.none } },
        sm: { vars: { [tableVars.radius]: staticVars.radius.sm } },
        md: { vars: { [tableVars.radius]: staticVars.radius.md } },
        lg: { vars: { [tableVars.radius]: staticVars.radius.lg } },
      },
    },
    defaultVariants: TABLE_DEFAULTS,
  },
  'table',
);

const root = tableRootRecipe.classNames.base;
const innerRadius = `calc(${read.radius} - ${staticVars.borderWidth.hairline})`;

// Header band: every cell of the head rows. A body row header (th scope=row) keeps the plain fill.
globalStyle(`${root} > thead > tr > *`, { backgroundColor: read.headerBg });

const STATUS_ATTR = 'data-panux-table-status';
const notStatus = `:not([${STATUS_ATTR}])`;

// Stripes: the even body rows, counting only rows that are not status rows (so a hidden status row
// anywhere in the body never shifts the parity). Painted on the cells, like the header band.
globalStyle(`${root}[data-striped] > tbody > tr:nth-child(even of ${notStatus}) > *`, {
  backgroundColor: read.stripeBg,
});

// The bottom edge: the last VISIBLE row of the last section sits on the frame, so its rule would double
// the frame and its corner cells must follow the radius. A hidden status row must not count as the last
// row, so the rows are chosen with `of`: the non-status rows, plus, while the Root status shows a status
// row, that row. One rule set per Root status keeps a data row above a showing status row ruled.
const lastSection = ':is(tbody, tfoot):last-child';
for (const status of COLLECTION_STATUSES) {
  const visible = status === 'ready' ? notStatus : `${notStatus}, [${STATUS_ATTR}='${status}']`;
  const last = `${root}[data-status='${status}'] > ${lastSection} > tr:nth-last-child(1 of ${visible})`;
  globalStyle(`${last} > *`, { borderBlockEndWidth: 0 });
  globalStyle(`${last} > :first-child`, { borderEndStartRadius: innerRadius });
  globalStyle(`${last} > :last-child`, { borderEndEndRadius: innerRadius });
}
// A header-only table: the head rows are the last section.
globalStyle(`${root} > thead:last-child > tr:nth-last-child(1 of ${notStatus}) > *`, {
  borderBlockEndWidth: 0,
});

// The top corners follow the frame radius so a band never bleeds past it.
globalStyle(`${root} > thead > tr:first-child > :first-child`, {
  borderStartStartRadius: innerRadius,
});
globalStyle(`${root} > thead > tr:first-child > :last-child`, {
  borderStartEndRadius: innerRadius,
});

// Sticky header: only under the Root attribute, with an opaque background so rows do not show through.
globalStyle(`${root}[data-sticky-header] > thead > tr > th`, {
  position: 'sticky',
  insetBlockStart: read.stickyTop,
  zIndex: 1,
  backgroundColor: read.headerBg,
  '@media': {
    '(forced-colors: active)': { backgroundColor: 'Canvas' },
  },
});

// Status rows: hidden by default, shown only while the Root data-status names the row's own status.
for (const [selector, rule] of collectionStatusRules(root, 'data-panux-table-status')) {
  globalStyle(selector, rule);
}

// Caption: muted small text above the table (Prose keeps it below); the shared rule plus the space under it.
export const tableCaptionRecipe = recipe(
  {
    base: {
      ...tableCaption({
        color: colorVars.fg.muted,
        fontSize: staticVars.font.size.sm,
        captionSide: 'top',
        textAlign: 'start',
        paddingBlockStart: staticVars.space['2'],
      }),
      paddingBlockEnd: staticVars.space['2'],
    },
  },
  'table-caption',
);

const cellBase = (): ReturnType<typeof tableCell> =>
  tableCell({
    paddingBlock: read.cellPaddingBlock,
    paddingInline: read.cellPaddingInline,
    borderBlockEnd: `${staticVars.borderWidth.hairline} solid ${read.rowBorderColor}`,
    textAlign: 'start',
    verticalAlign: 'top',
  });

const alignVariants = () => ({
  align: {
    start: { textAlign: 'start' as const },
    center: { textAlign: 'center' as const },
    end: { textAlign: 'end' as const },
  },
});

export const tableCellRecipe = recipe(
  {
    base: cellBase(),
    variants: alignVariants(),
    defaultVariants: { align: 'start' },
  },
  'table-cell',
);

export const tableHeaderCellRecipe = recipe(
  {
    base: {
      ...cellBase(),
      ...tableHeaderCell({ fontWeight: staticVars.font.weight.semibold }),
    },
    variants: alignVariants(),
    defaultVariants: { align: 'start' },
  },
  'table-header-cell',
);

// ScrollArea: the named, focusable region that scrolls a wide table. The maximum block size is a
// variable (default none) so a consumer can cap it, which a sticky header inside it needs.
const scrollAreaBase = style(
  {
    boxSizing: 'border-box',
    inlineSize: '100%',
    maxBlockSize: read.scrollMaxBlockSize,
    overflow: 'auto',
    selectors: {
      '&:focus-visible': {
        outline: `${staticVars.focusRing.width} solid ${colorVars.focusRing}`,
        outlineOffset: `calc(${staticVars.focusRing.width} * -1)`,
      },
    },
    '@media': {
      '(forced-colors: active)': {
        selectors: { '&:focus-visible': { outlineColor: 'Highlight' } },
      },
    },
  },
  'table-scroll-area',
);

export const tableScrollAreaRecipe = recipe({ base: [scrollAreaBase] });

// SortButton: a bare button (or link, through asChild) inside a header cell. The glyph is drawn by
// CSS from the ancestor th[data-sort], so the button needs no context and no handler of its own.
const sortButtonBase = style(
  {
    boxSizing: 'border-box',
    display: 'inline-flex',
    alignItems: 'center',
    gap: staticVars.space['1'],
    minInlineSize: staticVars.target.min,
    minBlockSize: staticVars.target.min,
    padding: 0,
    border: 0,
    background: 'transparent',
    color: 'inherit',
    font: 'inherit',
    textAlign: 'inherit',
    textDecoration: 'none',
    cursor: 'pointer',
    selectors: {
      '&:focus-visible': {
        outline: `${staticVars.focusRing.width} solid ${colorVars.focusRing}`,
        outlineOffset: staticVars.focusRing.offset,
      },
      // The glyph: a clip-path shape filled with the text colour, in a box that is the same for every
      // direction so the label never shifts when the sort changes. Absent outside a sortable header cell.
      '&::after': {
        content: '""',
        flexShrink: 0,
        // Whole pixels at the default root size (8 x 12), centred explicitly: a fractional em box was
        // snapped differently per engine (Firefox drew it about 0.9 px low).
        alignSelf: 'center',
        marginBlock: 0,
        inlineSize: '0.5rem',
        blockSize: '0.75rem',
        backgroundColor: 'currentColor',
        display: 'none',
      },
    },
    '@media': {
      '(forced-colors: active)': {
        selectors: { '&:focus-visible': { outlineColor: 'Highlight' } },
      },
    },
  },
  'table-sort-button',
);

const sortGlyph = (direction: 'ascending' | 'descending' | 'none') =>
  `th[data-sort='${direction}'] ${sortButtonBase}::after`;

globalStyle(sortGlyph('ascending'), {
  display: 'block',
  clipPath: 'polygon(50% 15%, 100% 85%, 0 85%)',
});
globalStyle(sortGlyph('descending'), {
  display: 'block',
  clipPath: 'polygon(0 15%, 100% 15%, 50% 85%)',
});
// Unsorted but sortable: both arrows, muted.
globalStyle(sortGlyph('none'), {
  display: 'block',
  color: colorVars.fg.muted,
  clipPath: 'polygon(50% 0, 100% 38%, 0 38%, 50% 0, 50% 62%, 100% 62%, 50% 100%, 0 62%, 50% 62%)',
});
// forced-colors replaces a background colour, which would erase the glyph: keep it ButtonText.
globalStyle(`th[data-sort] ${sortButtonBase}::after`, {
  '@media': {
    '(forced-colors: active)': { forcedColorAdjust: 'none', backgroundColor: 'ButtonText' },
  },
});

export const tableSortButtonRecipe = recipe({ base: [sortButtonBase] });

// The section and row classes restate the table display roles (so an author reset of `display` does not
// break the table) and keep a row whole when printed. The footer reads as a total row: a heavier weight.
export const tableHeaderRecipe = recipe(
  { base: { display: 'table-header-group' } },
  'table-header',
);
export const tableBodyRecipe = recipe({ base: { display: 'table-row-group' } }, 'table-body');
export const tableFooterRecipe = recipe(
  { base: { display: 'table-footer-group', fontWeight: staticVars.font.weight.semibold } },
  'table-footer',
);
export const tableRowRecipe = recipe({ base: { breakInside: 'avoid' } }, 'table-row');
