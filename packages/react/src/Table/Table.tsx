import { Slot } from '@panux-ui/core/slot';
import { warnOnce } from '@panux-ui/core/warn';
import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { collectionStatusAttrs } from '../styles/collectionStatus';
import { cx } from '../styles/cx';
import {
  tableBodyRecipe,
  tableCaptionRecipe,
  tableCellRecipe,
  tableFooterRecipe,
  tableHeaderCellRecipe,
  tableHeaderRecipe,
  tableRootRecipe,
  tableRowRecipe,
  tableScrollAreaRecipe,
  tableSortButtonRecipe,
} from './Table.css';

export type TableRootProps = ComponentPropsWithoutRef<'table'> & {
  /**
   * Surface treatment. Plain (the default) has no visible frame: only the rules under
   * the rows and the header band. Outline adds a hairline frame with rounded corners.
   * Subtle fills the table with the subtle surface colour and no visible frame. Every
   * variant keeps the border box, so switching variant never moves the layout, and every
   * variant keeps a visible frame under forced colours.
   * @default 'plain'
   */
  variant?: 'plain' | 'outline' | 'subtle';
  /**
   * Size step: the cell padding and the font size together.
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg';
  /**
   * Corner radius of the frame and of the corner cells.
   * @default 'md'
   */
  radius?: 'none' | 'sm' | 'md' | 'lg';
  /**
   * Tint every second body row. Status rows (Table.Loading, Table.Empty, Table.Error) are
   * never counted, so they may sit anywhere in the body without shifting the stripes.
   * @default false
   */
  striped?: boolean;
  /**
   * Keep the header cells in view while the page, or a Table.ScrollArea with a maximum
   * block size, scrolls. Marks the table with the data-sticky-header attribute. The
   * offset is the --panux-table-sticky-top variable (0 by default).
   * @default false
   */
  stickyHeader?: boolean;
  /**
   * The state of the data, which you own: ready (the default), loading, empty or error.
   * The table always carries it as data-status, and marks itself aria-busy while
   * loading. A status part (Table.Loading, Table.Empty, Table.Error) is shown only
   * while this value matches it; the other status parts stay hidden. An unknown value
   * is treated as ready and logs one development warning.
   * @default 'ready'
   */
  status?: 'ready' | 'loading' | 'empty' | 'error';
  /** Render onto the single child instead of Table.Root's own table element. */
  asChild?: boolean;
};

export type TableCaptionProps = ComponentPropsWithoutRef<'caption'> & {
  /** Render onto the single child instead of Table.Caption's own caption element. */
  asChild?: boolean;
};

export type TableHeaderProps = ComponentPropsWithoutRef<'thead'> & {
  /** Render onto the single child instead of Table.Header's own thead element. */
  asChild?: boolean;
};

export type TableBodyProps = ComponentPropsWithoutRef<'tbody'> & {
  /** Render onto the single child instead of Table.Body's own tbody element. */
  asChild?: boolean;
};

export type TableFooterProps = ComponentPropsWithoutRef<'tfoot'> & {
  /** Render onto the single child instead of Table.Footer's own tfoot element. */
  asChild?: boolean;
};

export type TableRowProps = ComponentPropsWithoutRef<'tr'> & {
  /** Render onto the single child instead of Table.Row's own tr element. */
  asChild?: boolean;
};

export type TableHeaderCellProps = Omit<ComponentPropsWithoutRef<'th'>, 'align'> & {
  /**
   * Horizontal alignment of the cell content. Use end for numbers.
   * @default 'start'
   */
  align?: 'start' | 'center' | 'end';
  /**
   * The sort state of the column. Ascending and descending set aria-sort and
   * data-sort. None marks the column sortable but unsorted: it sets data-sort only
   * (aria-sort none is not announced reliably), and the sort button then shows both
   * arrows. Leave it unset for a column that cannot be sorted.
   */
  sort?: 'ascending' | 'descending' | 'none';
  /** Render onto the single child instead of Table.HeaderCell's own th element. */
  asChild?: boolean;
};

export type TableCellProps = Omit<ComponentPropsWithoutRef<'td'>, 'align'> & {
  /**
   * Horizontal alignment of the cell content. Use end for numbers.
   * @default 'start'
   */
  align?: 'start' | 'center' | 'end';
  /** Render onto the single child instead of Table.Cell's own td element. */
  asChild?: boolean;
};

export type TableScrollAreaProps = ComponentPropsWithoutRef<'div'> & {
  /** Render onto the single child instead of Table.ScrollArea's own div element. */
  asChild?: boolean;
};

export type TableSortButtonProps = ComponentPropsWithoutRef<'button'> & {
  /**
   * Render onto the single child instead of Table.SortButton's own button element, for
   * example a link whose href holds the sort order.
   */
  asChild?: boolean;
};

export type TableStatusRowProps = ComponentPropsWithoutRef<'tr'> & {
  /** Render onto the single child instead of the status row's own tr element. */
  asChild?: boolean;
};

// The public unions in TableRootProps are hand-declared, not derived via RecipeVariants
// of the recipe (see Table.css.ts): every derived shape was verified to break
// react-docgen-typescript's prop extraction.
/**
 * A data table: a table element that owns every visual axis and the component-tier CSS
 * variables its parts read. Use it as Table.Root, with Table.Caption, Table.Header,
 * Table.Body and Table.Footer inside, Table.Row in each, and Table.HeaderCell or
 * Table.Cell in the rows.
 *
 * Table is presentational: it has no context and no state, so no part needs a client
 * directive of its own and a Server Component can import the subpath and render it,
 * including with asChild, because the built entry imports only the hook-free
 * @panux-ui/core/slot and warn subpaths. A part used outside a Root degrades to the
 * default look and does not throw. The component-tier CSS variables are
 * --panux-table-bg, -border-color, -radius, -cell-padding-block, -cell-padding-inline,
 * -font-size, -header-bg, -row-border-color, -stripe-bg, -sticky-top and
 * -scroll-max-block-size (see Table.css.ts and the CSS Variables table of the Table
 * page). Layout uses logical properties, so it flips in a right-to-left context.
 *
 * The status is your data, not component state: pass status and render the matching
 * status part. Row count and loading changes are not announced by the table; put an
 * Announce live region outside the table for that.
 *
 * @dataAttribute data-status Always present: ready, loading, empty or error, from the status prop.
 * @dataAttribute data-sticky-header Present, with an empty value, when stickyHeader is set.
 * @dataAttribute data-striped Present, with an empty value, when striped is set.
 */
export const TableRoot = forwardRef<HTMLTableElement, TableRootProps>(function TableRoot(
  { asChild, variant, size, radius, striped, stickyHeader, status, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'table';
  const { 'data-status': dataStatus, 'aria-busy': ariaBusy } = collectionStatusAttrs(status);
  return (
    <Comp
      ref={ref}
      data-status={dataStatus}
      aria-busy={ariaBusy}
      data-sticky-header={stickyHeader ? '' : undefined}
      data-striped={striped ? '' : undefined}
      className={cx(tableRootRecipe({ variant, size, radius }), className)}
      {...props}
    />
  );
});

/**
 * The caption of the table: a caption element above the table. It names the table for
 * assistive technology, so give every table one or name it with aria-label. Use it as
 * Table.Caption.
 */
export const TableCaption = forwardRef<HTMLTableCaptionElement, TableCaptionProps>(
  function TableCaption({ asChild, className, ...props }, ref) {
    const Comp = asChild ? Slot : 'caption';
    return <Comp ref={ref} className={cx(tableCaptionRecipe(), className)} {...props} />;
  },
);

/** The header rows: a thead element. Its cells carry the header band and, with stickyHeader, stick. */
export const TableHeader = forwardRef<HTMLTableSectionElement, TableHeaderProps>(
  function TableHeader({ asChild, className, ...props }, ref) {
    const Comp = asChild ? Slot : 'thead';
    return <Comp ref={ref} className={cx(tableHeaderRecipe(), className)} {...props} />;
  },
);

/** The data rows: a tbody element. Use it as Table.Body. */
export const TableBody = forwardRef<HTMLTableSectionElement, TableBodyProps>(function TableBody(
  { asChild, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'tbody';
  return <Comp ref={ref} className={cx(tableBodyRecipe(), className)} {...props} />;
});

/** The footer rows, for totals: a tfoot element with a heavier weight. Use it as Table.Footer. */
export const TableFooter = forwardRef<HTMLTableSectionElement, TableFooterProps>(
  function TableFooter({ asChild, className, ...props }, ref) {
    const Comp = asChild ? Slot : 'tfoot';
    return <Comp ref={ref} className={cx(tableFooterRecipe(), className)} {...props} />;
  },
);

/** A row: a tr element. Use it as Table.Row. */
export const TableRow = forwardRef<HTMLTableRowElement, TableRowProps>(function TableRow(
  { asChild, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'tr';
  return <Comp ref={ref} className={cx(tableRowRecipe(), className)} {...props} />;
});

/**
 * A header cell: a th element. Pass scope (col, row, colgroup or rowgroup) to say what it
 * heads: it is passed through with no default. Pass sort to make the column sortable:
 * ascending and descending also set aria-sort, and Table.SortButton inside it shows the
 * matching arrow. Use it as Table.HeaderCell.
 *
 * @dataAttribute data-sort The sort state (ascending, descending or none), present only when the sort prop is set.
 */
export const TableHeaderCell = forwardRef<HTMLTableCellElement, TableHeaderCellProps>(
  function TableHeaderCell({ asChild, align, sort, className, ...props }, ref) {
    const Comp = asChild ? Slot : 'th';
    return (
      <Comp
        ref={ref}
        aria-sort={sort === 'ascending' || sort === 'descending' ? sort : undefined}
        data-sort={sort}
        className={cx(tableHeaderCellRecipe({ align }), className)}
        {...props}
      />
    );
  },
);

/** A data cell: a td element. Use it as Table.Cell. */
export const TableCell = forwardRef<HTMLTableCellElement, TableCellProps>(function TableCell(
  { asChild, align, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'td';
  return <Comp ref={ref} className={cx(tableCellRecipe({ align }), className)} {...props} />;
});

/**
 * A scrolling container for a wide table: a div element with role region that scrolls in
 * both directions and is reachable by keyboard (tabIndex 0), so a keyboard user can scroll
 * it with the arrow keys. A region needs a name: pass aria-label or aria-labelledby, or a
 * development warning is logged (the check is skipped with asChild, where naming the child
 * is your job). Set --panux-table-scroll-max-block-size to cap its height,
 * which a sticky header inside it needs. Use it as Table.ScrollArea around Table.Root.
 *
 * @keyboard Tab => Moves focus to the scroll area, then to the controls inside it.
 * @keyboard ArrowUp => Scrolls the focused area up (native browser behavior).
 * @keyboard ArrowDown => Scrolls the focused area down (native browser behavior).
 * @keyboard ArrowLeft => Scrolls the focused area toward the start of the line (native browser behavior).
 * @keyboard ArrowRight => Scrolls the focused area toward the end of the line (native browser behavior).
 */
export const TableScrollArea = forwardRef<HTMLDivElement, TableScrollAreaProps>(
  function TableScrollArea({ asChild, className, ...props }, ref) {
    if (
      process.env.NODE_ENV !== 'production' &&
      !asChild &&
      !props['aria-label'] &&
      !props['aria-labelledby']
    ) {
      warnOnce(
        'Table:scroll-area-unnamed',
        'Table.ScrollArea is a region and needs a name: pass `aria-label` or `aria-labelledby`, for example aria-label="Invoices".',
      );
    }
    const Comp = asChild ? Slot : 'div';
    return (
      <Comp
        ref={ref}
        role="region"
        tabIndex={0}
        className={cx(tableScrollAreaRecipe(), className)}
        {...props}
      />
    );
  },
);

/**
 * The button of a sortable column: a button element (type button) inside a
 * Table.HeaderCell that has the sort prop. It attaches no handler of its own: pass
 * onClick, and change the sort prop of the header cell from it. The arrow is drawn by CSS
 * from the header cell sort, so the button needs no state. Give it text children, or
 * an aria-label, or a development warning is logged. With asChild it can be a link
 * whose href holds the sort order; the check is then skipped, because the child's name is
 * your job. It reaches the pointer-target minimum.
 *
 * @keyboard Tab => Moves focus to the next sort button.
 * @keyboard Shift+Tab => Moves focus to the previous sort button.
 * @keyboard Enter => Activates the button.
 * @keyboard Space => Activates the button.
 */
export const TableSortButton = forwardRef<HTMLButtonElement, TableSortButtonProps>(
  function TableSortButton({ asChild, className, ...props }, ref) {
    if (
      process.env.NODE_ENV !== 'production' &&
      !asChild &&
      !props.children &&
      !props['aria-label'] &&
      !props['aria-labelledby']
    ) {
      warnOnce(
        'Table:sort-button-unnamed',
        'Table.SortButton needs an accessible name: give it text children or `aria-label`.',
      );
    }
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : 'button'}
        data-panux-table-sort=""
        className={cx(tableSortButtonRecipe(), className)}
        {...props}
      />
    );
  },
);

/**
 * The row shown while the Root status is loading: a tr element, hidden otherwise. Fill it
 * with one Table.Cell that spans the columns (colSpan). It is shown ONLY when the Root
 * status prop is loading: rendering it without status="loading" leaves it hidden, because
 * the table always carries data-status (ready by default). Use it as Table.Loading.
 */
export const TableLoading = forwardRef<HTMLTableRowElement, TableStatusRowProps>(
  function TableLoading({ asChild, className, ...props }, ref) {
    const Comp = asChild ? Slot : 'tr';
    return (
      <Comp
        ref={ref}
        data-panux-table-status="loading"
        className={cx(tableRowRecipe(), className)}
        {...props}
      />
    );
  },
);

/**
 * The row shown while the Root status is empty: a tr element, hidden otherwise. Fill it
 * with one Table.Cell that spans the columns (colSpan). It is shown ONLY when the Root
 * status prop is empty: rendering it without status="empty" leaves it hidden. Use it as
 * Table.Empty.
 */
export const TableEmpty = forwardRef<HTMLTableRowElement, TableStatusRowProps>(function TableEmpty(
  { asChild, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'tr';
  return (
    <Comp
      ref={ref}
      data-panux-table-status="empty"
      className={cx(tableRowRecipe(), className)}
      {...props}
    />
  );
});

/**
 * The row shown while the Root status is error: a tr element, hidden otherwise. Fill it
 * with one Table.Cell that spans the columns (colSpan). It is shown ONLY when the Root
 * status prop is error: rendering it without status="error" leaves it hidden. Use it as
 * Table.Error.
 */
export const TableError = forwardRef<HTMLTableRowElement, TableStatusRowProps>(function TableError(
  { asChild, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'tr';
  return (
    <Comp
      ref={ref}
      data-panux-table-status="error"
      className={cx(tableRowRecipe(), className)}
      {...props}
    />
  );
});

// The compound namespace, so the parts read as Table.Root, Table.Caption, Table.Header and so
// on. A plain object, not a component. Deliberately a line comment, not a JSDoc block:
// react-docgen-typescript turns a documented export into a props-table entry.
export const Table = {
  Root: TableRoot,
  Caption: TableCaption,
  Header: TableHeader,
  Body: TableBody,
  Footer: TableFooter,
  Row: TableRow,
  HeaderCell: TableHeaderCell,
  Cell: TableCell,
  ScrollArea: TableScrollArea,
  SortButton: TableSortButton,
  Loading: TableLoading,
  Empty: TableEmpty,
  Error: TableError,
};
