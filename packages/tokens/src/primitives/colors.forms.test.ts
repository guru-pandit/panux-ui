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
