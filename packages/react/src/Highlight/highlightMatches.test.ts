import { describe, expect, it } from 'vitest';
import { highlightMatches } from './highlightMatches';

/**
 * Core invariant reused across many cases below: concatenating every
 * returned run's `text`, in order, must reconstruct the original input
 * string exactly — nothing lost, nothing duplicated by splitting.
 */
function reconstruct(runs: ReturnType<typeof highlightMatches>): string {
  return runs.map((run) => run.text).join('');
}

describe('highlightMatches', () => {
  it('finds a single hit', () => {
    const runs = highlightMatches('the quick fox', 'fox', false);
    expect(runs).toEqual([
      { text: 'the quick ', isMatch: false },
      { text: 'fox', isMatch: true },
    ]);
  });

  it('finds multiple hits', () => {
    const runs = highlightMatches('a fox and a fox', 'fox', false);
    expect(runs).toEqual([
      { text: 'a ', isMatch: false },
      { text: 'fox', isMatch: true },
      { text: ' and a ', isMatch: false },
      { text: 'fox', isMatch: true },
    ]);
  });

  it('accepts a string[] query and matches any term', () => {
    const runs = highlightMatches('the quick brown fox', ['quick', 'fox'], false);
    expect(runs).toEqual([
      { text: 'the ', isMatch: false },
      { text: 'quick', isMatch: true },
      { text: ' brown ', isMatch: false },
      { text: 'fox', isMatch: true },
    ]);
  });

  it('longest-alternative-first: [\'cat\', \'catalog\'] over "catalog" matches the whole word, not just "cat"', () => {
    const runs = highlightMatches('catalog', ['cat', 'catalog'], false);
    expect(runs).toEqual([{ text: 'catalog', isMatch: true }]);
  });

  it('leftmost-wins non-overlap: [\'ab\', \'bc\'] over "abc" matches "ab" only, not "bc"', () => {
    const runs = highlightMatches('abc', ['ab', 'bc'], false);
    expect(runs).toEqual([
      { text: 'ab', isMatch: true },
      { text: 'c', isMatch: false },
    ]);
  });

  it('merges contiguous matches into a single run', () => {
    // 'ab' immediately followed by 'cd' inside "abcd" — two terms, but
    // adjacent hits with no gap merge into one match run.
    const runs = highlightMatches('abcd', ['ab', 'cd'], false);
    expect(runs).toEqual([{ text: 'abcd', isMatch: true }]);
  });

  it('gives the same result regardless of equal-length terms\' input order', () => {
    // 'fox' and 'cat' are both length 3 and appear at different, non-
    // overlapping positions in the input — this does NOT exercise a shared
    // position where the tie-break would actually decide a winner (that
    // needs two equal-length terms competing at the SAME start index, which
    // is rare and not covered here). What this test does pin: reordering the
    // input array must never change the output, since `Array.prototype.sort`
    // is spec-stable and this module relies on that per the approved plan.
    const runsA = highlightMatches('a fox and a cat', ['fox', 'cat'], false);
    const runsB = highlightMatches('a fox and a cat', ['cat', 'fox'], false);
    expect(runsA).toEqual(runsB);
  });

  it('dedupes duplicate terms', () => {
    const runs = highlightMatches('a fox', ['fox', 'fox'], false);
    expect(runs).toEqual([
      { text: 'a ', isMatch: false },
      { text: 'fox', isMatch: true },
    ]);
  });

  it('query equal to the whole input string matches the entire string as one run', () => {
    const runs = highlightMatches('fox', 'fox', false);
    expect(runs).toEqual([{ text: 'fox', isMatch: true }]);
  });

  it('no match anywhere returns the input unchanged as a single non-match run', () => {
    const runs = highlightMatches('the quick brown fox', 'zebra', false);
    expect(runs).toEqual([{ text: 'the quick brown fox', isMatch: false }]);
  });

  it('empty string query returns the input unchanged', () => {
    const runs = highlightMatches('the quick fox', '', false);
    expect(runs).toEqual([{ text: 'the quick fox', isMatch: false }]);
  });

  it('whitespace-only query returns the input unchanged', () => {
    const runs = highlightMatches('the quick fox', '   ', false);
    expect(runs).toEqual([{ text: 'the quick fox', isMatch: false }]);
  });

  it('empty array query returns the input unchanged', () => {
    const runs = highlightMatches('the quick fox', [], false);
    expect(runs).toEqual([{ text: 'the quick fox', isMatch: false }]);
  });

  // Gap test — added during /review-implementation Phase 3. D7's header
  // comment explicitly documents "do NOT trim a non-empty padded term (e.g.
  // ' fox ')" as exact, deliberate behavior, distinct from the
  // whole-whitespace-only drop rule above — but no test previously pinned
  // it. A future "helpfully" trim-everything refactor would silently change
  // what the consumer asked for and pass every existing test, since none of
  // them use a term with meaningful leading/trailing whitespace.
  it('a padded, non-empty term (" fox ") is kept intact — NOT trimmed — and matches only the padded literal', () => {
    const paddedMatch = highlightMatches('a red fox jumps', ' fox ', false);
    // "a red fox jumps" contains " fox " (the space before "fox" and the
    // space after) as a literal substring, so a match here proves the
    // padded term survived the filter un-trimmed.
    expect(paddedMatch).toEqual([
      { text: 'a red', isMatch: false },
      { text: ' fox ', isMatch: true },
      { text: 'jumps', isMatch: false },
    ]);
  });

  it('a padded, non-empty term (" fox ") does NOT match the unpadded substring "fox" alone', () => {
    // "the quick fox!" has "fox" but not " fox " (no trailing space before
    // "!") — proves the term is matched literally, whitespace and all, not
    // silently trimmed down to "fox" first.
    const runs = highlightMatches('the quick fox!', ' fox ', false);
    expect(runs).toEqual([{ text: 'the quick fox!', isMatch: false }]);
  });

  it('a padded term (" fox ") and its trimmed counterpart ("fox") are treated as distinct, non-deduped terms', () => {
    // Both survive the empty/whitespace-only filter (neither is '' nor
    // whole-whitespace), and `Set`-based dedup is exact-string, so both
    // remain independent alternatives in the compiled pattern — this text
    // contains "fox" (bare, at the very start) but not " fox " (padded), so
    // only the bare alternative should fire.
    const runs = highlightMatches('fox and friends', ['fox', ' fox '], false);
    expect(runs).toEqual([
      { text: 'fox', isMatch: true },
      { text: ' and friends', isMatch: false },
    ]);
  });

  it('mixed [\'\', \'fox\'] query drops the empty term and matches "fox"', () => {
    const runs = highlightMatches('the quick fox', ['', 'fox'], false);
    expect(runs).toEqual([
      { text: 'the quick ', isMatch: false },
      { text: 'fox', isMatch: true },
    ]);
  });

  it('empty string children returns an empty run array', () => {
    const runs = highlightMatches('', 'fox', false);
    expect(runs).toEqual([]);
  });

  it('is case-insensitive by default', () => {
    const runs = highlightMatches('The Quick FOX', 'fox', false);
    expect(runs).toEqual([
      { text: 'The Quick ', isMatch: false },
      { text: 'FOX', isMatch: true },
    ]);
  });

  it('caseSensitive: true only matches the exact case', () => {
    const runsNoMatch = highlightMatches('The Quick FOX', 'fox', true);
    expect(runsNoMatch).toEqual([{ text: 'The Quick FOX', isMatch: false }]);

    const runsMatch = highlightMatches('The Quick fox', 'fox', true);
    expect(runsMatch).toEqual([
      { text: 'The Quick ', isMatch: false },
      { text: 'fox', isMatch: true },
    ]);
  });

  it('every returned run has text.length > 0', () => {
    const cases: Array<[string, string | string[]]> = [
      ['the quick fox', 'fox'],
      ['a fox and a fox', 'fox'],
      ['abcd', ['ab', 'cd']],
      ['no hits here', 'zzz'],
      ['', 'fox'],
    ];
    for (const [text, query] of cases) {
      const runs = highlightMatches(text, query, false);
      for (const run of runs) {
        expect(run.text.length).toBeGreaterThan(0);
      }
    }
  });

  it('concatenating all returned runs reconstructs the original input exactly (core invariant)', () => {
    const cases: Array<[string, string | string[], boolean]> = [
      ['the quick brown fox jumps over the lazy dog', ['quick', 'fox', 'dog'], false],
      ['abcd', ['ab', 'cd'], false],
      ['catalog', ['cat', 'catalog'], false],
      ['abc', ['ab', 'bc'], false],
      ['no hits here', 'zzz', false],
      ['', 'fox', false],
      ['fox', 'fox', true],
      ['The Quick FOX', 'fox', false],
    ];
    for (const [text, query, caseSensitive] of cases) {
      const runs = highlightMatches(text, query, caseSensitive);
      expect(reconstruct(runs)).toBe(text);
    }
  });

  it('matches an astral/emoji-character term literally without needing the u flag', () => {
    const runs = highlightMatches('great work 🎉 team', '🎉', false);
    expect(runs).toEqual([
      { text: 'great work ', isMatch: false },
      { text: '🎉', isMatch: true },
      { text: ' team', isMatch: false },
    ]);
  });

  describe('security — escaping (D9)', () => {
    it.each(['.', '*', '+', '?', '^', '$', '{', '}', '(', ')', '|', '[', ']', '\\'] as const)(
      'treats %j as a literal character, not regex syntax',
      (char) => {
        // None of these single characters appear literally in "cat", so a
        // correctly-escaped query must find zero matches — if the escaper
        // were broken, several of these (e.g. '.', '[', '(') would compile
        // as syntactically-valid regex fragments and could throw or
        // match unintended text instead of finding nothing.
        expect(() => highlightMatches('cat', char, false)).not.toThrow();
        const runs = highlightMatches('cat', char, false);
        expect(runs).toEqual([{ text: 'cat', isMatch: false }]);
      },
    );

    it('query="c.t" does NOT match "cat" — proves "." is escaped, not compiled as "any character"', () => {
      const runs = highlightMatches('cat', 'c.t', false);
      expect(runs).toEqual([{ text: 'cat', isMatch: false }]);
    });

    it('query="c.t" DOES match the literal string "c.t"', () => {
      const runs = highlightMatches('a c.t here', 'c.t', false);
      expect(runs).toEqual([
        { text: 'a ', isMatch: false },
        { text: 'c.t', isMatch: true },
        { text: ' here', isMatch: false },
      ]);
    });

    it('a query of literal "$&" matches literally — proves the escaper\'s OWN replacement string is correctly escaped', () => {
      const runs = highlightMatches('price: $&up', '$&', false);
      expect(runs).toEqual([
        { text: 'price: ', isMatch: false },
        { text: '$&', isMatch: true },
        { text: 'up', isMatch: false },
      ]);
    });

    it('a query of literal "[" matches literally, never throws a SyntaxError', () => {
      expect(() => highlightMatches('a [note] here', '[', false)).not.toThrow();
      const runs = highlightMatches('a [note] here', '[', false);
      expect(runs).toEqual([
        { text: 'a ', isMatch: false },
        { text: '[', isMatch: true },
        { text: 'note] here', isMatch: false },
      ]);
    });

    it('a lone backslash query matches literally, never throws', () => {
      expect(() => highlightMatches('a \\ here', '\\', false)).not.toThrow();
      const runs = highlightMatches('a \\ here', '\\', false);
      expect(runs).toEqual([
        { text: 'a ', isMatch: false },
        { text: '\\', isMatch: true },
        { text: ' here', isMatch: false },
      ]);
    });

    // ReDoS regression test. `'(a+)+$'` is a classic catastrophic-
    // backtracking pattern IF compiled as regex syntax — escaped and
    // matched as a LITERAL 30-character-plus string, it cannot appear
    // inside a 30-character string of plain 'a's, so this must return zero
    // matches and complete near-instantly. Asserted via wall-clock time
    // (not just "completes within the test framework's default timeout")
    // because completing-but-slow would still indicate the escaping failed
    // to prevent backtracking — a coarser "did it finish at all" check
    // could pass even with several seconds of catastrophic backtracking,
    // which is exactly the failure mode this test exists to catch.
    it('ReDoS regression: query \'(a+)+$\' over 30 "a" characters returns zero matches and completes near-instantly', () => {
      const maliciousQuery = '(a+)+$';
      const input = 'a'.repeat(30);

      const start = performance.now();
      const runs = highlightMatches(input, maliciousQuery, false);
      const elapsedMs = performance.now() - start;

      expect(runs).toEqual([{ text: input, isMatch: false }]);
      // A structurally-safe (escaped, linear-scan) implementation resolves
      // this in low single-digit milliseconds; a generous bound is used to
      // avoid CI flakiness while still failing hard on anything resembling
      // exponential backtracking (which would take seconds, not
      // milliseconds, even on slow CI hardware).
      expect(elapsedMs).toBeLessThan(500);
    });

    // Found by `/review-implementation`'s Security Reviewer: the compile-time
    // `string | string[]` type on `query` has no runtime enforcement on its
    // own. A caller that isn't type-checked (plain JS, or an `any`-typed
    // value from `JSON.parse`/an API response) can pass an object that merely
    // LOOKS like a string — has a `.length` and a callable `.replace` — and
    // before the `typeof term === 'string'` guard was added, the old
    // length-only filter let it through to `escapeRegExp`, where the
    // duck-typed `.replace()` call returned whatever the attacker's method
    // chose instead of an escaped string, reintroducing real catastrophic
    // backtracking (measured over two minutes at n=34 in the original PoC,
    // vs 1ms for the equivalent genuine string). This test proves the
    // spoofed term is dropped before it can reach `escapeRegExp` at all.
    it('a non-string term with a spoofed .replace() method is dropped, not compiled into the pattern', () => {
      const maliciousTerm = {
        length: 1,
        replace: () => '(a+)+$',
      } as unknown as string;
      const input = 'a'.repeat(30);

      const start = performance.now();
      const runs = highlightMatches(input, [maliciousTerm, 'fox'], false);
      const elapsedMs = performance.now() - start;

      // The spoofed term contributes no match at all — not even a literal
      // one — because it never reaches the regex; only the genuine string
      // term ('fox', absent from `input`) survives the filter.
      expect(runs).toEqual([{ text: input, isMatch: false }]);
      expect(elapsedMs).toBeLessThan(500);
    });

    // Same guard, second symptom the Security Reviewer flagged: `null`/
    // `undefined` array elements are a plausible real-world wiring
    // (`URLSearchParams.get()` returns `string | null`; an `any`-typed API
    // response is common), and without the `typeof` check the old filter's
    // `term.length` access would throw an uncaught TypeError, blanking the
    // whole subtree. `typeof null === 'string'` is `false`, so the `&&`
    // short-circuits before `.length` is ever read — no throw, term dropped.
    it('drops null/undefined query entries instead of throwing', () => {
      const input = 'the quick fox';
      expect(() =>
        highlightMatches(input, [null as unknown as string, 'fox'], false),
      ).not.toThrow();
      expect(() =>
        highlightMatches(input, [undefined as unknown as string], false),
      ).not.toThrow();
      const runs = highlightMatches(input, [null as unknown as string, 'fox'], false);
      expect(runs).toEqual([
        { text: 'the quick ', isMatch: false },
        { text: 'fox', isMatch: true },
      ]);
    });
  });
});
