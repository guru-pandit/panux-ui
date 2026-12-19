import { colorVars, staticVars } from '@panux-ui/tokens';
import { describe, expect, it } from 'vitest';
import { KBD_DEFAULTS, kbdRecipe, kbdSeeds, kbdVars } from './Kbd.css';

/**
 * Static recipe-contract test for `Kbd`. The real-build proof (declarations, forced
 * colours, logical properties, the G-P11 cover of Prose's kbd rule) lives in
 * `../../scripts/verify-css-data-display.test.ts` and `verify-css-scoping.test.ts`.
 */
describe('Kbd component-token contract (Kbd.css.ts)', () => {
  it('emits exactly the eight approved --panux-kbd-* vars, hash-free', () => {
    expect(kbdVars).toEqual({
      color: 'var(--panux-kbd-color)',
      background: 'var(--panux-kbd-background)',
      borderColor: 'var(--panux-kbd-border-color)',
      borderWidth: 'var(--panux-kbd-border-width)',
      edgeWidth: 'var(--panux-kbd-edge-width)',
      radius: 'var(--panux-kbd-radius)',
      paddingInline: 'var(--panux-kbd-padding-inline)',
      fontSize: 'var(--panux-kbd-font-size)',
    });
  });

  it('every var name matches --panux-kbd-<kebab-token>, no hash suffix', () => {
    for (const value of Object.values(kbdVars)) {
      expect(value).toMatch(/^var\(--panux-kbd-[a-z]+(-[a-z]+)*\)$/);
    }
  });

  it('seeds the key from the same tokens Prose uses for the kbd element', () => {
    expect(kbdSeeds.color).toBe(colorVars.fg.default);
    expect(kbdSeeds.background).toBe(colorVars.bg.subtle);
    expect(kbdSeeds.borderColor).toBe(colorVars.border.default);
    expect(kbdSeeds.borderWidth).toBe(staticVars.borderWidth.hairline);
    expect(kbdSeeds.edgeWidth).toBe(staticVars.borderWidth.thin);
    expect(kbdSeeds.radius).toBe(staticVars.radius.sm);
    expect(kbdSeeds.paddingInline).toBe(staticVars.space['1']);
  });
});

describe('Kbd recipe axes (Kbd.css.ts)', () => {
  it('has exactly the variant and size axes (no radius, no colorScheme)', () => {
    expect(Object.keys(kbdRecipe.classNames.variants).sort()).toEqual(['size', 'variant']);
  });

  it('variant steps are exactly raised, outline and subtle; size steps sm, md and lg', () => {
    expect(Object.keys(kbdRecipe.classNames.variants.variant).sort()).toEqual([
      'outline',
      'raised',
      'subtle',
    ]);
    expect(Object.keys(kbdRecipe.classNames.variants.size).sort()).toEqual(['lg', 'md', 'sm']);
  });

  it('every step produces a distinct class name', () => {
    for (const axis of ['variant', 'size'] as const) {
      const names = Object.values(kbdRecipe.classNames.variants[axis]);
      expect(new Set(names).size).toBe(names.length);
    }
  });

  it('KBD_DEFAULTS is raised and md, and equals the no-args recipe call', () => {
    expect(KBD_DEFAULTS).toEqual({ variant: 'raised', size: 'md' });
    expect(kbdRecipe()).toBe(kbdRecipe({ variant: 'raised', size: 'md' }));
    expect(kbdRecipe()).not.toBe(kbdRecipe({ variant: 'outline' }));
    expect(kbdRecipe()).not.toBe(kbdRecipe({ size: 'lg' }));
  });
});
