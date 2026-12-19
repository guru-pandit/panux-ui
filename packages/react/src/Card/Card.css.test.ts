import { colorVars, staticVars } from '@panux-ui/tokens';
import { describe, expect, it } from 'vitest';
import {
  CARD_DEFAULTS,
  cardBodyRecipe,
  cardDescriptionRecipe,
  cardFooterRecipe,
  cardHeaderRecipe,
  cardRootRecipe,
  cardSeeds,
  cardTitleRecipe,
  cardVars,
} from './Card.css';

/**
 * Static recipe-contract test for `Card`. The real-build proof (declarations, forced
 * colours, logical properties, the stretched link and its lift, the focus ring and its
 * fallback, the G-P11 cover of Prose's headings and paragraphs) lives in
 * `../../scripts/verify-css-data-display.test.ts` and `verify-css-scoping.test.ts`.
 */
describe('Card component-token contract (Card.css.ts)', () => {
  it('emits exactly the eight --panux-card-* vars, hash-free', () => {
    expect({ ...cardVars }).toEqual({
      bg: 'var(--panux-card-bg)',
      borderColor: 'var(--panux-card-border-color)',
      shadow: 'var(--panux-card-shadow)',
      radius: 'var(--panux-card-radius)',
      padding: 'var(--panux-card-padding)',
      gap: 'var(--panux-card-gap)',
      titleSize: 'var(--panux-card-title-size)',
      footerBg: 'var(--panux-card-footer-bg)',
    });
    for (const value of Object.values(cardVars)) {
      expect(value).toMatch(/^var\(--panux-card-[a-z]+(-[a-z]+)*\)$/);
    }
  });

  it('seeds from tokens', () => {
    expect(cardSeeds.bg).toBe(colorVars.bg.canvas);
    expect(cardSeeds.borderColor).toBe(colorVars.border.default);
    expect(cardSeeds.radius).toBe(staticVars.radius.lg);
    expect(cardSeeds.padding).toBe(staticVars.space['4']);
    expect(cardSeeds.footerBg).toBe(colorVars.bg.subtle);
  });
});

describe('Card recipe axes (Card.css.ts)', () => {
  it('Root has exactly the variant, size and radius axes (no colorScheme)', () => {
    expect(Object.keys(cardRootRecipe.classNames.variants).sort()).toEqual([
      'radius',
      'size',
      'variant',
    ]);
  });

  it('axis steps are exactly the approved ones', () => {
    const v = cardRootRecipe.classNames.variants;
    expect(Object.keys(v.variant).sort()).toEqual(['elevated', 'outline', 'subtle']);
    expect(Object.keys(v.size).sort()).toEqual(['lg', 'md', 'sm']);
    expect(Object.keys(v.radius).sort()).toEqual(['full', 'lg', 'md', 'none', 'sm']);
  });

  it('every step produces a distinct class name', () => {
    const v = cardRootRecipe.classNames.variants;
    expect(new Set(Object.values(v.variant)).size).toBe(3);
    expect(new Set(Object.values(v.size)).size).toBe(3);
    expect(new Set(Object.values(v.radius)).size).toBe(5);
  });

  it('the other parts have no axes', () => {
    for (const r of [
      cardHeaderRecipe,
      cardTitleRecipe,
      cardDescriptionRecipe,
      cardBodyRecipe,
      cardFooterRecipe,
    ]) {
      expect(Object.keys(r.classNames.variants)).toEqual([]);
    }
  });

  it('CARD_DEFAULTS is outline, md, lg and equals the no-args recipe call', () => {
    expect(CARD_DEFAULTS).toEqual({ variant: 'outline', size: 'md', radius: 'lg' });
    expect(cardRootRecipe()).toBe(cardRootRecipe({ ...CARD_DEFAULTS }));
    expect(cardRootRecipe()).not.toBe(cardRootRecipe({ variant: 'elevated' }));
    expect(cardRootRecipe()).not.toBe(cardRootRecipe({ size: 'lg' }));
    expect(cardRootRecipe()).not.toBe(cardRootRecipe({ radius: 'full' }));
  });
});
