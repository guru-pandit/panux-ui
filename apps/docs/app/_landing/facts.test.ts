import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ComponentRegistryEntry } from '../../lib/component-registry';
import { deriveFacts, formatKilobytes, loadFacts } from './facts';

const entry = (
  slug: string,
  category: ComponentRegistryEntry['category'],
): ComponentRegistryEntry => ({ slug, name: slug.toUpperCase(), category, description: '' });

const component = (
  slug: string,
  counts: { attrs?: number; vars?: number; rules?: string[] } = {},
) => ({
  slug,
  dataAttributes: Array.from({ length: counts.attrs ?? 0 }),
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
        component('c', { attrs: 2, vars: 3, rules: ['panux/x'] }),
        component('d', { attrs: 1, vars: 1, rules: ['panux/x', 'panux/a'] }),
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
    expect(facts.specEntryCount).toBe(3);
    expect(facts.dataAttributeCount).toBe(3);
    expect(facts.cssVariableCount).toBe(4);
    expect(facts.lintRuleNames).toEqual(['panux/a', 'panux/x']);
  });

  it('reads the size budgets, leaving the barrel out of the largest JS entry', () => {
    expect(facts.size).toEqual({
      budgetedFileCount: 5,
      jsEntryCount: 2,
      largestJs: { file: 'dist/c.js', bytes: 1500 },
    });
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
    expect(facts.size.largestJs?.bytes).toBe(
      Math.max(
        ...Object.entries(budgets)
          .filter(([file]) => file.endsWith('.js') && file !== 'dist/index.js')
          .map(([, bytes]) => bytes),
      ),
    );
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
