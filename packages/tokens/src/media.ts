import { breakpoint } from './primitives/scale';

/**
 * Ready-made `min-width` media queries, one per breakpoint — the authoring
 * surface for recipes (`'@media': { [media.md]: { ... } }`). Breakpoints are
 * not CSS variables: `var()` is invalid inside a `@media` or `@container`
 * condition, so these strings are built from the TS primitive instead.
 */
export const media = {
  sm: `(min-width: ${breakpoint.sm})`,
  md: `(min-width: ${breakpoint.md})`,
  lg: `(min-width: ${breakpoint.lg})`,
  xl: `(min-width: ${breakpoint.xl})`,
} as const;
