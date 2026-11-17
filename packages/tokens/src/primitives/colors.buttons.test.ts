import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { vanillaExtractPlugin } from '@vanilla-extract/vite-plugin';
import { beforeAll, describe, expect, it } from 'vitest';
import { panuxUiIdentifiers } from '../../vanilla-extract-identifiers';
import { colorVars } from '../semantic/colorVars.css';

/**
 * B1 (Buttons family) contrast gate. Unlike `colors.test.ts`, which restates
 * primitive scale steps, every value here is the REAL resolved semantic token:
 * `colorVars.css.ts` is compiled in memory with the same vanilla-extract
 * options the package build uses, each mode's `--panux-*` declarations are
 * parsed from the emitted CSS, and a pairing is addressed by its `colorVars`
 * contract path (for example `accent.solid`). A token edit therefore moves
 * these rows with no hex restated here.
 *
 * Pairings follow the Button mapping in `.claude/context/react-patterns.md`
 * (Buttons section) and `identity.md`: solid is the `X.solid` fill with
 * `fg.onX`; subtle is `fg.default` on `X.bg` / `X.bgHover`; outline and ghost
 * are `X.text` (neutral: `fg.default`) on `bg.canvas` and on the `X.bg` hover
 * fill; the outline border is `X.solid` (neutral: `fg.muted`); disabled is
 * `fg.muted` on `neutral.bg`. The solid hover is an inset ring in `fg.onX`, so
 * no `solidHover` pairing is used.
 *
 * The focus ring vs `bg.canvas` (>= 3:1) is already gated in `colors.test.ts`
 * (the 'light focusRing on bg.canvas' and 'dark focusRing on bg.canvas' rows);
 * it is not repeated here.
 */

type Mode = 'light' | 'dark' | 'contrast';
type Scheme = 'accent' | 'danger' | 'success' | 'warning' | 'neutral';

const MODES: readonly Mode[] = ['light', 'dark', 'contrast'];
const SCHEMES: readonly Scheme[] = ['accent', 'danger', 'success', 'warning', 'neutral'];
const ON_SOLID = {
  accent: 'fg.onAccent',
  danger: 'fg.onDanger',
  success: 'fg.onSuccess',
  warning: 'fg.onWarning',
  neutral: 'fg.onNeutral',
} as const;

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

/** Resolves a `colorVars` contract path such as `'accent.solid'` to its hex in a mode. */
function token(mode: Mode, path: string): string {
  let node: unknown = colorVars;
  for (const key of path.split('.')) node = (node as Record<string, unknown>)[key];
  const ref = /^var\((--[^)]+)\)$/.exec(String(node));
  if (!ref) throw new Error(`colorVars.${path} is not a var() reference: ${String(node)}`);
  const hex = tokens[mode][ref[1]!];
  if (!hex) throw new Error(`No ${mode} value emitted for ${ref[1]} (colorVars.${path})`);
  return normalizeHex(hex);
}

const ratio = (mode: Mode, fg: string, bg: string) =>
  contrastRatio(token(mode, fg), token(mode, bg));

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

const matrix: (readonly [Mode, Scheme])[] = MODES.flatMap((mode) =>
  SCHEMES.map((scheme) => [mode, scheme] as const),
);

// Neutral outline/ghost text is fg.default; every status scheme uses X.text.
const textToken = (scheme: Scheme) => (scheme === 'neutral' ? 'fg.default' : `${scheme}.text`);

describe('Button contrast (real resolved semantic tokens)', () => {
  // (a) solid: fill X.solid, text fg.onX. The hover adds an inset ring in
  // fg.onX, so there is no solidHover pairing (see the known-gap describe).
  it.each(matrix)('%s %s solid: fg.onX on X.solid >= 4.5:1', (mode, scheme) => {
    expect(ratio(mode, ON_SOLID[scheme], `${scheme}.solid`)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  // (b) outline/ghost text on the page canvas and on the X.bg hover fill.
  it.each(matrix)('%s %s outline/ghost text on bg.canvas >= 4.5:1', (mode, scheme) => {
    expect(ratio(mode, textToken(scheme), 'bg.canvas')).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });
  it.each(matrix)('%s %s outline/ghost text on X.bg (hover) >= 4.5:1', (mode, scheme) => {
    expect(ratio(mode, textToken(scheme), `${scheme}.bg`)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  // (c) subtle: fg.default on X.bg and on X.bgHover. The token contract has a
  // `bgHover` for every scheme, neutral included.
  it.each(matrix)('%s %s subtle: fg.default on X.bg >= 4.5:1', (mode, scheme) => {
    expect(ratio(mode, 'fg.default', `${scheme}.bg`)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });
  it.each(matrix)('%s %s subtle: fg.default on X.bgHover >= 4.5:1', (mode, scheme) => {
    expect(ratio(mode, 'fg.default', `${scheme}.bgHover`)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  // (d) the outline border is a non-text UI boundary: WCAG 1.4.11, 3:1 vs the
  // canvas. The neutral border is fg.muted, held to the stricter 4.5:1 (contrast
  // mode overrides fg.muted to gray 12, see `contrastValues` in colorVars.css.ts).
  it.each(matrix.filter(([, scheme]) => scheme !== 'neutral'))(
    '%s %s outline border (X.solid) on bg.canvas >= 3:1 (WCAG 1.4.11)',
    (mode, scheme) => {
      expect(ratio(mode, `${scheme}.solid`, 'bg.canvas')).toBeGreaterThanOrEqual(NON_TEXT);
    },
  );
  it.each(MODES)('%s neutral outline border (fg.muted) on bg.canvas >= 4.5:1', (mode) => {
    expect(ratio(mode, 'fg.muted', 'bg.canvas')).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  // (e) disabled text is exempt from WCAG 1.4.3, but the plan gates it anyway.
  it.each(MODES)('%s disabled: fg.muted on neutral.bg >= 4.5:1', (mode) => {
    expect(ratio(mode, 'fg.muted', 'neutral.bg')).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });
  // A disabled outline or ghost button stays transparent, so its muted text sits
  // on whatever surface is behind it: the canvas (gated by the neutral outline
  // border row above) and the subtle background. There is no `bg.surface` token.
  it.each(MODES)('%s disabled outline/ghost: fg.muted on bg.subtle >= 4.5:1', (mode) => {
    expect(ratio(mode, 'fg.muted', 'bg.subtle')).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });
});

// Contrast-theme disabled cue (D2 of the B1 live QA): the contrast theme maps
// fg.muted to fg.default, so a disabled button's faded text is no cue. Button's
// recipe draws a DASHED edge in fg.default on every disabled variant in the
// contrast theme only (the `:where([data-theme=contrast])` rule in Button.css.ts,
// pinned by guard B-G15). That edge is a UI boundary: WCAG 1.4.11, 3:1 against
// every surface a button sits on (the canvas, the subtle background and the
// disabled neutral fill that solid and subtle take).
describe('contrast-theme disabled dashed edge (fg.default)', () => {
  it.each(['bg.canvas', 'bg.subtle', 'neutral.bg'])(
    'contrast disabled edge: fg.default on %s >= 3:1 (WCAG 1.4.11)',
    (surface) => {
      expect(ratio('contrast', 'fg.default', surface)).toBeGreaterThanOrEqual(NON_TEXT);
    },
  );
});

// D2 (icon-only error tint): an IconButton or CloseButton in the error state
// switches to the danger solid fill with fg.onDanger whatever its variant (the
// IconButton recipe, `&&[data-state="error"]:not([data-disabled])`). The
// pairings are the solid-danger ones gated above; they are repeated here under
// their own names, plus the fill boundary against both surfaces a button can sit
// on (the canvas and the subtle background), so a token edit that breaks the
// error tint fails a row that says so. The CSS guard I-G8 in
// packages/react/scripts/verify-css-scoping.test.ts pins that the recipe reads
// exactly these two tokens.
describe('icon-only error tint (danger.solid fill, fg.onDanger glyph)', () => {
  it.each(MODES)('%s error glyph: fg.onDanger on danger.solid >= 4.5:1', (mode) => {
    expect(ratio(mode, 'fg.onDanger', 'danger.solid')).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });
  it.each(MODES)('%s error fill: danger.solid on bg.canvas >= 3:1 (WCAG 1.4.11)', (mode) => {
    expect(ratio(mode, 'danger.solid', 'bg.canvas')).toBeGreaterThanOrEqual(NON_TEXT);
  });
  it.each(MODES)('%s error fill: danger.solid on bg.subtle >= 3:1 (WCAG 1.4.11)', (mode) => {
    expect(ratio(mode, 'danger.solid', 'bg.subtle')).toBeGreaterThanOrEqual(NON_TEXT);
  });
});

// Facts, not endorsements: these solidHover fills fail 4.5:1 against their
// fg.onX. Button does NOT use them (the solid hover is an fg.onX ring, with no
// token change), so they are pinned here instead of gated. If a token edit
// moves any number this fails, forcing a review of whether solidHover can be
// adopted.
describe('known below-AA solidHover pairings (NOT used by Button)', () => {
  const TOLERANCE = 0.02;
  it.each([
    ['light', 'warning', 'fg.onWarning', 3.47],
    ['contrast', 'warning', 'fg.onWarning', 3.47],
    ['light', 'neutral', 'fg.onNeutral', 4.05],
    ['contrast', 'neutral', 'fg.onNeutral', 4.05],
  ] as const)('%s %s.solidHover vs %s is %f:1 (below 4.5:1)', (mode, scheme, onX, expected) => {
    const actual = ratio(mode, onX, `${scheme}.solidHover`);
    expect(actual).toBeLessThan(AA_NORMAL_TEXT);
    expect(Math.abs(actual - expected)).toBeLessThanOrEqual(TOLERANCE);
  });
});
