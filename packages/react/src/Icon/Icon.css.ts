import { createGlobalThemeContract, fallbackVar } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';

/**
 * Component-tier CSS variable contract for `Icon`: one variable, `size`, the
 * edge length of the square the glyph is drawn in (`--panux-icon-size`). There is
 * no colour variable: an Icon is `currentColor` only, so it follows the text
 * colour of whatever holds it in every theme and in forced-colors mode.
 *
 * Same `createGlobalThemeContract` (NOT `createThemeContract`) reasoning as every
 * other component: `createThemeContract` routes through this package's
 * `identifiers` option, which appends a hash and would turn `--panux-icon-size`
 * into an undocumentable `--panux-icon-size-<hash>`.
 *
 * Cascade (plan D2, R1): the DEFAULT size rule lives in `:where()`, so it has
 * zero specificity and a container rule such as `:where(svg) { inline-size: ... }`
 * (Button, IconButton) sizes a default Icon, in any stylesheet order. An
 * EXPLICIT size (`sm`, `md`, `lg`) is raised to two classes (0,2,0) with `&&`, so
 * it beats a container rule in any order. The built-CSS guard in
 * `scripts/verify-css-data-display.test.ts` pins both specificities. Because the
 * seed sits in the zero-specificity rule, no rule outside the explicit steps ever
 * declares the variable at a specificity above zero.
 *
 * The mirror flip (`mirror` prop, or a wrapped child's `data-panux-icon-mirror`)
 * is scoped to `[dir=rtl]`, never `:dir()` (the docs CSS build rewrites `:dir()`).
 *
 * The public `size` union is hand-declared in `Icon.tsx`, not derived via
 * `RecipeVariants`, which breaks `react-docgen-typescript`'s prop extraction.
 */
const ICON_VAR_NAMES = {
  size: 'panux-icon-size',
} as const;

export const iconVars = createGlobalThemeContract(ICON_VAR_NAMES);

/** The seeded default: the size inherits the surrounding text (1em). */
export const iconSeeds = {
  size: '1em',
} as const;

/** Recipe defaults, declared once and exported so the component never repeats them as prop defaults. */
export const ICON_DEFAULTS = {
  size: 'inherit',
} as const;

export const iconRecipe = recipe(
  {
    base: {
      selectors: {
        // Zero specificity: a container's `:where(svg)` rule can size a default Icon.
        ':where(&)': {
          vars: { [iconVars.size]: iconSeeds.size },
          inlineSize: fallbackVar(iconVars.size, iconSeeds.size),
          blockSize: fallbackVar(iconVars.size, iconSeeds.size),
          // Not `display: block` from a reset: an inline Icon sits in running text without
          // breaking the line, and sits on the baseline with a small em drop (flex children are
          // blockified, so a Button/IconButton/Tag container is unaffected).
          display: 'inline-block',
          verticalAlign: '-0.125em',
          flexShrink: 0,
          color: 'inherit',
        },
        // Mirror only in RTL, only when asked (own prop or a wrapped child's marker).
        '[dir=rtl] &:is([data-mirror], [data-panux-icon-mirror])': {
          transform: 'scaleX(-1)',
        },
        // One level of nested direction: a dir="ltr" island inside an RTL page does not flip.
        // The nearest dir wins for one level of nesting; deeper alternating nesting is not handled.
        '[dir=rtl] [dir=ltr] &:is([data-mirror], [data-panux-icon-mirror])': {
          transform: 'none',
        },
      },
    },
    variants: {
      size: {
        // The default: no rule of its own, the zero-specificity base sizes it (1em).
        inherit: {},
        // Explicit steps are (0,2,0): they win over any container rule in any order.
        sm: {
          selectors: {
            '&&': {
              vars: { [iconVars.size]: '1rem' },
              inlineSize: fallbackVar(iconVars.size, iconSeeds.size),
              blockSize: fallbackVar(iconVars.size, iconSeeds.size),
            },
          },
        },
        md: {
          selectors: {
            '&&': {
              vars: { [iconVars.size]: '1.25rem' },
              inlineSize: fallbackVar(iconVars.size, iconSeeds.size),
              blockSize: fallbackVar(iconVars.size, iconSeeds.size),
            },
          },
        },
        lg: {
          selectors: {
            '&&': {
              vars: { [iconVars.size]: '1.5rem' },
              inlineSize: fallbackVar(iconVars.size, iconSeeds.size),
              blockSize: fallbackVar(iconVars.size, iconSeeds.size),
            },
          },
        },
      },
    },
    defaultVariants: ICON_DEFAULTS,
  },
  'icon',
);
