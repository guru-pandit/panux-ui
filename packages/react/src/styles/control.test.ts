import { colorVars, staticVars } from '@panux-ui/tokens';
import type { StyleRule } from '@vanilla-extract/css';
import { transformCss } from '@vanilla-extract/css/transformCss';
import { describe, expect, it } from 'vitest';
import {
  controlScheme,
  controlSchemes,
  controlSchemeTint,
  controlSizeVars,
  controlStyle,
  controlVariant,
  type ControlScheme,
  type ControlVars,
} from './control';

/**
 * Contract tests for the shared text-control box fragment (F1 Step 3). The
 * fragment is plain style-rule factories (Input and Textarea are its consumers),
 * so a test-only in-memory vanilla-extract
 * adapter compiles the produced rules to CSS here; nothing is written to dist.
 */

const input: ControlVars = {
  bg: 'var(--t-bg)',
  fg: 'var(--t-fg)',
  placeholder: 'var(--t-placeholder)',
  borderColor: 'var(--t-border-color)',
  radius: 'var(--t-radius)',
  height: 'var(--t-height)',
  paddingInline: 'var(--t-padding-inline)',
  fontSize: 'var(--t-font-size)',
  accent: 'var(--t-accent)',
};
// The Textarea shape: no height, plus the optional block-axis keys.
const textarea: ControlVars = {
  bg: input.bg,
  fg: input.fg,
  placeholder: input.placeholder,
  borderColor: input.borderColor,
  radius: input.radius,
  paddingInline: input.paddingInline,
  fontSize: input.fontSize,
  accent: input.accent,
  paddingBlock: 'var(--t-padding-block)',
  minBlockSize: 'var(--t-min-block-size)',
  maxBlockSize: 'var(--t-max-block-size)',
};

function walk(obj: unknown, path: string, visit: (value: unknown, path: string) => void) {
  visit(obj, path);
  if (obj && typeof obj === 'object') {
    for (const [key, value] of Object.entries(obj)) walk(value, `${path}.${key}`, visit);
  }
}

function assertNoLiteralColorOrPx(value: unknown, path: string) {
  if (typeof value !== 'string') return;
  expect(value, `${path} looks like a literal hex color`).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  expect(value, `${path} looks like a literal rgb()/hsl() color`).not.toMatch(/^(rgb|hsl)a?\(/);
  expect(value, `${path} looks like a literal px value`).not.toMatch(/\d+px/);
}

// The Progress indicator paints from `controlSchemes[scheme].accent`; packages/tokens
// colors.feedback.test.ts gates exactly these pairs for 3:1 on the track and the canvas. A change here without
// the same change there is the drift this row catches.
describe('controlSchemes accent paints (pinned for the Progress indicator contrast rows)', () => {
  it('are the pairs colors.feedback.test.ts gates', () => {
    expect(
      Object.fromEntries(Object.entries(controlSchemes).map(([name, value]) => [name, value.accent])),
    ).toEqual({
      accent: colorVars.focusRing,
      neutral: colorVars.fg.muted,
      danger: colorVars.danger.solid,
      success: colorVars.success.solid,
      warning: colorVars.warning.text,
    });
  });
});

const SCHEME_NAMES = Object.keys(controlSchemes) as ControlScheme[];

function all(v: ControlVars): (StyleRule | StyleRule[])[] {
  return [
    ...SCHEME_NAMES.flatMap((scheme) => [controlScheme(v, scheme), controlSchemeTint(v, scheme)]),
    ...controlStyle(v),
    controlVariant(v, 'outline'),
    controlVariant(v, 'subtle'),
    controlSizeVars(v, 'sm'),
    controlSizeVars(v, 'md'),
    controlSizeVars(v, 'lg'),
  ];
}

function compile(rule: StyleRule | StyleRule[]): string {
  const rules = Array.isArray(rule) ? rule : [rule];
  return transformCss({
    localClassNames: ['ctl'],
    composedClassLists: [],
    cssObjs: rules.map((r) => ({ type: 'local' as const, selector: 'ctl', rule: r })),
  }).join('\n');
}

describe('styles/control (shape)', () => {
  it('every factory returns a plain serializable value', () => {
    for (const v of [input, textarea]) {
      for (const rule of all(v)) {
        expect(() => JSON.stringify(rule)).not.toThrow();
        expect(typeof rule).toBe('object');
      }
    }
  });

  it('references tokens only, never a literal colour or px', () => {
    for (const rule of all(input).concat(all(textarea))) {
      walk(rule, 'rule', assertNoLiteralColorOrPx);
    }
  });

  it('uses logical properties only (no Left/Right/Top/Bottom keys)', () => {
    for (const rule of all(input).concat(all(textarea))) {
      walk(rule, 'rule', (_value, path) => {
        const key = path.split('.').pop() ?? '';
        expect(key, `${path} is a physical property`).not.toMatch(
          /(Left|Right|Top|Bottom)$|^(width|height|minHeight|maxHeight)$/,
        );
      });
    }
  });

  it('never uses :invalid, :user-invalid or :-moz-ui-invalid anywhere (deep walk)', () => {
    for (const rule of all(input).concat(all(textarea))) {
      walk(rule, 'rule', (value, path) => {
        const key = path.split('.').pop() ?? '';
        expect(key, `${path} key`).not.toMatch(/:(user-invalid|-moz-ui-invalid|invalid)\b/);
        if (typeof value === 'string') {
          expect(value, `${path} value`).not.toMatch(/:(user-invalid|-moz-ui-invalid|invalid)\b/);
        }
      });
    }
  });

  it('tolerates the Textarea shape: no height means no block-size declaration', () => {
    const css = compile(controlStyle(textarea));
    expect(css).not.toMatch(/(^|[\s;{])block-size: /);
    expect(css).toContain('max-block-size: var(--t-max-block-size)');
    expect(css).toContain(
      'padding-block-start: var(--panux-field-control-padding-block-start, var(--t-padding-block))',
    );
    expect(compile(controlStyle(input))).toContain('block-size: max(var(--t-height), calc(');
    expect(compile(controlStyle(input))).not.toContain('max-block-size');
  });
});

describe('styles/control (compiled CSS)', () => {
  const css = compile(controlStyle(input));

  it('compiles: border-box, full inline size, no appearance, no margin, box-shadow none', () => {
    expect(css).toContain('box-sizing: border-box');
    expect(css).toContain('inline-size: 100%');
    expect(css).toContain('appearance: none');
    expect(css).toContain('margin: 0');
    expect(css).toContain('box-shadow: none');
  });

  it('floors the block size at --panux-target-min', () => {
    expect(css).toContain(`min-block-size: ${staticVars.target.min}`);
    expect(staticVars.target.min).toContain('--panux-target-min');
  });

  it('data-invalid thickens the border and shrinks the inline padding by the difference', () => {
    const rule = /\[data-invalid\] \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toContain(`border-width: ${staticVars.borderWidth.thin}`);
    expect(rule).toMatch(/padding-inline: calc\(var\(--t-padding-inline\) - /);
    expect(rule).toContain(staticVars.borderWidth.hairline);
  });

  it('data-invalid recolours the focus ring to danger.solid, in a rule of its own', () => {
    expect(css).toMatch(
      new RegExp(
        `\\[data-invalid\\]:focus-visible \\{[^}]*outline-color: ${colorVars.danger.solid.replace(/[()]/g, '\\$&')}`,
      ),
    );
  });

  it('has the coarse-pointer font rule (16px floor against iOS zoom)', () => {
    expect(css).toContain('@media (pointer: coarse)');
    expect(css).toContain('font-size: max(1rem, var(--t-font-size))');
  });

  it('has forced-colors rules for the edge, invalid (keeps the thick border) and disabled', () => {
    const media = css.slice(css.indexOf('@media (forced-colors: active)'));
    expect(media).toContain('border-color: FieldText');
    expect(media).toMatch(/\[data-invalid\] \{[^}]*border-width:/);
    expect(media).toMatch(/\[data-disabled\] \{[^}]*color: GrayText/);
    // The forced-colors hover cannot reach an invalid control either.
    expect(media).toMatch(
      /:hover:not\(\[data-disabled\]\):not\(\[data-readonly\]\):not\(\[data-invalid\]\) \{[^}]*border-color: Highlight/,
    );
  });

  it('has the contrast-theme dashed disabled edge', () => {
    expect(css).toMatch(
      /:where\(\[data-theme='contrast'\]\) \.\S+\[data-disabled\] \{[^}]*border-style: dashed/,
    );
  });

  it('hover is suppressed for disabled, readonly and invalid', () => {
    expect(css).toContain(':hover:not([data-disabled]):not([data-readonly]):not([data-invalid])');
  });

  it('the ring colour and the hover edge both read the accent variable', () => {
    expect(css).toMatch(/\.ctl:focus-visible \{[^}]*outline-color: var\(--t-accent\)/);
    expect(css).toMatch(
      /:hover:not\(\[data-disabled\]\):not\(\[data-readonly\]\):not\(\[data-invalid\]\) \{[^}]*border-color: var\(--t-accent\)/,
    );
  });

  it('reads the Field slot with a fallback, never bare (a control outside a Field is unchanged)', () => {
    expect(css).toContain('padding-block-start: var(--panux-field-control-padding-block-start, 0rem)');
    expect(css).toContain('padding-block-end: var(--panux-field-control-padding-block-end, 0rem)');
    expect(css).toContain('opacity: var(--panux-field-placeholder-opacity, 1)');
    // The Textarea shape falls back to its own block padding variable, on both sides, not to 0rem.
    const ta = compile(controlStyle(textarea));
    expect(ta).toContain(
      'padding-block-start: var(--panux-field-control-padding-block-start, var(--t-padding-block))',
    );
    expect(ta).toContain(
      'padding-block-end: var(--panux-field-control-padding-block-end, var(--t-padding-block))',
    );
    expect(ta).toContain('opacity: var(--panux-field-placeholder-opacity, 1)');
  });

  it('every scheme assigns only the accent variable, and its tint only the fill variable', () => {
    for (const scheme of SCHEME_NAMES) {
      const ring = compile(controlScheme(input, scheme));
      expect(ring).toContain(`--t-accent: ${controlSchemes[scheme].accent}`);
      expect(ring.match(/--t-/g)).toHaveLength(1);
      const tint = compile(controlSchemeTint(input, scheme));
      expect(tint).toContain(`--t-bg: ${controlSchemes[scheme].tint}`);
      expect(tint.match(/--t-/g)).toHaveLength(1);
    }
  });

  it('variants and sizes compile and set only vars', () => {
    expect(compile(controlVariant(input, 'subtle'))).toContain('--t-bg: ');
    expect(compile(controlVariant(input, 'outline'))).toContain('--t-bg: transparent');
    expect(compile(controlSizeVars(input, 'lg'))).toContain('--t-height: ');
    expect(compile(controlSizeVars(textarea, 'sm'))).toContain('--t-padding-block: ');
    expect(compile(controlSizeVars(textarea, 'sm'))).not.toContain('--t-height');
  });
});
