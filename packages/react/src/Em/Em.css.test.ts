import { describe, expect, it } from 'vitest';
import * as EmCssModule from './Em.css';
import { emRecipe } from './Em.css';

/**
 * Static recipe-contract test for `Em` — the counterpart to
 * `Text.css.test.ts`, but proving the OPPOSITE shape: `Em` deliberately ships
 * ZERO variant axes (per the approved Q5 resolution, `.claude/PROGRESS.md`,
 * 2026-08-19), so this file exists to make that a verified fact rather than
 * an assertion in a plan/comment. See Em.css.ts's header comment.
 */
describe('Em recipe contract (Em.css.ts)', () => {
  it('emRecipe exposes zero variant keys', () => {
    expect(Object.keys(emRecipe.classNames.variants ?? {})).toEqual([]);
  });

  it('emRecipe() returns a non-empty class name', () => {
    const className = emRecipe();
    expect(typeof className).toBe('string');
    expect(className.length).toBeGreaterThan(0);
  });

  it('emRecipe() always returns the exact same class name (no variant arguments possible)', () => {
    expect(emRecipe()).toBe(emRecipe());
  });

  it('exports no --panux-em-* component-token accessor (Em has no component-tier token contract)', () => {
    const exportNames = Object.keys(EmCssModule);
    expect(exportNames).toEqual(['emRecipe']);
    for (const name of exportNames) {
      expect(name).not.toMatch(/Vars$/);
    }
  });
});
