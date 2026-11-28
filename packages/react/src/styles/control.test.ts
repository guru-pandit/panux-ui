import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { staticVars } from '@panux-ui/tokens';
import type { StyleRule } from '@vanilla-extract/css';
import { transformCss } from '@vanilla-extract/css/transformCss';
import { describe, expect, it } from 'vitest';
import {
  controlSizeVars,
  controlStyle,
  controlVariant,
  type ControlVars,
} from './control';

/**
 * Contract tests for the shared text-control box fragment (F1 Step 3). The
 * fragment is plain style-rule factories with no consumer yet (Input and
 * Textarea arrive in Steps 6 and 8), so a test-only in-memory vanilla-extract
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

function all(v: ControlVars): (StyleRule | StyleRule[])[] {
  return [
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
    expect(css).toContain('padding-block: var(--t-padding-block)');
    expect(compile(controlStyle(input))).toContain('block-size: var(--t-height)');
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

  it('variants and sizes compile and set only vars', () => {
    expect(compile(controlVariant(input, 'subtle'))).toContain('--t-bg: ');
    expect(compile(controlVariant(input, 'outline'))).toContain('--t-bg: transparent');
    expect(compile(controlSizeVars(input, 'lg'))).toContain('--t-height: ');
    expect(compile(controlSizeVars(textarea, 'sm'))).toContain('--t-padding-block: ');
    expect(compile(controlSizeVars(textarea, 'sm'))).not.toContain('--t-height');
  });
});

describe('styles/control (no consumer yet)', () => {
  it('is imported by no source file other than tests', () => {
    const root = resolve(__dirname, '..');
    const hits: string[] = [];
    const scan = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) scan(p);
        else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) && name !== 'control.ts') {
          if (/from\s+['"][^'"]*\/control(\.css)?['"]/.test(readFileSync(p, 'utf8'))) hits.push(p);
        }
      }
    };
    scan(root);
    expect(hits).toEqual([]);
  });
});
