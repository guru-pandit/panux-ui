import { Slot } from '@panux-ui/core/slot';
import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import {
  DATA_LIST_DEFAULTS,
  dataListItemRecipe,
  dataListLabelRecipe,
  dataListRootRecipe,
  dataListValueRecipe,
} from './DataList.css';
import { cx } from '../styles/cx';

export type DataListRootProps = ComponentPropsWithoutRef<'dl'> & {
  /**
   * Where a label sits relative to its value. Vertical (the default) puts the label
   * above the value. Horizontal puts them side by side in two columns that line up
   * across every item, with the label column as wide as the widest label and never
   * narrower than the label-width variable.
   * @default 'vertical'
   */
  orientation?: 'vertical' | 'horizontal';
  /**
   * Visual treatment. Plain (the default) separates items by space alone. Divided
   * draws a hairline between neighbouring items and moves the item gap inside the
   * items, so a divider sits halfway between two rows. The dividers are borders and
   * stay visible under forced colours.
   * @default 'plain'
   */
  variant?: 'plain' | 'divided';
  /**
   * Size step: the font size and the space between items together.
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg';
  /**
   * Opt in to stacking a horizontal list. When set on a horizontal list, the Root becomes
   * a size container and every item drops to a single column (label above value) once
   * the Root is narrower than 30rem (sm) or 40rem (md). It measures the Root, not the
   * viewport.
   * Absent means no stacking and no container. It has no effect on a vertical list.
   */
  stackBelow?: 'sm' | 'md';
  /** Render onto the single child instead of DataList.Root's own dl element. */
  asChild?: boolean;
};

export type DataListItemProps = ComponentPropsWithoutRef<'div'> & {
  /** Render onto the single child instead of DataList.Item's own div element. */
  asChild?: boolean;
};

export type DataListLabelProps = ComponentPropsWithoutRef<'dt'> & {
  /** Render onto the single child instead of DataList.Label's own dt element. */
  asChild?: boolean;
};

export type DataListValueProps = ComponentPropsWithoutRef<'dd'> & {
  /** Render onto the single child instead of DataList.Value's own dd element. */
  asChild?: boolean;
};

// The public unions in DataListRootProps are hand-declared, not derived via
// RecipeVariants of the recipe (see DataList.css.ts): every derived shape was verified
// to break react-docgen-typescript's prop extraction.
/**
 * The description list container and owner of every visual axis. It renders a dl
 * element, marks its orientation with the data-orientation attribute and, when
 * stackBelow is set, with data-stack-below, and assigns the component-tier CSS
 * variables that the other parts read. Use it as DataList.Root.
 *
 * DataList is presentational: it has no context and no state, so no part needs a
 * client directive of its own and a Server Component can import the subpath and render
 * it, including with asChild, because the built entry imports only the hook-free
 * @panux-ui/core/slot subpath. (Refs are not available in a Server Component, which is
 * a React rule.) The consequence of having no context is that misuse is silent: a part
 * rendered outside a Root keeps the default look, and a dt or dd outside a dl is
 * invalid HTML. Put each label and its value in a DataList.Item: a div directly inside
 * a dl is valid HTML and keeps the pair together.
 *
 * There is no colorScheme or radius prop. The component-tier CSS variables are
 * --panux-data-list-gap, -column-gap, -rule, -label-width, -label-color, -font-size
 * and -line-height (see DataList.css.ts). Layout uses logical properties, so it flips
 * in a right-to-left context.
 *
 * @dataAttribute data-orientation vertical|horizontal The layout orientation; always present, vertical by default.
 * @dataAttribute data-stack-below sm|md Present only when stackBelow is set; the container width below which a horizontal list stacks.
 */
export const DataListRoot = forwardRef<HTMLDListElement, DataListRootProps>(function DataListRoot(
  { asChild, orientation, variant, size, stackBelow, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'dl';
  const recipeClassName = dataListRootRecipe({ orientation, variant, size });
  return (
    <Comp
      ref={ref}
      data-orientation={orientation ?? DATA_LIST_DEFAULTS.orientation}
      data-stack-below={stackBelow}
      className={cx(recipeClassName, className)}
      {...props}
    />
  );
});

/**
 * One label and value group: a div element, the grouping HTML allows directly inside a
 * dl. Use it as DataList.Item. It holds one DataList.Label followed by one or more
 * DataList.Value parts. It takes no axis props: every visual choice is made on Root.
 */
export const DataListItem = forwardRef<HTMLDivElement, DataListItemProps>(function DataListItem(
  { asChild, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'div';
  const recipeClassName = dataListItemRecipe();
  return <Comp ref={ref} className={cx(recipeClassName, className)} {...props} />;
});

/**
 * The term of an item: a dt element. Use it as DataList.Label, as the first child of
 * DataList.Item. It is muted and semibold. It takes no axis props.
 */
export const DataListLabel = forwardRef<HTMLElement, DataListLabelProps>(function DataListLabel(
  { asChild, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'dt';
  const recipeClassName = dataListLabelRecipe();
  return <Comp ref={ref} className={cx(recipeClassName, className)} {...props} />;
});

/**
 * The details of an item: a dd element. Use it as DataList.Value, after the
 * DataList.Label of its item. Its direct children get no block margins, so Prose
 * rhythm inside a page does not push them around; lay out rich content yourself. It
 * takes no axis props.
 */
export const DataListValue = forwardRef<HTMLElement, DataListValueProps>(function DataListValue(
  { asChild, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'dd';
  const recipeClassName = dataListValueRecipe();
  return <Comp ref={ref} className={cx(recipeClassName, className)} {...props} />;
});

// The compound namespace, so the parts read as DataList.Root, DataList.Item,
// DataList.Label and DataList.Value. A plain object, not a component. Deliberately a
// line comment, not a JSDoc block: react-docgen-typescript turns a documented export
// into a props-table entry, and this object must not get one (its parts are keyed by
// their own named exports above; see apps/docs/scripts/generate-props-tables.mjs).
export const DataList = {
  Root: DataListRoot,
  Item: DataListItem,
  Label: DataListLabel,
  Value: DataListValue,
};
