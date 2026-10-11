import type { GlobalStyleRule, StyleRule } from '@vanilla-extract/css';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { focusRingStyle } from './focusRing.css';
import { splitStyleRule } from './splitStyleRule';
import { blockquote, em, link, mark } from './typography.css';

/**
 * The F4 helper turns a shared `StyleRule` into `globalStyle`-safe rules. Its
 * one job is to drop nothing, so the core of this file is a key-conservation
 * check: every leaf (condition, pseudo, property, value) of the input must be
 * in the output exactly as often as in the input.
 */

type Bag = Record<string, unknown>;

// The test `select` encodes the pseudo into the selector after a `|`, so a leaf
// can be read back out of the output without any parsing of CSS.
const select = (pseudo: string): string => `SEL|${pseudo}`;
const pseudoOf = (selector: string): string => selector.slice('SEL|'.length);

const isBag = (value: unknown): value is Bag =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function leaf(condition: string, pseudo: string, prop: string, value: unknown): string {
  return JSON.stringify([condition, pseudo, prop, value]);
}

/** Every leaf of a plain rule (properties and vars), under one condition and pseudo. */
function propLeaves(condition: string, pseudo: string, props: Bag): string[] {
  const out: string[] = [];
  for (const [prop, value] of Object.entries(props)) {
    if (prop === 'vars' && isBag(value)) {
      for (const [name, varValue] of Object.entries(value)) {
        out.push(leaf(condition, pseudo, `vars:${name}`, varValue));
      }
    } else {
      out.push(leaf(condition, pseudo, prop, value));
    }
  }
  return out;
}

/** Leaves of an INPUT rule: plain, `:pseudo`, and `@media` with plain and pseudo inside. */
function inputLeaves(input: Bag): string[] {
  const out: string[] = [];
  const level = (condition: string, source: Bag): void => {
    const plain: Bag = {};
    for (const [key, value] of Object.entries(source)) {
      if (key === '@media') continue;
      if (key.startsWith(':') && isBag(value)) {
        out.push(...propLeaves(condition, key, value));
      } else {
        plain[key] = value;
      }
    }
    out.push(...propLeaves(condition, '', plain));
  };
  level('', input);
  const media = input['@media'];
  if (isBag(media)) {
    for (const [query, queryRule] of Object.entries(media)) {
      if (isBag(queryRule)) level(query, queryRule);
    }
  }
  return out;
}

/** Leaves of the OUTPUT: each entry's pseudo is read back from its selector. */
function outputLeaves(output: Array<[string, GlobalStyleRule]>): string[] {
  const out: string[] = [];
  for (const [selector, rule] of output) {
    const pseudo = pseudoOf(selector);
    const bag = rule as Bag;
    const { '@media': media, ...plain } = bag;
    out.push(...propLeaves('', pseudo, plain));
    if (isBag(media)) {
      for (const [query, queryRule] of Object.entries(media)) {
        if (isBag(queryRule)) out.push(...propLeaves(query, pseudo, queryRule));
      }
    }
  }
  return out;
}

function expectConserved(inputs: StyleRule[]): Array<[string, GlobalStyleRule]> {
  const output = splitStyleRule(inputs, select);
  const expected = inputs.flatMap((input) => inputLeaves(input as Bag)).sort();
  expect(outputLeaves(output).sort()).toEqual(expected);
  return output;
}

const markForcedColors: StyleRule = {
  '@media': { '(forced-colors: active)': { backgroundColor: 'Mark', color: 'MarkText' } },
};

// Uses every supported shape at once: base props, vars, pseudos, and two
// @media queries with base props and nested pseudos.
const everything: StyleRule = {
  color: 'red',
  fontWeight: 600,
  vars: { '--a': '1', '--b': '2' },
  ':hover': { color: 'blue', vars: { '--c': '3' } },
  ':focus-visible': { outline: '1px solid red' },
  '@media': {
    '(forced-colors: active)': {
      color: 'CanvasText',
      vars: { '--d': '4' },
      ':hover': { color: 'Highlight' },
      ':focus-visible': { outline: '1px solid Highlight' },
    },
    '(prefers-reduced-motion: reduce)': {
      color: 'GrayText',
      ':hover': { color: 'Mark' },
    },
  },
};

describe('splitStyleRule key conservation', () => {
  it.each([
    ['link', [link]],
    ['focusRingStyle', [focusRingStyle]],
    ['link + focusRingStyle', [link, focusRingStyle]],
    ['mark + forced-colors', [mark, markForcedColors]],
    ['blockquote', [blockquote]],
    ['em', [em]],
    ['a synthetic fixture using every supported shape', [everything]],
  ] as Array<[string, StyleRule[]]>)('conserves every leaf of %s', (_name, inputs) => {
    const output = expectConserved(inputs);
    expect(output.length).toBeGreaterThan(0);
  });

  it('the conservation check itself is not vacuous: it fails if a leaf goes missing', () => {
    const output = splitStyleRule([link, focusRingStyle], select);
    const dropped = output.map(([selector, rule]) => {
      const copy = { ...(rule as Bag) };
      delete copy['@media'];
      return [selector, copy as GlobalStyleRule] as [string, GlobalStyleRule];
    });
    const expected = [link, focusRingStyle].flatMap((input) => inputLeaves(input as Bag)).sort();
    expect(outputLeaves(dropped).sort()).not.toEqual(expected);
  });

  it('conserves the forced-colors focus-ring pseudo that vanilla-extract would drop silently', () => {
    const output = splitStyleRule(focusRingStyle, select);
    const focus = output.find(([selector]) => selector === select(':focus-visible'));
    expect(focus).toBeDefined();
    const media = (focus?.[1] as Bag)['@media'] as Bag;
    expect(media['(forced-colors: active)']).toEqual({
      outline: expect.stringContaining('Highlight'),
      outlineOffset: expect.any(String),
    });
  });
});

describe('splitStyleRule output shape', () => {
  it('groups link + focusRingStyle into one a-level entry per selector, with the base entry first', () => {
    const output = splitStyleRule([link, focusRingStyle], select);
    expect(output.map(([selector]) => selector)).toEqual([
      select(''),
      select(':hover'),
      select(':focus-visible'),
    ]);
    // One :focus-visible entry carrying both the ring and its forced-colors block.
    const focus = output[2]?.[1] as Bag;
    expect(focus.outline).toBeDefined();
    expect(Object.keys(focus['@media'] as Bag)).toEqual(['(forced-colors: active)']);
  });

  it('puts plain properties and vars under select(""), each pseudo under select(pseudo)', () => {
    const output = splitStyleRule(everything, select);
    const bySelector = Object.fromEntries(output) as Record<string, Bag>;
    expect(bySelector[select('')]).toMatchObject({ color: 'red', fontWeight: 600 });
    expect(bySelector[select('')]?.vars).toEqual({ '--a': '1', '--b': '2' });
    expect(bySelector[select(':hover')]).toMatchObject({ color: 'blue', vars: { '--c': '3' } });
    expect(Object.keys(bySelector[select('')]?.['@media'] as Bag)).toEqual([
      '(forced-colors: active)',
      '(prefers-reduced-motion: reduce)',
    ]);
    expect((bySelector[select(':hover')]?.['@media'] as Bag)['(forced-colors: active)']).toEqual({
      color: 'Highlight',
    });
  });

  it('no output rule contains a simple-pseudo key or `selectors`, at any depth', () => {
    for (const inputs of [[link, focusRingStyle], [mark, markForcedColors], [everything]]) {
      for (const [, rule] of splitStyleRule(inputs as StyleRule[], select)) {
        const visit = (bag: Bag): void => {
          for (const [key, value] of Object.entries(bag)) {
            expect(key.startsWith(':'), `pseudo key ${key} left in an output rule`).toBe(false);
            expect(key).not.toBe('selectors');
            if (isBag(value)) visit(value);
          }
        };
        visit(rule as Bag);
      }
    }
  });

  it('returns entries that are assignable to GlobalStyleRule', () => {
    const output = splitStyleRule(link, select);
    expectTypeOf(output).toMatchTypeOf<Array<[string, GlobalStyleRule]>>();
  });

  it('calls select with the pseudo and never appends it to the selector itself', () => {
    const calls: string[] = [];
    const output = splitStyleRule([link, focusRingStyle], (pseudo) => {
      calls.push(pseudo);
      return `:where(A${pseudo})`;
    });
    expect([...new Set(calls)].sort()).toEqual(['', ':focus-visible', ':hover']);
    expect(output.map(([selector]) => selector)).toEqual([
      ':where(A)',
      ':where(A:hover)',
      ':where(A:focus-visible)',
    ]);
    for (const [selector] of output) expect(selector.endsWith(')')).toBe(true);
  });

  it('accepts a single rule and an array of rules and gives the same result', () => {
    expect(splitStyleRule(link, select)).toEqual(splitStyleRule([link], select));
  });
});

describe('splitStyleRule throws a named error for anything it cannot translate', () => {
  it.each([
    ['selectors', { selectors: { '& > a': { color: 'red' } } }, /selectors/],
    ['@supports', { '@supports': { '(display: grid)': { color: 'red' } } }, /@supports/],
    ['@container', { '@container': { '(min-width: 1px)': { color: 'red' } } }, /@container/],
    ['@layer', { '@layer': { base: { color: 'red' } } }, /@layer/],
    ['@scope', { '@scope': { '.a': { color: 'red' } } }, /@scope/],
    ['@starting-style', { '@starting-style': { color: 'red' } }, /@starting-style/],
    ['an unknown at-rule', { '@page': { color: 'red' } }, /@page/],
    ['a pseudo nested in a pseudo', { ':hover': { ':focus': { color: 'red' } } }, /nested inside pseudo/],
    [
      'an at-rule nested inside a pseudo',
      { ':hover': { '@supports': { x: { color: 'red' } } } },
      /@supports/,
    ],
    [
      'an @media nested inside a pseudo',
      { ':hover': { '@media': { x: { color: 'red' } } } },
      /@media" nested inside pseudo/,
    ],
    [
      '@supports inside an @media block',
      { '@media': { x: { '@supports': { y: { color: 'red' } } } } },
      /@supports/,
    ],
    ['selectors inside an @media block', { '@media': { x: { selectors: {} } } }, /selectors/],
    ['@media inside an @media block', { '@media': { x: { '@media': {} } } }, /@media" nested inside/],
    [
      'a pseudo nested in a pseudo inside @media',
      { '@media': { x: { ':hover': { ':focus': { color: 'red' } } } } },
      /nested inside pseudo/,
    ],
  ] as Array<[string, Bag, RegExp]>)('%s', (_name, input, message) => {
    expect(() => splitStyleRule(input as StyleRule, select)).toThrow(message);
    expect(() => splitStyleRule(input as StyleRule, select)).toThrow(/^splitStyleRule: /);
  });

  it('throws instead of overwriting when two inputs declare the same property in the same place', () => {
    expect(() => splitStyleRule([{ color: 'red' }, { color: 'blue' }], select)).toThrow(
      /"color" is declared twice/,
    );
    expect(() =>
      splitStyleRule([{ vars: { '--a': '1' } }, { vars: { '--a': '2' } }], select),
    ).toThrow(/"--a" is declared twice/);
  });
});

// ---------------------------------------------------------------------------
// Independent test review: gap tests. Each kills a mutant that survived the
// first test set.
// ---------------------------------------------------------------------------

describe('splitStyleRule pseudo-elements, empties and purity', () => {
  // Survived: treating a `::`-prefixed key as a plain property. No fixture used
  // a pseudo-element key, but Prose passes `::marker` through `typographic()`
  // and a shared role could gain one (`::selection`, `::placeholder`).
  it('treats a pseudo-element key like a pseudo: its own entry under select(pseudo), also inside @media', () => {
    const input: StyleRule = {
      color: 'red',
      '::marker': { color: 'blue', vars: { '--m': '1' } },
      '@media': { print: { '::marker': { color: 'black' }, color: 'black' } },
    } as StyleRule;
    const output = expectConserved([input]);
    const bySelector = Object.fromEntries(output) as Record<string, Bag>;
    expect(Object.keys(bySelector)).toEqual([select(''), select('::marker')]);
    expect(bySelector[select('::marker')]).toMatchObject({ color: 'blue', vars: { '--m': '1' } });
    expect((bySelector[select('::marker')]?.['@media'] as Bag).print).toEqual({ color: 'black' });
    expect((bySelector[select('')]?.['@media'] as Bag).print).toEqual({ color: 'black' });
  });

  it('a pseudo-element key nested inside a pseudo throws like any nested pseudo', () => {
    expect(() => splitStyleRule({ ':hover': { '::marker': { color: 'red' } } } as StyleRule, select)).toThrow(
      /nested inside pseudo/,
    );
  });

  // Survived: always creating the base bucket. A rule made of pseudos only must
  // not produce an empty base entry (an empty `{}` rule in the stylesheet).
  it('emits no base entry for a rule that has only pseudos or only @media, and nothing at all for an empty rule', () => {
    expect(splitStyleRule({ ':hover': { color: 'red' } } as StyleRule, select).map(([s]) => s)).toEqual([
      select(':hover'),
    ]);
    expect(
      splitStyleRule({ '@media': { print: { color: 'red' } } } as StyleRule, select).map(([s]) => s),
    ).toEqual([select('')]);
    expect(splitStyleRule({}, select)).toEqual([]);
    expect(splitStyleRule([{}, {}], select)).toEqual([]);
    expect(splitStyleRule([], select)).toEqual([]);
  });

  it('does not mutate its inputs (deeply frozen shared role objects stay intact)', () => {
    const deepFreeze = <T,>(value: T): T => {
      if (isBag(value)) {
        for (const inner of Object.values(value)) deepFreeze(inner);
        Object.freeze(value);
      }
      return value;
    };
    const first = deepFreeze(structuredClone(link));
    const second = deepFreeze(structuredClone(focusRingStyle));
    const before = JSON.stringify([first, second]);
    const output = splitStyleRule([first, second], select);
    expect(JSON.stringify([first, second])).toBe(before);
    // And the output does not alias the input's nested objects.
    for (const [, rule] of output) expect(Object.isFrozen(rule)).toBe(false);
  });

  it('the same two @media queries on the same selector stay two separate queries (never merged)', () => {
    const output = splitStyleRule(
      { '@media': { a: { color: 'red' }, b: { color: 'blue' } } } as StyleRule,
      select,
    );
    expect(output).toHaveLength(1);
    expect((output[0]?.[1] as Bag)['@media']).toEqual({ a: { color: 'red' }, b: { color: 'blue' } });
  });

  it('throws when two inputs declare the same property inside the same @media query or the same pseudo', () => {
    expect(() =>
      splitStyleRule(
        [{ '@media': { print: { color: 'red' } } }, { '@media': { print: { color: 'blue' } } }] as StyleRule[],
        select,
      ),
    ).toThrow(/"color" is declared twice/);
    expect(() =>
      splitStyleRule([{ ':hover': { color: 'red' } }, { ':hover': { color: 'blue' } }] as StyleRule[], select),
    ).toThrow(/"color" is declared twice/);
  });

  it('merges different properties of the same pseudo and the same @media query across array members', () => {
    const output = splitStyleRule(
      [
        { ':hover': { color: 'red' }, '@media': { print: { color: 'red' } } },
        { ':hover': { outline: 'none' }, '@media': { print: { outline: 'none' } } },
      ] as StyleRule[],
      select,
    );
    const bySelector = Object.fromEntries(output) as Record<string, Bag>;
    expect(bySelector[select(':hover')]).toEqual({ color: 'red', outline: 'none' });
    expect((bySelector[select('')]?.['@media'] as Bag).print).toEqual({ color: 'red', outline: 'none' });
  });
});
