import type { StyleRule } from '@vanilla-extract/css';

/**
 * Shared table fragments for `Prose`'s `table`, `th, td`, `th` and `caption` rules and
 * the `Table` component (D3): plain style-rule FACTORIES that return a `StyleRule`
 * from the values passed in (see `./toggle.ts`). Each factory is one rule of today's
 * Prose, with its property order unchanged, so `dist/prose.css` stays byte-identical.
 * `captionSide` is one of the two declared physical properties (no logical form is
 * widely supported yet), as in Prose.
 */

/** The `table` rule: collapsed borders and full width. */
export function tableRoot(v: {
  borderCollapse: StyleRule['borderCollapse'];
  inlineSize: string;
}): StyleRule {
  return {
    borderCollapse: v.borderCollapse,
    inlineSize: v.inlineSize,
  };
}

/** The `th, td` rule: padding, the bottom rule and alignment. */
export function tableCell(v: {
  paddingBlock: string;
  paddingInline: string;
  borderBlockEnd: string;
  textAlign: StyleRule['textAlign'];
  verticalAlign: string;
}): StyleRule {
  return {
    paddingBlock: v.paddingBlock,
    paddingInline: v.paddingInline,
    borderBlockEnd: v.borderBlockEnd,
    textAlign: v.textAlign,
    verticalAlign: v.verticalAlign,
  };
}

/** The `th` rule: the header weight. */
export function tableHeaderCell(v: { fontWeight: StyleRule['fontWeight'] }): StyleRule {
  return { fontWeight: v.fontWeight };
}

/** The `caption` rule: muted small text below the table. */
export function tableCaption(v: {
  color: string;
  fontSize: string;
  captionSide: StyleRule['captionSide'];
  textAlign: StyleRule['textAlign'];
  paddingBlockStart: string;
}): StyleRule {
  return {
    color: v.color,
    fontSize: v.fontSize,
    captionSide: v.captionSide,
    textAlign: v.textAlign,
    paddingBlockStart: v.paddingBlockStart,
  };
}
