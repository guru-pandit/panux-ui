import { Slot } from '@panux-ui/core/slot';
import { warnOnce } from '@panux-ui/core/warn';
import { forwardRef, type ComponentPropsWithoutRef, type MouseEvent, type ReactNode } from 'react';
import { CloseGlyph } from '../styles/closeGlyph';
import { cx } from '../styles/cx';
import { tagGroupRecipe, tagLabelRecipe, tagRemoveRecipe, tagRootRecipe } from './Tag.css';

export type TagRootProps = ComponentPropsWithoutRef<'span'> & {
  /**
   * Visual weight. Subtle (the default) is a tinted fill with no visible border. Solid
   * is the strong scheme colour with contrasting text. Outline is a transparent fill
   * with a scheme border and scheme text. Every variant keeps the border box, so
   * switching variant never reflows text, and every variant keeps a visible edge under
   * forced colours.
   * @default 'subtle'
   */
  variant?: 'solid' | 'subtle' | 'outline';
  /**
   * Size step: the height, the inline padding, the font size and the remove glyph
   * together.
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg';
  /**
   * Semantic colour. Neutral (the default) is the gray scale and carries no meaning of
   * its own; accent, danger, success and warning are semantic.
   * @default 'neutral'
   */
  colorScheme?: 'accent' | 'neutral' | 'danger' | 'success' | 'warning';
  /**
   * Corner radius.
   * @default 'md'
   */
  radius?: 'none' | 'sm' | 'md' | 'lg' | 'full';
  /**
   * Render onto the single child instead of Tag.Root's own span element, for example
   * to make a link tag. A link tag must never also be removable.
   */
  asChild?: boolean;
};

export type TagLabelProps = ComponentPropsWithoutRef<'span'> & {
  /** Render onto the single child instead of Tag.Label's own span element. */
  asChild?: boolean;
};

export type TagRemoveButtonProps = Omit<ComponentPropsWithoutRef<'button'>, 'aria-label'> & {
  /**
   * The accessible name of the button, for example "Remove design". Required, with no
   * default: the library holds no message table, so the text comes from the caller. An
   * empty label logs a development warning.
   */
  label: string;
  /**
   * Called synchronously when the button is activated, after `onClick` and unless that
   * called `preventDefault`. Remove the Tag from your own state here. There is no
   * async lifecycle in this version.
   */
  onRemove?: (event: MouseEvent<HTMLButtonElement>) => void;
  /**
   * Render onto the single child instead of Tag.RemoveButton's own button element. The
   * built-in X is then not drawn: the child is the button.
   */
  asChild?: boolean;
};

export type TagGroupProps = ComponentPropsWithoutRef<'div'> & {
  /** Render onto the single child instead of Tag.Group's own div element, for example a ul. */
  asChild?: boolean;
};

// The public unions in TagRootProps are hand-declared, not derived via RecipeVariants
// of the recipe (see Tag.css.ts): every derived shape was verified to break
// react-docgen-typescript's prop extraction.
/**
 * A compact label for a category, a status or a removable filter: a span element
 * that owns every visual axis and the component-tier CSS variables its parts read.
 * Use it as Tag.Root, with Tag.Label inside and, when the Tag can be removed,
 * Tag.RemoveButton after it.
 *
 * Tag is presentational: it has no context and no state, so no part needs a client
 * directive of its own and a Server Component can import the subpath and render it,
 * including with asChild, because the built entry imports only the hook-free
 * @panux-ui/core/slot and warn subpaths. A part used outside a Root degrades to the
 * default look and does not throw. The component-tier CSS variables are
 * --panux-tag-bg, -fg, -border-color, -radius, -height, -padding-inline, -gap,
 * -font-size, -max-inline-size, -remove-size and -ring (the paint and size variables),
 * plus the four colour-scheme variables -scheme-solid, -scheme-on-solid, -scheme-bg and
 * -scheme-text that the colorScheme class assigns and the variant class maps (see
 * Tag.css.ts and the CSS Variables table of the Tag page). Layout uses logical
 * properties, so it flips in a right-to-left context.
 */
export const TagRoot = forwardRef<HTMLSpanElement, TagRootProps>(function TagRoot(
  { asChild, variant, size, colorScheme, radius, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'span';
  const recipeClassName = tagRootRecipe({ variant, size, colorScheme, radius });
  return <Comp ref={ref} className={cx(recipeClassName, className)} {...props} />;
});

/**
 * The text of the Tag: a span element that truncates with an ellipsis once it reaches
 * the --panux-tag-max-inline-size variable (100% by default). Use it as Tag.Label.
 */
export const TagLabel = forwardRef<HTMLSpanElement, TagLabelProps>(function TagLabel(
  { asChild, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'span';
  return <Comp ref={ref} className={cx(tagLabelRecipe(), className)} {...props} />;
});

/** Whether a child is something to draw: React drops null, undefined and booleans, and an empty string is no content. */
function hasContent(children: ReactNode): boolean {
  return !(children == null || typeof children === 'boolean' || children === '');
}

/**
 * Where focus goes after a Tag is removed from a group, as an ordered candidate list: the
 * enabled remove buttons after this one in DOM order, then the enabled ones before it
 * (nearest first), then the group itself. Only buttons whose nearest group is this group
 * count, so a nested group is never reached, and a disabled, data-disabled or
 * aria-disabled button is skipped. The list is computed BEFORE onRemove runs, so a
 * synchronous unmount inside onRemove (flushSync) cannot lose the group; empty outside a
 * group.
 */
function focusCandidates(button: HTMLElement): HTMLElement[] {
  const group = button.closest<HTMLElement>('[data-panux-tag-group]');
  if (!group) return [];
  const all = Array.from(group.querySelectorAll<HTMLElement>('[data-panux-tag-remove]')).filter(
    (el) => el.closest('[data-panux-tag-group]') === group,
  );
  const enabled = (el: HTMLElement) =>
    !el.hasAttribute('disabled') &&
    !el.hasAttribute('data-disabled') &&
    el.getAttribute('aria-disabled') !== 'true';
  const index = all.indexOf(button);
  const after = all.slice(index + 1).filter(enabled);
  const before = all.slice(0, Math.max(index, 0)).reverse().filter(enabled);
  return [...after, ...before, group];
}

/**
 * The remove button of a removable Tag: a button element (type button) that shows the
 * shared X glyph and takes its accessible name from the required label prop. It reaches
 * the pointer-target minimum, so a small Tag grows around it.
 *
 * Order on activation: onClick, then (unless it called preventDefault) onRemove, then
 * (unless either called preventDefault, and only inside a Tag.Group) focus moves
 * synchronously to the next remove button in DOM order, else the previous one, else
 * the group. Outside a Tag.Group focus is yours to manage. The click handler is
 * attached only when onRemove or onClick is passed, so a Server Component can render
 * the button as plain markup. It marks itself with data-panux-tag-remove and, when
 * disabled, data-disabled.
 *
 * @dataAttribute data-disabled Present, with an empty value, when the button is disabled.
 * @keyboard Tab => Moves focus to the next remove button; a disabled one and the Tag.Group are skipped.
 * @keyboard Shift+Tab => Moves focus to the previous remove button.
 * @keyboard Enter => Removes the tag: runs onClick, then onRemove, then moves focus inside a Tag.Group.
 * @keyboard Space => Removes the tag, like Enter.
 */
export const TagRemoveButton = forwardRef<HTMLButtonElement, TagRemoveButtonProps>(
  function TagRemoveButton(
    { asChild, label, onRemove, onClick, disabled, className, children, ...props },
    ref,
  ) {
    if (
      process.env.NODE_ENV !== 'production' &&
      (typeof label !== 'string' || label.trim() === '')
    ) {
      warnOnce(
        'Tag:remove-empty-label',
        'Tag.RemoveButton needs a non-empty `label`: it is the only accessible name of the remove button. Pass a short description such as label="Remove design".',
      );
    }
    const Comp = asChild ? Slot : 'button';
    const handleClick =
      onRemove || onClick
        ? (event: MouseEvent<HTMLButtonElement>) => {
            onClick?.(event);
            if (event.defaultPrevented) return;
            const candidates = focusCandidates(event.currentTarget);
            onRemove?.(event);
            if (event.defaultPrevented) return;
            // The first candidate still in the document: a synchronous unmount in onRemove
            // may have taken a neighbour with it. Unmounting the whole group in onRemove leaves no focus target.
            candidates.find((el) => el.isConnected)?.focus();
          }
        : undefined;
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : 'button'}
        aria-label={label}
        disabled={disabled}
        data-disabled={disabled ? '' : undefined}
        data-panux-tag-remove=""
        className={cx(tagRemoveRecipe(), className)}
        onClick={handleClick}
        {...props}
      >
        {asChild ? children : hasContent(children) ? children : <CloseGlyph />}
      </Comp>
    );
  },
);

/**
 * A group of Tags: a div element with role group that wraps its Tags with an equal gap
 * between and below them. Name it with aria-label or aria-labelledby. It is focusable
 * by script only (tabIndex -1), so focus can land on it after the last Tag is
 * removed, and it marks itself with data-panux-tag-group, which the remove button
 * uses to find its neighbours. For list semantics render it as a ul through asChild and
 * give each Tag an li.
 */
export const TagGroup = forwardRef<HTMLDivElement, TagGroupProps>(function TagGroup(
  { asChild, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'div';
  return (
    <Comp
      ref={ref}
      role={asChild ? undefined : 'group'}
      tabIndex={-1}
      data-panux-tag-group=""
      className={cx(tagGroupRecipe(), className)}
      {...props}
    />
  );
});

// The compound namespace, so the parts read as Tag.Root, Tag.Label, Tag.RemoveButton and
// Tag.Group. A plain object, not a component. Deliberately a line comment, not a JSDoc
// block: react-docgen-typescript turns a documented export into a props-table entry.
export const Tag = {
  Root: TagRoot,
  Label: TagLabel,
  RemoveButton: TagRemoveButton,
  Group: TagGroup,
};
