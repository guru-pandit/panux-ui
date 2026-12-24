import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SKELETON_DEFAULTS, skeletonRecipe, skeletonSeeds, skeletonVars } from './Skeleton.css';

/**
 * Static recipe-contract test for `Skeleton`. The built-CSS proof (logical properties, literal period,
 * reduced-motion stop, GrayText edge, pinned variable list, no gradient) lives in
 * `../../scripts/verify-css-feedback.test.ts`.
 */
const source = readFileSync(join(__dirname, 'Skeleton.css.ts'), 'utf8');
const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

describe('Skeleton component-token contract (Skeleton.css.ts)', () => {
  it('emits exactly the bg, radius, inline-size and block-size vars, hash-free', () => {
    expect(skeletonVars).toEqual({
      bg: 'var(--panux-skeleton-bg)',
      radius: 'var(--panux-skeleton-radius)',
      inlineSize: 'var(--panux-skeleton-inline-size)',
      blockSize: 'var(--panux-skeleton-block-size)',
    });
  });

  it('seeds a full-width, one-line box in the neutral fill', () => {
    expect(skeletonSeeds.inlineSize).toBe('100%');
    expect(skeletonSeeds.blockSize).toBe('1em');
    expect(skeletonSeeds.bg).toBe('var(--panux-neutral-bg)');
    expect(skeletonSeeds.radius).toContain('--panux-radius-md');
  });
});

describe('Skeleton recipe axes (Skeleton.css.ts)', () => {
  it('has exactly the variant and radius axes (loading is a prop, not an axis)', () => {
    expect(Object.keys(skeletonRecipe.classNames.variants).sort()).toEqual(['radius', 'variant']);
  });

  it('variant is text, rect, circle and radius is none to full, each a distinct class', () => {
    const { variant, radius } = skeletonRecipe.classNames.variants;
    expect(Object.keys(variant).sort()).toEqual(['circle', 'rect', 'text']);
    expect(Object.keys(radius).sort()).toEqual(['full', 'lg', 'md', 'none', 'sm']);
    expect(new Set(Object.values(variant)).size).toBe(3);
    expect(new Set(Object.values(radius)).size).toBe(5);
  });

  it('defaultVariants live in the recipe', () => {
    expect(SKELETON_DEFAULTS).toEqual({ variant: 'rect', radius: 'md' });
    expect(skeletonRecipe()).toBe(skeletonRecipe({ variant: 'rect', radius: 'md' }));
  });
});

describe('Skeleton source rules (Skeleton.css.ts)', () => {
  it('declares its own opacity keyframes, no rotate and no gradient', () => {
    expect(code).toMatch(/keyframes\(\{ '50%': \{ opacity: 0\.5 \} \}\)/);
    expect(code).not.toMatch(/rotate\(/);
    expect(code).not.toMatch(/gradient\(/);
  });

  it('uses no hex colour, no data-state, no :has() and no physical property', () => {
    expect(code).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(code).not.toMatch(/data-state|:has\(/);
    expect(code).not.toMatch(
      /\b(?:margin|padding)(?:Left|Right|Top|Bottom)\b|\b(?:left|right|top|bottom|width|height|minWidth|minHeight)\s*:/,
    );
  });
});

describe('Skeleton hidden-children rule (Skeleton.css.ts)', () => {
  it('hides element children through `[data-loading] > *` with visibility and bare text through a transparent colour on the box', () => {
    // `> *` matches elements, never bare text nodes: text placed directly in a loading Skeleton is hidden
    // by `color: transparent` on the `[data-loading]` rule instead (this pin was inverted deliberately:
    // it used to forbid the colour and make the docs say to wrap text in an element).
    expect(code).toMatch(/globalStyle\(`\$\{skeletonRecipe\.classNames\.base\}\[data-loading\] > \*`/);
    expect(code).toMatch(/visibility: 'hidden'/);
    expect(code).toMatch(/'&\[data-loading\]': \{[^}]*color: 'transparent'/);
  });

  it('keeps the transparent text colour under forced colours (forcedColorAdjust none), with the GrayText edge', () => {
    expect(code).toMatch(/forcedColorAdjust: 'none'[\s\S]*?border: '1px solid GrayText'/);
  });
});

