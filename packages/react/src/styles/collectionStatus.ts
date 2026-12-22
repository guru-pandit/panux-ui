import { warnOnce } from '@panux-ui/core/warn';
import type { StyleRule } from '@vanilla-extract/css';

/**
 * Shared status vocabulary for a data collection that is consumer data, not component
 * state (D3 Table; later a List or Tree could reuse it): the consumer passes `status`,
 * the Root emits `data-status` always and `aria-busy` while loading, and the status rows
 * are shown by CSS only. Pure and hook-free, so it runs in a server component. Internal:
 * not exported from the barrel.
 */
export const COLLECTION_STATUSES = ['ready', 'loading', 'empty', 'error'] as const;

export type CollectionStatus = (typeof COLLECTION_STATUSES)[number];

/** The attributes a Root spreads for a status. */
export interface CollectionStatusAttrs {
  'data-status': CollectionStatus;
  'aria-busy': 'true' | undefined;
}

/**
 * The Root attributes for `status`. An unknown value (a JS caller or a loose type)
 * falls back to `ready` and logs one development warning. The warning key and message
 * name Table (`Table:unknown-status`) on purpose: Table is the only consumer today, so a
 * second consumer must add a parameter for the component name before reusing this.
 */
export function collectionStatusAttrs(status: string | undefined = 'ready'): CollectionStatusAttrs {
  let known: CollectionStatus = 'ready';
  if ((COLLECTION_STATUSES as readonly string[]).includes(status)) {
    known = status as CollectionStatus;
  } else if (process.env.NODE_ENV !== 'production') {
    warnOnce(
      'Table:unknown-status',
      `Table: unknown status "${status}"; expected ready, loading, empty or error. Falling back to "ready".`,
    );
  }
  return { 'data-status': known, 'aria-busy': known === 'loading' ? 'true' : undefined };
}

/**
 * The visibility of the status rows, as `[selector, rule]` pairs for `globalStyle` (a
 * style rule cannot target a descendant). `rootClass` is the BARE class name of the Root
 * (the string a `style()` call returns, with no leading dot, which `globalStyle` resolves)
 * and `partAttr` the attribute a status row carries, whose value is the status it belongs to
 * (`loading`, `empty`, `error`). Every status row is hidden by default; a row is shown
 * only while the Root `data-status` equals its own value. Both selectors use child
 * combinators (Root > section > row), so a nested table's rows are never reached, and
 * the show rule is the more specific, so it wins in any sheet order.
 */
export function collectionStatusRules(
  rootClass: string,
  partAttr: string,
): Array<[selector: string, rule: StyleRule]> {
  const rules: Array<[string, StyleRule]> = [
    [`${rootClass} > * > [${partAttr}]`, { display: 'none' }],
  ];
  for (const status of COLLECTION_STATUSES) {
    if (status === 'ready') continue;
    rules.push([
      `${rootClass}[data-status='${status}'] > * > [${partAttr}='${status}']`,
      { display: 'table-row' },
    ]);
  }
  return rules;
}
