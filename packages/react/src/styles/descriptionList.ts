import type { StyleRule } from '@vanilla-extract/css';

/**
 * Shared description-list fragments for `Prose`'s `dl`, `dt` and `dd` rules and the
 * `DataList` component (D1): plain style-rule FACTORIES that return a `StyleRule`
 * from the values passed in (see `./toggle.ts`). Each factory is one rule of today's
 * Prose, with its property order unchanged, so `dist/prose.css` stays byte-identical.
 */

/** The `dl` rule: the margin reset. */
export function descriptionList(v: { margin: StyleRule['margin'] }): StyleRule {
  return { margin: v.margin };
}

/** The `dt` rule: the term weight. */
export function descriptionTerm(v: { fontWeight: StyleRule['fontWeight'] }): StyleRule {
  return { fontWeight: v.fontWeight };
}

/** The `dd` rule: the margin reset and the indent. */
export function descriptionDetails(v: {
  margin: StyleRule['margin'];
  paddingInlineStart: string;
}): StyleRule {
  return { margin: v.margin, paddingInlineStart: v.paddingInlineStart };
}
