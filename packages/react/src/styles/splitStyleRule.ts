import type { GlobalStyleRule, StyleRule } from '@vanilla-extract/css';

type Bag = Record<string, unknown>;

const UNSUPPORTED_KEYS = new Set([
  'selectors',
  '@supports',
  '@container',
  '@layer',
  '@scope',
  '@starting-style',
]);

function fail(message: string): never {
  throw new Error(`splitStyleRule: ${message}`);
}

function isBag(value: unknown): value is Bag {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Throws for a key `splitStyleRule` cannot translate, naming it and where it was found. */
function assertSupportedKey(key: string, where: string): void {
  if (UNSUPPORTED_KEYS.has(key)) {
    fail(`"${key}" inside ${where} is not supported by splitStyleRule, which only knows how to split a pseudo out of a rule or an @media block`);
  }
  if (key.startsWith('@') && key !== '@media') {
    fail(`unknown at-rule "${key}" inside ${where} is not supported`);
  }
}

/**
 * Turns a shared `StyleRule` (the objects in `./typography.css.ts` and
 * `./focusRing.css.ts`) into rules that `globalStyle` can render, for
 * `Prose`'s descendant selectors.
 *
 * Why this exists: those shared objects are typed `StyleRule`, which allows
 * pseudo keys (`':hover'`, `':focus-visible'`) and `selectors`, while
 * `globalStyle` takes a `GlobalStyleRule`, which does not. TypeScript does not
 * catch the difference, and the runtime behaviour was checked against
 * vanilla-extract 1.21.1's `transformCss`: a top-level simple pseudo in a
 * global rule throws ("Simple pseudos are not valid in "globalStyle""), a
 * `selectors` key throws, and a pseudo nested inside an `@media` block is
 * silently dropped with no error at all. The last one is the dangerous case:
 * the shared focus ring would lose its forced-colors outline without a
 * warning.
 *
 * What it does: every plain property (and `vars`) goes to `select('')`, each
 * pseudo key goes to `select(pseudo)` as a plain rule, and an `@media` block is
 * split per query, with its plain properties under `select('')` and each
 * pseudo nested inside it under `select(pseudo)`. Output is grouped per
 * selector, so the `:focus-visible` rule and its forced-colors block land in
 * one entry. The base entry comes first, then pseudo entries in input order, so
 * a later pseudo rule wins over the base rule at equal specificity.
 *
 * `select` is supplied by the caller so the pseudo lands inside the caller's
 * own `:where()`, for example `select(':hover')` returning
 * `:where(.R) :where(a[href]:hover):not(...)`. That keeps the whole selector
 * at zero specificity; appending the pseudo after the selector would not.
 *
 * It throws a named error for anything it cannot translate, and for two inputs
 * that declare the same property in the same place, so nothing is ever dropped
 * or overwritten silently: `selectors`, `@supports`, `@container`, `@layer`,
 * `@scope`, `@starting-style`, any other at-rule, a pseudo nested in a pseudo,
 * and an at-rule nested in an `@media` block. The accompanying test proves key
 * conservation: every `(condition, pseudo, property, value)` of the input
 * appears in the output.
 *
 * The function is pure and imports vanilla-extract types only. The caller loops
 * over the result and calls `globalStyle`, because a `.css.ts` file cannot
 * export functions and the `globalStyle` call must happen inside one.
 */
export function splitStyleRule(
  rule: StyleRule | readonly StyleRule[],
  select: (pseudo: string) => string,
): Array<[string, GlobalStyleRule]> {
  const buckets = new Map<string, Bag>();
  const inputs = (Array.isArray(rule) ? rule : [rule]) as readonly Bag[];

  const bucket = (selector: string): Bag => {
    let found = buckets.get(selector);
    if (!found) {
      found = {};
      buckets.set(selector, found);
    }
    return found;
  };

  /** Writes `props` into `target`, refusing to overwrite an existing property. */
  const merge = (target: Bag, props: Bag, where: string): void => {
    for (const [prop, value] of Object.entries(props)) {
      if (prop === 'vars') {
        if (!isBag(value)) fail(`"vars" inside ${where} is not an object`);
        const vars = (target.vars ?? (target.vars = {})) as Bag;
        for (const [name, varValue] of Object.entries(value)) {
          if (name in vars) fail(`custom property "${name}" is declared twice in ${where}`);
          vars[name] = varValue;
        }
        continue;
      }
      if (prop in target) fail(`property "${prop}" is declared twice in ${where}`);
      target[prop] = value;
    }
  };

  const mediaBag = (selector: string, query: string): Bag => {
    const target = bucket(selector);
    const media = (target['@media'] ?? (target['@media'] = {})) as Bag;
    return (media[query] ?? (media[query] = {})) as Bag;
  };

  /** Splits one level of a rule into plain properties and pseudo rules, validating every key. */
  const partition = (source: Bag, where: string): { plain: Bag; pseudos: Array<[string, Bag]> } => {
    const plain: Bag = {};
    const pseudos: Array<[string, Bag]> = [];
    for (const [key, value] of Object.entries(source)) {
      if (key === '@media') continue;
      assertSupportedKey(key, where);
      if (key.startsWith(':')) {
        if (!isBag(value)) fail(`pseudo "${key}" inside ${where} is not an object`);
        for (const inner of Object.keys(value)) {
          if (inner.startsWith(':')) {
            fail(`pseudo "${inner}" nested inside pseudo "${key}" (${where}) is not supported`);
          }
          assertSupportedKey(inner, `pseudo "${key}" (${where})`);
          if (inner === '@media') {
            fail(`"@media" nested inside pseudo "${key}" (${where}) is not supported`);
          }
        }
        pseudos.push([key, value]);
      } else {
        plain[key] = value;
      }
    }
    return { plain, pseudos };
  };

  // Pass 1: plain properties of every input, so the base entry is always first.
  for (const input of inputs) {
    const { plain } = partition(input, 'the rule');
    if (Object.keys(plain).length > 0) merge(bucket(select('')), plain, 'the base rule');
  }

  // Pass 2: pseudo rules in input order.
  for (const input of inputs) {
    for (const [pseudo, props] of partition(input, 'the rule').pseudos) {
      merge(bucket(select(pseudo)), props, `pseudo "${pseudo}"`);
    }
  }

  // Pass 3: @media blocks, split per query into base properties and nested pseudos.
  for (const input of inputs) {
    const media = input['@media'];
    if (media === undefined) continue;
    if (!isBag(media)) fail('"@media" is not an object');
    for (const [query, queryRule] of Object.entries(media)) {
      if (!isBag(queryRule)) fail(`@media (${query}) is not an object`);
      const where = `@media (${query})`;
      for (const key of Object.keys(queryRule)) {
        if (key === '@media') fail(`"@media" nested inside ${where} is not supported`);
      }
      const { plain, pseudos } = partition(queryRule, where);
      if (Object.keys(plain).length > 0) {
        merge(mediaBag(select(''), query), plain, `the base rule of ${where}`);
      }
      for (const [pseudo, props] of pseudos) {
        merge(mediaBag(select(pseudo), query), props, `pseudo "${pseudo}" of ${where}`);
      }
    }
  }

  return Array.from(buckets, ([selector, props]) => [selector, props as GlobalStyleRule]);
}
