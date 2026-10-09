import { describe, expect, it } from 'vitest';
import { light, dark, contrast } from './colors';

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

const AA_NORMAL_TEXT = 4.5;

describe('primitive color scales', () => {
  it.each(['gray', 'accent', 'danger', 'success', 'warning'] as const)(
    '%s has exactly 12 valid hex steps in light and dark',
    (name) => {
      for (const scale of [light[name], dark[name]]) {
        expect(scale).toHaveLength(12);
        for (const hex of scale) {
          expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
        }
      }
    },
  );

  it('contrast mode reuses the light scale', () => {
    expect(contrast).toBe(light);
  });

  // These pairings are exactly what packages/tokens/src/semantic/colorVars.css.ts
  // uses for fg.onAccent/onDanger/onSuccess/onWarning and fg.default/fg.muted on
  // bg.canvas — a hard WCAG 2.2 AA gate per CLAUDE.md. If this test starts
  // failing after editing a hex in colors.ts, fix the hex, don't skip the test.
  it.each([
    ['light fg.default on bg.canvas', light.gray[11], light.gray[0]],
    ['light fg.muted on bg.canvas', light.gray[10], light.gray[0]],
    ['light onAccent (white) on accent solid', '#FFFFFF', light.accent[8]],
    ['light onDanger (white) on danger solid', '#FFFFFF', light.danger[8]],
    ['light onSuccess (white) on success solid', '#FFFFFF', light.success[8]],
    ['light onWarning (near-black) on warning solid', '#1A1A1A', light.warning[8]],
    ['dark fg.default on bg.canvas', dark.gray[11], dark.gray[0]],
    ['dark fg.muted on bg.canvas', dark.gray[10], dark.gray[0]],
    ['dark onAccent on accent solid', dark.accent[0], dark.accent[8]],
    ['dark onDanger on danger solid', dark.danger[0], dark.danger[8]],
    ['dark onSuccess on success solid', dark.success[0], dark.success[8]],
    ['dark onWarning on warning solid', dark.warning[0], dark.warning[8]],
    // neutral (gray-as-colorScheme) uses different solid steps per mode —
    // see the comment on `neutral` in colorVars.css.ts.
    ['light onNeutral (near-black) on neutral solid (gray step 9)', '#1A1A1A', light.gray[8]],
    ['dark onNeutral (white) on neutral solid (gray step 8)', '#FFFFFF', dark.gray[7]],
  ])('%s meets WCAG AA (>= 4.5:1)', (_label, fg, bg) => {
    expect(contrastRatio(fg as string, bg as string)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  // Phase 2 Typography `Text` pass — the pairings the extended `colorScheme`
  // (`muted` on a subtle surface, and the four new/existing status `.text`
  // steps on the app canvas) now genuinely ships, per CLAUDE.md's item 11.
  // Hand-verified during planning to already clear 4.5:1 (tightest: light
  // `fg.muted`-on-`bg.subtle` ~4.97, light `success.text` ~4.96) — if any of
  // these ever regresses, fix the hex in colors.ts, don't skip the test.
  it.each([
    ['light fg.muted on bg.subtle', light.gray[10], light.gray[1]],
    ['dark fg.muted on bg.subtle', dark.gray[10], dark.gray[1]],
    // Contrast mode overrides fg.muted to gray[11] (see colorVars.css.ts's
    // `contrastValues`) but bg.subtle stays gray[1] (contrast reuses the
    // light scale wholesale for backgrounds) — both sides pulled from
    // `light`, since `contrast` IS `light` (`contrast: ColorScales = light`).
    ['contrast fg.muted on bg.subtle', light.gray[11], light.gray[1]],
    ['light accent.text on bg.canvas', light.accent[10], light.gray[0]],
    ['dark accent.text on bg.canvas', dark.accent[10], dark.gray[0]],
    ['light danger.text on bg.canvas', light.danger[10], light.gray[0]],
    ['dark danger.text on bg.canvas', dark.danger[10], dark.gray[0]],
    ['light success.text on bg.canvas', light.success[10], light.gray[0]],
    ['dark success.text on bg.canvas', dark.success[10], dark.gray[0]],
    ['light warning.text on bg.canvas', light.warning[10], light.gray[0]],
    ['dark warning.text on bg.canvas', dark.warning[10], dark.gray[0]],
  ])('%s meets WCAG AA (>= 4.5:1)', (_label, fg, bg) => {
    expect(contrastRatio(fg as string, bg as string)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  // Phase 2 Typography `Mark` pass — `Mark.css.ts`'s recipe declares `color`
  // exactly once in `base`, seeded from `fg.default`, and no `colorScheme`
  // step ever reassigns it (D2 in the approved Mark plan: foreground is
  // forced, not inherited, so an arbitrary ancestor color can never land on
  // a highlighted background with an unbound contrast ratio), paired
  // against that same step's
  // `colorScheme.bg` token (`neutral.bg`/`accent.bg`/`danger.bg`/
  // `success.bg`/`warning.bg` — the exact step 3/index-2 swatch each scheme
  // uses, see colorVars.css.ts's `semanticFromScale`). All 10 pairings
  // hand-verified during planning (computed via this file's own
  // `contrastRatio` helper, not eyeballed): every pairing clears >= 11.7:1,
  // far above the 4.5:1 floor — these `.bg` swatches are deliberately pale
  // (light mode)/dark (dark mode) app-canvas-adjacent tints, not saturated
  // "solid" steps, so headroom is expected. No contrast-mode row set: unlike
  // `fg.muted` (overridden in `contrastValues`, see the `fg.muted` block
  // above), `fg.default` is NOT overridden in `contrastValues` — it stays
  // `contrastBase.fg.default`, which is `contrast.gray[11]`, and `contrast IS
  // light` (this file's own `contrast mode reuses the light scale` test
  // above), so a contrast-mode row would be byte-identical to the light row
  // already present and add no new coverage — same reasoning this file
  // already applies to the `onWarning`/`onNeutral`/etc. block above, which
  // also has no separate contrast rows. If any of these ever regresses, fix
  // the hex in colors.ts, don't skip the test.
  it.each([
    ['light fg.default on neutral.bg', light.gray[11], light.gray[2]],
    ['light fg.default on accent.bg', light.gray[11], light.accent[2]],
    ['light fg.default on danger.bg', light.gray[11], light.danger[2]],
    ['light fg.default on success.bg', light.gray[11], light.success[2]],
    ['light fg.default on warning.bg', light.gray[11], light.warning[2]],
    ['dark fg.default on neutral.bg', dark.gray[11], dark.gray[2]],
    ['dark fg.default on accent.bg', dark.gray[11], dark.accent[2]],
    ['dark fg.default on danger.bg', dark.gray[11], dark.danger[2]],
    ['dark fg.default on success.bg', dark.gray[11], dark.success[2]],
    ['dark fg.default on warning.bg', dark.gray[11], dark.warning[2]],
  ])('%s meets WCAG AA (>= 4.5:1)', (_label, fg, bg) => {
    expect(contrastRatio(fg as string, bg as string)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  // Phase 2 Typography `Code` pass (component 5 of 9) — `Code.css.ts`'s
  // `base` declares `color` exactly once, seeded from `inlineCode.color`
  // (`colorVars.fg.default`), and no `variant` step ever reassigns it — the
  // same "foreground is forced, not inherited from the surface" guarantee
  // `Mark`'s own contrast rows above establish, applied to Code's `subtle`
  // variant surface (`inlineCode.backgroundColor`, i.e. `colorVars.bg.subtle`
  // — the same background `Text`'s own `fg.muted`-on-`bg.subtle` row above
  // already covers for a DIFFERENT foreground; this pair is the one Code's
  // `subtle` variant actually renders). Hand-verified during planning
  // (computed via this file's own `contrastRatio` helper): light ~16.25:1,
  // dark ~15.15:1 — far above the 4.5:1 floor, expected headroom since
  // `bg.subtle` is a pale/near-black app-canvas-adjacent tint, not a
  // saturated surface.
  it.each([
    ['light fg.default on bg.subtle (Code subtle variant)', light.gray[11], light.gray[1]],
    ['dark fg.default on bg.subtle (Code subtle variant)', dark.gray[11], dark.gray[1]],
  ])('%s meets WCAG AA (>= 4.5:1)', (_label, fg, bg) => {
    expect(contrastRatio(fg as string, bg as string)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  // `Code`'s `outline`/`plain` variants render `fg.default` directly on
  // whatever surface the component is composed into — for a bare `<Code>`
  // with no ancestor override, that's `bg.canvas`. No new row needed here:
  // this exact pairing is ALREADY covered above, in the first `it.each`
  // block in this file (`'light fg.default on bg.canvas'` /
  // `'dark fg.default on bg.canvas'`, both >= 4.5:1) — cited, not
  // duplicated, per this file's own precedent of not re-asserting a
  // byte-identical pairing a prior block already proves (see the `Mark`
  // pass's comment above on why it adds no separate contrast-mode rows for
  // the same reason).
  //
  // `Code`'s `outline` variant border (`colorVars.border.default`) is
  // DECORATIVE — the approved decision for this component (Code is
  // identified by its monospace font and content, not by its border, the
  // same way `Mark` is identified by its background and `Em` by its
  // italics) — so it is deliberately NOT covered by a passing/failing
  // contrast assertion below. Computed (via this file's own
  // `contrastRatio` helper) and recorded here as an accurate fact, not
  // fixed to clear a threshold it doesn't:
  //   border.default (gray[6]) on bg.canvas (gray[0]):
  //     light: #C4C4C4 on #FCFCFC ≈ 1.70:1
  //     dark:  #484848 on #111111 ≈ 2.06:1
  // Both are well below the WCAG 1.4.11 non-text-contrast floor (3:1) — an
  // accurate LOW number, and the correct, intended outcome here, not a bug
  // to fix. If a future plan ever wants `outline`'s border to itself carry
  // the "this is code" signal (rather than font/content), that would need a
  // new approved plan swapping the token (e.g. to a higher-contrast one) —
  // not a silent edit to this comment.
  // Phase 2 Typography `Link` pass (component 7 of 9) — `Link`'s
  // `colorScheme` steps read `accent.text`/`danger.text`/`success.text`/
  // `warning.text` (the same steps `Text` reads), and a link routinely sits on
  // a `bg.subtle` surface (a card, a callout), so the four status `.text`
  // steps need their own rows on `bg.subtle`; the `bg.canvas` rows already
  // exist in the `Text` block above. Computed via this file's own
  // `contrastRatio` helper: light accent 5.64, danger 5.45, success 4.75
  // (tightest), warning 6.62; dark accent 12.57, danger 9.26, success 12.52,
  // warning 12.19. If any of these ever regresses, fix the hex in colors.ts,
  // don't skip the test.
  it.each([
    ['light accent.text on bg.subtle (Link)', light.accent[10], light.gray[1]],
    ['dark accent.text on bg.subtle (Link)', dark.accent[10], dark.gray[1]],
    ['light danger.text on bg.subtle (Link)', light.danger[10], light.gray[1]],
    ['dark danger.text on bg.subtle (Link)', dark.danger[10], dark.gray[1]],
    ['light success.text on bg.subtle (Link)', light.success[10], light.gray[1]],
    ['dark success.text on bg.subtle (Link)', dark.success[10], dark.gray[1]],
    ['light warning.text on bg.subtle (Link)', light.warning[10], light.gray[1]],
    ['dark warning.text on bg.subtle (Link)', dark.warning[10], dark.gray[1]],
  ])('%s meets WCAG AA (>= 4.5:1)', (_label, fg, bg) => {
    expect(contrastRatio(fg as string, bg as string)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  // `Link` is the first consumer of the shared focus ring
  // (`styles/focusRing.css.ts`: `colorVars.focusRing`, which is accent step 9,
  // `status.accent[8]`, in every mode; contrast mode reuses the light scale).
  // The ring is a non-text UI indicator, so the gate is WCAG 2.2 1.4.11's
  // 3:1 floor against the surfaces a link sits on. Computed via this file's
  // own `contrastRatio` helper: light 5.33 on canvas / 5.11 on subtle, dark
  // 10.14 on canvas / 9.44 on subtle. Contrast mode is byte-identical to
  // light for both backgrounds and the ring, so no separate rows.
  it.each([
    ['light focusRing on bg.canvas', light.accent[8], light.gray[0]],
    ['light focusRing on bg.subtle', light.accent[8], light.gray[1]],
    ['dark focusRing on bg.canvas', dark.accent[8], dark.gray[0]],
    ['dark focusRing on bg.subtle', dark.accent[8], dark.gray[1]],
  ])('%s meets WCAG 1.4.11 non-text contrast (>= 3:1)', (_label, ring, bg) => {
    expect(contrastRatio(ring as string, bg as string)).toBeGreaterThanOrEqual(3);
  });

  // Recorded facts for `Link`, computed with this file's own `contrastRatio`
  // helper and deliberately NOT gated (a passing or failing assertion would
  // misstate what they mean), same treatment as `Code`'s decorative border
  // above:
  //
  // 1. Link color vs surrounding body text (`accent.text` against
  //    `fg.default`): light 2.88:1, dark 1.21:1. Both are below the 3:1 that
  //    WCAG 1.4.1 (use of color) would require if color were the ONLY cue
  //    distinguishing a link from surrounding text. This is the reason
  //    `variant="inline"` is ALWAYS underlined at rest: the underline, not
  //    the color, is the non-color cue. `variant="standalone"` drops the
  //    resting underline only because it is meant for a context where the
  //    link is not embedded in running text (nav rows, footers, lists of
  //    links), where its position carries the cue.
  //
  // 2. The previous shared `link` role object tinted the underline with
  //    `accent.border` (accent step 7, `light.accent[6]`). Against `bg.canvas`
  //    that is 1.93:1 in light and 3.67:1 in dark; against `bg.subtle` 1.85:1
  //    light and 3.42:1 dark. The light values are far below 3:1, so a
  //    hairline underline in that tint would be close to invisible. The `Link`
  //    pass removed the tint: the underline now takes `currentColor` (the
  //    link's own `accent.text`, 5.89:1 on canvas in light), so the underline
  //    always meets at least the text contrast of the link itself.

  // Phase 2 Typography `Blockquote` pass (component 8 of 9) — no new gated
  // rows. Its text pairings are all ALREADY gated above, cited rather than
  // duplicated: the quotation is `fg.default` and the caption is `fg.muted`,
  // each on `bg.canvas` (the `'light fg.default on bg.canvas'` /
  // `'light fg.muted on bg.canvas'` rows and their dark twins in the first
  // `it.each` block); `fg.default` on `bg.subtle` for the `subtle` variant's
  // fill (the `'light fg.default on bg.subtle (Code subtle variant)'` /
  // `'dark fg.default on bg.subtle (Code subtle variant)'` rows); and
  // `fg.muted` on `bg.subtle` for the caption inside that fill (the
  // `'light fg.muted on bg.subtle'`, `'dark fg.muted on bg.subtle'` and
  // `'contrast fg.muted on bg.subtle'` rows, the light one ~4.97:1).
  //
  // The rule (`border-inline-start`) is DECORATIVE, so WCAG 1.4.11 does not
  // apply: the quotation is identified by its element, its content, and any
  // visible attribution, and the rule's colour carries no meaning (`colorScheme`
  // is a styling choice, not a status). Recorded as facts, deliberately NOT
  // gated, same treatment as `Code`'s decorative border above. Computed with
  // this file's own `contrastRatio` helper against `bg.canvas`:
  //   light border.default 1.70, border.subtle 1.42, accent.solid 5.33,
  //   danger.solid 4.71, success.solid 4.89, warning.solid 3.11
  //   dark  border.default 2.06, border.subtle 1.66, accent.solid 10.14,
  //   danger.solid 6.83, success.solid 10.84, warning.solid 11.31
  // The neutral and muted rules (the default look) are therefore well below 3:1
  // by design. Contrast mode is not tabulated here.
});
