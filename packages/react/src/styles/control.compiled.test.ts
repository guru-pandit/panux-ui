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
 * The compiled CSS of the shared control fragment, rule by rule: which var each
 * default points at, which selector carries which declaration, and the
 * Textarea-shaped variables. `control.test.ts` pins the shape and the headline
 * rules; this file pins every var-key path and selector so a swapped token or a
 * dropped selector goes red.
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

function compile(rule: StyleRule | StyleRule[]): string {
  const rules = Array.isArray(rule) ? rule : [rule];
  return transformCss({
    localClassNames: ['ctl'],
    composedClassLists: [],
    cssObjs: rules.map((r) => ({ type: 'local' as const, selector: 'ctl', rule: r })),
  }).join('\n');
}

/** The declaration block of the first rule whose selector contains `selector` (exact text, regex-escaped). */
function block(css: string, selector: string, within = css): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`${escaped}\\s*\\{([^}]*)\\}`).exec(within);
  if (!match) throw new Error(`no rule for ${selector} in:\n${within}`);
  return match[1]!;
}

/** The text of one `@media` block (its nested rules included), up to its balanced closing brace. */
function media(css: string, query: string): string {
  const start = css.indexOf(`@media ${query}`);
  if (start < 0) throw new Error(`no @media ${query}`);
  let depth = 0;
  for (let i = css.indexOf('{', start); i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    if (css[i] === '}' && --depth === 0) return css.slice(start, i + 1);
  }
  throw new Error('unbalanced');
}

const inputCss = compile(controlStyle(input));
const textareaCss = compile(controlStyle(textarea));

describe('control: default vars (every var-key path)', () => {
  it.each([
    ['bg', '--t-bg', 'transparent'],
    ['fg', '--t-fg', colorVars.fg.default],
    ['placeholder', '--t-placeholder', colorVars.fg.muted],
    ['edge', '--t-border-color', colorVars.border.control],
    ['radius', '--t-radius', staticVars.radius.md],
    ['padding-inline', '--t-padding-inline', staticVars.space['3']],
    ['font-size', '--t-font-size', staticVars.font.size.md],
    ['height', '--t-height', staticVars.control.height.md],
    ['accent', '--t-accent', colorVars.focusRing],
  ])('the %s var defaults to its token', (_label, name, token) => {
    expect(inputCss).toContain(`${name}: ${token}`);
  });

  it('the edge default is border.control, never the decorative border.default', () => {
    expect(colorVars.border.control).not.toBe(colorVars.border.default);
    expect(block(inputCss, '.ctl')).toContain(`--t-border-color: ${colorVars.border.control}`);
    expect(block(inputCss, '.ctl')).not.toContain(`--t-border-color: ${colorVars.border.default}`);
  });

  it('the box reads the vars it declares (colour, fill, edge, radius, font size)', () => {
    const rule = block(inputCss, '.ctl');
    expect(rule).toContain('color: var(--t-fg)');
    expect(rule).toContain('background-color: var(--t-bg)');
    expect(rule).toContain('border-color: var(--t-border-color)');
    expect(rule).toContain('border-radius: var(--t-radius)');
    expect(rule).toContain('font-size: var(--t-font-size)');
    expect(rule).toContain('padding-inline: var(--t-padding-inline)');
    expect(rule).toContain(`border-width: ${staticVars.borderWidth.hairline}`);
    expect(rule).toContain('border-style: solid');
  });

  it('the placeholder uses the placeholder var at full opacity', () => {
    const rule = block(inputCss, '::placeholder');
    expect(rule).toContain('color: var(--t-placeholder)');
    // Full opacity unless a Field slot value says otherwise (floating label at rest).
    expect(rule).toContain('opacity: var(--panux-field-placeholder-opacity, 1)');
  });

  it('includes the shared focus ring', () => {
    expect(inputCss).toContain(':focus-visible');
  });
});

describe('control: Textarea-shaped vars', () => {
  it('declares the optional block-axis vars with their defaults, and no height var', () => {
    expect(textareaCss).toContain(`--t-padding-block: ${staticVars.space['2']}`);
    expect(textareaCss).toContain(`--t-min-block-size: ${staticVars.target.min}`);
    expect(textareaCss).toContain('--t-max-block-size: none');
    expect(textareaCss).not.toContain('--t-height');
  });

  it('floors the min block size at the target size through max()', () => {
    expect(block(textareaCss, '.ctl')).toContain(
      `min-block-size: max(var(--t-min-block-size), ${staticVars.target.min})`,
    );
  });

  it('shrinks the block padding as well as the inline padding when invalid', () => {
    const invalid = block(textareaCss, '[data-invalid]');
    expect(invalid).toMatch(
      /padding-block-start: calc\(var\(--panux-field-control-padding-block-start, var\(--t-padding-block\)\) - /,
    );
    expect(invalid).toMatch(
      /padding-block-end: calc\(var\(--panux-field-control-padding-block-end, var\(--t-padding-block\)\) - /,
    );
    expect(invalid).toMatch(/padding-inline: calc\(var\(--t-padding-inline\) - /);
  });

  it('a single-line control has no block padding in its invalid rule', () => {
    expect(block(inputCss, '[data-invalid]')).not.toContain('padding-block');
  });
});

describe('control: state selectors', () => {
  it('hover recolours the edge to the accent variable, only while enabled, editable and valid', () => {
    const rule = block(
      inputCss,
      ':hover:not([data-disabled]):not([data-readonly]):not([data-invalid])',
    );
    expect(rule).toContain('border-color: var(--t-accent)');
  });

  it('invalid: danger edge, thin border, no hover rule can reach it', () => {
    const rule = block(inputCss, '[data-invalid]');
    expect(rule).toContain(`border-color: ${colorVars.danger.solid}`);
    expect(rule).toContain(`border-width: ${staticVars.borderWidth.thin}`);
    // Every hover rule, forced-colors block included, excludes an invalid control.
    const hoverSelectors = [...inputCss.matchAll(/([^{}]*:hover[^{}]*)\{/g)].map((m) => m[1]!);
    expect(hoverSelectors.length).toBeGreaterThanOrEqual(2);
    for (const selector of hoverSelectors) expect(selector).toContain(':not([data-invalid])');
  });

  it('invalid focus ring: only the colour is overridden, to danger.solid via a token var, after the base ring', () => {
    const rule = block(inputCss, '[data-invalid]:focus-visible');
    expect(rule.trim()).toBe(`outline-color: ${colorVars.danger.solid};`);
    expect(rule).toMatch(/outline-color: var\(--panux-/);
    expect(rule).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
    // The width and offset stay with the shared ring: the gap separates ring and edge.
    expect(rule).not.toContain('outline-offset');
    expect(rule).not.toContain('outline-width');
    expect(block(inputCss, ':focus-visible')).toContain(`outline-offset: ${staticVars.focusRing.offset}`);
    expect(inputCss).not.toMatch(/:(user-invalid|-moz-ui-invalid|invalid)\b/);
  });

  it('the invalid focus ring is more specific than the base ring (0,3,0 over 0,2,0)', () => {
    const selector = /(\.\S+)\[data-invalid\]:focus-visible \{/.exec(inputCss);
    expect(selector).not.toBeNull();
    expect(inputCss).toMatch(/\.ctl:focus-visible \{/);
  });

  it('the invalid padding compensation is exactly the thickness difference', () => {
    const rule = block(inputCss, '[data-invalid]');
    expect(rule).toContain(`(${staticVars.borderWidth.thin} - ${staticVars.borderWidth.hairline})`);
  });

  it('disabled: not-allowed, muted text, the decorative edge (exempt from 1.4.11)', () => {
    const rule = block(inputCss, '[data-disabled]');
    expect(rule).toContain('cursor: not-allowed');
    expect(rule).toContain(`color: ${colorVars.fg.muted}`);
    expect(rule).toContain(`border-color: ${colorVars.border.default}`);
  });

  it('read-only keeps the default cursor, validating shows progress', () => {
    expect(block(inputCss, '[data-readonly]')).toContain('cursor: default');
    expect(block(inputCss, '[data-validating]')).toContain('cursor: progress');
  });

  it('the contrast-theme dashed edge is fg.default and the ancestor has zero specificity', () => {
    // `:where()` keeps the ancestor at zero specificity, so the rule is (0,2,0) like the plain disabled rule.
    const rule = /:where\(\[data-theme='contrast'\]\) \.\S+\[data-disabled\] \{([^}]*)\}/.exec(
      inputCss,
    )?.[1];
    expect(rule).toBeDefined();
    expect(rule).toContain('border-style: dashed');
    expect(rule).toContain(`border-color: ${colorVars.fg.default}`);
  });

  it('the contrast dashed rule comes after the plain disabled rule so it wins at equal specificity', () => {
    expect(inputCss.indexOf(":where([data-theme='contrast'])")).toBeGreaterThan(
      inputCss.indexOf(`border-color: ${colorVars.border.default}`),
    );
  });
});

describe('control: Field slot reads (fallbackVar)', () => {
  it('a single-line control reads the block padding slot with a rem fallback, on both sides', () => {
    const rule = block(inputCss, '.ctl');
    expect(rule).toContain('padding-block-start: var(--panux-field-control-padding-block-start, 0rem)');
    expect(rule).toContain('padding-block-end: var(--panux-field-control-padding-block-end, 0rem)');
  });

  it('the block size is the larger of the height token and the slot padding plus one line plus both edges', () => {
    const rule = block(inputCss, '.ctl');
    expect(rule).toContain(
      `block-size: max(var(--t-height), calc(var(--panux-field-control-padding-block-start, 0rem) + var(--panux-field-control-padding-block-end, 0rem) + var(--t-font-size) * ${staticVars.font.lineHeight.tight} + 2 * ${staticVars.borderWidth.hairline}))`,
    );
  });

  it('a Textarea reads the slot padding with its own block padding variable as the fallback, on both sides', () => {
    const rule = block(textareaCss, '.ctl');
    expect(rule).toContain(
      'padding-block-start: var(--panux-field-control-padding-block-start, var(--t-padding-block))',
    );
    expect(rule).toContain(
      'padding-block-end: var(--panux-field-control-padding-block-end, var(--t-padding-block))',
    );
    expect(rule).not.toMatch(/(^|[\s;{])padding-block: /);
  });

  it('every slot read has a fallback: no bare var() of a slot name', () => {
    for (const css of [inputCss, textareaCss]) {
      const reads = [...css.matchAll(/var\(--panux-field-[a-z-]+(.)/g)];
      expect(reads.length).toBeGreaterThanOrEqual(1);
      for (const read of reads) expect(read[1], read[0]).toBe(',');
    }
  });
});

describe('control: colorScheme (specificity and order)', () => {
  const SCHEMES = Object.keys(controlSchemes) as ControlScheme[];

  it('the scheme ring is one rule after the shared ring, at the same specificity (0,2,0)', () => {
    const plain = inputCss.slice(0, inputCss.indexOf('@media (forced-colors: active)'));
    const ring = [...plain.matchAll(/\.ctl:focus-visible \{([^}]*)\}/g)].map((m) => m[1]!);
    expect(ring).toHaveLength(2);
    expect(ring[0]).toContain('outline: ');
    expect(ring[1]!.trim()).toBe('outline-color: var(--t-accent);');
  });

  it('the invalid ring (0,3,0) is emitted and is more specific than the scheme ring (0,2,0)', () => {
    const invalid = /(\.ctl)(\[data-invalid\])(:focus-visible) \{/.exec(inputCss);
    expect(invalid).not.toBeNull();
    // Selector weight: one class + one attribute + one pseudo-class vs one class + one pseudo-class.
    expect(invalid![0].match(/\.|\[|:/g)!.length).toBe(3);
    expect(inputCss.indexOf('.ctl[data-invalid]:focus-visible')).toBeGreaterThan(-1);
    expect(block(inputCss, '[data-invalid]:focus-visible').trim()).toBe(
      `outline-color: ${colorVars.danger.solid};`,
    );
  });

  it('forced colors: the Highlight ring rule beats the scheme ring (same specificity, emitted later)', () => {
    const forced = media(inputCss, '(forced-colors: active)');
    expect(forced).toMatch(/\.ctl:focus-visible \{[^}]*outline-color: Highlight/);
    // The @media block follows every plain selector, so the equal-specificity Highlight rule wins.
    expect(inputCss.indexOf('@media (forced-colors: active)')).toBeGreaterThan(
      inputCss.lastIndexOf('outline-color: var(--t-accent)'),
    );
  });

  it('the default scheme ring is the shared focus ring colour, unchanged', () => {
    expect(compile(controlScheme(input, 'accent'))).toContain(`--t-accent: ${colorVars.focusRing}`);
    expect(inputCss).toContain(`--t-accent: ${colorVars.focusRing}`);
    expect(block(inputCss, ':focus-visible')).toContain(`solid ${colorVars.focusRing}`);
  });

  it.each(SCHEMES)('the %s scheme and its tint map to the approved tokens', (scheme) => {
    const expected = {
      accent: [colorVars.focusRing, colorVars.accent.bg],
      neutral: [colorVars.fg.muted, colorVars.bg.subtle],
      danger: [colorVars.danger.solid, colorVars.danger.bg],
      success: [colorVars.success.solid, colorVars.success.bg],
      // The darker step: warning.solid is under 3:1 on bg.subtle in light and contrast.
      warning: [colorVars.warning.text, colorVars.warning.bg],
    }[scheme];
    expect(compile(controlScheme(input, scheme))).toContain(`--t-accent: ${expected[0]}`);
    expect(compile(controlSchemeTint(input, scheme))).toContain(`--t-bg: ${expected[1]}`);
  });

  it('no scheme rule holds a hover or invalid selector: the exclusions live once, in the base rule', () => {
    for (const scheme of SCHEMES) {
      for (const rule of [controlScheme(input, scheme), controlSchemeTint(input, scheme)]) {
        expect(compile(rule)).not.toMatch(/:hover|\[data-/);
      }
    }
    for (const selector of [...inputCss.matchAll(/([^{}]*:hover[^{}]*)\{/g)].map((m) => m[1]!)) {
      expect(selector).toContain(':not([data-disabled]):not([data-readonly]):not([data-invalid])');
    }
  });
});

describe('control: media queries', () => {
  it('coarse pointer only raises the font size to at least 1rem, keeping the token-driven value', () => {
    const coarse = media(inputCss, '(pointer: coarse)');
    expect(coarse).toContain('font-size: max(1rem, var(--t-font-size))');
    expect(coarse).not.toContain('block-size');
    expect(coarse).not.toContain('padding');
  });

  it('forced colors: system colours for the edge, hover, invalid and disabled', () => {
    const forced = media(inputCss, '(forced-colors: active)');
    expect(forced).toContain('border-color: FieldText');
    expect(forced).toMatch(
      /:hover:not\(\[data-disabled\]\):not\(\[data-readonly\]\):not\(\[data-invalid\]\) \{[^}]*border-color: Highlight/,
    );
    expect(forced).toMatch(/\[data-invalid\] \{[^}]*border-color: FieldText[^}]*border-width: /);
    // The danger ring override is undone in forced colors: the system colour keeps the ring.
    expect(forced).toMatch(/\[data-invalid\]:focus-visible \{[^}]*outline-color: Highlight/);
    expect(forced).toMatch(/\[data-disabled\] \{[^}]*color: GrayText[^}]*border-color: GrayText/);
  });

  it('forced colors uses no literal colour, only system colour keywords', () => {
    const forced = media(inputCss, '(forced-colors: active)');
    expect(forced).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
    expect(forced).not.toMatch(
      /var\(--panux-(fg|bg|border|danger|accent|neutral)-|var\(--panux-focusring\)/,
    );
  });
});

describe('control: variants and sizes', () => {
  it('outline is transparent, subtle fills with bg.subtle, and the disabled fill follows the variant', () => {
    const outline = compile(controlVariant(input, 'outline'));
    const subtle = compile(controlVariant(input, 'subtle'));
    expect(outline).toContain('--t-bg: transparent');
    expect(subtle).toContain(`--t-bg: ${colorVars.bg.subtle}`);
    expect(block(outline, '[data-disabled]')).toContain('--t-bg: transparent');
    expect(block(subtle, '[data-disabled]')).toContain(`--t-bg: ${colorVars.neutral.bg}`);
  });

  it.each([
    ['sm', '2', '1', 'sm', 'sm'],
    ['md', '3', '2', 'md', 'md'],
    ['lg', '4', '2', 'lg', 'lg'],
  ] as const)(
    'size %s maps to its space, font and height tokens',
    (size, padInline, padBlock, font, height) => {
      const single = compile(controlSizeVars(input, size));
      expect(single).toContain(`--t-padding-inline: ${staticVars.space[padInline]}`);
      expect(single).toContain(`--t-font-size: ${staticVars.font.size[font]}`);
      expect(single).toContain(`--t-height: ${staticVars.control.height[height]}`);
      const multi = compile(controlSizeVars(textarea, size));
      expect(multi).toContain(`--t-padding-block: ${staticVars.space[padBlock]}`);
      expect(multi).not.toContain('--t-height');
    },
  );

  it('sizes set vars only (no property that the recipe could not override per axis)', () => {
    for (const size of ['sm', 'md', 'lg'] as const) {
      const declarations = block(compile(controlSizeVars(input, size)), '.ctl');
      for (const line of declarations
        .split(';')
        .map((entry) => entry.trim())
        .filter(Boolean)) {
        expect(line, line).toMatch(/^--t-/);
      }
    }
  });

  it('the variant rule reassigns the fill at higher specificity than the base var', () => {
    const subtle = compile(controlVariant(input, 'subtle'));
    expect(subtle).toMatch(/\.ctl\[data-disabled\]/);
  });
});
