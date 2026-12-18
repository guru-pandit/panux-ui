import { colorVars, staticVars } from '@panux-ui/tokens';
import type { StyleRule } from '@vanilla-extract/css';
import { transformCss } from '@vanilla-extract/css/transformCss';
import { describe, expect, it } from 'vitest';
import { surfaceRule, surfaceVariants, type SurfaceVariant } from './surface';

/**
 * Contract tests for the shared surface fragment (D1-0b). The fragment is plain
 * style-rule factories, so a test-only in-memory vanilla-extract adapter compiles the
 * produced rules to CSS here, as `toggle.test.ts` does.
 */

const vars = {
  bg: '--t-bg',
  borderColor: '--t-border-color',
  shadow: '--t-shadow',
};
const VARIANTS: SurfaceVariant[] = ['outline', 'subtle', 'elevated'];

function compile(rule: StyleRule): string {
  return transformCss({
    localClassNames: ['ctl'],
    composedClassLists: [],
    cssObjs: [{ type: 'local' as const, selector: 'ctl', rule }],
  }).join('\n');
}

describe('styles/surface', () => {
  it('has exactly the three variants outline, subtle and elevated', () => {
    expect(Object.keys(surfaceVariants(vars)).sort()).toEqual([...VARIANTS].sort());
  });

  it('the base rule paints the three variables, always has a border box and seeds the outline look', () => {
    const css = compile(surfaceRule(vars));
    expect(css).toContain('background-color: --t-bg');
    expect(css).toContain(`border: ${staticVars.borderWidth.hairline} solid --t-border-color`);
    expect(css).toContain('box-shadow: --t-shadow');
    expect(css).toContain(`--t-bg: ${colorVars.bg.canvas}`);
    expect(css).toContain(`--t-border-color: ${colorVars.border.default}`);
    expect(css).toContain('--t-shadow: none');
  });

  it('declares the border as a shorthand (G-P11 shorthand rule), never border-width alone', () => {
    const css = compile(surfaceRule(vars));
    expect(css).toMatch(/\bborder: /);
    expect(css).not.toMatch(/border-width|border-style/);
  });

  it('every variant step only reassigns the three variables and adds no property', () => {
    for (const variant of VARIANTS) {
      const step = surfaceVariants(vars)[variant];
      expect(
        Object.keys(step).filter((k) => k !== 'vars' && k !== 'selectors'),
        variant,
      ).toEqual([]);
      expect(Object.keys(step.vars ?? {}).sort(), variant).toEqual(
        ['--t-bg', '--t-border-color', '--t-shadow'].sort(),
      );
    }
  });

  it('outline is bg.canvas with the decorative border.default edge and no shadow', () => {
    expect(surfaceVariants(vars).outline.vars).toEqual({
      '--t-bg': colorVars.bg.canvas,
      '--t-border-color': colorVars.border.default,
      '--t-shadow': 'none',
    });
  });

  it('subtle is bg.subtle with a transparent border and no shadow', () => {
    expect(surfaceVariants(vars).subtle.vars).toEqual({
      '--t-bg': colorVars.bg.subtle,
      '--t-border-color': 'transparent',
      '--t-shadow': 'none',
    });
  });

  it('elevated is bg.canvas with shadow.md and a transparent border in light', () => {
    expect(surfaceVariants(vars).elevated.vars).toEqual({
      '--t-bg': colorVars.bg.canvas,
      '--t-border-color': 'transparent',
      '--t-shadow': staticVars.shadow.md,
    });
  });

  it('elevated adds a border.subtle hairline under the dark and contrast themes only, through a zero-specificity ancestor', () => {
    const css = compile(surfaceVariants(vars).elevated);
    expect(css).toContain(":where([data-theme='dark'], [data-theme='contrast']) .ctl");
    const dark =
      /:where\(\[data-theme='dark'\], \[data-theme='contrast'\]\) \.ctl \{([^}]*)\}/.exec(css);
    expect(dark?.[1]).toContain(`--t-border-color: ${colorVars.border.subtle}`);
    for (const variant of ['outline', 'subtle'] as const) {
      expect(compile(surfaceVariants(vars)[variant]), variant).not.toContain('data-theme');
    }
  });

  it('forced colours: the border is CanvasText and the shadow is dropped', () => {
    const css = compile(surfaceRule(vars));
    const block = /@media \(forced-colors: active\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';
    expect(block).toContain('border-color: CanvasText');
    expect(block).toContain('box-shadow: none');
  });

  it('uses no physical property, no literal colour and no :dir()', () => {
    const everything = [surfaceRule(vars), ...VARIANTS.map((v) => surfaceVariants(vars)[v])]
      .map(compile)
      .join('\n');
    expect(everything).not.toMatch(/(^|[\s;{-])(left|right|top|bottom)\s*:/m);
    expect(everything).not.toMatch(/border-(left|right|top|bottom)/);
    expect(everything).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(everything).not.toContain(':dir(');
  });
});
