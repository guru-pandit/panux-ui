/**
 * Pure, framework-free text-matching module behind `Highlight` — no React
 * import in this file (see `Highlight.tsx`'s header comment for why the
 * component itself must stay hook-free; this module has no hooks to begin
 * with, since it isn't a component at all). Colocated with `Highlight`
 * (`packages/react/src/Highlight/`), deliberately NOT promoted to
 * `@panux-ui/core` — there is only one consumer today; core promotion is
 * deferred to whichever future phase adds a second real consumer (per the
 * approved plan). Not barrel-exported from `packages/react`.
 *
 * SECURITY (first-class design axis for this module, not an afterthought —
 * see `.claude/context/security-baseline.md`): `Highlight` splits and
 * re-renders consumer-supplied `children` against a consumer-supplied
 * `query`, so an unescaped `query` used to build a `RegExp` is both a
 * correctness bug (regex metacharacters in a search term would silently
 * change what's matched) and a ReDoS vector (an attacker-controlled pattern
 * compiled and executed against attacker-controlled — or merely large —
 * input). The mitigation here is STRUCTURAL, not a mitigation-by-limit:
 *
 * 1. `query` is `string | string[]` only — `HighlightProps` rejects a raw
 *    `RegExp` at the type level (see `Highlight.tsx`). Accepting a consumer
 *    `RegExp` would make ReDoS structurally unmitigatable: an arbitrary
 *    consumer-authored pattern can't be escaped, capped, or timed out of
 *    danger, because JS regex execution isn't interruptible once started.
 * 2. The type constraint in (1) is re-checked at RUNTIME, not trusted alone
 *    — `highlightMatches` below filters terms with `typeof term === 'string'`
 *    before anything else touches them. Found necessary by
 *    `/review-implementation`'s Security Reviewer: a compile-time type has no
 *    enforcement at an untyped call site (plain JS, or `any`-typed data from
 *    `JSON.parse`/an API response), so a value that merely LOOKS like a
 *    string — has a `.length` and a callable `.replace` — could otherwise
 *    reach step 3 below and return an attacker-chosen string instead of an
 *    escaped one, reproducing real catastrophic backtracking (measured over
 *    two minutes at n=34 in the PoC that found this). Without this step,
 *    steps 1 and 3 only hold for well-typed TypeScript callers.
 * 3. Every term surviving step 2 is escaped (`escapeRegExp` below) before
 *    being compiled. The ONLY pattern this module ever builds is a literal
 *    alternation of escaped terms — zero quantifiers, zero nesting, zero
 *    backreferences. No catastrophic-backtracking construct can exist in
 *    output shaped that way, which is the actual security property, not a
 *    length cap or a timeout (neither is used here — see the header comment
 *    on `highlightMatches` below for why).
 * 4. Output is a plain data structure (`HighlightRun[]`); `Highlight.tsx`
 *    renders it through ordinary JSX (React's own text-node escaping),
 *    never `dangerouslySetInnerHTML`.
 */

export interface HighlightRun {
  /** The literal text of this run — always length > 0 (see below). */
  text: string;
  /** Whether this run is a matched term (rendered as a `Mark`) or plain surrounding text. */
  isMatch: boolean;
}

/**
 * Escapes every ECMAScript regex metacharacter so a consumer-supplied search
 * term is matched LITERALLY, never compiled as a pattern. Covers
 * `. * + ? ^ $ { } ( ) | [ ] \` (every character with special meaning
 * outside a character class) plus `-` (harmless outside a character class,
 * included for convention/completeness per the approved plan's D9.2).
 *
 * The replacement string `'\\$&'` is itself a common source of the exact bug
 * this module exists to prevent: `$&` is a REPLACEMENT-PATTERN special
 * sequence (means "the whole match"), not a literal string, so this call
 * relies on `String.prototype.replace`'s own well-defined behavior, not on
 * escaping `$` a second time here — `highlightMatches.test.ts`'s security
 * block asserts a query of literal `$&` matches literally, which is exactly
 * the regression test for getting this backwards.
 */
function escapeRegExp(term: string): string {
  return term.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');
}

/**
 * Splits `text` into an ordered, flat list of runs — matched (`isMatch:
 * true`) and non-matched (`isMatch: false`) — against `query`. Pure,
 * synchronous, side-effect-free; safe to call on every render (see
 * `Highlight.tsx`'s "no hooks at all" constraint — this function is cheap
 * enough — one regex compile plus one linear scan — that memoizing it would
 * cost a hook (and the RSC-safety it buys) for no measurable win).
 *
 * Overlap/adjacency semantics (D6, approved as-is — exact behavior, not
 * incidental):
 * 1. Terms are filtered (empty / whole-whitespace dropped, WITHOUT trimming
 *    a term like `" fox "` — trimming would silently change what the
 *    consumer asked for), deduped, then sorted LONGEST-FIRST. JS regex
 *    alternation (`|`) is first-alternative-wins at a given position, so an
 *    unsorted `['cat', 'catalog']` would only ever match the shorter `cat`
 *    inside `"catalog"` — sorting longest-first fixes that structurally.
 *    `Array.prototype.sort` has been spec-stable since ES2019, so terms of
 *    EQUAL length keep the consumer's original array order — a deliberate
 *    tie-break, not an accident of the sort implementation.
 * 2. A single left-to-right scan with the `g` flag yields non-overlapping,
 *    leftmost-wins matches by construction: `['ab', 'bc']` over `"abc"`
 *    matches `ab` only — `regex.exec`'s `lastIndex` already advanced past
 *    it by the time `"bc"` would otherwise be considered, so the overlapping
 *    tail is intentionally NOT separately highlighted.
 * 3. Two matches that are CONTIGUOUS (no gap — the next match starts exactly
 *    where the previous one ended) merge into a single run, so they render
 *    as one `<Mark>` — two adjacent `<Mark>` elements would show a visible
 *    double `padding-inline` seam and fire two separate `announce` pairs
 *    instead of one.
 * 4. The return value is always a flat array — never nested runs.
 *
 * Empty/no-match handling (D7): if every term is filtered out, or `text` is
 * empty, this returns `children` completely unchanged in run form — `[]`
 * for an empty string (so `Highlight` renders an empty wrapper, no crash),
 * or a single non-match run spanning the whole input otherwise. Every
 * returned run has `text.length > 0` — a zero-length run (and so a
 * zero-length `<Mark>`) is structurally impossible, since only terms with
 * length >= 1 ever survive the filter step. Concatenating every returned
 * run's `text`, in order, always reconstructs `text` exactly — the core
 * invariant `highlightMatches.test.ts` pins explicitly.
 *
 * No `wholeWords` option (D5, declined as-is): substring matching only.
 * JavaScript's `\b` word-boundary assertion is ASCII-only — it does not
 * correctly delimit words in non-Latin scripts (e.g. CJK, which has no
 * whitespace between words at all) — an i18n-incorrect boolean would be
 * worse than not shipping the option.
 *
 * No length cap, no timeout (D9.3, declined as-is): an N-term literal
 * alternation scanned once over an M-character string is O(N·M) worst case
 * — linear in both — no worse than a consumer's own `Array.prototype.filter`
 * over the same data. A cap/timeout would be mitigating a risk that the
 * escaping in step (3) of this module's header comment already removes
 * structurally, not a residual one.
 */
export function highlightMatches(
  text: string,
  query: string | string[],
  caseSensitive: boolean,
): HighlightRun[] {
  const rawTerms = Array.isArray(query) ? query : [query];

  // D7 — drop terms that are '' or whole-whitespace only; do NOT trim a
  // non-empty term (e.g. " fox ") — that would silently change what the
  // consumer asked for.
  //
  // SECURITY — the `typeof term === 'string'` check is load-bearing, not
  // redundant with `HighlightProps`' compile-time `string | string[]` type.
  // Found by `/review-implementation`'s Security Reviewer: without it, this
  // module's own "the ONLY pattern ever built is an escaped literal
  // alternation" claim held only for well-typed TypeScript callers — a
  // runtime value that merely LOOKS like a string (has a `.length` and a
  // callable `.replace`, e.g. `{ length: 1, replace: () => '(a+)+$' }`, easy
  // to construct from `JSON.parse` output typed `any` or a plain JS call
  // site) would pass the old length-only filter and reach `escapeRegExp`,
  // where duck-typed `.replace()` lets it return an ATTACKER-CHOSEN string
  // instead of an escaped one — reintroducing real catastrophic backtracking
  // (measured: >2 minutes at n=34 in the PoC, vs 1ms for the equivalent real
  // string). `typeof` closes this — only a genuine `string` primitive can
  // reach `escapeRegExp` now, so its `.replace` call is always the real
  // `String.prototype.replace`, never a spoofable method.
  const nonEmptyTerms = rawTerms.filter(
    (term) => typeof term === 'string' && term.length > 0 && !/^\s+$/.test(term),
  );
  const uniqueTerms = Array.from(new Set(nonEmptyTerms));

  if (uniqueTerms.length === 0 || text.length === 0) {
    // D7 — no surviving terms, or nothing to search: `children` unchanged.
    // Empty `text` returns `[]` rather than a zero-length run, preserving
    // the "every run has length > 0" invariant.
    return text.length > 0 ? [{ text, isMatch: false }] : [];
  }

  // D6.1 — longest-first, stable tie-break on equal length (see header
  // comment above).
  const sortedTerms = [...uniqueTerms].sort((a, b) => b.length - a.length);

  // D9.2 — every term escaped; the only pattern ever compiled is a literal
  // alternation with zero quantifiers/nesting/backreferences.
  const pattern = sortedTerms.map(escapeRegExp).join('|');

  // D4 — 'g' + conditional 'i', deliberately NO 'u' flag: adding `u` would
  // turn some currently-harmless escapes into `SyntaxError`s and buys
  // nothing here, since every alternative is a literal string — an
  // astral/emoji term still matches correctly as a literal sequence of
  // UTF-16 code units without it.
  const regex = new RegExp(pattern, caseSensitive ? 'g' : 'gi');

  const runs: HighlightRun[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const start = match.index;
    const matchedText = match[0];

    // Structurally unreachable (every surviving term has length >= 1, see
    // the filter above), but guarded explicitly rather than trusting that
    // invariant to hold forever — a zero-length match would otherwise
    // infinite-loop `regex.exec` under the `g` flag.
    if (matchedText.length === 0) {
      regex.lastIndex += 1;
      continue;
    }

    const end = start + matchedText.length;

    if (start > lastIndex) {
      runs.push({ text: text.slice(lastIndex, start), isMatch: false });
    }

    // D6.3 — merge into the previous run when it's contiguous with this one
    // (no gap since the previous match ended), instead of pushing a second
    // adjacent match run.
    const previousRun = runs[runs.length - 1];
    if (previousRun?.isMatch && start === lastIndex) {
      previousRun.text += matchedText;
    } else {
      runs.push({ text: matchedText, isMatch: true });
    }

    lastIndex = end;
  }

  if (lastIndex < text.length) {
    runs.push({ text: text.slice(lastIndex), isMatch: false });
  }

  return runs;
}
