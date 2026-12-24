import { describe, expect, it } from 'vitest';
import { componentRegistry, type ComponentRegistryEntry } from './component-registry';

describe('component registry categories', () => {
  it('accepts Forms as a category (type-level: this file is part of the docs typecheck)', () => {
    const entry: ComponentRegistryEntry = {
      slug: 'input',
      name: 'Input',
      category: 'Forms',
      description: 'x',
    };
    expect(entry.category).toBe('Forms');
  });

  it('accepts Data Display as a category (type-level: this file is part of the docs typecheck)', () => {
    const entry: ComponentRegistryEntry = {
      slug: 'card',
      name: 'Card',
      category: 'Data Display',
      description: 'x',
    };
    expect(entry.category).toBe('Data Display');
  });

  it('accepts Feedback as a category (type-level: this file is part of the docs typecheck)', () => {
    const entry: ComponentRegistryEntry = {
      slug: 'alert',
      name: 'Alert',
      category: 'Feedback',
      description: 'x',
    };
    expect(entry.category).toBe('Feedback');
  });

  it('rejects a category that is not in the union ("Form" is a typo of "Forms")', () => {
    const typo: ComponentRegistryEntry = {
      slug: 'input',
      name: 'Input',
      // @ts-expect-error "Form" is not a registry category; typecheck fails if the union ever accepts it
      category: 'Form',
      description: 'x',
    };
    expect(typo.slug).toBe('input');
  });

  it('keeps every registered entry inside the union at runtime', () => {
    const allowed = new Set(['Layout', 'Typography', 'Buttons', 'Forms', 'Data Display', 'Feedback', 'Utilities']);
    for (const entry of componentRegistry)
      expect(allowed.has(entry.category), entry.slug).toBe(true);
  });
});

describe('component registry category order', () => {
  // The docs-meta generator starts a new sidebar group whenever the category changes while
  // walking the array, so the array order IS the sidebar order: an interleaved category would
  // print its separator twice, and a category out of canonical order would move in the sidebar.
  const CANONICAL = ['Layout', 'Typography', 'Buttons', 'Forms', 'Data Display', 'Feedback', 'Utilities'] as const;

  it('lists each category as one contiguous run', () => {
    const runs: string[] = [];
    for (const entry of componentRegistry) {
      if (runs.at(-1) !== entry.category) runs.push(entry.category);
    }
    expect(runs, 'a category appears in two separate runs').toEqual([...new Set(runs)]);
  });

  it('keeps the categories in the canonical order (Forms after Buttons, Data Display after Forms, Feedback after Data Display, before Utilities), skipping any with no entry', () => {
    const present = [...new Set(componentRegistry.map((entry) => entry.category))];
    const expected = CANONICAL.filter((category) => present.includes(category));
    expect(present).toEqual(expected);
  });

  it('has unique slugs and non-empty names and descriptions', () => {
    const slugs = componentRegistry.map((entry) => entry.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const entry of componentRegistry) {
      expect(entry.name.trim(), entry.slug).not.toBe('');
      expect(entry.description.trim(), entry.slug).not.toBe('');
    }
  });
});
