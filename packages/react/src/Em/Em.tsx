import { Slot } from '@panux-ui/core/slot';
import { forwardRef, type ComponentPropsWithoutRef, type ElementType } from 'react';
import { emRecipe } from './Em.css';

export type EmProps = ComponentPropsWithoutRef<'em'> & {
  /** Render onto the single child instead of Em's own element. Takes priority over `as`. */
  asChild?: boolean;
  /** Element/component to render as. @default 'em' */
  as?: ElementType;
};

/**
 * Semantic stress emphasis (`<em>`) with a single, deliberately narrow style
 * contract: `font-style: italic`, and nothing else. Unlike every other
 * Typography component (`Text`, `Heading`, ...), `Em` has NO `size`/
 * `weight`/`colorScheme`/`align`/`truncate`/`lineClamp` props — per the
 * approved Q5 resolution (`.claude/PROGRESS.md`, 2026-08-19), `Em` is always
 * a fragment inside someone else's type context (`<Text size="lg">` or
 * `<Heading>`), and `<Text size="lg"><Em size="sm">` has no correct answer —
 * so every typographic property except italics is left to inherit from
 * whatever ancestor renders it. Reach for `Text`/`Heading` when you need
 * independently-sized or independently-colored text. Reach for
 * `<Text as="strong" weight="bold">` (or a dedicated `Strong` component, out
 * of scope for this pass) for *importance* — `<strong>`'s semantics — rather
 * than `Em`'s *stress emphasis* — `<em>`'s semantics; the two are not
 * interchangeable even though both commonly render as bold/italic.
 *
 * `<em>` maps to the DOM lib's `HTMLElement` interface, not a dedicated
 * `HTMLEmElement` (there isn't one) — hence the ref type below.
 */
export const Em = forwardRef<HTMLElement, EmProps>(function Em(
  { asChild, as: As = 'em', className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : As;
  const recipeClassName = emRecipe();
  return (
    <Comp
      ref={ref}
      className={className ? `${recipeClassName} ${className}` : recipeClassName}
      {...props}
    />
  );
});
