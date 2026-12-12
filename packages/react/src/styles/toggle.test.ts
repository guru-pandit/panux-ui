import { colorVars, densityVars, staticVars } from '@panux-ui/tokens';
import type { StyleRule } from '@vanilla-extract/css';
import { transformCss } from '@vanilla-extract/css/transformCss';
import { describe, expect, it } from 'vitest';
import { controlSchemes, type ControlScheme } from './control';
import {
  TOGGLE_SIZES,
  toggleControl,
  toggleInput,
  TOGGLE_LABEL_INTERACTIVE,
  toggleGlyphRules,
  toggleLabel,
  toggleLabelInteractive,
  toggleMark,
  toggleRoot,
  toggleScheme,
  toggleSchemes,
  toggleSizeVars,
  toggleThumb,
  toggleVariant,
  type ToggleKind,
  type ToggleVars,
} from './toggle';

/**
 * Contract tests for the shared toggle fragment (F2-3). The fragment is plain
 * style-rule factories, so a test-only in-memory vanilla-extract adapter
 * compiles the produced rules to CSS here, as `control.test.ts` does. The Root
 * is compiled under the class name `root` and every other part under `ctl`, so
 * the sibling selectors (`.root:has(> input:focus-visible) .ctl`) are visible.
 */

const checkbox: ToggleVars = {
  bg: 'var(--t-bg)',
  borderColor: 'var(--t-border-color)',
  accent: 'var(--t-accent)',
  mark: 'var(--t-mark)',
  size: 'var(--t-size)',
  gap: 'var(--t-gap)',
  fontSize: 'var(--t-font-size)',
  radius: 'var(--t-radius)',
  markSize: 'var(--t-mark-size)',
};
const radio: ToggleVars = {
  bg: checkbox.bg,
  borderColor: checkbox.borderColor,
  accent: checkbox.accent,
  mark: checkbox.mark,
  size: checkbox.size,
  gap: checkbox.gap,
  fontSize: checkbox.fontSize,
  markSize: 'var(--t-mark-size)',
};
const switchVars: ToggleVars = {
  bg: checkbox.bg,
  borderColor: checkbox.borderColor,
  accent: checkbox.accent,
  mark: checkbox.mark,
  size: checkbox.size,
  gap: checkbox.gap,
  fontSize: checkbox.fontSize,
  radius: 'var(--t-radius)',
  width: 'var(--t-width)',
};

const KINDS: readonly (readonly [ToggleKind, ToggleVars])[] = [
  ['checkbox', checkbox],
  ['radio', radio],
  ['switch', switchVars],
];
const SCHEME_NAMES = Object.keys(controlSchemes) as ControlScheme[];

function walk(obj: unknown, path: string, visit: (value: unknown, path: string) => void) {
  visit(obj, path);
  if (obj && typeof obj === 'object') {
    for (const [key, value] of Object.entries(obj)) walk(value, `${path}.${key}`, visit);
  }
}

function compile(rule: StyleRule | StyleRule[], selector = 'ctl'): string {
  const rules = Array.isArray(rule) ? rule : [rule];
  return transformCss({
    localClassNames: ['ctl', 'root'],
    composedClassLists: [],
    cssObjs: rules.map((r) => ({ type: 'local' as const, selector, rule: r })),
  }).join('\n');
}

/** Every rule the fragment can produce for one kind. */
function everything(kind: ToggleKind, v: ToggleVars): StyleRule[] {
  return [
    toggleRoot(v, kind),
    toggleInput(),
    toggleControl(v, 'root', kind),
    toggleMark(v),
    toggleThumb(v),
    toggleLabel(),
    toggleLabelInteractive(),
    toggleVariant(v, 'solid'),
    toggleVariant(v, 'outline'),
    ...SCHEME_NAMES.map((s) => toggleScheme(v, s)),
    ...(['sm', 'md', 'lg'] as const).map((s) => toggleSizeVars(v, s, kind)),
  ];
}

/** The body of the first rule whose selector line contains `selector`, or ''. */
function body(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? '';
}

describe('styles/toggle (shape)', () => {
  it('every factory returns a plain serializable value', () => {
    for (const [kind, v] of KINDS) {
      for (const rule of everything(kind, v)) {
        expect(() => JSON.stringify(rule)).not.toThrow();
        expect(typeof rule).toBe('object');
      }
    }
  });

  it('references tokens only: no literal colour, and the only px literal is the 12px density floor of the box', () => {
    for (const [kind, v] of KINDS) {
      for (const rule of everything(kind, v)) {
        walk(rule, 'rule', (value, path) => {
          if (typeof value !== 'string') return;
          expect(value, `${path} looks like a literal hex color`).not.toMatch(
            /#[0-9a-fA-F]{3,8}\b/,
          );
          expect(value, `${path} looks like a literal rgb()/hsl() color`).not.toMatch(
            /(^|[^-\w])(rgb|hsl)a?\(/,
          );
          const px = value.match(/\d+(\.\d+)?px/g) ?? [];
          for (const literal of px) {
            expect(literal, `${path} has a px literal other than the floor`).toBe('12px');
            expect(value, `${path}: the 12px floor must sit inside the density max()`).toContain(
              `max(12px, 0.75rem, calc(`,
            );
          }
        });
      }
    }
  });

  it('uses logical properties only (no Left/Right/Top/Bottom keys, no physical size)', () => {
    for (const [kind, v] of KINDS) {
      for (const rule of everything(kind, v)) {
        walk(rule, 'rule', (_value, path) => {
          const key = path.split('.').pop() ?? '';
          expect(key, `${path} is a physical property`).not.toMatch(
            /(Left|Right|Top|Bottom)$|^(left|right|top|bottom|width|height|minHeight|maxHeight|minWidth|maxWidth)$/,
          );
        });
      }
    }
  });

  it('never uses :invalid, :user-invalid, :-moz-ui-invalid, :checked or :indeterminate anywhere (deep walk): state is a data attribute', () => {
    for (const [kind, v] of KINDS) {
      for (const rule of everything(kind, v)) {
        walk(rule, 'rule', (value, path) => {
          const key = path.split('.').pop() ?? '';
          const bad = /:(user-invalid|-moz-ui-invalid|invalid|checked|indeterminate|disabled)\b/;
          expect(key, `${path} key`).not.toMatch(bad);
          if (typeof value === 'string') expect(value, `${path} value`).not.toMatch(bad);
        });
      }
    }
  });

  it('toggles do NOT emit data-panux-control (the text controls own that hook)', () => {
    for (const [kind, v] of KINDS) {
      for (const rule of everything(kind, v)) {
        expect(JSON.stringify(rule)).not.toContain('data-panux-control');
      }
    }
  });
});

describe('styles/toggle (the variables per component)', () => {
  const declared = (kind: ToggleKind, v: ToggleVars): string[] =>
    Array.from(
      compile(toggleRoot(v, kind), 'root').matchAll(/(--t-[a-z-]+):/g),
      (m) => m[1] ?? '',
    ).sort();

  it('seeds nine Checkbox variables', () => {
    expect(declared('checkbox', checkbox)).toEqual(
      [
        '--t-bg',
        '--t-border-color',
        '--t-accent',
        '--t-mark',
        '--t-radius',
        '--t-size',
        '--t-gap',
        '--t-font-size',
        '--t-mark-size',
      ].sort(),
    );
  });

  it('seeds eight Radio variables: the Checkbox set without the radius', () => {
    expect(declared('radio', radio)).toEqual(
      [
        '--t-bg',
        '--t-border-color',
        '--t-accent',
        '--t-mark',
        '--t-size',
        '--t-gap',
        '--t-font-size',
        '--t-mark-size',
      ].sort(),
    );
  });

  it('seeds nine Switch variables: no glyph size, a track width', () => {
    expect(declared('switch', switchVars)).toEqual(
      [
        '--t-bg',
        '--t-border-color',
        '--t-accent',
        '--t-mark',
        '--t-radius',
        '--t-size',
        '--t-width',
        '--t-gap',
        '--t-font-size',
      ].sort(),
    );
  });

  it('seeds the unchecked edge from border.control (never the decorative border.default) and the fill from the accent scheme', () => {
    const css = compile(toggleRoot(checkbox, 'checkbox'), 'root');
    expect(css).toContain(`--t-border-color: ${colorVars.border.control}`);
    expect(css).not.toContain(`--t-border-color: ${colorVars.border.default}`);
    expect(css).toContain(`--t-accent: ${toggleSchemes.accent.fill}`);
    expect(css).toContain(`--t-mark: ${toggleSchemes.accent.mark}`);
    expect(css).toContain('--t-bg: transparent');
  });

  it('seeds the radius per kind: small for the box, medium (a rounded rectangle, not a pill) for the track', () => {
    expect(compile(toggleRoot(checkbox, 'checkbox'), 'root')).toContain(
      `--t-radius: ${staticVars.radius.sm}`,
    );
    expect(compile(toggleRoot(switchVars, 'switch'), 'root')).toContain(
      `--t-radius: ${staticVars.radius.md}`,
    );
  });
});

describe('styles/toggle (the Root and the hit area)', () => {
  const css = compile(toggleRoot(checkbox, 'checkbox'), 'root');

  it('floors the hit area at --panux-target-min in both axes, unconditionally (the token itself grows under a coarse pointer)', () => {
    const rootBody = body(css, '.root');
    expect(rootBody).toContain(`min-block-size: ${staticVars.target.min}`);
    expect(rootBody).toContain(`min-inline-size: ${staticVars.target.min}`);
    expect(staticVars.target.min).toContain('--panux-target-min');
    // No pointer media block of its own: a label-less toggle is under the 24px floor on a fine pointer too.
    expect(css).not.toContain('@media (pointer: coarse)');
  });

  it('is the positioned, isolated, inline-flex anchor the Input overlay fills', () => {
    const rootBody = body(css, '.root');
    expect(rootBody).toContain('position: relative');
    expect(rootBody).toContain('isolation: isolate');
    expect(rootBody).toContain('display: inline-flex');
    expect(rootBody).toContain('cursor: pointer');
  });

  it('the Root is as wide as its control and label (fit-content), so a stretched flex or grid parent does not widen the Input hit area', () => {
    expect(body(css, '.root')).toContain('inline-size: fit-content');
  });

  it('data-disabled and data-readonly set the cursor, and disabled mutes the text (GrayText under forced colors)', () => {
    expect(css).toMatch(/\.root\[data-readonly\] \{[^}]*cursor: default/);
    expect(css).toMatch(
      new RegExp(
        String.raw`\.root\[data-disabled\] \{[^}]*cursor: not-allowed[^}]*color: ${colorVars.fg.muted.replace(/[()]/g, '\\$&')}`,
      ),
    );
    const forced = css.slice(css.indexOf('@media (forced-colors: active)'));
    expect(forced).toMatch(/\.root\[data-disabled\] \{[^}]*color: GrayText/);
  });

  it('lays the native input over the whole Root at zero opacity, above the Control', () => {
    const input = compile(toggleInput());
    expect(input).toContain('position: absolute');
    expect(input).toContain('inset: 0');
    expect(input).toContain('inline-size: 100%');
    expect(input).toContain('block-size: 100%');
    expect(input).toContain('opacity: 0');
    expect(input).toContain('z-index: 1');
    expect(input).toContain('cursor: inherit');
  });

  it('the Label inherits the cursor and colour', () => {
    const label = compile(toggleLabel());
    expect(label).toContain('cursor: inherit');
    expect(label).toContain('color: inherit');
  });

  it('the Checkbox Indicator picks the check or the dash from data-indeterminate, in CSS', () => {
    const rules = toggleGlyphRules('.mark');
    expect(rules.map(([selector]) => selector)).toEqual([
      ".mark [data-panux-toggle-glyph='dash']",
      ".mark[data-indeterminate] [data-panux-toggle-glyph='check']",
      ".mark[data-indeterminate] [data-panux-toggle-glyph='dash']",
    ]);
    expect(rules.map(([, rule]) => (rule as { display: string }).display)).toEqual([
      'none',
      'none',
      'block',
    ]);
  });

  it('an interactive descendant of the Label sits above the Input overlay (CP-F2 Major 2)', () => {
    const lifted = compile(toggleLabelInteractive());
    expect(lifted).toContain('position: relative');
    const z = Number(/z-index: (\d+)/.exec(lifted)?.[1]);
    const overlayZ = Number(/z-index: (\d+)/.exec(compile(toggleInput()))?.[1]);
    expect(z).toBeGreaterThan(overlayZ);
    expect([...TOGGLE_LABEL_INTERACTIVE]).toEqual([
      'a',
      'button',
      'input',
      'select',
      'textarea',
      '[tabindex]',
    ]);
  });
});

describe('styles/toggle (the Control)', () => {
  const css = compile(toggleControl(checkbox, 'root', 'checkbox'));

  it('is a border-box grid with a hairline control edge, sized by the size variable', () => {
    const base = body(css, '.ctl');
    expect(base).toContain('box-sizing: border-box');
    expect(base).toContain('display: inline-grid');
    expect(base).toContain('place-items: center');
    expect(base).toContain('inline-size: var(--t-size)');
    expect(base).toContain('block-size: var(--t-size)');
    expect(base).toContain(`border-width: ${staticVars.borderWidth.hairline}`);
    expect(base).toContain('border-color: var(--t-border-color)');
    expect(base).toContain('background-color: var(--t-bg)');
    expect(base).toContain('border-radius: var(--t-radius)');
  });

  it('a Radio is always round and a Switch track is as long as its width variable', () => {
    expect(compile(toggleControl(radio, 'root', 'radio'))).toContain(
      `border-radius: ${staticVars.radius.full}`,
    );
    const track = body(compile(toggleControl(switchVars, 'root', 'switch')), '.ctl');
    expect(track).toContain('inline-size: var(--t-width)');
    expect(track).toContain('block-size: var(--t-size)');
  });

  it('checked and indeterminate paint the accent fill and edge', () => {
    expect(css).toMatch(
      /\.ctl\[data-checked\], \.ctl\[data-indeterminate\] \{[^}]*background-color: var\(--t-accent\)[^}]*border-color: var\(--t-accent\)/,
    );
  });

  it('draws the focus ring through the Root: .root:has(> input:focus-visible) .ctl, in the accent colour, with the shared width and offset', () => {
    expect(css).toMatch(
      new RegExp(
        String.raw`\.root:has\(> input:focus-visible\) \.ctl \{[^}]*outline: ${staticVars.focusRing.width.replace(/[()]/g, '\\$&')} solid var\(--t-accent\)[^}]*outline-offset: ${staticVars.focusRing.offset.replace(/[()]/g, '\\$&')}`,
      ),
    );
    // Never a bare removal of the outline.
    expect(css).not.toMatch(/outline: (none|0)\b/);
  });

  it('an invalid toggle gets a danger edge that is also thicker, and a danger ring', () => {
    expect(css).toMatch(
      new RegExp(
        String.raw`\.ctl\[data-invalid\] \{[^}]*border-color: ${colorVars.danger.solid.replace(/[()]/g, '\\$&')}[^}]*border-width: ${staticVars.borderWidth.thin.replace(/[()]/g, '\\$&')}`,
      ),
    );
    expect(css).toMatch(
      new RegExp(
        String.raw`\.root:has\(> input:focus-visible\) \.ctl\[data-invalid\] \{[^}]*outline-color: ${colorVars.danger.solid.replace(/[()]/g, '\\$&')}`,
      ),
    );
  });

  it('under the contrast theme only: a dashed fg.default disabled edge and a thicker invalid edge', () => {
    expect(css).toMatch(
      /:where\(\[data-theme='contrast'\]\) \.ctl\[data-disabled\] \{[^}]*border-style: dashed[^}]*border-color: var\(--panux-fg-default\)/,
    );
    const thicker =
      /:where\(\[data-theme='contrast'\]\) \.ctl\[data-invalid\] \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(thicker).toContain('border-width: calc(');
    expect(thicker).toContain(staticVars.borderWidth.thin);
    expect(thicker).toContain(staticVars.borderWidth.hairline);
  });

  it('hover reaches an unchecked, enabled, writable and valid toggle only, through the Root', () => {
    expect(css).toMatch(
      /\.root:hover:not\(\[data-disabled\]\):not\(\[data-readonly\]\) \.ctl:not\(\[data-checked\]\):not\(\[data-indeterminate\]\):not\(\[data-invalid\]\) \{[^}]*border-color: var\(--t-accent\)/,
    );
  });

  it('disabled takes the decorative edge, and a checked disabled toggle the neutral fill', () => {
    expect(css).toMatch(
      new RegExp(
        String.raw`\.ctl\[data-disabled\] \{[^}]*border-color: ${colorVars.border.default.replace(/[()]/g, '\\$&')}`,
      ),
    );
    expect(css).toMatch(
      new RegExp(
        String.raw`\.ctl\[data-disabled\]\[data-checked\], \.ctl\[data-disabled\]\[data-indeterminate\] \{[^}]*background-color: ${colorVars.neutral.bg.replace(/[()]/g, '\\$&')}`,
      ),
    );
  });

  it('forced colors: real borders and system colours, a Highlight fill with HighlightText mark, GrayText when disabled', () => {
    const forced = css.slice(css.indexOf('@media (forced-colors: active)'));
    expect(forced).toMatch(/\.ctl \{[^}]*border-color: FieldText/);
    expect(forced).toMatch(
      /\.ctl\[data-checked\], \.ctl\[data-indeterminate\] \{[^}]*background-color: Highlight[^}]*border-color: Highlight[^}]*color: HighlightText/,
    );
    expect(forced).toMatch(
      /\.ctl\[data-invalid\] \{[^}]*border-color: FieldText[^}]*border-width:/,
    );
    expect(forced).toMatch(
      /\.root:has\(> input:focus-visible\) \.ctl \{[^}]*outline-color: Highlight/,
    );
    expect(forced).toMatch(
      /\.root:has\(> input:focus-visible\) \.ctl\[data-invalid\] \{[^}]*outline-color: Highlight/,
    );
    expect(forced).toMatch(
      /\.ctl\[data-disabled\] \{[^}]*border-color: GrayText[^}]*color: GrayText/,
    );
    expect(forced).toMatch(
      /\.ctl\[data-disabled\]\[data-checked\][^{]*\{[^}]*background-color: GrayText[^}]*color: Canvas/,
    );
  });

  it('reduced motion drops the transition; the transition itself reads the duration and easing tokens', () => {
    const base = body(css, '.ctl');
    expect(base).toContain(`transition-duration: ${staticVars.duration.fast}`);
    expect(base).toContain(`transition-timing-function: ${staticVars.easing.standard}`);
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{\s*\.ctl \{[^}]*transition: none/,
    );
    // No literal time anywhere.
    expect(css).not.toMatch(/\d+m?s\b/);
  });
});

describe('styles/toggle (the Indicator and the Thumb)', () => {
  it('the Indicator is the glyph box and is hidden unless checked or indeterminate', () => {
    const css = compile(toggleMark(checkbox));
    expect(css).toContain('inline-size: var(--t-mark-size)');
    expect(css).toContain('block-size: var(--t-mark-size)');
    expect(css).toContain('pointer-events: none');
    expect(css).toMatch(
      /\.ctl:not\(\[data-checked\]\):not\(\[data-indeterminate\]\) \{[^}]*display: none/,
    );
  });

  it('the Thumb moves by inset-inline-start (RTL mirrors it), never a transform, and reads the mark colour when on', () => {
    const css = compile(toggleThumb(switchVars));
    expect(css).toContain('inset-inline-start:');
    expect(css).not.toMatch(/transform|translate|\bleft\b|\bright\b/);
    expect(css).toMatch(
      /\.ctl\[data-checked\] \{[^}]*inset-inline-start: calc\(100% - [^}]*background-color: var\(--t-mark\)/,
    );
    expect(css).toMatch(/\.ctl \{[^}]*background-color: var\(--t-border-color\)/);
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{\s*\.ctl \{[^}]*transition: none/,
    );
    expect(css).toMatch(
      /@media \(forced-colors: active\) \{\s*\.ctl \{[^}]*background-color: CanvasText/,
    );
    expect(css).toMatch(/\.ctl\[data-checked\] \{[^}]*background-color: HighlightText/);
  });
});

describe('styles/toggle (the axis steps and the scheme map)', () => {
  it('the scheme fill is exactly the colour controlSchemes gives the text controls, so a toggle and an input of a scheme match', () => {
    for (const scheme of SCHEME_NAMES) {
      expect(toggleSchemes[scheme].fill, scheme).toBe(controlSchemes[scheme].accent);
    }
  });

  it('warning and neutral never paint the failing solid steps (the F2-3 remedy, no new token): their fill is the text step and the mark is bg.canvas', () => {
    expect(toggleSchemes.warning.fill).toBe(colorVars.warning.text);
    expect(toggleSchemes.warning.fill).not.toBe(colorVars.warning.solid);
    expect(toggleSchemes.warning.mark).toBe(colorVars.bg.canvas);
    expect(toggleSchemes.neutral.fill).toBe(colorVars.fg.muted);
    expect(toggleSchemes.neutral.fill).not.toBe(colorVars.neutral.solid);
    expect(toggleSchemes.neutral.mark).toBe(colorVars.bg.canvas);
  });

  it('accent, danger and success paint their solid fill with the matching fg.onX mark', () => {
    expect(toggleSchemes.accent.mark).toBe(colorVars.fg.onAccent);
    expect(toggleSchemes.danger.fill).toBe(colorVars.danger.solid);
    expect(toggleSchemes.danger.mark).toBe(colorVars.fg.onDanger);
    expect(toggleSchemes.success.fill).toBe(colorVars.success.solid);
    expect(toggleSchemes.success.mark).toBe(colorVars.fg.onSuccess);
  });

  it('every scheme assigns only the accent and the mark variables', () => {
    for (const scheme of SCHEME_NAMES) {
      const css = compile(toggleScheme(checkbox, scheme));
      expect(css).toContain(`--t-accent: ${toggleSchemes[scheme].fill}`);
      expect(css).toContain(`--t-mark: ${toggleSchemes[scheme].mark}`);
      expect(css.match(/--t-/g)).toHaveLength(2);
    }
  });

  it('variants assign only the fill variable; solid is bg.subtle and a disabled toggle gets a calm fill', () => {
    expect(compile(toggleVariant(checkbox, 'outline'))).toContain('--t-bg: transparent');
    const solid = compile(toggleVariant(checkbox, 'solid'));
    expect(solid).toContain(`--t-bg: ${colorVars.bg.subtle}`);
    expect(solid).toMatch(
      new RegExp(
        String.raw`\[data-disabled\] \{[^}]*--t-bg: ${colorVars.neutral.bg.replace(/[()]/g, '\\$&')}`,
      ),
    );
    expect(solid.match(/--t-[a-z-]+:/g)?.every((n) => n === '--t-bg:')).toBe(true);
  });

  it('sizes scale with density and keep a floor, per kind: the box from the 4/5/6 steps, the track from 5/6/7', () => {
    for (const size of ['sm', 'md', 'lg'] as const) {
      const box = compile(toggleSizeVars(checkbox, size, 'checkbox'));
      const track = compile(toggleSizeVars(switchVars, size, 'switch'));
      const base = (step: string) => (staticVars.space as Record<string, string>)[step] ?? '';
      expect(box).toContain(
        `--t-size: max(12px, 0.75rem, calc(${base(TOGGLE_SIZES[size].box)} * var(${densityVars.density.replace(/^var\(|\)$/g, '')}, 1)))`,
      );
      expect(track).toContain(`calc(${base(TOGGLE_SIZES[size].track)} * var(`);
      expect(box).toContain(`--t-font-size: ${staticVars.font.size[TOGGLE_SIZES[size].font]}`);
      expect(box).toContain(`--t-gap: ${base(TOGGLE_SIZES[size].gap)}`);
    }
    expect(TOGGLE_SIZES.sm.box).not.toBe(TOGGLE_SIZES.md.box);
    expect(Number(TOGGLE_SIZES.md.track)).toBeGreaterThan(Number(TOGGLE_SIZES.md.box));
  });
});

describe('styles/toggle (the Switch lifecycle)', () => {
  it("only the Switch Root styles data-state, and only 'pending' (a progress cursor)", () => {
    expect(compile(toggleRoot(switchVars, 'switch'), 'root')).toMatch(
      /\.root\[data-state='pending'\] \{[^}]*cursor: progress/,
    );
    for (const [kind, v] of [
      ['checkbox', checkbox],
      ['radio', radio],
    ] as const) {
      expect(compile(toggleRoot(v, kind), 'root')).not.toContain('data-state');
    }
  });
});
