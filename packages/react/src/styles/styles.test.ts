import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { colorVars, staticVars } from '@panux-ui/tokens';
import { describe, expect, it } from 'vitest';
import { blockquoteSeeds } from '../Blockquote/Blockquote.css';
import { focusRingStyle } from './focusRing.css';
import * as typography from './typography.css';

/**
 * Smoke tests for packages/react/src/styles/ — these are plain style-rule
 * objects (not components), so there's no render/DOM behavior to test; what
 * matters is the shape contract every recipe (and, later, Prose's
 * descendant rules) depends on: plain serializable objects, token references
 * only (never literal colors/px), and the specific `:focus-visible` +
 * forced-colors behavior focusRing.css.ts documents.
 */

// A literal hex/rgb/hsl color or a bare pixel number would mean a value
// slipped in without going through the token system — every value in these
// files must be a CSS var() reference (tokens) or a structural/keyword
// value (e.g. 'solid', 'underline', 0).
function assertNoLiteralColorOrPx(value: unknown, path: string) {
  if (typeof value !== 'string') return;
  expect(value, `${path} looks like a literal hex color`).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  expect(value, `${path} looks like a literal rgb()/hsl() color`).not.toMatch(/^(rgb|hsl)a?\(/);
  expect(value, `${path} looks like a literal px value`).not.toMatch(/\d+px/);
}

function walk(obj: unknown, path: string, visit: (value: unknown, path: string) => void) {
  visit(obj, path);
  if (obj && typeof obj === 'object') {
    for (const [key, value] of Object.entries(obj)) {
      walk(value, `${path}.${key}`, visit);
    }
  }
}

describe('styles/focusRing.css', () => {
  it('is a plain serializable object', () => {
    expect(() => JSON.stringify(focusRingStyle)).not.toThrow();
    expect(typeof focusRingStyle).toBe('object');
  });

  it('targets :focus-visible, not :focus', () => {
    expect(focusRingStyle).toHaveProperty(':focus-visible');
    expect(focusRingStyle).not.toHaveProperty(':focus');
  });

  it('references token vars for outline color/width/offset, not literals', () => {
    const rule = focusRingStyle[':focus-visible'] as Record<string, unknown>;
    expect(rule.outline).toContain('var(');
    expect(rule.outlineOffset).toContain('var(');
  });

  it('has a forced-colors branch mapping to the system Highlight color', () => {
    const media = focusRingStyle['@media'] as Record<
      string,
      Record<string, Record<string, unknown>>
    >;
    expect(media).toBeDefined();
    const forcedColors = media['(forced-colors: active)'];
    expect(forcedColors).toBeDefined();
    const forcedFocusVisible = forcedColors?.[':focus-visible'];
    expect(forcedFocusVisible).toBeDefined();
    expect(String(forcedFocusVisible?.outline)).toContain('Highlight');
  });

  it('never sets outline: none without a replacement', () => {
    walk(focusRingStyle, 'focusRingStyle', (value, path) => {
      if (path.endsWith('.outline')) {
        expect(value, `${path} must not be 'none'`).not.toBe('none');
      }
    });
  });
});

describe('styles/typography.css', () => {
  const roles = Object.entries(typography);

  it('exports the full role set', () => {
    const names = Object.keys(typography);
    for (const role of [
      'textBase',
      'body',
      'heading1',
      'heading2',
      'heading3',
      'heading4',
      'heading5',
      'heading6',
      'inlineCode',
      'blockquote',
      'link',
      'mark',
      'em',
    ]) {
      expect(names).toContain(role);
    }
  });

  it.each(roles)('%s is a plain serializable style-rule object', (_name, rule) => {
    expect(() => JSON.stringify(rule)).not.toThrow();
    expect(typeof rule).toBe('object');
    expect(rule).not.toBeNull();
  });

  it.each(roles)('%s has zero literal colors/px — token references only', (name, rule) => {
    walk(rule, name, (value, path) => assertNoLiteralColorOrPx(value, path));
  });

  // D8: physical-direction keys break under dir="rtl". Every export in the
  // file is swept, nested pseudo objects (':hover' and friends) included; no
  // role legitimately needs a Left/Right key, so there are no exclusions.
  it.each(roles)(
    '%s has no Left/Right (physical-direction) key, nested keys included',
    (name, rule) => {
      const offenders: string[] = [];
      walk(rule, name, (value, path) => {
        if (value && typeof value === 'object') {
          for (const key of Object.keys(value)) {
            if (/Left|Right/.test(key)) offenders.push(`${path}.${key}`);
          }
        }
      });
      expect(offenders).toEqual([]);
    },
  );
});

/**
 * `blockquote` shape/drift guard — added in the R2 shared-foundations pass,
 * which moved the object to logical properties (`borderInlineStart*`,
 * `paddingInlineStart`) and dropped its block margins (`textBase`'s
 * `margin: 0` stays). The key set is pinned exactly so a physical key or a
 * margin cannot come back unnoticed.
 */
describe('styles/typography.css — blockquote (shape/drift guard)', () => {
  it('has exactly the textBase keys plus color, borderInlineStartWidth/Style/Color, and paddingInlineStart', () => {
    expect(Object.keys(typography.blockquote).sort()).toEqual(
      [
        ...Object.keys(typography.textBase),
        'color',
        'borderInlineStartWidth',
        'borderInlineStartStyle',
        'borderInlineStartColor',
        'paddingInlineStart',
      ]
        .filter((key, index, all) => all.indexOf(key) === index)
        .sort(),
    );
  });

  it.each([
    'borderLeftWidth',
    'borderLeftStyle',
    'borderLeftColor',
    'borderRightWidth',
    'borderRightStyle',
    'borderRightColor',
    'paddingLeft',
    'paddingRight',
    'marginLeft',
    'marginRight',
    'marginTop',
    'marginBottom',
  ])('has no %s key', (key) => {
    expect(typography.blockquote).not.toHaveProperty(key);
  });

  it("keeps textBase's margin: 0", () => {
    expect(typography.blockquote.margin).toBe(0);
  });

  it('borderInlineStartWidth stays on staticVars.borderWidth.thick', () => {
    expect(typography.blockquote.borderInlineStartWidth).toBe(staticVars.borderWidth.thick);
  });

  it('color stays on colorVars.fg.muted', () => {
    expect(typography.blockquote.color).toBe(colorVars.fg.muted);
  });
});

/**
 * Seed-sync guard, same idea as the `bodyMetrics` value-equality guard below:
 * `Blockquote.css.ts` READS three values from the shared `blockquote` object
 * as the defaults it seeds into its `--panux-blockquote-*` variables, so an
 * edit to the shared object must reach the component (or fail here) instead of
 * silently diverging. The real-build half, which checks the compiled root rule,
 * is "Blockquote's built CSS declares exactly the 12 approved --panux-blockquote-* custom properties, hash-free, all in Root's base rule, each read by a real declaration (G1)"
 * in `../../scripts/verify-css-scoping.test.ts`.
 */
describe('styles/typography.css — blockquote seeds', () => {
  it('Blockquote.css seeds its rule width, indent and neutral rule colour from the shared blockquote object', () => {
    expect(blockquoteSeeds.ruleWidth).toBe(typography.blockquote.borderInlineStartWidth);
    expect(blockquoteSeeds.indent).toBe(typography.blockquote.paddingInlineStart);
    expect(blockquoteSeeds.ruleColor).toBe(typography.blockquote.borderInlineStartColor);
  });

  it('the shared blockquote object seeds the neutral rule from border.default and the rule width from borderWidth.thick', () => {
    expect(typography.blockquote.borderInlineStartColor).toBe(colorVars.border.default);
    expect(typography.blockquote.borderInlineStartWidth).toBe(staticVars.borderWidth.thick);
  });
});

/**
 * `em`'s zero-inheritance shape guard — the highest-risk property of this
 * component per the approved plan: unlike every other role object above,
 * `em` must NOT spread `textBase` (or set any typographic property beyond
 * `font-style`), or emphasized text stops inheriting its parent's color/
 * line-height/margin/font-size/font-weight/font-family. See
 * typography.css.ts's `em` export comment and Em.css.ts's header comment
 * (citing the approved Q5 resolution) for the full "why". This is a static/
 * source-object guard; the real-build proof against Em's actual compiled CSS
 * output lives in ../scripts/verify-css-scoping.test.ts.
 */
describe('styles/typography.css — em (zero-inheritance shape)', () => {
  it('has exactly one key: fontStyle', () => {
    expect(Object.keys(typography.em)).toEqual(['fontStyle']);
  });

  it('sets fontStyle to italic', () => {
    expect(typography.em.fontStyle).toBe('italic');
  });

  it.each(['color', 'fontFamily', 'lineHeight', 'margin', 'fontSize', 'fontWeight'] as const)(
    'has no %s key (must inherit from the parent, not override it)',
    (key) => {
      expect(typography.em).not.toHaveProperty(key);
    },
  );
});

/**
 * `mark` shape/drift guard — added in the Phase 2 Typography `Mark` pass.
 * `Mark.css.ts` reads this object as the source of its `--panux-mark-*`
 * component-token defaults (see this file's `mark` export comment above), so
 * a drift between the two would be a real, silent visual regression, not
 * just a stale comment. `paddingLeft`/`paddingRight` must be genuinely gone
 * (replaced by the logical `paddingInline` shorthand, see the `mark` export
 * comment), `background` (the shorthand) must be gone in favour of the
 * `backgroundColor` longhand (R2), and `mark.backgroundColor` must stay in
 * sync with the `warning` colorScheme step `Mark.css.ts`'s recipe ships as
 * its default (D2 in the approved Mark plan) — if any of these drifts, this fails loudly instead of
 * silently. `mark.color` gets the same drift pin — it's the more
 * load-bearing of the two syncs, since every one of `colors.test.ts`'s 10
 * new Mark contrast rows is predicated on the foreground actually being
 * `fg.default`; a silent change to `fg.muted` here would leave every
 * existing test green while invalidating Mark's stated contrast guarantee.
 */
describe('styles/typography.css — mark (shape/drift guard)', () => {
  it('has exactly the four keys: backgroundColor, color, borderRadius, paddingInline', () => {
    expect(Object.keys(typography.mark).sort()).toEqual(
      ['backgroundColor', 'borderRadius', 'color', 'paddingInline'].sort(),
    );
  });

  it('has no paddingLeft/paddingRight keys (replaced by the logical paddingInline shorthand)', () => {
    expect(typography.mark).not.toHaveProperty('paddingLeft');
    expect(typography.mark).not.toHaveProperty('paddingRight');
  });

  it('has no background key (shorthand replaced by the backgroundColor longhand)', () => {
    expect(typography.mark).not.toHaveProperty('background');
  });

  it("mark.backgroundColor stays in sync with colorVars.warning.bg (Mark.css.ts's default colorScheme step)", () => {
    expect(typography.mark.backgroundColor).toBe(colorVars.warning.bg);
  });

  it("mark.color stays in sync with colorVars.fg.default (the forced foreground every colorScheme step relies on — see colors.test.ts's fg.default-on-*.bg rows)", () => {
    expect(typography.mark.color).toBe(colorVars.fg.default);
  });
});

/**
 * `inlineCode` shape/drift guard — added in the Phase 2 Typography `Code`
 * pass (component 5 of 9), mirroring the `mark` block above. `Code.css.ts`
 * reads this object's `color`/`backgroundColor`/`borderRadius`/
 * `paddingInline` as the source of its `--panux-code-*` component-token
 * defaults, so a drift between the two would be a real, silent visual
 * regression, not just a stale comment. This pins the NEW key set the D8
 * reshape produces (`background` → `backgroundColor`, `paddingLeft`/
 * `paddingRight` → `paddingInline`, `paddingTop`/`paddingBottom` dropped
 * entirely) and asserts the OLD keys are genuinely gone — see
 * typography.css.ts's `inlineCode` export comment for the full "why".
 */
describe('styles/typography.css — inlineCode (shape/drift guard)', () => {
  it('has exactly the seven keys: fontFamily, fontSize, lineHeight, color, backgroundColor, borderRadius, paddingInline', () => {
    expect(Object.keys(typography.inlineCode).sort()).toEqual(
      [
        'fontFamily',
        'fontSize',
        'lineHeight',
        'color',
        'backgroundColor',
        'borderRadius',
        'paddingInline',
      ].sort(),
    );
  });

  it('has no background/paddingLeft/paddingRight/paddingTop/paddingBottom keys (D8 reshape)', () => {
    expect(typography.inlineCode).not.toHaveProperty('background');
    expect(typography.inlineCode).not.toHaveProperty('paddingLeft');
    expect(typography.inlineCode).not.toHaveProperty('paddingRight');
    expect(typography.inlineCode).not.toHaveProperty('paddingTop');
    expect(typography.inlineCode).not.toHaveProperty('paddingBottom');
  });

  it('inlineCode.backgroundColor stays in sync with colorVars.bg.subtle', () => {
    expect(typography.inlineCode.backgroundColor).toBe(colorVars.bg.subtle);
  });

  it("inlineCode.color stays in sync with colorVars.fg.default (Code's base forces this same foreground for `subtle`/`outline`/`plain` alike in normal rendering — only overridden inside `subtle`/`outline`'s own forced-colors media block)", () => {
    expect(typography.inlineCode.color).toBe(colorVars.fg.default);
  });
});

/**
 * `link` shape/drift guard — added in the Phase 2 Typography `Link` pass
 * (component 7 of 9), mirroring the `mark`/`inlineCode` blocks above.
 * `Link.css.ts` reads this object's `textDecorationThickness`, `:hover`
 * `textDecorationThickness`, and `textUnderlineOffset` as the source of its
 * `--panux-link-decoration-thickness`/`--panux-link-decoration-thickness-hover`/
 * `--panux-link-underline-offset` defaults, so a drift between the two is a
 * silent visual regression, not just a stale comment. This pins the
 * `link` reshape (approved Link plan's D7, "reshape the shared link object"): the `textDecorationColor` tint is genuinely gone, the thickness
 * pair is present, and the offset reads the dedicated token rather than the
 * old `borderWidth.thin` borrow. See the `link` export comment in
 * typography.css.ts.
 */
describe('styles/typography.css — link (shape/drift guard)', () => {
  it('has exactly the five keys: color, textDecorationLine, textDecorationThickness, textUnderlineOffset, :hover', () => {
    expect(Object.keys(typography.link).sort()).toEqual(
      [
        ':hover',
        'color',
        'textDecorationLine',
        'textDecorationThickness',
        'textUnderlineOffset',
      ].sort(),
    );
  });

  it('has no textDecorationColor key (the accent.border underline tint was removed; the underline takes currentColor)', () => {
    expect(typography.link).not.toHaveProperty('textDecorationColor');
  });

  it('link.color stays in sync with colorVars.accent.text (the `accent` colorScheme step Link.css.ts ships as its default)', () => {
    expect(typography.link.color).toBe(colorVars.accent.text);
  });

  it('link.textDecorationThickness stays in sync with staticVars.borderWidth.hairline', () => {
    expect(typography.link.textDecorationThickness).toBe(staticVars.borderWidth.hairline);
  });

  it('link.textUnderlineOffset reads staticVars.font.underlineOffset.normal, not the old borderWidth.thin borrow', () => {
    expect(typography.link.textUnderlineOffset).toBe(staticVars.font.underlineOffset.normal);
    expect(typography.link.textUnderlineOffset).not.toBe(staticVars.borderWidth.thin);
  });

  it(':hover sets ONLY textDecorationThickness (staticVars.borderWidth.thin) — never a color', () => {
    const hover = typography.link[':hover'] as Record<string, unknown>;
    expect(Object.keys(hover)).toEqual(['textDecorationThickness']);
    expect(hover.textDecorationThickness).toBe(staticVars.borderWidth.thin);
  });
});

describe('styles/typography.css — *Metrics exports', () => {
  const metricsRoles = [
    ['bodyMetrics', typography.bodyMetrics],
    ['heading1Metrics', typography.heading1Metrics],
    ['heading2Metrics', typography.heading2Metrics],
    ['heading3Metrics', typography.heading3Metrics],
    ['heading4Metrics', typography.heading4Metrics],
    ['heading5Metrics', typography.heading5Metrics],
    ['heading6Metrics', typography.heading6Metrics],
  ] as const;

  it('exposes one *Metrics export per body/heading1-6 role', () => {
    const names = Object.keys(typography);
    for (const [name] of metricsRoles) {
      expect(names).toContain(name);
    }
  });

  it.each(metricsRoles)('%s is a plain serializable object', (_name, metrics) => {
    expect(() => JSON.stringify(metrics)).not.toThrow();
    expect(typeof metrics).toBe('object');
    expect(metrics).not.toBeNull();
  });

  // The precondition that keeps both Text.css.ts composition conflicts
  // (fontWeight vs. the `weight` axis, color vs. the `colorScheme` axis)
  // structurally unregressable — see Text.css.ts's "Conflict A/B" comments
  // and typography.css.ts's *Metrics header comment.
  it.each(metricsRoles)('%s has no fontWeight key', (_name, metrics) => {
    expect(metrics).not.toHaveProperty('fontWeight');
  });

  it.each(metricsRoles)('%s has no color key', (_name, metrics) => {
    expect(metrics).not.toHaveProperty('color');
  });

  it.each(metricsRoles)('%s only ever sets fontSize/lineHeight/letterSpacing', (_name, metrics) => {
    const allowed = new Set(['fontSize', 'lineHeight', 'letterSpacing']);
    for (const key of Object.keys(metrics)) {
      expect(allowed.has(key), `unexpected key "${key}"`).toBe(true);
    }
  });

  it('bodyMetrics has no letterSpacing key (body never sets one)', () => {
    expect(typography.bodyMetrics).not.toHaveProperty('letterSpacing');
  });

  it.each(['heading1Metrics', 'heading2Metrics', 'heading3Metrics'] as const)(
    '%s has fontSize/lineHeight/letterSpacing (all three)',
    (name) => {
      const metrics = typography[name];
      expect(metrics).toHaveProperty('fontSize');
      expect(metrics).toHaveProperty('lineHeight');
      expect(metrics).toHaveProperty('letterSpacing');
    },
  );

  it.each(['heading4Metrics', 'heading5Metrics', 'heading6Metrics'] as const)(
    '%s has no letterSpacing key (heading4-6 never set one)',
    (name) => {
      expect(typography[name]).not.toHaveProperty('letterSpacing');
    },
  );

  // Value-equality sync guard: `*Metrics` objects are hand-duplicated
  // literals (not derived via property access — see this file's header
  // comment on `body`/`heading1`–`6` above), so nothing at the type level
  // stops `bodyMetrics.fontSize` from silently drifting away from
  // `body.fontSize` if one is edited and not the other. `Text.css.ts`'s
  // recipe now reads `bodyMetrics` as its actual `size="md"` default (see
  // Text.css.ts's base.vars comment), so a drift here would be a real,
  // silent visual regression, not just a documentation mismatch. This would
  // fail loudly if either literal were edited without the other: e.g.
  // bumping `body.fontSize` to a new step without also updating
  // `bodyMetrics.fontSize` fails the matching assertion below immediately.
  const roleBySourceName = {
    body: typography.body,
    heading1: typography.heading1,
    heading2: typography.heading2,
    heading3: typography.heading3,
    heading4: typography.heading4,
    heading5: typography.heading5,
    heading6: typography.heading6,
  } as const;

  it.each(metricsRoles)('%s stays value-equal to its source role object', (name, metrics) => {
    const sourceName = name.replace(/Metrics$/, '') as keyof typeof roleBySourceName;
    const role = roleBySourceName[sourceName];
    for (const key of Object.keys(metrics) as Array<keyof typeof metrics>) {
      expect(metrics[key], `${name}.${key} vs. ${sourceName}.${key}`).toBe(
        role[key as keyof typeof role],
      );
    }
  });
});

// `Prose.css.ts` reuses the shared role objects instead of keeping a second copy
// (see the typography.css.ts header). A change to a shared object therefore
// changes Prose, silently, so this describe pins exactly what Prose reads: the
// import list, that each object is passed through whole, and the values Prose
// takes from them. The compiled-output side of the same contract is G-P10 and
// G-P11 in ../../scripts/verify-css-scoping.test.ts.
describe('styles/typography.css — Prose reads', () => {
  const proseSource = readFileSync(resolve(__dirname, '../Prose/Prose.css.ts'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');

  it('Prose.css.ts imports exactly the shared roles it is documented to read from typography.css', () => {
    const match = /import \{([^}]*)\} from '\.\.\/styles\/typography\.css';/.exec(proseSource);
    expect(match).not.toBeNull();
    const imported = (match?.[1] ?? '')
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean)
      .sort();
    expect(imported).toEqual(
      [
        'blockquote',
        'bodyMetrics',
        'em',
        'heading1',
        'heading1Metrics',
        'heading2',
        'heading2Metrics',
        'heading3',
        'heading3Metrics',
        'heading4',
        'heading4Metrics',
        'heading5',
        'heading5Metrics',
        'heading6',
        'heading6Metrics',
        'inlineCode',
        'link',
        'mark',
        'textBase',
      ].sort(),
    );
  });

  it('Prose.css.ts imports exactly the D1 style factories it is documented to read from styles/kbd, list, descriptionList and table', () => {
    const importsOf = (module: string): string[] => {
      const match = new RegExp(`import \\{([^}]*)\\} from '\\.\\./styles/${module}';`).exec(
        proseSource,
      );
      expect(match, `no import from ../styles/${module}`).not.toBeNull();
      return (match?.[1] ?? '')
        .split(',')
        .map((name) => name.trim())
        .filter(Boolean)
        .sort();
    };
    expect(importsOf('kbd')).toEqual(['kbdRule']);
    expect(importsOf('list')).toEqual(['listItem', 'listMarker', 'listMarkerType', 'listRoot']);
    expect(importsOf('descriptionList')).toEqual([
      'descriptionDetails',
      'descriptionList',
      'descriptionTerm',
    ]);
    expect(importsOf('table')).toEqual([
      'tableCaption',
      'tableCell',
      'tableHeaderCell',
      'tableRoot',
    ]);
  });

  it('Prose.css.ts calls each D1 factory with today\'s token values: kbd, list, dl, dt, dd and table rules', () => {
    expect(proseSource).toMatch(/kbdRule\(\{\s*fontFamily: staticVars\.font\.family\.mono,/);
    expect(proseSource).toMatch(/borderBlockEndWidth: staticVars\.borderWidth\.thin,/);
    expect(proseSource).toMatch(
      /typo\('ul, ol', listRoot\(\{ margin: 0, paddingInlineStart: proseVars\.listIndent \}\)\)/,
    );
    expect(proseSource).toMatch(/typo\('ul', listMarkerType\('disc'\)\)/);
    expect(proseSource).toMatch(/typo\('ol:not\(\[type\]\)', listMarkerType\('decimal'\)\)/);
    expect(proseSource).toMatch(
      /typo\('li', listMarker\(\{ color: colorVars\.fg\.muted \}\), '::marker'\)/,
    );
    expect(proseSource).toMatch(/typo\('dl', descriptionList\(\{ margin: 0 \}\)\)/);
    expect(proseSource).toMatch(/typo\('dt', descriptionTerm\(/);
    expect(proseSource).toMatch(/typo\('dd', descriptionDetails\(/);
    expect(proseSource).toMatch(/typo\('table', tableRoot\(\{ borderCollapse: 'collapse'/);
    expect(proseSource).toMatch(/tableCaption\(\{[\s\S]*captionSide: 'bottom'/);
  });

  it('Prose.css.ts passes link, focusRingStyle, blockquote, mark and em through whole, and drops only fontSize and lineHeight from inlineCode', () => {
    expect(proseSource).toMatch(/typoShared\('a\[href\]', \[link, focusRingStyle\]\)/);
    expect(proseSource).toMatch(/typoShared\('em', em\)/);
    expect(proseSource).toMatch(/typoShared\('blockquote', blockquote\)/);
    expect(proseSource).toMatch(/typoShared\('mark', \[\s*mark,/);
    expect(proseSource).toMatch(
      /Object\.entries\(inlineCode\)\.filter\(\(\[key\]\) => key !== 'fontSize' && key !== 'lineHeight'\)/,
    );
    expect(proseSource).toMatch(/fontSize: inlineCode\.fontSize as string/);
    expect(proseSource).toMatch(/lineHeight: inlineCode\.lineHeight as string/);
  });

  it('the values Prose takes from the shared roles are unchanged: heading weights, *Metrics sizes, bodyMetrics, inlineCode font metrics, textBase margin and colour', () => {
    expect([
      typography.heading1.fontWeight,
      typography.heading2.fontWeight,
      typography.heading3.fontWeight,
      typography.heading4.fontWeight,
      typography.heading5.fontWeight,
      typography.heading6.fontWeight,
    ]).toEqual([
      staticVars.font.weight.bold,
      staticVars.font.weight.bold,
      staticVars.font.weight.semibold,
      staticVars.font.weight.semibold,
      staticVars.font.weight.semibold,
      staticVars.font.weight.semibold,
    ]);
    expect(typography.heading1Metrics.fontSize).toBe(staticVars.font.size['4xl']);
    expect(typography.heading2Metrics.fontSize).toBe(staticVars.font.size['3xl']);
    expect(typography.heading3Metrics.fontSize).toBe(staticVars.font.size['2xl']);
    expect(typography.heading4Metrics.fontSize).toBe(staticVars.font.size.xl);
    expect(typography.heading5Metrics.fontSize).toBe(staticVars.font.size.lg);
    expect(typography.heading6Metrics.fontSize).toBe(staticVars.font.size.md);
    expect(typography.bodyMetrics).toEqual({
      fontSize: staticVars.font.size.md,
      lineHeight: staticVars.font.lineHeight.normal,
    });
    expect(typography.inlineCode.fontSize).toBe(staticVars.font.size.sm);
    expect(typography.inlineCode.lineHeight).toBe(staticVars.font.lineHeight.normal);
    expect(typography.textBase.margin).toBe(0);
    expect(typography.textBase.color).toBe(colorVars.fg.default);
  });
});
