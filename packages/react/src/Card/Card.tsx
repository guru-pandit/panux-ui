import { Slot } from '@panux-ui/core/slot';
import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import {
  cardBodyRecipe,
  cardDescriptionRecipe,
  cardFooterRecipe,
  cardHeaderRecipe,
  cardRootRecipe,
  cardTitleRecipe,
} from './Card.css';
import { cx } from '../styles/cx';

export type CardRootProps = ComponentPropsWithoutRef<'div'> & {
  /**
   * Surface treatment. Outline (the default) is the canvas colour with a hairline
   * border. Subtle is a filled surface with an invisible border. Elevated is the
   * canvas colour with a shadow, and gains a hairline in the dark and contrast
   * themes, where a shadow alone does not separate a surface. Every variant keeps
   * the border box, so switching variant never moves the layout, and every variant
   * keeps a visible edge under forced colours.
   * @default 'outline'
   */
  variant?: 'outline' | 'subtle' | 'elevated';
  /**
   * Size step: the inset of every part, the space between the parts and the Title
   * size together.
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg';
  /**
   * Corner radius of the Card and of the Footer band inside it.
   * @default 'lg'
   */
  radius?: 'none' | 'sm' | 'md' | 'lg' | 'full';
  /**
   * Make the whole Card one hit area. Put a link or a button inside Card.Title: it
   * is stretched over the Card, so a click anywhere on the Card follows it, and the
   * focus ring is drawn on the Card. Other links, buttons and inputs inside the Card
   * stay independently clickable above the stretched area. The Card then reaches the
   * minimum target size and marks itself with the data-interactive attribute.
   */
  interactive?: boolean;
  /** Render onto the single child instead of Card.Root's own div element. */
  asChild?: boolean;
};

export type CardHeaderProps = ComponentPropsWithoutRef<'div'> & {
  /** Render onto the single child instead of Card.Header's own div element. */
  asChild?: boolean;
};

export type CardTitleProps = ComponentPropsWithoutRef<'h3'> & {
  /**
   * Render onto the single child instead of Card.Title's own h3 element. Use it only
   * to choose another heading level or element: the link or button of an interactive
   * Card goes INSIDE the Title, so the heading keeps its role.
   */
  asChild?: boolean;
};

export type CardDescriptionProps = ComponentPropsWithoutRef<'p'> & {
  /** Render onto the single child instead of Card.Description's own p element. */
  asChild?: boolean;
};

export type CardBodyProps = ComponentPropsWithoutRef<'div'> & {
  /** Render onto the single child instead of Card.Body's own div element. */
  asChild?: boolean;
};

export type CardFooterProps = ComponentPropsWithoutRef<'div'> & {
  /** Render onto the single child instead of Card.Footer's own div element. */
  asChild?: boolean;
};

// The public unions in CardRootProps are hand-declared, not derived via RecipeVariants
// of the recipe (see Card.css.ts): every derived shape was verified to break
// react-docgen-typescript's prop extraction.
/**
 * The Card container and owner of every visual axis. It renders a div element, marks an
 * interactive Card with the data-interactive attribute, and assigns the component-tier
 * CSS variables that the other parts read. Use it as Card.Root.
 *
 * Card is presentational: it has no context and no state, so no part needs a client
 * directive of its own and a Server Component can import the subpath and render it,
 * including with asChild, because the built entry imports only the hook-free
 * @panux-ui/core/slot subpath. (Refs are not available in a Server Component, which is
 * a React rule.) The consequence of having no context is that misuse is silent: a part
 * rendered outside a Root keeps the default look.
 *
 * There is no colorScheme prop. The component-tier CSS variables are --panux-card-bg,
 * -border-color, -shadow, -radius, -padding, -gap, -title-size and -footer-bg (see
 * Card.css.ts). Layout uses logical properties, so it flips in a right-to-left context.
 *
 * @dataAttribute data-interactive Present, with an empty value, when the interactive prop is set.
 */
export const CardRoot = forwardRef<HTMLDivElement, CardRootProps>(function CardRoot(
  { asChild, variant, size, radius, interactive, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'div';
  const recipeClassName = cardRootRecipe({ variant, size, radius });
  return (
    <Comp
      ref={ref}
      data-interactive={interactive ? '' : undefined}
      className={cx(recipeClassName, className)}
      {...props}
    />
  );
});

/**
 * The top of the Card: a div element that stacks the Title and the Description. Use it
 * as Card.Header, before the Body.
 */
export const CardHeader = forwardRef<HTMLDivElement, CardHeaderProps>(function CardHeader(
  { asChild, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'div';
  const recipeClassName = cardHeaderRecipe();
  return <Comp ref={ref} className={cx(recipeClassName, className)} {...props} />;
});

/**
 * The heading of the Card: an h3 element. Use it as Card.Title, inside Card.Header. For
 * an interactive Card put the link or button inside it, so the heading keeps its role
 * and the link text names the Card.
 */
export const CardTitle = forwardRef<HTMLHeadingElement, CardTitleProps>(function CardTitle(
  { asChild, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'h3';
  const recipeClassName = cardTitleRecipe();
  return <Comp ref={ref} className={cx(recipeClassName, className)} {...props} />;
});

/** The muted supporting text of the Card: a p element. Use it as Card.Description. */
export const CardDescription = forwardRef<HTMLParagraphElement, CardDescriptionProps>(
  function CardDescription({ asChild, className, ...props }, ref) {
    const Comp = asChild ? Slot : 'p';
    const recipeClassName = cardDescriptionRecipe();
    return <Comp ref={ref} className={cx(recipeClassName, className)} {...props} />;
  },
);

/** The main content of the Card: a div element. Use it as Card.Body. */
export const CardBody = forwardRef<HTMLDivElement, CardBodyProps>(function CardBody(
  { asChild, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'div';
  const recipeClassName = cardBodyRecipe();
  return <Comp ref={ref} className={cx(recipeClassName, className)} {...props} />;
});

/**
 * The band at the end of the Card: a div element on a subtle fill with a hairline above
 * it, for actions or metadata. Use it as the last child of Card.Root: it bleeds to the
 * Card edges and takes the Card radius on its lower corners.
 */
export const CardFooter = forwardRef<HTMLDivElement, CardFooterProps>(function CardFooter(
  { asChild, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'div';
  const recipeClassName = cardFooterRecipe();
  return <Comp ref={ref} className={cx(recipeClassName, className)} {...props} />;
});

// The compound namespace, so the parts read as Card.Root, Card.Header, Card.Title,
// Card.Description, Card.Body and Card.Footer. A plain object, not a component.
// Deliberately a line comment, not a JSDoc block: react-docgen-typescript turns a
// documented export into a props-table entry, and this object must not get one (its
// parts are keyed by their own named exports above).
export const Card = {
  Root: CardRoot,
  Header: CardHeader,
  Title: CardTitle,
  Description: CardDescription,
  Body: CardBody,
  Footer: CardFooter,
};
