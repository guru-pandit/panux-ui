import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ICON_DEFAULTS, iconRecipe, iconSeeds, iconVars } from './Icon.css';

/**
 * Static recipe-contract test for `Icon`. The built-CSS proof (default size at
 * (0,0,0), explicit sizes at (0,2,0), mirror scoped to [dir=rtl], currentColor
 * only) lives in `../../scripts/verify-css-data-display.test.ts`.
 */
describe('Icon component-token contract (Icon.css.ts)', () => {
  it('emits exactly the one --panux-icon-size var, hash-free', () => {
    expect(iconVars).toEqual({ size: 'var(--panux-icon-size)' });
  });

  it('seeds the default size at 1em (inherit the text size)', () => {
    expect(iconSeeds.size).toBe('1em');
  });
});

describe('Icon recipe axes (Icon.css.ts)', () => {
  it('has exactly the size axis (no colorScheme, no variant, no radius)', () => {
    expect(Object.keys(iconRecipe.classNames.variants)).toEqual(['size']);
  });

  it('size steps are inherit, sm, md and lg, each a distinct class', () => {
    const steps = iconRecipe.classNames.variants.size;
    expect(Object.keys(steps).sort()).toEqual(['inherit', 'lg', 'md', 'sm']);
    expect(new Set(Object.values(steps)).size).toBe(4);
  });

  it('defaultVariants live in the recipe', () => {
    expect(ICON_DEFAULTS).toEqual({ size: 'inherit' });
    expect(iconRecipe()).toBe(iconRecipe({ size: 'inherit' }));
  });
});

describe('Icon paint stays an svg attribute (Icon.css.ts)', () => {
  // jsdom applies no stylesheets, so the override cannot be observed through a render. The proof is
  // structural: the recipe declares no `fill` or `stroke` property (a CSS declaration beats an svg
  // presentation attribute even at zero specificity), and the built CSS guard in
  // scripts/verify-css-data-display.test.ts pins the same on the real build.
  it('the recipe source declares no fill or stroke property', () => {
    const source = readFileSync(join(__dirname, 'Icon.css.ts'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '');
    expect(source).not.toMatch(/\b(?:fill|stroke)\w*\s*:/);
  });
});

describe('Icon mirror follows the nearest dir (Icon.css.ts)', () => {
  // The built-CSS guard (scripts/verify-css-data-display.test.ts, rule "rtl") pins the reset on the real build; this
  // is the structural pin on the source: a dir="ltr" island inside an RTL page resets the flip.
  it('declares a [dir=rtl] [dir=ltr] reset with transform: none', () => {
    const source = readFileSync(join(__dirname, 'Icon.css.ts'), 'utf8');
    expect(source).toMatch(
      /'\[dir=rtl\] \[dir=ltr\] &:is\(\[data-mirror\], \[data-panux-icon-mirror\]\)'/,
    );
    expect(source).toMatch(/transform: 'none'/);
  });
});

describe('Icon is inline by default (Icon.css.ts)', () => {
  // ISSUE-D2-4: a reset's `display: block` broke the line of an inline Icon. The built-CSS guard (rule "inline")
  // pins it on the real build; this is the structural pin on the source.
  it('the zero-specificity base rule sets display: inline-block and an em vertical-align', () => {
    const source = readFileSync(join(__dirname, 'Icon.css.ts'), 'utf8');
    const base = source.slice(
      source.indexOf("':where(&)'"),
      source.indexOf('// Mirror only in RTL'),
    );
    expect(base).toMatch(/display: 'inline-block'/);
    expect(base).toMatch(/verticalAlign: '-?[\d.]+em'/);
    // Never above zero specificity: the explicit sizes (`&&`) set size only.
    const variants = source.slice(source.indexOf('variants: {'));
    expect(variants).not.toMatch(/display|verticalAlign/);
  });
});
