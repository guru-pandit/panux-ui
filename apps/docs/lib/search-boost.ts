/**
 * Exact-title boost for the docs search (closes ISSUE-F1B-5: a query for `form`
 * or `Form.Submit` ranked the Form page second because a longer page repeating
 * the word outscored it on text frequency).
 *
 * `boostExactTitle` is a pure post-step over the result list the Orama static
 * client returns (`app/components/PanuxSearchDialog.tsx` wraps `client.search`
 * with it). That list is flat and grouped by page: a `page` item (its content is
 * the page title, highlighted with `<mark>`) followed by that page's heading and
 * text items. A group moves to the front when its page title equals the query or
 * when an alias maps the query to its URL; every other group keeps its place, and
 * the moved groups keep the order they had. Nothing is added, removed or edited:
 * a page the search did not return stays absent (the boost never invents a hit),
 * and the item objects are returned as they came.
 *
 * Matching is on a normalised key. `normalizeKey` strips the highlighter's
 * `<mark>` tags (and nothing else: any other markup stays text, so a title that
 * contains a tag never matches by accident), lowercases, trims and collapses runs
 * of dots, spaces, underscores and hyphens to one space. The compact key removes
 * the spaces, so `Form.Submit`, `form submit`, `form-submit` and `FormSubmit` all
 * land on `formsubmit`. Both the query and every title are compared by either
 * key. `.generated/search-aliases.json` (scripts/generate-reference-data.mjs)
 * supplies the aliases: compact export-name keys of every component part mapped
 * to the component page URL.
 *
 * The client's own list is capped (Fumadocs' default is 60 items), and a page
 * whose title is the query can sit past that cut (`styling` matches a Styling
 * heading on every component page, so the Styling page itself falls off). The
 * dialog therefore asks the client for `CANDIDATE_LIMIT` items, runs the boost,
 * and trims to `RESULT_LIMIT` with `rankSearchResults`; the longer list is the
 * same list with more at its end (checked in app/search-index.test.ts), so a query
 * with no exact match returns exactly what it returned before.
 */

/** The longest list the dialog shows: Fumadocs' own default `limit` for the Orama client. */
export const RESULT_LIMIT = 60;
/**
 * How many items the client is asked for, so an exact title past the default cut can still be moved up.
 * 400 since the Alert page: the Data attributes page (a summary page, so only its headings are indexed) sat
 * about ten items past the old 300 cut for the query `data attributes`, and `search-relevance-queries.json`
 * (`data attributes`, top 1) failed until the cut was raised.
 *
 * This is a treadmill: every new component page adds another Data Attributes heading, so the cut keeps
 * moving. Follow-up B3 (before the Disclosure plan): separate exact-title matching from the candidate cut,
 * so an exact title is found without raising this number again.
 */
export const CANDIDATE_LIMIT = 400;

/** The slice of a Fumadocs search result the boost reads. */
export interface BoostableResult {
  url: string;
  type: string;
  content: unknown;
}

/** Compact alias key to page URL, as written to `.generated/search-aliases.json`. */
export type SearchAliases = Readonly<Record<string, string>>;

const MARK_TAG = /<\/?mark>/g;
const SEPARATORS = /[.\s_-]+/g;

/** The comparison key described in the file header: marks stripped, lowercased, separators collapsed to one space. */
export function normalizeKey(text: string): string {
  return text.replace(MARK_TAG, '').toLowerCase().replace(SEPARATORS, ' ').trim();
}

/** `normalizeKey` with the spaces removed, so `form submit` and `FormSubmit` are equal. */
export function compactKey(text: string): string {
  return normalizeKey(text).replace(/ /g, '');
}

/** A result's page URL without its `#heading` part. */
function pageUrlOf(url: string): string {
  const hash = url.indexOf('#');
  return hash === -1 ? url : url.slice(0, hash);
}

/**
 * Moves the page groups that match the query exactly to the front of `results`.
 * An empty query (or one that normalises to nothing) returns the list unchanged.
 */
export function boostExactTitle<T extends BoostableResult>(
  results: readonly T[],
  query: string,
  aliases: SearchAliases = {},
): T[] {
  const queryKey = normalizeKey(query);
  const queryCompact = compactKey(query);
  if (queryCompact === '') return [...results];

  const aliasTargets = new Set<string>();
  for (const [alias, url] of Object.entries(aliases)) {
    if (compactKey(alias) === queryCompact) aliasTargets.add(url);
  }

  // Split into groups: each `page` item opens one; items before the first page item (none in practice) stay in front, in place.
  const head: T[] = [];
  const groups: T[][] = [];
  for (const item of results) {
    if (item.type === 'page') groups.push([item]);
    else if (groups.length === 0) head.push(item);
    else groups[groups.length - 1]!.push(item);
  }

  const matches = (group: T[]): boolean => {
    const page = group[0]!;
    if (aliasTargets.has(pageUrlOf(page.url))) return true;
    if (typeof page.content !== 'string') return false;
    return normalizeKey(page.content) === queryKey || compactKey(page.content) === queryCompact;
  };

  const first: T[][] = [];
  const rest: T[][] = [];
  for (const group of groups) (matches(group) ? first : rest).push(group);
  return [...head, ...first.flat(), ...rest.flat()];
}

/** The dialog's one call: `boostExactTitle` over the candidate list, then the first `RESULT_LIMIT` items. */
export function rankSearchResults<T extends BoostableResult>(
  candidates: readonly T[],
  query: string,
  aliases: SearchAliases = {},
): T[] {
  return boostExactTitle(candidates, query, aliases).slice(0, RESULT_LIMIT);
}
