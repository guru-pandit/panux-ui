import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SPINNER_DEFAULTS, spinnerRecipe, spinnerSeeds, spinnerVars } from './Spinner.css';

/**
 * Static recipe-contract test for `Spinner`. The built-CSS proof (logical properties, literal period,
 * reduced-motion stop, pinned variable list) lives in `../../scripts/verify-css-feedback.test.ts`, and the single
 * shared rotate-360 keyframes in `../../scripts/verify-css-scoping.test.ts`.
 */
const source = readFileSync(join(__dirname, 'Spinner.css.ts'), 'utf8');

describe('Spinner component-token contract (Spinner.css.ts)', () => {
  it('emits exactly the size and thickness vars, hash-free', () => {
    expect(spinnerVars).toEqual({
      size: 'var(--panux-spinner-size)',
      thickness: 'var(--panux-spinner-thickness)',
    });
  });

  it('seeds the size at 1em and the thickness at an eighth of the size, at least 1px', () => {
    expect(spinnerSeeds.size).toBe('1em');
    expect(spinnerSeeds.thickness).toBe('max(1px, calc(var(--panux-spinner-size) / 8))');
  });
});

describe('Spinner recipe axes (Spinner.css.ts)', () => {
  it('has exactly the size axis (no colorScheme, no variant, no radius)', () => {
    expect(Object.keys(spinnerRecipe.classNames.variants)).toEqual(['size']);
  });

  it('size steps are inherit, sm, md and lg, each a distinct class', () => {
    const steps = spinnerRecipe.classNames.variants.size;
    expect(Object.keys(steps).sort()).toEqual(['inherit', 'lg', 'md', 'sm']);
    expect(new Set(Object.values(steps)).size).toBe(4);
  });

  it('defaultVariants live in the recipe', () => {
    expect(SPINNER_DEFAULTS).toEqual({ size: 'inherit' });
    expect(spinnerRecipe()).toBe(spinnerRecipe({ size: 'inherit' }));
  });

  it('the explicit steps are 1, 1.25 and 1.5 rem (like Icon)', () => {
    expect(source).toMatch(/sm: \{ vars: \{ \[spinnerVars\.size\]: '1rem' \} \}/);
    expect(source).toMatch(/md: \{ vars: \{ \[spinnerVars\.size\]: '1\.25rem' \} \}/);
    expect(source).toMatch(/lg: \{ vars: \{ \[spinnerVars\.size\]: '1\.5rem' \} \}/);
  });
});

describe('Spinner line alignment (Spinner.css.ts)', () => {
  it('centres the ring on the text line at every size: the drop is 0.375em minus half the ring size', () => {
    expect(source).toContain("verticalAlign: `calc(0.375em - ${spinnerVars.size} / 2)`");
    expect(source).not.toContain("'-0.125em'");
  });
});

describe('Spinner ring comes from the shared fragment (Spinner.css.ts)', () => {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

  it('builds the ring with spinnerRingRule and declares no keyframes or animation of its own', () => {
    expect(code).toContain("from '../styles/spinnerRing.css'");
    expect(code).toContain('spinnerRingRule(');
    expect(code).not.toMatch(/\bkeyframes\s*\(/);
    expect(code).not.toMatch(/\banimation\w*\s*:/);
  });

  it('uses no hex colour, no data-state and no physical property', () => {
    expect(code).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(code).not.toMatch(/data-state/);
    expect(code).not.toMatch(/\b(?:margin|padding)(?:Left|Right|Top|Bottom)\b|\b(?:left|right|top|bottom|width|height)\s*:/);
  });
});
