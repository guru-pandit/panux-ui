import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TABLE_DEFAULTS, tableRootRecipe, tableSeeds, tableVars } from './Table.css';

/**
 * Static recipe-contract test for `Table`. The built-CSS proof (logical properties,
 * forced colours, status-row visibility, sticky scope, the target floor only on the sort
 * button, no transition, no `:has()`) lives in
 * `../../scripts/verify-css-data-display.test.ts`.
 */
describe('Table component-token contract (Table.css.ts)', () => {
  it('emits only --panux-table-* variables, hash-free', () => {
    for (const value of Object.values(tableVars))
      expect(value).toMatch(/^var\(--panux-table-[a-z]+(-[a-z]+)*\)$/);
  });

  it('declares exactly the eleven pinned variables', () => {
    expect(Object.values(tableVars).sort()).toEqual(
      [
        'bg',
        'border-color',
        'radius',
        'cell-padding-block',
        'cell-padding-inline',
        'font-size',
        'header-bg',
        'row-border-color',
        'stripe-bg',
        'sticky-top',
        'scroll-max-block-size',
      ]
        .map((name) => `var(--panux-table-${name})`)
        .sort(),
    );
  });

  it('the sticky offset defaults to 0 and the scroll area has no height cap by default', () => {
    expect(tableSeeds.stickyTop).toBe('0');
    expect(tableSeeds.scrollMaxBlockSize).toBe('none');
  });
});

describe('Table recipe axes (Table.css.ts)', () => {
  it('has exactly the variant, size and radius axes', () => {
    expect(Object.keys(tableRootRecipe.classNames.variants).sort()).toEqual([
      'radius',
      'size',
      'variant',
    ]);
  });

  it('every step is its own class and the defaults live in the recipe', () => {
    for (const axis of Object.values(tableRootRecipe.classNames.variants)) {
      const names = Object.values(axis);
      expect(new Set(names).size).toBe(names.length);
    }
    expect(TABLE_DEFAULTS).toEqual({ variant: 'plain', size: 'md', radius: 'md' });
    expect(tableRootRecipe()).toBe(tableRootRecipe(TABLE_DEFAULTS));
  });
});

describe('Table source pins (Table.css.ts)', () => {
  const source = readFileSync(join(__dirname, 'Table.css.ts'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  it('uses the separate border model and never :has() or a transition', () => {
    expect(source).toMatch(/borderCollapse: 'separate'/);
    expect(source).not.toMatch(/:has\(/);
    expect(source).not.toMatch(/transition/);
  });

  it('keeps the shared Prose factories as the source of the Root, cell and caption rules', () => {
    expect(source).toMatch(/tableRoot\(/);
    expect(source).toMatch(/tableCell\(/);
    expect(source).toMatch(/tableHeaderCell\(/);
    expect(source).toMatch(/tableCaption\(/);
  });

  it('stripes and the bottom edge skip status rows through the `of :not([data-panux-table-status])` form', () => {
    expect(source).toMatch(/tr:nth-child\(even of \$\{notStatus\}\) > \*/);
    expect(source).toMatch(/tr:nth-last-child\(1 of \$\{visible\}\)/);
    // A plain last-child would count a hidden status row as the last row (a double bottom line).
    expect(source).not.toMatch(/tbody, tfoot\):last-child > tr:last-child/);
    expect(source).not.toMatch(/tr:nth-child\(even\)/);
  });

  it('the bottom-edge rules are emitted once per Root status, the showing status row joining the list', () => {
    expect(source).toMatch(/for \(const status of COLLECTION_STATUSES\)/);
    expect(source).toMatch(/`\$\{notStatus\}, \[\$\{STATUS_ATTR\}='\$\{status\}'\]`/);
  });
});
