import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { vanillaExtractPlugin } from '@vanilla-extract/vite-plugin';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { panuxUiIdentifiers } from '../../vanilla-extract-identifiers';
import { colorVars } from '../semantic/colorVars.css';

/**
 * D1 (Data Display: Kbd, List, Data List, Card) contrast gate, the sibling of
 * `colors.forms.test.ts` and built the same way: `colorVars.css.ts` is compiled in
 * memory with the package build's vanilla-extract options, each mode's `--panux-*`
 * declarations are parsed from the emitted CSS, and a pairing is addressed by its
 * `colorVars` contract path. A token edit therefore moves these rows with no hex
 * restated here. TEST-ONLY: no token changes.
 *
 * GATED rows: the Kbd text (`fg.default`) on its `bg.subtle` fill at 4.5:1; muted text
 * (`fg.muted`, the Card description, the List indicator and a Data List label) on both
 * `bg.canvas` and `bg.subtle` at 4.5:1; and the Card focus ring (`focusRing`) on both
 * surfaces a Card paints at 3:1 (WCAG 1.4.11, 2.4.11), in light, dark and contrast.
 *
 * RECORDED, NOT GATED: the Kbd edge, the divided-list rule and the Card outline are
 * decorative edges (`border.default`): the information they carry is also carried by
 * layout and text, and a decorative edge is exempt from 1.4.11. Their ratios are
 * measured and printed under `PANUX_PRINT_CONTRAST=1` so a regression is visible, and
 * a row only asserts that the measurement exists.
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

const measured: {
  mode: Mode;
  fg: string;
  bg: string;
  fgHex: string;
  bgHex: string;
  ratio: string;
}[] = [];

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

describe('Data Display contrast, gated (real resolved semantic tokens)', () => {
  // The Kbd label sits on its `bg.subtle` fill (the raised and subtle variants; the
  // outline variant sits on the canvas, gated by the typography rows in colors.test.ts).
  it.each(MODES)('%s Kbd text: fg.default on bg.subtle >= 4.5:1', (mode) => {
    expect(ratio(mode, 'fg.default', 'bg.subtle')).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  // Muted text: the Card description, the List indicator and the Data List label.
  it.each(modeBySurface)('%s muted text: fg.muted on %s >= 4.5:1', (mode, surface) => {
    expect(ratio(mode, 'fg.muted', surface)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  // The `subtle` Card footer band sits on `bg.overlay` (the band must differ from the `bg.subtle`
  // fill behind it), so the footer text pairs with that step too.
  it.each(MODES)('%s subtle Card footer: fg.default on bg.overlay >= 4.5:1', (mode) => {
    expect(ratio(mode, 'fg.default', 'bg.overlay')).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });
  it.each(MODES)('%s subtle Card footer: fg.muted on bg.overlay >= 4.5:1', (mode) => {
    expect(ratio(mode, 'fg.muted', 'bg.overlay')).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  // The interactive Card draws its ring on the Root, over the canvas (outline, elevated) or
  // the subtle fill.
  it.each(modeBySurface)(
    '%s Card focus ring: focusRing on %s >= 3:1 (WCAG 1.4.11, 2.4.11)',
    (mode, surface) => {
      expect(ratio(mode, 'focusRing', surface)).toBeGreaterThanOrEqual(NON_TEXT);
    },
  );
});

// Decorative edges: recorded, never gated. `border.default` is 1.70:1 light and 2.06:1 dark
// on the canvas (see colors.forms.test.ts), by design under the 3:1 control-boundary bound.
describe('Data Display contrast, recorded not gated', () => {
  const RECORDED = [
    ['Kbd edge', 'border.default', 'bg.subtle'],
    ['Kbd edge', 'border.default', 'bg.canvas'],
    ['divided-list rule', 'border.default', 'bg.canvas'],
    ['divided-list rule', 'border.default', 'bg.subtle'],
    ['Card outline', 'border.default', 'bg.canvas'],
    ['Card outline', 'border.default', 'bg.subtle'],
    ['Card elevated dark edge', 'border.subtle', 'bg.canvas'],
  ] as const;
  const rows = MODES.flatMap((mode) => RECORDED.map((row) => [mode, ...row] as const));

  it.each(rows)('%s %s: %s on %s is measured', (mode, _label, fg, bg) => {
    expect(Number.isFinite(ratio(mode, fg, bg))).toBe(true);
  });
});

/**
 * D2 Tag contrast (D2-0; api-conventions.md "D2 Family Decisions", R5). Same resolved semantic tokens, TEST-ONLY:
 * a failing pairing is reported, never fixed by a token change. A Tag takes five colour schemes and three
 * variants:
 * - solid: `fg.on<Scheme>` on `<scheme>.solid` (text, 4.5:1). The remove button's focus ring is `currentColor`
 *   (the focus ring token would vanish on a solid accent fill), so the solid text row above also covers the
 *   ring and the glyph. That the ring is not clipped is a live check (e2e only), not a token pairing.
 * - subtle: `fg.default` on `<scheme>.bg` (4.5:1); the focus ring (`focusRing`) against that background (3:1).
 * - outline: `<scheme>.text` on `bg.canvas` (4.5:1) and the border `<scheme>.solid` on `bg.canvas` (3:1,
 *   WCAG 1.4.11, since the border is the only shape of an outline tag); focus ring on the canvas (3:1).
 * - neutral: `fg.default` and `fg.muted` on `neutral.bg` (4.5:1).
 */
describe('D2 Tag contrast, gated (real resolved semantic tokens)', () => {
  const SCHEMES = [
    ['accent', 'fg.onAccent'],
    ['neutral', 'fg.onNeutral'],
    ['danger', 'fg.onDanger'],
    ['success', 'fg.onSuccess'],
    ['warning', 'fg.onWarning'],
  ] as const;
  const rows = MODES.flatMap((mode) => SCHEMES.map(([scheme, on]) => [mode, scheme, on] as const));

  it.each(rows)('%s solid %s Tag: %s on <scheme>.solid >= 4.5:1', (mode, scheme, on) => {
    expect(ratio(mode, on, `${scheme}.solid`)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  it.each(rows)('%s subtle %s Tag: fg.default on <scheme>.bg >= 4.5:1', (mode, scheme) => {
    expect(ratio(mode, 'fg.default', `${scheme}.bg`)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  it.each(rows)('%s subtle %s Tag focus ring: focusRing on <scheme>.bg >= 3:1', (mode, scheme) => {
    expect(ratio(mode, 'focusRing', `${scheme}.bg`)).toBeGreaterThanOrEqual(NON_TEXT);
  });

  it.each(rows)('%s outline %s Tag: <scheme>.text on bg.canvas >= 4.5:1', (mode, scheme) => {
    expect(ratio(mode, `${scheme}.text`, 'bg.canvas')).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  it.each(rows)('%s outline %s Tag border: <scheme>.solid on bg.canvas >= 3:1', (mode, scheme) => {
    expect(ratio(mode, `${scheme}.solid`, 'bg.canvas')).toBeGreaterThanOrEqual(NON_TEXT);
  });

  it.each(MODES)('%s outline Tag focus ring: focusRing on bg.canvas >= 3:1', (mode) => {
    expect(ratio(mode, 'focusRing', 'bg.canvas')).toBeGreaterThanOrEqual(NON_TEXT);
  });

  it.each(MODES)('%s neutral Tag: fg.default on neutral.bg >= 4.5:1', (mode) => {
    expect(ratio(mode, 'fg.default', 'neutral.bg')).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  it.each(MODES)('%s neutral Tag muted text: fg.muted on neutral.bg >= 4.5:1', (mode) => {
    expect(ratio(mode, 'fg.muted', 'neutral.bg')).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });
});

/**
 * D3 Table contrast (D3-0; api-conventions.md "D3 Family Decisions", testing-strategy.md "D3 guards"). Same
 * resolved semantic tokens, TEST-ONLY: a failing pairing is reported, never fixed by a token change. The stripe
 * and the header band sit on `bg.subtle` (plain, outline) or `bg.overlay` (subtle, where the band must differ
 * from the `bg.subtle` fill), so both are checked:
 * - cell text `fg.default` and secondary text `fg.muted` on the stripe and header background (4.5:1);
 * - the sort glyph (`fg.muted`, a graphic carrying state, WCAG 1.4.11) on the header background (3:1);
 * - the focus ring (`focusRing`) of the SortButton on the header background and of the ScrollArea on the canvas (3:1).
 * Overflow, sticky stacking and that the ring is not clipped are live checks (e2e only).
 */
describe('D3 Table contrast, gated (real resolved semantic tokens)', () => {
  const BANDS = ['bg.subtle', 'bg.overlay'] as const;
  const rows = MODES.flatMap((mode) => BANDS.map((band) => [mode, band] as const));

  it.each(rows)('%s Table stripe and header on %s: fg.default >= 4.5:1', (mode, band) => {
    expect(ratio(mode, 'fg.default', band)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  it.each(rows)('%s Table stripe and header on %s: fg.muted >= 4.5:1', (mode, band) => {
    expect(ratio(mode, 'fg.muted', band)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  it.each(rows)('%s Table sort glyph on %s: fg.muted >= 3:1', (mode, band) => {
    expect(ratio(mode, 'fg.muted', band)).toBeGreaterThanOrEqual(NON_TEXT);
  });

  it.each(rows)('%s Table SortButton focus ring on header %s: focusRing >= 3:1', (mode, band) => {
    expect(ratio(mode, 'focusRing', band)).toBeGreaterThanOrEqual(NON_TEXT);
  });

  it.each(MODES)('%s Table ScrollArea focus ring: focusRing on bg.canvas >= 3:1', (mode) => {
    expect(ratio(mode, 'focusRing', 'bg.canvas')).toBeGreaterThanOrEqual(NON_TEXT);
  });
});
