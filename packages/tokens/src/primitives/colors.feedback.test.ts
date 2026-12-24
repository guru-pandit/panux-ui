import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { vanillaExtractPlugin } from '@vanilla-extract/vite-plugin';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { panuxUiIdentifiers } from '../../vanilla-extract-identifiers';
import { colorVars } from '../semantic/colorVars.css';

/**
 * FB-0 (Feedback: Spinner, Skeleton, Progress, Alert; later Toast) contrast gate, the sibling of
 * `colors.dataDisplay.test.ts` and built the same way: `colorVars.css.ts` is compiled in memory with the package
 * build's vanilla-extract options, each mode's `--panux-*` declarations are parsed from the emitted CSS, and a
 * pairing is addressed by its `colorVars` contract path. A token edit therefore moves these rows with no hex
 * restated here. TEST-ONLY: no token changes (api-conventions.md "FB Family Decisions", OQ-FB1-14).
 *
 * GATED rows (light, dark and contrast; the contrast theme equals light for the status scales):
 * - the status glyph of a subtle Alert or Toast, `<status>.text` on `<status>.bg`, at 3:1 (WCAG 1.4.11);
 * - the Progress indicator paint on the track (`neutral.bg`) and on the canvas, at 3:1 each. The paint is the
 *   `controlSchemes` accent of each colour scheme: accent `focusRing`, danger `danger.solid`, success
 *   `success.solid`, warning `warning.text` and neutral `fg.muted`.
 *
 * REMEDY rows (asserted BELOW 3:1, so the remedy stays justified): `warning.solid` on `warning.bg` and on the
 * track (light and contrast: 2.85 and 2.80; dark passes) and `neutral.solid` on the track (dark: 2.53; light and
 * contrast pass narrowly at 3.03) fail the bound, which is why a warning glyph and a warning indicator paint from
 * `warning.text` and a neutral indicator from `fg.muted` in every mode. If a token change lifts one of them to 3:1
 * the row fails and the remedy can be reviewed. The modes where the plain pairing passes are recorded only.
 *
 * RECORDED, NOT GATED: the Skeleton fill (`neutral.bg`) on the canvas. A Skeleton is a decorative placeholder,
 * not information (a decorative graphic is exempt from 1.4.11); its ratio is printed so a regression is visible.
 *
 * Alert and Toast text pairs (subtle `fg.default` on `<status>.bg`, solid `fg.on<Status>` on `<status>.solid`,
 * outline `<status>.text` on the canvas, the outline border `<status>.solid` on the canvas) are already gated
 * by the D2 Tag rows in `colors.dataDisplay.test.ts` and are cited there, not duplicated.
 *
 * Set `PANUX_PRINT_CONTRAST=1` to print every measured ratio as a table.
 */

type Mode = 'light' | 'dark' | 'contrast';

const MODES: readonly Mode[] = ['light', 'dark', 'contrast'];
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

const STATUS_GROUPS = ['accent', 'success', 'warning', 'danger'] as const;
const TRACK = 'neutral.bg';

describe('Feedback contrast, gated (real resolved semantic tokens)', () => {
  const glyphRows = MODES.flatMap((mode) => STATUS_GROUPS.map((group) => [mode, group] as const));

  it.each(glyphRows)('%s status glyph: <group>.text on <group>.bg >= 3:1 (%s)', (mode, group) => {
    expect(ratio(mode, `${group}.text`, `${group}.bg`)).toBeGreaterThanOrEqual(NON_TEXT);
  });

  // Mirrors `controlSchemes[scheme].accent` in packages/react/src/styles/control.ts, which the Progress indicator
  // paints from; control.test.ts pins that list to the same pairs, so the two cannot drift.
  const PAINTS = [
    ['accent', 'focusRing'],
    ['danger', 'danger.solid'],
    ['success', 'success.solid'],
    ['warning', 'warning.text'],
    ['neutral', 'fg.muted'],
  ] as const;
  const paintRows = MODES.flatMap((mode) =>
    PAINTS.map(([scheme, paint]) => [mode, scheme, paint] as const),
  );

  it.each(paintRows)(
    '%s Progress %s indicator: %s on the track (neutral.bg) >= 3:1',
    (mode, _scheme, paint) => {
      expect(ratio(mode, paint, TRACK)).toBeGreaterThanOrEqual(NON_TEXT);
    },
  );

  it.each(paintRows)('%s Progress %s indicator: %s on bg.canvas >= 3:1', (mode, _scheme, paint) => {
    expect(ratio(mode, paint, 'bg.canvas')).toBeGreaterThanOrEqual(NON_TEXT);
  });

  // The contrast theme reuses the light status scales (see colors.test.ts), so the gated glyph and paint
  // rows above cannot drift between the two without this row noticing.
  it.each(STATUS_GROUPS)('contrast theme equals light for %s (text, bg, solid)', (group) => {
    for (const part of ['text', 'bg', 'solid']) {
      expect(token('contrast', `${group}.${part}`), `${group}.${part}`).toBe(
        token('light', `${group}.${part}`),
      );
    }
  });
});

describe('Feedback remedy rows (asserted below 3:1 where the plain pairing fails: the remedy is justified)', () => {
  // Measured values (the plan estimated all three modes for each): warning.solid fails on its own tint and on
  // the track in light and contrast (2.85 and 2.80) but passes in dark (8.96 and 9.53); neutral.solid fails on
  // the track in dark only (2.53) and passes narrowly in light and contrast (3.03). The remedy paint is used in
  // every mode regardless (one rule, no per-mode branch); the modes where the plain pairing passes are recorded
  // below, not asserted.
  const LIGHT_LIKE = ['light', 'contrast'] as const;

  it.each(LIGHT_LIKE)(
    '%s warning.solid on warning.bg < 3:1 (glyph paints warning.text instead)',
    (mode) => {
      expect(ratio(mode, 'warning.solid', 'warning.bg')).toBeLessThan(NON_TEXT);
    },
  );

  it.each(LIGHT_LIKE)(
    '%s warning.solid on the track (neutral.bg) < 3:1 (indicator paints warning.text)',
    (mode) => {
      expect(ratio(mode, 'warning.solid', TRACK)).toBeLessThan(NON_TEXT);
    },
  );

  it('dark neutral.solid on the track (neutral.bg) < 3:1 (indicator paints fg.muted)', () => {
    expect(ratio('dark', 'neutral.solid', TRACK)).toBeLessThan(NON_TEXT);
  });

  it('records where the plain pairing already passes (dark warning.solid, light and contrast neutral.solid)', () => {
    for (const [mode, fg, bg] of [
      ['dark', 'warning.solid', 'warning.bg'],
      ['dark', 'warning.solid', TRACK],
      ['light', 'neutral.solid', TRACK],
      ['contrast', 'neutral.solid', TRACK],
    ] as const) {
      expect(Number.isFinite(ratio(mode, fg, bg)), `${mode} ${fg} on ${bg}`).toBe(true);
    }
  });
});

describe('Feedback contrast, recorded not gated', () => {
  it.each(MODES)('%s Skeleton fill: neutral.bg on bg.canvas is measured', (mode) => {
    expect(Number.isFinite(ratio(mode, 'neutral.bg', 'bg.canvas'))).toBe(true);
  });
});
