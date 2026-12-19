import { colorVars, staticVars } from '@panux-ui/tokens';
import { describe, expect, it } from 'vitest';
import {
  LIST_DEFAULTS,
  listIndicatorRecipe,
  listItemRecipe,
  listRootRecipe,
  listSeeds,
  listVars,
} from './List.css';

/**
 * Static recipe-contract test for `List`. The real-build proof (declarations, forced
 * colours, logical properties, the G-P11 cover of Prose's list rules, the R3 reset
 * inside Prose) lives in `../../scripts/verify-css-data-display.test.ts` and
 * `verify-css-scoping.test.ts`.
 */
describe('List component-token contract (List.css.ts)', () => {
  it('emits exactly the seven approved --panux-list-* vars, hash-free', () => {
    expect({ ...listVars }).toEqual({
      gap: 'var(--panux-list-gap)',
      indent: 'var(--panux-list-indent)',
      markerColor: 'var(--panux-list-marker-color)',
      dividerColor: 'var(--panux-list-divider-color)',
      indicatorGap: 'var(--panux-list-indicator-gap)',
      fontSize: 'var(--panux-list-font-size)',
      lineHeight: 'var(--panux-list-line-height)',
    });
  });

  it('every var name matches --panux-list-<kebab-token>, no hash suffix', () => {
    for (const value of Object.values(listVars)) {
      expect(value).toMatch(/^var\(--panux-list-[a-z]+(-[a-z]+)*\)$/);
    }
  });

  it('seeds the list from the same tokens Prose uses for ul, ol and li::marker', () => {
    expect(listSeeds.indent).toBe(staticVars.space['6']);
    expect(listSeeds.markerColor).toBe(colorVars.fg.muted);
    expect(listSeeds.dividerColor).toBe(colorVars.border.default);
    expect(listSeeds.gap).toBe(staticVars.space['2']);
    expect(listSeeds.fontSize).toBe(staticVars.font.size.md);
  });
});

describe('List recipe axes (List.css.ts)', () => {
  it('Root has exactly the ordered, variant, size and marker axes (no colorScheme, no radius)', () => {
    expect(Object.keys(listRootRecipe.classNames.variants).sort()).toEqual([
      'marker',
      'ordered',
      'size',
      'variant',
    ]);
  });

  it('axis steps are exactly the approved ones', () => {
    const v = listRootRecipe.classNames.variants;
    expect(Object.keys(v.variant).sort()).toEqual(['divided', 'plain']);
    expect(Object.keys(v.size).sort()).toEqual(['lg', 'md', 'sm']);
    expect(Object.keys(v.marker).sort()).toEqual(['default', 'none']);
    expect(Object.keys(v.ordered).sort()).toEqual(['false', 'true']);
  });

  it('every step of the visual axes produces a distinct class name', () => {
    for (const axis of ['variant', 'size', 'marker'] as const) {
      const names = Object.values(listRootRecipe.classNames.variants[axis]);
      expect(new Set(names).size).toBe(names.length);
    }
  });

  it('Item and Indicator have no axes', () => {
    expect(Object.keys(listItemRecipe.classNames.variants)).toEqual([]);
    expect(Object.keys(listIndicatorRecipe.classNames.variants)).toEqual([]);
  });

  it('LIST_DEFAULTS is unordered, plain, md and default markers, and equals the no-args recipe call', () => {
    expect(LIST_DEFAULTS).toEqual({
      ordered: false,
      variant: 'plain',
      size: 'md',
      marker: 'default',
    });
    expect(listRootRecipe()).toBe(listRootRecipe({ ...LIST_DEFAULTS }));
    expect(listRootRecipe()).not.toBe(listRootRecipe({ ordered: true }));
    expect(listRootRecipe()).not.toBe(listRootRecipe({ variant: 'divided' }));
    expect(listRootRecipe()).not.toBe(listRootRecipe({ size: 'lg' }));
    expect(listRootRecipe()).not.toBe(listRootRecipe({ marker: 'none' }));
  });
});
