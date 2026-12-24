import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { statusTokens } from '../styles/statusScheme';
import { ALERT_DEFAULTS, alertRootRecipe, alertSeeds, alertVars } from './Alert.css';

/**
 * Static recipe-contract test for `Alert`. The built-CSS proof (logical properties, the
 * CanvasText border, the close-button target claim, the status rules, the pinned variable list,
 * no motion) lives in `../../scripts/verify-css-feedback.test.ts`.
 */
const source = readFileSync(join(__dirname, 'Alert.css.ts'), 'utf8');
const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

describe('Alert component-token contract (Alert.css.ts)', () => {
  it('emits exactly the fifteen pinned variables, hash-free', () => {
    expect(alertVars).toEqual({
      bg: 'var(--panux-alert-bg)',
      fg: 'var(--panux-alert-fg)',
      borderColor: 'var(--panux-alert-border-color)',
      iconColor: 'var(--panux-alert-icon-color)',
      radius: 'var(--panux-alert-radius)',
      paddingBlock: 'var(--panux-alert-padding-block)',
      paddingInline: 'var(--panux-alert-padding-inline)',
      gap: 'var(--panux-alert-gap)',
      fontSize: 'var(--panux-alert-font-size)',
      iconSize: 'var(--panux-alert-icon-size)',
      ring: 'var(--panux-alert-ring)',
      statusSolid: 'var(--panux-alert-status-solid)',
      statusOnSolid: 'var(--panux-alert-status-on-solid)',
      statusBg: 'var(--panux-alert-status-bg)',
      statusText: 'var(--panux-alert-status-text)',
    });
  });

  it('seeds every paint and size variable but the four status ones (the data-status rules assign those)', () => {
    expect(Object.keys(alertSeeds).sort()).toEqual(
      [
        'bg',
        'borderColor',
        'fg',
        'fontSize',
        'gap',
        'iconColor',
        'iconSize',
        'paddingBlock',
        'paddingInline',
        'radius',
        'ring',
      ].sort(),
    );
    expect(alertSeeds.bg).toBe(statusTokens.info.bg);
    expect(alertSeeds.iconColor).toBe(statusTokens.info.text);
  });
});

describe('Alert recipe axes (Alert.css.ts)', () => {
  it('has exactly the variant, size and radius axes (status is the data-status attribute)', () => {
    expect(Object.keys(alertRootRecipe.classNames.variants).sort()).toEqual([
      'radius',
      'size',
      'variant',
    ]);
  });

  it('each axis step is its own class', () => {
    const { variant, size, radius } = alertRootRecipe.classNames.variants;
    expect(Object.keys(variant).sort()).toEqual(['outline', 'solid', 'subtle']);
    expect(Object.keys(size).sort()).toEqual(['lg', 'md', 'sm']);
    expect(Object.keys(radius).sort()).toEqual(['lg', 'md', 'none', 'sm']);
    expect(new Set(Object.values(variant)).size).toBe(3);
    expect(new Set(Object.values(size)).size).toBe(3);
    expect(new Set(Object.values(radius)).size).toBe(4);
  });

  it('defaultVariants live in the recipe', () => {
    expect(ALERT_DEFAULTS).toEqual({ status: 'info', variant: 'subtle', size: 'md', radius: 'md' });
    expect(alertRootRecipe()).toBe(
      alertRootRecipe({ variant: 'subtle', size: 'md', radius: 'md' }),
    );
  });
});

describe('Alert source rules (Alert.css.ts)', () => {
  it('paints each status through statusSchemeVars and the status tokens, not its own colours', () => {
    expect(code).toContain('statusSchemeVars(');
    expect(code).not.toMatch(/colorVars\.(?:accent|danger|success|warning)/);
  });

  it('claims the target minimum only inside the reserved close-button attribute selector', () => {
    const claims = code.match(/staticVars\.target\.min/g) ?? [];
    // The floor (two) and the block margin that offsets it (one), all in that one selector rule.
    expect(claims).toHaveLength(3);
    const rule = code.match(/'&\[data-panux-alert-close\]': \{([\s\S]*?)\n {4}\},/)?.[1] ?? '';
    expect(rule.match(/staticVars\.target\.min/g)).toHaveLength(3);
    expect(rule).toMatch(/minInlineSize: staticVars\.target\.min/);
  });

  it('centres the close button on the first text line, never past the padding', () => {
    expect(code).toMatch(
      /marginBlock: `max\(calc\(\$\{read\.paddingBlock\} \* -1\), calc\(\(1em \* \$\{LINE_HEIGHT\} - \$\{staticVars\.target\.min\}\) \/ 2\)\)`/,
    );
    // The Icon box is the same one-line height the button is centred on.
    expect(code).toMatch(/blockSize: `calc\(1em \* \$\{LINE_HEIGHT\}\)`/);
  });

  it('styles the disabled close button like Tag.RemoveButton (dimmed, not-allowed, GrayText, no hover dim)', () => {
    expect(code).toMatch(/'&\[data-disabled\]': \{ opacity: 0\.5, cursor: 'not-allowed' \}/);
    expect(code).toContain("'&:hover:not([data-disabled])': { opacity: 0.75 }");
    expect(code).toContain("'&[data-disabled]': { color: 'GrayText', opacity: 1 }");
  });

  it('resets the Title margin and font size and line height so an asChild heading keeps the alignment', () => {
    const rule = code.slice(code.indexOf('export const alertTitleStyle'));
    expect(rule).toMatch(/margin: 0,/);
    expect(rule).toMatch(/fontSize: 'inherit',/);
    expect(rule).toMatch(/lineHeight: 'inherit',/);
  });

  it('has no animation, keyframes or transition', () => {
    expect(code).not.toMatch(/animation|keyframes|transition/);
  });

  it('uses no hex colour, no data-state, no :has() and no :dir()', () => {
    expect(code).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(code).not.toMatch(/data-state|:has\(|:dir\(/);
  });
});
