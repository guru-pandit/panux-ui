import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ComponentRegistryEntry } from '../../lib/component-registry';
import { deriveFacts, formatKilobytes, loadFacts, SAMPLE_VARIABLES } from './facts';

const entry = (
  slug: string,
  category: ComponentRegistryEntry['category'],
): ComponentRegistryEntry => ({ slug, name: slug.toUpperCase(), category, description: '' });

const component = (
  slug: string,
  counts: {
    attrs?: number;
    vars?: number;
    rules?: string[];
    states?: string[];
    invalid?: boolean;
  } = {},
) => ({
  slug,
  name: slug.toUpperCase(),
  dataAttributes: [
    ...Array.from({ length: counts.attrs ?? 0 }, () => ({ name: 'data-x' })),
    ...(counts.invalid ? [{ name: 'data-invalid' }] : []),
    ...(counts.states ? [{ name: 'data-state', values: counts.states }] : []),
  ],
  cssVariables: Array.from({ length: counts.vars ?? 0 }),
  keyboard: [],
  lintRules: counts.rules ?? [],
});

describe('deriveFacts (fixtures)', () => {
  const facts = deriveFacts({
    registry: [entry('a', 'Layout'), entry('b', 'Layout'), entry('c', 'Buttons')],
    spec: {
      components: [
        component('a'),
        component('c', { attrs: 2, vars: 3, rules: ['panux/x'], states: ['idle', 'pending', 'done'] }),
        component('d', { attrs: 1, vars: 1, rules: ['panux/x', 'panux/a'], invalid: true }),
        component('e', { invalid: true }),
      ],
    },
    budgets: {
      'dist/index.js': 99999,
      'dist/a.js': 500,
      'dist/a.cjs': 700,
      'dist/c.js': 1500,
      'dist/c.css': 3000,
    },
  });

  it('counts registry components and groups them by category in registry order', () => {
    expect(facts.componentCount).toBe(3);
    expect(facts.categories.map((c) => [c.name, c.count])).toEqual([
      ['Layout', 2],
      ['Buttons', 1],
    ]);
    expect(facts.categories[1]?.components[0]).toEqual({
      slug: 'c',
      name: 'C',
      href: '/docs/components/c',
    });
  });

  it('totals the spec entries, data attributes, CSS variables and distinct lint rules', () => {
    expect(facts.specEntryCount).toBe(4);
    expect(facts.dataAttributeCount).toBe(6);
    expect(facts.cssVariableCount).toBe(4);
    expect(facts.lintRuleNames).toEqual(['panux/a', 'panux/x']);
  });

  it('reads the size budgets, leaving the barrel out of the largest budget', () => {
    expect(facts.size).toEqual({
      budgetedFileCount: 5,
      largestBudget: { file: 'dist/c.js', bytes: 1500 },
    });
  });

  it('takes the lifecycle states and components from the data-state values that include pending', () => {
    expect(facts.lifecycle).toEqual({
      states: ['idle', 'pending', 'done'],
      components: [{ slug: 'c', name: 'C' }],
    });
  });

  it('takes the validation components from the entries that list data-invalid, in spec order', () => {
    expect(facts.validation.components).toEqual([
      { slug: 'd', name: 'D' },
      { slug: 'e', name: 'E' },
    ]);
  });

  it('lists no validation component when no entry lists data-invalid', () => {
    const none = deriveFacts({
      registry: [entry('a', 'Layout')],
      spec: { components: [component('a', { attrs: 2 })] },
      budgets: {},
    });
    expect(none.validation.components).toEqual([]);
  });
});

describe('deriveFacts: a category with no registry entry does not exist', () => {
  const derive = (registry: ComponentRegistryEntry[]) =>
    deriveFacts({ registry, spec: { components: [] }, budgets: {} });

  it('lists no Forms category while the registry has no Forms entry', () => {
    const facts = derive([entry('a', 'Layout'), entry('c', 'Buttons')]);
    expect(facts.categories.map((category) => category.name)).toEqual(['Layout', 'Buttons']);
    expect(facts.categories.every((category) => category.count > 0)).toBe(true);
  });

  it('adds Forms, in registry order, as soon as an entry carries it', () => {
    const facts = derive([entry('a', 'Layout'), entry('i', 'Forms'), entry('u', 'Utilities')]);
    expect(facts.categories.map((category) => [category.name, category.count])).toEqual([
      ['Layout', 1],
      ['Forms', 1],
      ['Utilities', 1],
    ]);
  });
});

describe('loadFacts (real files)', () => {
  const facts = loadFacts();
  const registry = JSON.parse(
    readFileSync(join(process.cwd(), 'lib', 'component-registry.json'), 'utf8'),
  ) as unknown[];
  const spec = JSON.parse(
    readFileSync(join(process.cwd(), '.generated', 'panux.spec.json'), 'utf8'),
  ) as { components: unknown[] };
  const budgets = JSON.parse(
    readFileSync(join(process.cwd(), '..', '..', 'packages', 'react', 'size-budgets.json'), 'utf8'),
  ) as Record<string, number>;

  it('matches the registry, the generated spec and the size budgets on disk', () => {
    expect(facts.componentCount).toBe(registry.length);
    expect(facts.categories.reduce((n, c) => n + c.count, 0)).toBe(registry.length);
    expect(facts.specEntryCount).toBe(spec.components.length);
    expect(facts.size.budgetedFileCount).toBe(Object.keys(budgets).length);
  });

  it('reports the largest budget by sorting size-budgets.json, not by the implementation', () => {
    const sorted = Object.entries(budgets)
      .filter(([file]) => /^dist\/[^/]+\.js$/.test(file) && file !== 'dist/index.js')
      .sort(([, a], [, b]) => b - a);
    expect(sorted.length).toBeGreaterThan(0);
    expect(facts.size.largestBudget).toEqual({ file: sorted[0]?.[0], bytes: sorted[0]?.[1] });
  });

  it('lists the lifecycle components exactly as the props tables name onAction', () => {
    const tables = JSON.parse(
      readFileSync(join(process.cwd(), '.generated', 'props-tables.json'), 'utf8'),
    ) as Record<string, { props: Record<string, unknown> }>;
    // A compound component's table is keyed by its part (`FormRoot`), the spec entry by the component (`Form`).
    const withOnAction = Object.keys(tables)
      .filter((name) => 'onAction' in tables[name]!.props)
      .map((name) => name.replace(/Root$/, ''));
    const fromFacts = facts.lifecycle.components.map((c) => c.name.replace(/\s+/g, ''));
    expect(fromFacts.sort()).toEqual(withOnAction.sort());
    expect(facts.lifecycle.states).toEqual(['idle', 'pending', 'success', 'error']);
  });

  it('lists the validation components exactly as the spec lists data-invalid, never a typed list', () => {
    const entries = (spec.components as { name: string; dataAttributes: { name: string }[] }[]).filter(
      (c) => c.dataAttributes.some((a) => a.name === 'data-invalid'),
    );
    expect(facts.validation.components.map((c) => c.name)).toEqual(entries.map((c) => c.name));
    expect(facts.validation.components.length).toBeGreaterThan(0);
    // data-invalid is the Field contract: every such entry is a Forms component.
    const registryEntries = registry as { slug: string; category: string }[];
    for (const c of facts.validation.components) {
      expect(registryEntries.find((r) => r.slug === c.slug)?.category, c.slug).toBe('Forms');
    }
  });

  it('uses only sample variables that the token CSS defines', () => {
    const tokens = readFileSync(
      join(process.cwd(), '..', '..', 'packages', 'tokens', 'dist', 'index.css'),
      'utf8',
    );
    for (const name of SAMPLE_VARIABLES) {
      expect(tokens, name).toMatch(new RegExp(`${name}:`));
    }
  });

  it('links every inventory entry to its docs page', () => {
    for (const category of facts.categories) {
      for (const item of category.components) {
        expect(item.href).toBe(`/docs/components/${item.slug}`);
      }
    }
  });
});

describe('formatKilobytes', () => {
  it('formats bytes as kB with one decimal', () => {
    expect(formatKilobytes(4040)).toBe('4.0 kB');
    expect(formatKilobytes(5460)).toBe('5.5 kB');
  });
});
