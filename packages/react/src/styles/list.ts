import type { StyleRule } from '@vanilla-extract/css';

/**
 * Shared list fragments for `Prose`'s `ul`, `ol`, `li` and `li::marker` rules and the
 * `List` component (D1): plain style-rule FACTORIES that return a `StyleRule` from the
 * values passed in (see `./toggle.ts`). Each factory is one rule of today's Prose, with
 * its property order unchanged, so `dist/prose.css` stays byte-identical.
 */

/** The `ul, ol` container rule: the margin reset and the marker indent. */
export function listRoot(v: {
  margin: StyleRule['margin'];
  paddingInlineStart: string;
}): StyleRule {
  return { margin: v.margin, paddingInlineStart: v.paddingInlineStart };
}

/** The marker type of a list level (`disc`, `circle`, `square`, `decimal`). */
export function listMarkerType(listStyleType: string): StyleRule {
  return { listStyleType };
}

/** The `li` rule: the margin reset. */
export function listItem(v: { margin: StyleRule['margin'] }): StyleRule {
  return { margin: v.margin };
}

/** The `li::marker` rule: the marker colour. */
export function listMarker(v: { color: string }): StyleRule {
  return { color: v.color };
}
