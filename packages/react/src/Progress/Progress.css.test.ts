import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { controlSchemes } from '../styles/control';
import { PROGRESS_DEFAULTS, progressRootRecipe, progressSeeds, progressVars } from './Progress.css';

/**
 * Static recipe-contract test for `Progress`. The built-CSS proof (logical properties, the
 * inline-size fill, the literal period, the reduced-motion stop, the forced-colours rules, the pinned
 * variable list) lives in `../../scripts/verify-css-feedback.test.ts`.
 */
const source = readFileSync(join(__dirname, 'Progress.css.ts'), 'utf8');
const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

describe('Progress component-token contract (Progress.css.ts)', () => {
  it('emits exactly the seven pinned variables, hash-free', () => {
    expect(progressVars).toEqual({
      trackBg: 'var(--panux-progress-track-bg)',
      indicatorBg: 'var(--panux-progress-indicator-bg)',
      height: 'var(--panux-progress-height)',
      radius: 'var(--panux-progress-radius)',
      gap: 'var(--panux-progress-gap)',
      fontSize: 'var(--panux-progress-font-size)',
      value: 'var(--panux-progress-value)',
    });
  });

  it('seeds every variable but the value (the Root writes that inline)', () => {
    expect(Object.keys(progressSeeds).sort()).toEqual(
      ['fontSize', 'gap', 'height', 'indicatorBg', 'radius', 'trackBg'].sort(),
    );
    expect(progressSeeds.indicatorBg).toBe(controlSchemes.accent.accent);
  });
});

describe('Progress recipe axes (Progress.css.ts)', () => {
  it('has exactly the size, colorScheme and radius axes', () => {
    expect(Object.keys(progressRootRecipe.classNames.variants).sort()).toEqual([
      'colorScheme',
      'radius',
      'size',
    ]);
  });

  it('each axis step is its own class', () => {
    const { size, colorScheme, radius } = progressRootRecipe.classNames.variants;
    expect(Object.keys(size).sort()).toEqual(['lg', 'md', 'sm']);
    expect(Object.keys(colorScheme).sort()).toEqual([
      'accent',
      'danger',
      'neutral',
      'success',
      'warning',
    ]);
    expect(Object.keys(radius).sort()).toEqual(['full', 'lg', 'md', 'none', 'sm']);
    expect(new Set(Object.values(size)).size).toBe(3);
    expect(new Set(Object.values(colorScheme)).size).toBe(5);
    expect(new Set(Object.values(radius)).size).toBe(5);
  });

  it('defaultVariants live in the recipe', () => {
    expect(PROGRESS_DEFAULTS).toEqual({ size: 'md', colorScheme: 'accent', radius: 'full' });
    expect(progressRootRecipe()).toBe(
      progressRootRecipe({ size: 'md', colorScheme: 'accent', radius: 'full' }),
    );
  });
});

describe('Progress source rules (Progress.css.ts)', () => {
  it('paints each scheme from controlSchemes, not from its own colours', () => {
    expect(code).toContain('controlSchemes[scheme].accent');
    expect(code).not.toMatch(/colorVars\.(?:accent|danger|success|warning)/);
  });

  it('fills with inline-size from the value variable, never width or transform', () => {
    expect(code).toMatch(/inlineSize: `calc\(\$\{fallbackVar\(progressVars\.value, '0'\)\} \* 100%\)`/);
    expect(code).not.toMatch(/\bwidth\b|\btransform\b/);
  });

  it('has its own keyframes, a literal period and the duration token for the fill', () => {
    expect(code).toMatch(/keyframes\(/);
    expect(code).toMatch(/1\.4s ease-in-out infinite/);
    expect(code).toContain('staticVars.duration.normal');
  });

  it('uses no hex colour, no data-state, no :has() and no :dir()', () => {
    expect(code).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(code).not.toMatch(/data-state|:has\(|:dir\(/);
  });
});

describe('Progress real sizes (Progress.css.ts vs Progress.tsx JSDoc)', () => {
  it('pins the three bar heights: sm 0.25rem, md 0.5rem, lg 0.75rem (and md is the seeded default)', () => {
    expect(code).toMatch(/sizeHeights = \{ sm: '0\.25rem', md: '0\.5rem', lg: '0\.75rem' \}/);
    expect(progressSeeds.height).toBe('0.5rem');
  });

  it('the size JSDoc states md as 0.5rem', () => {
    const tsx = readFileSync(join(__dirname, 'Progress.tsx'), 'utf8');
    const line = /Bar thickness:[\s\S]*?\*\//.exec(tsx)?.[0] ?? '';
    expect(line).toMatch(/md \(0\.5rem\)/);
  });
});
