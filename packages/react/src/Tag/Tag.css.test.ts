import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TAG_DEFAULTS, tagRootRecipe, tagSeeds, tagVars } from './Tag.css';

/**
 * Static recipe-contract test for `Tag`. The built-CSS proof (logical properties,
 * forced colours, the target floor only on the remove part, no `:has()` and no Root dim)
 * lives in `../../scripts/verify-css-data-display.test.ts`.
 */
describe('Tag component-token contract (Tag.css.ts)', () => {
  it('emits only --panux-tag-* variables, hash-free', () => {
    for (const value of Object.values(tagVars))
      expect(value).toMatch(/^var\(--panux-tag-[a-z]+(-[a-z]+)*\)$/);
  });

  it('declares the ten public variables of the plan', () => {
    for (const key of [
      'bg',
      'fg',
      'borderColor',
      'radius',
      'height',
      'paddingInline',
      'gap',
      'fontSize',
      'maxInlineSize',
      'removeSize',
    ] as const)
      expect(tagVars[key]).toBe(
        `var(--panux-tag-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)})`,
      );
  });

  it('the label may grow to the container by default (max inline size 100%)', () => {
    expect(tagSeeds.maxInlineSize).toBe('100%');
  });
});

describe('Tag recipe axes (Tag.css.ts)', () => {
  it('has exactly the variant, size, colorScheme and radius axes', () => {
    expect(Object.keys(tagRootRecipe.classNames.variants).sort()).toEqual([
      'colorScheme',
      'radius',
      'size',
      'variant',
    ]);
  });

  it('every step is its own class and the defaults live in the recipe', () => {
    for (const axis of Object.values(tagRootRecipe.classNames.variants)) {
      const names = Object.values(axis);
      expect(new Set(names).size).toBe(names.length);
    }
    expect(TAG_DEFAULTS).toEqual({
      variant: 'subtle',
      size: 'md',
      colorScheme: 'neutral',
      radius: 'md',
    });
    expect(tagRootRecipe()).toBe(tagRootRecipe(TAG_DEFAULTS));
  });
});

describe('Tag source pins (Tag.css.ts)', () => {
  const source = readFileSync(join(__dirname, 'Tag.css.ts'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
  const slice = (from: string, to: string) =>
    source.slice(source.indexOf(from), source.indexOf(to));

  it('the label has a line height above 1 beside overflow hidden (descenders are not clipped)', () => {
    const label = slice('export const tagLabelRecipe', 'const removeBase');
    expect(label).toMatch(/overflow: 'hidden'/);
    expect(label).toMatch(/lineHeight: 1\.[1-9]/);
  });

  it('the Root is never dimmed and no rule depends on :has() (a dimmed Root fails contrast)', () => {
    expect(source).not.toMatch(/:has\(/);
    expect(slice('export const tagRootRecipe', 'export const tagLabelRecipe')).not.toMatch(
      /opacity/,
    );
  });

  it('the remove focus ring is drawn inside the button (negative offset equal to the ring width)', () => {
    expect(source).toMatch(/outlineOffset: `calc\(\$\{staticVars\.focusRing\.width\} \* -1\)`/);
  });
});
