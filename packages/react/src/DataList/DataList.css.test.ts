import { colorVars, staticVars } from '@panux-ui/tokens';
import { describe, expect, it } from 'vitest';
import {
  DATA_LIST_DEFAULTS,
  dataListItemRecipe,
  dataListLabelRecipe,
  dataListRootRecipe,
  dataListSeeds,
  dataListValueRecipe,
  dataListVars,
} from './DataList.css';

/**
 * Static recipe-contract test for `DataList`. The real-build proof (declarations,
 * forced colours, logical properties, the opt-in container, the G-P11 cover of Prose's
 * dl, dt and dd rules, the R3 reset inside Prose) lives in
 * `../../scripts/verify-css-data-display.test.ts` and `verify-css-scoping.test.ts`.
 */
describe('DataList component-token contract (DataList.css.ts)', () => {
  it('emits exactly the seven --panux-data-list-* vars, hash-free', () => {
    expect({ ...dataListVars }).toEqual({
      gap: 'var(--panux-data-list-gap)',
      columnGap: 'var(--panux-data-list-column-gap)',
      rule: 'var(--panux-data-list-rule)',
      labelWidth: 'var(--panux-data-list-label-width)',
      labelColor: 'var(--panux-data-list-label-color)',
      fontSize: 'var(--panux-data-list-font-size)',
      lineHeight: 'var(--panux-data-list-line-height)',
    });
  });

  it('every var name matches --panux-data-list-<kebab-token>, no hash suffix', () => {
    for (const value of Object.values(dataListVars)) {
      expect(value).toMatch(/^var\(--panux-data-list-[a-z]+(-[a-z]+)*\)$/);
    }
  });

  it('seeds from tokens', () => {
    expect(dataListSeeds.gap).toBe(staticVars.space['3']);
    expect(dataListSeeds.columnGap).toBe(staticVars.space['4']);
    expect(dataListSeeds.rule).toBe(colorVars.border.default);
    expect(dataListSeeds.labelColor).toBe(colorVars.fg.muted);
    expect(dataListSeeds.fontSize).toBe(staticVars.font.size.md);
  });
});

describe('DataList recipe axes (DataList.css.ts)', () => {
  it('Root has exactly the orientation, variant and size axes (no colorScheme, no radius)', () => {
    expect(Object.keys(dataListRootRecipe.classNames.variants).sort()).toEqual([
      'orientation',
      'size',
      'variant',
    ]);
  });

  it('axis steps are exactly the approved ones', () => {
    const v = dataListRootRecipe.classNames.variants;
    expect(Object.keys(v.orientation).sort()).toEqual(['horizontal', 'vertical']);
    expect(Object.keys(v.variant).sort()).toEqual(['divided', 'plain']);
    expect(Object.keys(v.size).sort()).toEqual(['lg', 'md', 'sm']);
  });

  it('every step with declarations produces a distinct class name', () => {
    const v = dataListRootRecipe.classNames.variants;
    expect(new Set(Object.values(v.size)).size).toBe(3);
    expect(v.variant.divided).not.toBe(v.variant.plain);
    expect(v.orientation.horizontal).not.toBe(v.orientation.vertical);
  });

  it('Item, Label and Value have no axes', () => {
    for (const r of [dataListItemRecipe, dataListLabelRecipe, dataListValueRecipe]) {
      expect(Object.keys(r.classNames.variants)).toEqual([]);
    }
  });

  it('DATA_LIST_DEFAULTS is vertical, plain, md and equals the no-args recipe call', () => {
    expect(DATA_LIST_DEFAULTS).toEqual({ orientation: 'vertical', variant: 'plain', size: 'md' });
    expect(dataListRootRecipe()).toBe(dataListRootRecipe({ ...DATA_LIST_DEFAULTS }));
    expect(dataListRootRecipe()).not.toBe(dataListRootRecipe({ orientation: 'horizontal' }));
    expect(dataListRootRecipe()).not.toBe(dataListRootRecipe({ variant: 'divided' }));
    expect(dataListRootRecipe()).not.toBe(dataListRootRecipe({ size: 'lg' }));
  });
});
