import { Slot } from '@panux-ui/core/slot';
import { forwardRef, type ComponentPropsWithoutRef, type Ref } from 'react';
import { listIndicatorRecipe, listItemRecipe, listRootRecipe } from './List.css';
import { cx } from '../styles/cx';

export type ListRootProps = ComponentPropsWithoutRef<'ul'> & {
  /**
   * Render an ordered list: an ol element with decimal markers instead of a ul
   * with bullets. The numbering attributes start and reversed are passed to the
   * ol element and are ignored on an unordered list. A type attribute is passed
   * through too, but the decimal marker style set here wins over it; set
   * list-style-type yourself for another numbering style.
   * @default false
   */
  ordered?: boolean;
  /**
   * The first number of an ordered list. Passed to the ol element; ignored on an
   * unordered list.
   */
  start?: number;
  /**
   * Count an ordered list downwards. Passed to the ol element; ignored on an
   * unordered list.
   */
  reversed?: boolean;
  /**
   * Visual treatment. Plain (the default) separates items by space alone. Divided
   * draws a hairline between neighbouring items and moves the item gap inside the
   * items, so a divider sits halfway between two rows. The dividers are borders and
   * stay visible under forced colours.
   * @default 'plain'
   */
  variant?: 'plain' | 'divided';
  /**
   * Size step: the font size and the space between items together. Nested lists do
   * not inherit it; set the size on each Root.
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg';
  /**
   * The list markers. Default shows bullets, or numbers when ordered. None removes
   * the markers and the indent, and adds role="list" so Safari with VoiceOver keeps
   * announcing the list (Safari drops list semantics when the markers are removed).
   * Use None together with Indicator parts. An explicit role prop wins.
   * @default 'default'
   */
  marker?: 'default' | 'none';
  /** Render onto the single child instead of List.Root's own ul or ol element. */
  asChild?: boolean;
};

export type ListItemProps = ComponentPropsWithoutRef<'li'> & {
  /** Render onto the single child instead of List.Item's own li element. */
  asChild?: boolean;
};

export type ListIndicatorProps = ComponentPropsWithoutRef<'span'> & {
  /** Render onto the single child instead of List.Indicator's own span element. */
  asChild?: boolean;
};

/**
 * The list container and owner of every visual axis. It renders a ul element, or an
 * ol element when ordered, and assigns the component-tier CSS variables that
 * List.Item and List.Indicator read. Use it as List.Root.
 *
 * List is presentational: it has no context and no state, so no part needs a client
 * directive of its own and none reaches the built output, so a Server Component can
 * import the subpath directly and render it, including with asChild, because the
 * built entry imports only the hook-free @panux-ui/core/slot subpath. (Refs are not
 * available in a Server Component, which is a React rule.) The consequence of having
 * no context is that misuse is silent: an Item rendered outside a Root still renders
 * with the default look, and a li outside a list is invalid HTML. Nested lists are
 * supported: put a List.Root inside a List.Item.
 *
 * There is no colorScheme or radius prop and no data attribute. The component-tier
 * CSS variables are --panux-list-gap, -indent, -marker-color, -divider-color,
 * -indicator-gap, -font-size and -line-height (see List.css.ts). The indent is
 * logical, so a list flips in a right-to-left context.
 */
// The public unions in ListRootProps are hand-declared, not derived via RecipeVariants
// of the recipe (see List.css.ts): every derived shape was verified to break
// react-docgen-typescript's prop extraction.
export const ListRoot = forwardRef<HTMLElement, ListRootProps>(function ListRoot(
  { asChild, ordered, start, reversed, variant, size, marker, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : ordered ? 'ol' : 'ul';
  const recipeClassName = listRootRecipe({ ordered, variant, size, marker });
  // The numbering attributes belong to ol only: on a ul they would be invalid markup.
  const numbering = ordered ? { start, reversed } : undefined;
  return (
    <Comp
      // One ref type for both elements: ul and ol share HTMLElement's whole contract here.
      ref={ref as Ref<HTMLOListElement>}
      role={marker === 'none' ? 'list' : undefined}
      className={cx(recipeClassName, className)}
      {...numbering}
      {...props}
    />
  );
});

/**
 * One item of the list: a li element. Use it as List.Item, as a child of List.Root.
 * Put the item content inside it, or an Indicator followed by the content: an item
 * that holds an Indicator as a direct child becomes a two-column row and its native
 * marker is hidden. A nested List.Root goes inside an Item.
 *
 * It takes no axis props: every visual choice is made on Root. Rendered outside a
 * Root it falls back to the default look rather than throwing.
 */
export const ListItem = forwardRef<HTMLLIElement, ListItemProps>(function ListItem(
  { asChild, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'li';
  const recipeClassName = listItemRecipe();
  return <Comp ref={ref} className={cx(recipeClassName, className)} {...props} />;
});

/**
 * A decorative leading glyph for an item, such as a check or a step number: a span
 * element, hidden from assistive technology (aria-hidden is true by default and can
 * be overridden). Use it as List.Indicator, as the first direct child of List.Item,
 * with marker none on the Root. If the glyph carries meaning, override aria-hidden
 * and give it a text alternative, or state the meaning in the item text.
 *
 * It takes no axis props and has no icon of its own: pass the glyph as children. An
 * Indicator outside an Item has nothing to align with and renders as an inline flex
 * span.
 */
export const ListIndicator = forwardRef<HTMLSpanElement, ListIndicatorProps>(function ListIndicator(
  { asChild, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'span';
  const recipeClassName = listIndicatorRecipe();
  return (
    <Comp ref={ref} aria-hidden="true" className={cx(recipeClassName, className)} {...props} />
  );
});

// The compound namespace, so the parts read as List.Root, List.Item and
// List.Indicator. A plain object, not a component: there is no bare List element to
// render. Deliberately a line comment, not a JSDoc block: react-docgen-typescript turns
// a documented export into a props-table entry, and this object must not get one (its
// parts are keyed by their own named exports above; see
// apps/docs/scripts/generate-props-tables.mjs).
export const List = {
  Root: ListRoot,
  Item: ListItem,
  Indicator: ListIndicator,
};
