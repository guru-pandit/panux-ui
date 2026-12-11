import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { vanillaExtractPlugin } from '@vanilla-extract/vite-plugin';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { panuxUiIdentifiers } from '../../vanilla-extract-identifiers';
import { colorVars } from '../semantic/colorVars.css';

/**
 * F1 (Forms family) contrast gate, the sibling of `colors.buttons.test.ts` and
 * built the same way: `colorVars.css.ts` is compiled in memory with the package
 * build's vanilla-extract options, each mode's `--panux-*` declarations are
 * parsed from the emitted CSS, and a pairing is addressed by its `colorVars`
 * contract path (for example `border.control`). A token edit therefore moves
 * these rows with no hex restated here.
 *
 * The pairings are the ones Input and Textarea (and every later form control)
 * paint: the control edge `border.control` (WCAG 1.4.11, at least 3:1 against
 * both surfaces a control sits on, `bg.canvas` and `bg.subtle`; `border.default`
 * is 1.70:1 light and 2.06:1 dark, so it is decorative only), the placeholder
 * (`fg.muted`), the value (`fg.default` on the subtle variant fill), the
 * invalid edge (`danger.solid`), the error text (`danger.text`), the focus
 * ring on the subtle fill, the disabled text (`fg.muted` on `neutral.bg`) and
 * the contrast-theme dashed disabled edge (`fg.default`).
 *
 * Set `PANUX_PRINT_CONTRAST=1` to print every measured ratio as a table.
 */

type Mode = 'light' | 'dark' | 'contrast';

const MODES: readonly Mode[] = ['light', 'dark', 'contrast'];
const AA_NORMAL_TEXT = 4.5;
const NON_TEXT = 3;

function srgbToLinear(channel: number) {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex: string) {
  const n = hex.replace('#', '');
  const r = parseInt(n.slice(0, 2), 16);
  const g = parseInt(n.slice(2, 4), 16);
  const b = parseInt(n.slice(4, 6), 16);
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

function contrastRatio(hexA: string, hexB: string) {
  const a = relativeLuminance(hexA);
  const b = relativeLuminance(hexB);
  const [lighter, darker] = a > b ? [a, b] : [b, a];
  return (lighter + 0.05) / (darker + 0.05);
}

/** Expands `#fff` to `#ffffff` so the helper above can slice two-digit channels. */
function normalizeHex(value: string) {
  const v = value.trim().toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(v)) return `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`;
  return v;
}

const tokens: Record<Mode, Record<string, string>> = { light: {}, dark: {}, contrast: {} };

/** Resolves a `colorVars` contract path such as `'border.control'` to its hex in a mode. */
function token(mode: Mode, path: string): string {
  let node: unknown = colorVars;
  for (const key of path.split('.')) node = (node as Record<string, unknown>)[key];
  const ref = /^var\((--[^)]+)\)$/.exec(String(node));
  if (!ref) throw new Error(`colorVars.${path} is not a var() reference: ${String(node)}`);
  const hex = tokens[mode][ref[1]!];
  if (!hex) throw new Error(`No ${mode} value emitted for ${ref[1]} (colorVars.${path})`);
  return normalizeHex(hex);
}

const measured: { mode: Mode; fg: string; bg: string; fgHex: string; bgHex: string; ratio: string }[] = [];

const ratio = (mode: Mode, fg: string, bg: string) => {
  const fgHex = token(mode, fg);
  const bgHex = token(mode, bg);
  const value = contrastRatio(fgHex, bgHex);
  measured.push({ mode, fg, bg, fgHex, bgHex, ratio: value.toFixed(2) });
  return value;
};

beforeAll(async () => {
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    plugins: [vanillaExtractPlugin({ identifiers: panuxUiIdentifiers })],
    build: {
      write: false,
      cssCodeSplit: false,
      lib: {
        entry: fileURLToPath(new URL('../semantic/colorVars.css.ts', import.meta.url)),
        formats: ['es'],
      },
    },
  });
  const outputs = (Array.isArray(result) ? result[0]! : (result as { output: unknown[] }))
    .output as {
    fileName: string;
    source?: string | Uint8Array;
  }[];
  const css = outputs
    .filter((o) => o.fileName.endsWith('.css'))
    .map((o) => String(o.source))
    .join('\n');
  const blocks = [...css.matchAll(/\.panux-ui-theme\[data-theme=(\w+)\][^{]*\{([^}]*)\}/g)];
  for (const [, mode, body] of blocks) {
    for (const decl of body!.split(';')) {
      const [name, value] = decl.split(/:(.*)/s);
      if (name && value) tokens[mode as Mode][name.trim()] = value.trim();
    }
  }
  for (const mode of MODES) {
    expect(Object.keys(tokens[mode]).length, `${mode} block parsed`).toBeGreaterThan(40);
  }
}, 60_000);

afterAll(() => {
  if (process.env.PANUX_PRINT_CONTRAST) {
    const lines = measured.map((m) => [m.mode, m.fg, m.fgHex, m.bg, m.bgHex, m.ratio].join(' '));
    process.stdout.write(`${[...new Set(lines)].join('\n')}\n`);
  }
});

const SURFACES = ['bg.canvas', 'bg.subtle'] as const;
const modeBySurface: (readonly [Mode, (typeof SURFACES)[number]])[] = MODES.flatMap((mode) =>
  SURFACES.map((surface) => [mode, surface] as const),
);

describe('Forms contrast (real resolved semantic tokens)', () => {
  // The control edge is the boundary that identifies the control (WCAG 1.4.11).
  it.each(modeBySurface)('%s border.control on %s >= 3:1 (WCAG 1.4.11)', (mode, surface) => {
    expect(ratio(mode, 'border.control', surface)).toBeGreaterThanOrEqual(NON_TEXT);
  });

  // Facts that explain why border.control exists: border.default is decorative.
  it.each(['light', 'dark'] as const)('%s border.default on bg.canvas stays below 3:1 (decorative only)', (mode) => {
    expect(ratio(mode, 'border.default', 'bg.canvas')).toBeLessThan(NON_TEXT);
  });

  // Placeholder text is real text (WCAG 1.4.3), on the outline (canvas) and
  // subtle (bg.subtle) variants.
  it.each(modeBySurface)('%s placeholder: fg.muted on %s >= 4.5:1', (mode, surface) => {
    expect(ratio(mode, 'fg.muted', surface)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  // The value typed into the subtle variant (fill bg.subtle); canvas is gated
  // by the typography rows in colors.test.ts.
  it.each(MODES)('%s value: fg.default on bg.subtle >= 4.5:1', (mode) => {
    expect(ratio(mode, 'fg.default', 'bg.subtle')).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  // Invalid edge: a UI boundary, 3:1 against both surfaces.
  it.each(modeBySurface)('%s invalid edge: danger.solid on %s >= 3:1 (WCAG 1.4.11)', (mode, surface) => {
    expect(ratio(mode, 'danger.solid', surface)).toBeGreaterThanOrEqual(NON_TEXT);
  });

  // The focus ring of an invalid control is also danger.solid (control.ts), so
  // the same 3:1 non-text bound applies to the ring against the control surface.
  it.each(modeBySurface)('%s invalid focus ring: danger.solid on %s >= 3:1 (WCAG 1.4.11, 2.4.11)', (mode, surface) => {
    expect(ratio(mode, 'danger.solid', surface)).toBeGreaterThanOrEqual(NON_TEXT);
  });

  // Error message text.
  it.each(modeBySurface)('%s error text: danger.text on %s >= 4.5:1', (mode, surface) => {
    expect(ratio(mode, 'danger.text', surface)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  // The focus ring on the canvas is gated in colors.test.ts; the subtle
  // variant adds the bg.subtle surface.
  it.each(MODES)('%s focus ring: focusRing on bg.subtle >= 3:1 (WCAG 1.4.11)', (mode) => {
    expect(ratio(mode, 'focusRing', 'bg.subtle')).toBeGreaterThanOrEqual(NON_TEXT);
  });

  // Disabled text is exempt from WCAG 1.4.3 but gated anyway (as for Button).
  it.each(MODES)('%s disabled: fg.muted on neutral.bg >= 4.5:1', (mode) => {
    expect(ratio(mode, 'fg.muted', 'neutral.bg')).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });
});

// Fieldset text (F1 Step 9): the legend (`fg.default`), the description and a disabled
// legend (`fg.muted`), and the group error (`danger.text`), on the page canvas and the
// subtle surface a group can sit on. Disabled text is exempt from 1.4.3 but gated anyway.
describe('Fieldset text contrast (real resolved semantic tokens)', () => {
  it.each(modeBySurface)('%s legend: fg.default on %s >= 4.5:1', (mode, surface) => {
    expect(ratio(mode, 'fg.default', surface)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  it.each(modeBySurface)('%s description and disabled legend: fg.muted on %s >= 4.5:1', (mode, surface) => {
    expect(ratio(mode, 'fg.muted', surface)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  it.each(modeBySurface)('%s group error: danger.text on %s >= 4.5:1', (mode, surface) => {
    expect(ratio(mode, 'danger.text', surface)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });
});

// colorScheme (Input, Textarea and every later text control): the scheme changes
// only the focus ring, the hover edge and the subtle tint. The token each scheme
// uses is the SAME table `packages/react/src/styles/control.ts` reads
// (`controlSchemes`); it is restated here by contrast path so a token or remedy
// change moves one row. `tint` is the surface the subtle variant paints.
const SCHEMES = {
  accent: { ring: 'focusRing', hover: 'focusRing', tint: 'accent.bg' },
  neutral: { ring: 'fg.muted', hover: 'fg.muted', tint: 'bg.subtle' },
  danger: { ring: 'danger.solid', hover: 'danger.solid', tint: 'danger.bg' },
  success: { ring: 'success.solid', hover: 'success.solid', tint: 'success.bg' },
  warning: { ring: 'warning.text', hover: 'warning.text', tint: 'warning.bg' },
} as const;
type SchemeName = keyof typeof SCHEMES;
const SCHEME_NAMES = Object.keys(SCHEMES) as SchemeName[];
const schemeByMode: (readonly [Mode, SchemeName])[] = MODES.flatMap((mode) =>
  SCHEME_NAMES.map((scheme) => [mode, scheme] as const),
);

describe('Forms colorScheme contrast (3 modes x 5 schemes)', () => {
  // One accent variable drives both the ring and the hover edge, so the accent scheme reads
  // `focusRing` for both. The plan names `accent.solid` for the hover edge: pin that they are
  // the same colour in every mode, so the documented hover colour is true.
  it.each(MODES)('%s focusRing and accent.solid are the same colour (one accent variable)', (mode) => {
    expect(token(mode, 'focusRing')).toBe(token(mode, 'accent.solid'));
  });

  it.each(schemeByMode)('%s %s ring and hover edge >= 3:1 on canvas, subtle and the tint', (mode, scheme) => {
    const s = SCHEMES[scheme];
    for (const surface of ['bg.canvas', 'bg.subtle', s.tint]) {
      expect(ratio(mode, s.ring, surface), `ring ${s.ring} on ${surface}`).toBeGreaterThanOrEqual(NON_TEXT);
      expect(ratio(mode, s.hover, surface), `hover ${s.hover} on ${surface}`).toBeGreaterThanOrEqual(NON_TEXT);
    }
  });

  it.each(schemeByMode)('%s %s tint carries the value, the placeholder, the edge and the invalid edge', (mode, scheme) => {
    const tint = SCHEMES[scheme].tint;
    expect(ratio(mode, 'fg.default', tint), `fg.default on ${tint}`).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
    expect(ratio(mode, 'fg.muted', tint), `fg.muted on ${tint}`).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
    expect(ratio(mode, 'border.control', tint), `border.control on ${tint}`).toBeGreaterThanOrEqual(NON_TEXT);
    expect(ratio(mode, 'danger.solid', tint), `danger.solid on ${tint}`).toBeGreaterThanOrEqual(NON_TEXT);
  });
});

// Toggles (F2: Checkbox, Radio, Switch, decision D13: no new token). A checked box or radio and
// a switch track in the scheme colour are UI boundaries and fills (WCAG 1.4.11, 3:1 against both
// surfaces the control sits on, bg.canvas and bg.subtle); the mark drawn on the solid fill (the
// check, the dash, the dot) and the Switch thumb (bg.canvas) are non-text graphics on that fill
// (3:1); and the unchecked edge (border.control) is the boundary of an off control. The mark
// colour of the raw schemes is the matching fg.onX token. Two schemes need a remedy and get one
// with no new token: warning (the expected failure: warning.solid is 2.97:1 on bg.subtle in light
// and contrast) and neutral (found by these rows: neutral.solid is 2.80:1 on bg.subtle in dark).
// The remedy blocks below pin what the recipes use instead.
const TOGGLE_FILL = {
  accent: { solid: 'accent.solid', on: 'fg.onAccent' },
  neutral: { solid: 'neutral.solid', on: 'fg.onNeutral' },
  danger: { solid: 'danger.solid', on: 'fg.onDanger' },
  success: { solid: 'success.solid', on: 'fg.onSuccess' },
  warning: { solid: 'warning.solid', on: 'fg.onWarning' },
} as const;

// What the toggle recipes paint per scheme (the table `styles/toggle.ts` reads as
// `toggleSchemes`): the same paths as TOGGLE_FILL except warning, which takes `warning.text`,
// and neutral, which takes `fg.muted` (as the text controls do for their accent), each for the
// fill and the edge, with the mark in `bg.canvas`. Restated here by contrast path so a token
// or remedy change moves one row.
const TOGGLE_PAINT = {
  accent: { fill: 'accent.solid', mark: 'fg.onAccent' },
  neutral: { fill: 'fg.muted', mark: 'bg.canvas' },
  danger: { fill: 'danger.solid', mark: 'fg.onDanger' },
  success: { fill: 'success.solid', mark: 'fg.onSuccess' },
  warning: { fill: 'warning.text', mark: 'bg.canvas' },
} as const;

describe('Toggles contrast: the schemes as painted (3 modes x 5 schemes)', () => {
  it.each(schemeByMode)('%s %s fill >= 3:1 on canvas and subtle (WCAG 1.4.11)', (mode, scheme) => {
    const fill = TOGGLE_PAINT[scheme].fill;
    for (const surface of SURFACES) {
      expect(ratio(mode, fill, surface), `${fill} on ${surface}`).toBeGreaterThanOrEqual(NON_TEXT);
    }
  });

  it.each(schemeByMode)('%s %s mark >= 3:1 on the fill', (mode, scheme) => {
    const { fill, mark } = TOGGLE_PAINT[scheme];
    expect(ratio(mode, mark, fill), `${mark} on ${fill}`).toBeGreaterThanOrEqual(NON_TEXT);
  });

  it.each(schemeByMode)('%s %s Switch thumb (bg.canvas) >= 3:1 on the fill', (mode, scheme) => {
    const { fill } = TOGGLE_PAINT[scheme];
    expect(ratio(mode, 'bg.canvas', fill), `bg.canvas on ${fill}`).toBeGreaterThanOrEqual(NON_TEXT);
  });

  it.each(schemeByMode)('%s %s outline variant: the fill used as an edge and a mark >= 3:1 on canvas, subtle and the tint', (mode, scheme) => {
    const fill = TOGGLE_PAINT[scheme].fill;
    for (const surface of ['bg.canvas', 'bg.subtle', SCHEMES[scheme].tint]) {
      expect(ratio(mode, fill, surface), `${fill} on ${surface}`).toBeGreaterThanOrEqual(NON_TEXT);
    }
  });

  it.each(modeBySurface)('%s off-track and unchecked edge: border.control on %s >= 3:1 (WCAG 1.4.11)', (mode, surface) => {
    expect(ratio(mode, 'border.control', surface)).toBeGreaterThanOrEqual(NON_TEXT);
  });

  it.each(MODES)('%s the Switch thumb off (border.control on the off track, bg.subtle) keeps >= 3:1', (mode) => {
    expect(ratio(mode, 'border.control', 'bg.subtle')).toBeGreaterThanOrEqual(NON_TEXT);
  });
});

describe('Toggles contrast: the recorded failures of the raw pairing and their remedies', () => {
  // The raw token pairings that fail as a fill. Pinning the failures keeps the remedies honest:
  // if a token edit makes one clear 3:1 everywhere, its row goes red and the remedy can be
  // dropped on purpose.
  it.each(['light', 'contrast'] as const)('%s warning.solid is under 3:1 on bg.subtle (2.97:1), so it is not the warning fill', (mode) => {
    expect(ratio(mode, 'warning.solid', 'bg.subtle')).toBeLessThan(NON_TEXT);
  });

  it('dark neutral.solid is under 3:1 on bg.subtle (2.80:1), so it is not the neutral fill', () => {
    expect(ratio('dark', 'neutral.solid', 'bg.subtle')).toBeLessThan(NON_TEXT);
  });

  // The remedies are existing tokens (D13): warning.text and fg.muted as the fill and edge, with
  // bg.canvas as the mark, in every mode.
  it.each(MODES)('%s the remedy fills (warning.text and fg.muted) are >= 3:1 on canvas, subtle and their tints, and the bg.canvas mark >= 3:1 on each', (mode) => {
    for (const [scheme, fill] of [['warning', 'warning.text'], ['neutral', 'fg.muted']] as const) {
      for (const surface of ['bg.canvas', 'bg.subtle', SCHEMES[scheme].tint]) {
        expect(ratio(mode, fill, surface), `${fill} on ${surface}`).toBeGreaterThanOrEqual(NON_TEXT);
      }
      expect(ratio(mode, 'bg.canvas', fill), `bg.canvas on ${fill}`).toBeGreaterThanOrEqual(NON_TEXT);
    }
  });

  it.each(schemeByMode)('%s %s the raw fill pairing (X.solid, fg.onX), measured for the record', (mode, scheme) => {
    const { solid, on } = TOGGLE_FILL[scheme];
    // Only measured here (it feeds PANUX_PRINT_CONTRAST); the assertions are the painted rows above.
    expect(ratio(mode, on, solid)).toBeGreaterThan(1);
    expect(ratio(mode, solid, 'bg.canvas')).toBeGreaterThan(1);
  });
});

// F3 (Native Select, Number Input, Slider; decision D10: no new token). The colours are the ones
// the Input look and the toggles already use, so these rows pin that the F3 pairings clear 3:1
// before the recipes exist, in light, dark and contrast, and a token edit moves one row.
//
// Slider (design-system.md "F3 looks"): the track is `bg.subtle` with a `border.control` edge; the
// range fill and the thumb edge take the scheme colour from the same map the toggles paint
// (`toggleSchemes` in packages/react/src/styles/toggle.ts, restated as TOGGLE_PAINT above: warning
// takes `warning.text`, neutral takes `fg.muted`); the thumb face is `bg.canvas`.
// Native Select: the chevron is `--panux-native-select-indicator-color`, restated here as `fg.muted`
// (its default) and `fg.default` (a consumer may take it), against every background a select paints
// (canvas for outline, subtle for subtle, the scheme tint for a coloured subtle select, `neutral.bg`
// disabled). Number Input: the stepper glyph is `--panux-number-input-stepper-color` (same two
// colours) on the same backgrounds.
describe('Slider contrast (3 modes x 5 schemes, as the toggles paint them)', () => {
  it.each(schemeByMode)('%s %s range fill >= 3:1 on the track (bg.subtle) and on the canvas (WCAG 1.4.11)', (mode, scheme) => {
    const fill = TOGGLE_PAINT[scheme].fill;
    expect(ratio(mode, fill, 'bg.subtle'), `${fill} on the track bg.subtle`).toBeGreaterThanOrEqual(NON_TEXT);
    expect(ratio(mode, fill, 'bg.canvas'), `${fill} on bg.canvas`).toBeGreaterThanOrEqual(NON_TEXT);
  });

  it.each(schemeByMode)('%s %s thumb edge >= 3:1 on canvas, the track and the tint, and the bg.canvas thumb face >= 3:1 on the range fill', (mode, scheme) => {
    const fill = TOGGLE_PAINT[scheme].fill;
    for (const surface of ['bg.canvas', 'bg.subtle', SCHEMES[scheme].tint]) {
      expect(ratio(mode, fill, surface), `thumb edge ${fill} on ${surface}`).toBeGreaterThanOrEqual(NON_TEXT);
    }
    expect(ratio(mode, 'bg.canvas', fill), `thumb face bg.canvas on ${fill}`).toBeGreaterThanOrEqual(NON_TEXT);
  });

  it.each(modeBySurface)('%s track edge: border.control on %s >= 3:1 (the thumb neutral edge and the empty track boundary)', (mode, surface) => {
    expect(ratio(mode, 'border.control', surface)).toBeGreaterThanOrEqual(NON_TEXT);
  });
});

const F3_GLYPH_BACKGROUNDS = (scheme: SchemeName) =>
  ['bg.canvas', 'bg.subtle', SCHEMES[scheme].tint, 'neutral.bg'] as const;

describe('Native Select chevron and Number Input stepper glyph contrast (3 modes x 5 schemes)', () => {
  it.each(schemeByMode)('%s %s native select chevron (fg.muted and fg.default) >= 3:1 on canvas, subtle, the tint and the disabled fill (WCAG 1.4.11)', (mode, scheme) => {
    for (const glyph of ['fg.muted', 'fg.default']) {
      for (const surface of F3_GLYPH_BACKGROUNDS(scheme)) {
        expect(ratio(mode, glyph, surface), `chevron ${glyph} on ${surface}`).toBeGreaterThanOrEqual(NON_TEXT);
      }
    }
  });

  it.each(schemeByMode)('%s %s number input stepper glyph (fg.muted and fg.default) >= 3:1 on canvas, subtle, the tint and the disabled fill (WCAG 1.4.11)', (mode, scheme) => {
    for (const glyph of ['fg.muted', 'fg.default']) {
      for (const surface of F3_GLYPH_BACKGROUNDS(scheme)) {
        expect(ratio(mode, glyph, surface), `stepper ${glyph} on ${surface}`).toBeGreaterThanOrEqual(NON_TEXT);
      }
    }
  });
});

// F4 (Segmented Control, Select; no new token, design-system.md "F4 looks"). The looks are settled at
// CP-S (developer screenshot review), so these rows pin the PAIRINGS the recipes may paint, all from
// existing tokens, in the same form as the F2 and F3 rows: a recipe that picks a colour outside this
// set adds its row here first. A pairing that failed would be reported with a proposed token choice, never
// patched by changing the token contract.
//
// Segmented Control. solid: the track is `bg.subtle` with a `border.control` edge, the sliding indicator
// takes the scheme fill (TOGGLE_PAINT: warning takes `warning.text`, neutral `fg.muted`) and its text is the
// scheme mark (`fg.onX`, or `bg.canvas` for the two remedies), which is real text, so 4.5:1 on the fill.
// outline: the track is the page canvas with the `border.control` edge, the indicator is the scheme tint
// (`SCHEMES[scheme].tint`) carrying `fg.default` text and a scheme edge. Unchecked item text is `fg.default`
// or `fg.muted` on the track. Disabled text is exempt from 1.4.3 but gated anyway (as the F1 rows do), and
// the contrast theme's dashed disabled edge is gated by the block further down.
describe('Segmented Control contrast, solid variant (3 modes x 5 schemes)', () => {
  it.each(schemeByMode)('%s %s indicator fill >= 3:1 on the track (bg.subtle) and on the canvas (WCAG 1.4.11)', (mode, scheme) => {
    const fill = TOGGLE_PAINT[scheme].fill;
    for (const surface of SURFACES) {
      expect(ratio(mode, fill, surface), `indicator ${fill} on ${surface}`).toBeGreaterThanOrEqual(NON_TEXT);
    }
  });

  it.each(schemeByMode)('%s %s checked item text (the scheme mark) >= 4.5:1 on the indicator fill (WCAG 1.4.3)', (mode, scheme) => {
    const { fill, mark } = TOGGLE_PAINT[scheme];
    expect(ratio(mode, mark, fill), `${mark} on ${fill}`).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  it.each(modeBySurface)('%s unchecked item text (fg.default and fg.muted) >= 4.5:1 on the track (%s)', (mode, surface) => {
    expect(ratio(mode, 'fg.default', surface)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
    expect(ratio(mode, 'fg.muted', surface)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  it.each(modeBySurface)('%s track edge: border.control on %s >= 3:1 (WCAG 1.4.11)', (mode, surface) => {
    expect(ratio(mode, 'border.control', surface)).toBeGreaterThanOrEqual(NON_TEXT);
  });
});

describe('Segmented Control contrast, outline variant (3 modes x 5 schemes)', () => {
  it.each(schemeByMode)('%s %s indicator tint carries the checked text (fg.default) >= 4.5:1', (mode, scheme) => {
    const tint = SCHEMES[scheme].tint;
    expect(ratio(mode, 'fg.default', tint), `fg.default on ${tint}`).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  it.each(schemeByMode)('%s %s indicator edge (the scheme fill) >= 3:1 on canvas, subtle and the tint (WCAG 1.4.11)', (mode, scheme) => {
    const fill = TOGGLE_PAINT[scheme].fill;
    for (const surface of ['bg.canvas', 'bg.subtle', SCHEMES[scheme].tint]) {
      expect(ratio(mode, fill, surface), `${fill} on ${surface}`).toBeGreaterThanOrEqual(NON_TEXT);
    }
  });

  it.each(schemeByMode)('%s %s unchecked text (fg.default and fg.muted) >= 4.5:1 on the canvas track and the tint (a hovered or subtle track)', (mode, scheme) => {
    for (const surface of ['bg.canvas', SCHEMES[scheme].tint]) {
      expect(ratio(mode, 'fg.default', surface), `fg.default on ${surface}`).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
      expect(ratio(mode, 'fg.muted', surface), `fg.muted on ${surface}`).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
    }
  });
});

describe('Segmented Control contrast, disabled (exempt from 1.4.3, gated anyway)', () => {
  it.each(MODES)('%s disabled item text: fg.muted on neutral.bg >= 4.5:1', (mode) => {
    expect(ratio(mode, 'fg.muted', 'neutral.bg')).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });
});

// Select. Trigger: the value (`fg.default`) and the placeholder (`fg.muted`) are text on the control surface
// (canvas for outline, subtle for subtle, the scheme tint for a coloured subtle trigger); the edge is
// `border.control`; the chevron (`--panux-select-indicator-color`, fg.muted or fg.default) is a graphic.
// Content: the list surface is the canvas, the overlay surface (`bg.overlay`) or the subtle surface;
// item text is `fg.default`, a group label `fg.muted`. The highlighted item is the keyboard-focus
// indicator of a combobox (aria-activedescendant, WCAG 2.4.11 and 1.4.11), so the tint alone is not
// enough: the recipe must also draw a mark in the scheme ring colour (`SCHEMES[scheme].ring`) that is
// >= 3:1 on the list surface and on the tint. The selected indicator (the check) is a graphic in
// `fg.default` or the scheme fill, >= 3:1 on the list surface and on the highlight tint.
const SELECT_CONTENT_SURFACES = ['bg.canvas', 'bg.overlay', 'bg.subtle'] as const;
const SELECT_TRIGGER_SURFACES = (scheme: SchemeName) => ['bg.canvas', 'bg.subtle', SCHEMES[scheme].tint] as const;

describe('Select trigger contrast (3 modes x 5 schemes)', () => {
  it.each(schemeByMode)('%s %s value (fg.default) and placeholder (fg.muted) >= 4.5:1 on the trigger surfaces', (mode, scheme) => {
    for (const surface of SELECT_TRIGGER_SURFACES(scheme)) {
      expect(ratio(mode, 'fg.default', surface), `value on ${surface}`).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
      expect(ratio(mode, 'fg.muted', surface), `placeholder on ${surface}`).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
    }
  });

  it.each(schemeByMode)('%s %s edge (border.control), invalid edge (danger.solid) and chevron (fg.muted, fg.default) >= 3:1 on the trigger surfaces and the disabled fill (WCAG 1.4.11)', (mode, scheme) => {
    for (const surface of SELECT_TRIGGER_SURFACES(scheme)) {
      expect(ratio(mode, 'border.control', surface), `edge on ${surface}`).toBeGreaterThanOrEqual(NON_TEXT);
      expect(ratio(mode, 'danger.solid', surface), `invalid edge on ${surface}`).toBeGreaterThanOrEqual(NON_TEXT);
      for (const glyph of ['fg.muted', 'fg.default']) {
        expect(ratio(mode, glyph, surface), `chevron ${glyph} on ${surface}`).toBeGreaterThanOrEqual(NON_TEXT);
      }
    }
    for (const glyph of ['fg.muted', 'fg.default']) {
      expect(ratio(mode, glyph, 'neutral.bg'), `chevron ${glyph} on neutral.bg`).toBeGreaterThanOrEqual(NON_TEXT);
    }
  });

  it.each(schemeByMode)('%s %s the scheme ring (focus ring and open edge) >= 3:1 on the trigger surfaces (WCAG 1.4.11, 2.4.11)', (mode, scheme) => {
    const ring = SCHEMES[scheme].ring;
    for (const surface of SELECT_TRIGGER_SURFACES(scheme)) {
      expect(ratio(mode, ring, surface), `${ring} on ${surface}`).toBeGreaterThanOrEqual(NON_TEXT);
    }
  });

  it.each(MODES)('%s disabled trigger text: fg.muted on neutral.bg >= 4.5:1 (exempt from 1.4.3, gated anyway)', (mode) => {
    expect(ratio(mode, 'fg.muted', 'neutral.bg')).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });
});

describe('Select content contrast (3 modes x 3 list surfaces, and 5 schemes for the highlight)', () => {
  const modeByContentSurface = MODES.flatMap((mode) =>
    SELECT_CONTENT_SURFACES.map((surface) => [mode, surface] as const),
  );

  it.each(modeByContentSurface)('%s on %s: item text (fg.default) and group label (fg.muted) >= 4.5:1; the list edge (border.control) >= 3:1', (mode, surface) => {
    expect(ratio(mode, 'fg.default', surface), `item on ${surface}`).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
    expect(ratio(mode, 'fg.muted', surface), `group label on ${surface}`).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
    expect(ratio(mode, 'border.control', surface), `list edge on ${surface}`).toBeGreaterThanOrEqual(NON_TEXT);
  });

  it.each(schemeByMode)('%s %s highlighted item: fg.default >= 4.5:1 on the tint, and the scheme ring mark >= 3:1 on the tint and on every list surface', (mode, scheme) => {
    const tint = SCHEMES[scheme].tint;
    const ring = SCHEMES[scheme].ring;
    expect(ratio(mode, 'fg.default', tint), `highlight text on ${tint}`).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
    expect(ratio(mode, ring, tint), `highlight mark ${ring} on ${tint}`).toBeGreaterThanOrEqual(NON_TEXT);
    for (const surface of SELECT_CONTENT_SURFACES) {
      expect(ratio(mode, ring, surface), `highlight mark ${ring} on ${surface}`).toBeGreaterThanOrEqual(NON_TEXT);
    }
  });

  it.each(schemeByMode)('%s %s selected indicator (fg.default, or the scheme fill) >= 3:1 on every list surface and on the highlight tint', (mode, scheme) => {
    const fill = TOGGLE_PAINT[scheme].fill;
    for (const surface of [...SELECT_CONTENT_SURFACES, SCHEMES[scheme].tint]) {
      expect(ratio(mode, 'fg.default', surface), `check fg.default on ${surface}`).toBeGreaterThanOrEqual(NON_TEXT);
      expect(ratio(mode, fill, surface), `check ${fill} on ${surface}`).toBeGreaterThanOrEqual(NON_TEXT);
    }
  });

  it.each(MODES)('%s a disabled item (fg.muted) >= 4.5:1 on every list surface (exempt from 1.4.3, gated anyway)', (mode) => {
    for (const surface of SELECT_CONTENT_SURFACES) {
      expect(ratio(mode, 'fg.muted', surface), `disabled item on ${surface}`).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
    }
  });
});

// The contrast theme maps fg.muted to a near-black step, so faded text is no
// disabled cue; the control draws a dashed fg.default edge instead (as Button
// does). That edge is a UI boundary: 3:1 against every surface a control sits on.
describe('contrast-theme dashed disabled edge (fg.default)', () => {
  it.each(['bg.canvas', 'bg.subtle', 'neutral.bg'])(
    'contrast disabled edge: fg.default on %s >= 3:1 (WCAG 1.4.11)',
    (surface) => {
      expect(ratio('contrast', 'fg.default', surface)).toBeGreaterThanOrEqual(NON_TEXT);
    },
  );
});

// Guards on the measurement itself: a token that stopped being an opaque six-digit
// hex (an alpha channel, a colour function) would be measured wrongly or as NaN.
describe('Forms contrast: the measurement is sound', () => {
  it('every token the rows above measured resolved to an opaque six-digit hex', () => {
    expect(measured.length).toBeGreaterThan(30);
    for (const row of measured) {
      expect(row.fgHex, `${row.mode} ${row.fg}`).toMatch(/^#[0-9a-f]{6}$/);
      expect(row.bgHex, `${row.mode} ${row.bg}`).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it.each(MODES)('%s border.control is a different, stronger edge than the decorative border.default', (mode) => {
    expect(token(mode, 'border.control')).not.toBe(token(mode, 'border.default'));
    for (const surface of SURFACES) {
      expect(ratio(mode, 'border.control', surface)).toBeGreaterThan(
        ratio(mode, 'border.default', surface),
      );
    }
  });

  it('the WCAG ratio helper is right on its two anchors (black on white is 21:1, a colour on itself is 1:1)', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 5);
    expect(contrastRatio('#767676', '#ffffff')).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
    expect(contrastRatio('#777777', '#ffffff')).toBeLessThan(AA_NORMAL_TEXT);
  });
});
