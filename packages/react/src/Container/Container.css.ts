import { staticVars } from '@panux-ui/tokens';
import { recipe, type RecipeVariants } from '@vanilla-extract/recipes';

// Max-widths read `staticVars.size.container.*` (`--panux-size-container-*`,
// equal to the breakpoints listed in the Theming guide's Breakpoints section).
// Like the `space` padding below, these variables are declared on
// `.panux-ui-theme`: outside a theme root the variable is undefined and
// `max-width` computes to `none` (no literal fallback).
// `full` stays `none` here: it is the absence of a limit, not a size token.
export const containerRecipe = recipe({
  base: {
    marginLeft: 'auto',
    marginRight: 'auto',
    paddingLeft: staticVars.space['4'],
    paddingRight: staticVars.space['4'],
    width: '100%',
    boxSizing: 'border-box',
  },
  variants: {
    size: {
      sm: { maxWidth: staticVars.size.container.sm },
      md: { maxWidth: staticVars.size.container.md },
      lg: { maxWidth: staticVars.size.container.lg },
      xl: { maxWidth: staticVars.size.container.xl },
      full: { maxWidth: 'none' },
    },
  },
  defaultVariants: {
    size: 'lg',
  },
});

export type ContainerVariants = RecipeVariants<typeof containerRecipe>;
