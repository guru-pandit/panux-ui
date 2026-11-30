import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { componentRegistry, type ComponentRegistryEntry } from '../../lib/component-registry';

/**
 * Every number and name the landing page states about what ships today, derived
 * at build time from three sources and never typed by hand
 * (docs-page-pattern.md section 9):
 *
 * - the docs component registry (`lib/component-registry.json`): the inventory
 *   and its counts per category;
 * - `.generated/panux.spec.json` (written by `scripts/generate-spec.mjs` before
 *   every dev, build and test run): documented data attributes, CSS variables
 *   and lint rules;
 * - `packages/react/size-budgets.json`: the per-file bundle budgets.
 *
 * Server only: it reads files with `node:fs`. `deriveFacts` is pure so a test
 * can feed it fixtures; `loadFacts` reads the real files, relative to the
 * docs app root (the working directory of `next build` and of vitest).
 */

interface SpecDataAttribute {
  name: string;
  values?: string[];
}

interface SpecComponent {
  slug: string;
  name: string;
  dataAttributes: SpecDataAttribute[];
  cssVariables: unknown[];
  keyboard: unknown[];
  lintRules: string[];
}

export interface SpecInput {
  components: SpecComponent[];
}

export type BudgetsInput = Record<string, number>;

export interface InventoryCategory {
  name: string;
  count: number;
  components: { slug: string; name: string; href: string }[];
}

export interface LandingFacts {
  /** Components in the docs registry (each has a page and an index card). */
  componentCount: number;
  /** Registry categories in canonical order, each with its components. */
  categories: InventoryCategory[];
  /** Entries in `panux.spec.json` (the registry components plus the theme entries). */
  specEntryCount: number;
  dataAttributeCount: number;
  cssVariableCount: number;
  /** Distinct ESLint rule names referenced by the spec. */
  lintRuleNames: string[];
  size: {
    /** Files with a size budget (JS, CJS and CSS). */
    budgetedFileCount: number;
    /**
     * The ESM JS entry (the barrel excluded) with the largest budget, in bytes
     * (brotli). A budget is a limit, not a measured size.
     */
    largestBudget: { file: string; bytes: number } | null;
  };
  /**
   * The action lifecycle as the spec documents it: the `data-state` values and
   * the components that render them (those with a `pending` state).
   */
  lifecycle: { states: string[]; components: { slug: string; name: string }[] };
  /**
   * The components whose spec entry lists a `data-invalid` data attribute, in spec
   * order: the ones that expose validity to a style hook.
   */
  validation: { components: { slug: string; name: string }[] };
}

export function deriveFacts(input: {
  registry: readonly ComponentRegistryEntry[];
  spec: SpecInput;
  budgets: BudgetsInput;
}): LandingFacts {
  const { registry, spec, budgets } = input;

  const byCategory = new Map<string, InventoryCategory>();
  for (const entry of registry) {
    let category = byCategory.get(entry.category);
    if (!category) {
      category = { name: entry.category, count: 0, components: [] };
      byCategory.set(entry.category, category);
    }
    category.components.push({
      slug: entry.slug,
      name: entry.name,
      href: `/docs/components/${entry.slug}`,
    });
    category.count += 1;
  }

  const sum = (pick: (component: SpecComponent) => number) =>
    spec.components.reduce((total, component) => total + pick(component), 0);

  const jsEntries = Object.entries(budgets).filter(
    ([file]) => file.endsWith('.js') && file !== 'dist/index.js',
  );
  let largestBudget: LandingFacts['size']['largestBudget'] = null;
  for (const [file, bytes] of jsEntries) {
    if (largestBudget === null || bytes > largestBudget.bytes) largestBudget = { file, bytes };
  }

  const lifecycleComponents: LandingFacts['lifecycle']['components'] = [];
  let lifecycleStates: string[] = [];
  for (const component of spec.components) {
    const state = component.dataAttributes.find(
      (attribute) => attribute.name === 'data-state' && attribute.values?.includes('pending'),
    );
    if (!state?.values) continue;
    if (lifecycleStates.length === 0) lifecycleStates = [...state.values];
    lifecycleComponents.push({ slug: component.slug, name: component.name });
  }

  const validationComponents = spec.components
    .filter((component) =>
      component.dataAttributes.some((attribute) => attribute.name === 'data-invalid'),
    )
    .map((component) => ({ slug: component.slug, name: component.name }));

  return {
    componentCount: registry.length,
    categories: [...byCategory.values()],
    specEntryCount: spec.components.length,
    dataAttributeCount: sum((component) => component.dataAttributes.length),
    cssVariableCount: sum((component) => component.cssVariables.length),
    lintRuleNames: [...new Set(spec.components.flatMap((component) => component.lintRules))].sort(),
    size: {
      budgetedFileCount: Object.keys(budgets).length,
      largestBudget,
    },
    lifecycle: { states: lifecycleStates, components: lifecycleComponents },
    validation: { components: validationComponents },
  };
}

/** Reads the real spec and size budgets. `root` is the docs app directory. */
export function loadFacts(root: string = process.cwd()): LandingFacts {
  const spec = JSON.parse(
    readFileSync(join(root, '.generated', 'panux.spec.json'), 'utf8'),
  ) as SpecInput;
  const budgets = JSON.parse(
    readFileSync(join(root, '..', '..', 'packages', 'react', 'size-budgets.json'), 'utf8'),
  ) as BudgetsInput;
  return deriveFacts({ registry: componentRegistry, spec, budgets });
}

/** Kilobytes with one decimal for a byte count, for example `4.0 kB`. */
export function formatKilobytes(bytes: number): string {
  return `${(bytes / 1000).toFixed(1)} kB`;
}

/** Token names the landing page shows as examples; `facts.test.ts` checks each is defined in the token CSS. */
export const SAMPLE_VARIABLES = [
  '--panux-accent-solid',
  '--panux-bg-canvas',
  '--panux-radius-md',
  '--panux-space-4',
  '--panux-control-height-md',
] as const;
