import { describe, expect, it } from 'vitest';
import { colorVars, densityVars, media, primitiveScale, staticVars, themeClassName } from './index';

describe('@panux-ui/tokens', () => {
  it('exposes a color contract of CSS var references', () => {
    expect(typeof colorVars.bg.canvas).toBe('string');
    expect(colorVars.bg.canvas).toContain('var(');
    expect(typeof colorVars.accent.solid).toBe('string');
  });

  it('exposes a static contract of CSS var references', () => {
    expect(typeof staticVars.space['4']).toBe('string');
    expect(typeof staticVars.radius.md).toBe('string');
  });

  it('exposes the literal theme root class name', () => {
    expect(themeClassName).toBe('panux-ui-theme');
  });

  // --- Phase 2 Typography Step 0 additions — one assertion per new contract
  // branch, each a var() reference and non-empty (see .claude/context/architecture.md
  // §Design Token System / staticVars.css.ts's tier-split comment). ---

  it('exposes font.letterSpacing.* as CSS var references', () => {
    for (const step of ['tighter', 'tight', 'normal', 'wide'] as const) {
      const value = staticVars.font.letterSpacing[step];
      expect(typeof value).toBe('string');
      expect(value.length).toBeGreaterThan(0);
      expect(value).toContain('var(');
    }
  });

  it('exposes top-level measure.* as CSS var references (not nested under font)', () => {
    for (const step of ['narrow', 'default', 'wide'] as const) {
      const value = staticVars.measure[step];
      expect(typeof value).toBe('string');
      expect(value.length).toBeGreaterThan(0);
      expect(value).toContain('var(');
    }
    expect((staticVars.font as Record<string, unknown>).measure).toBeUndefined();
  });

  it('exposes top-level focusRing.width/offset as CSS var references', () => {
    expect(typeof staticVars.focusRing.width).toBe('string');
    expect(staticVars.focusRing.width).toContain('var(');
    expect(typeof staticVars.focusRing.offset).toBe('string');
    expect(staticVars.focusRing.offset).toContain('var(');
  });

  it('adds fontSize.4xl without touching xs–3xl (additive-only)', () => {
    expect(typeof staticVars.font.size['4xl']).toBe('string');
    expect(staticVars.font.size['4xl']).toContain('var(');
  });

  it('adds fontSize.5xl without touching xs–4xl (additive-only), emitted as exactly var(--panux-font-size-5xl)', () => {
    expect(staticVars.font.size['5xl']).toBe('var(--panux-font-size-5xl)');
    expect(primitiveScale.fontSize['5xl']).toBe('3rem');
  });

  it('adds lineHeight.snug without touching tight/normal/relaxed (additive-only)', () => {
    expect(typeof staticVars.font.lineHeight.snug).toBe('string');
    expect(staticVars.font.lineHeight.snug).toContain('var(');
  });

  // --- Phase 2 Typography `Text` pass addition — new top-level borderWidth
  // scale (geometry only, not nested under font, mirroring measure's split —
  // see primitives/scale.ts / this file's staticVars.css.ts comment). ---

  it('exposes top-level borderWidth.* as CSS var references (not nested under font)', () => {
    for (const step of ['hairline', 'thin', 'thick'] as const) {
      const value = staticVars.borderWidth[step];
      expect(typeof value).toBe('string');
      expect(value.length).toBeGreaterThan(0);
      expect(value).toContain('var(');
    }
    expect((staticVars.font as Record<string, unknown>).borderWidth).toBeUndefined();
  });

  it('pins borderWidth primitive values', () => {
    expect(primitiveScale.borderWidth).toMatchObject({
      hairline: '1px',
      thin: '2px',
      thick: '4px',
    });
  });

  // --- Phase 2 Typography `Link` pass addition — `font.underlineOffset`
  // (nested under `font`, sibling of letterSpacing, NOT top-level like
  // borderWidth/measure: it is a property of the text itself). ---

  it('exposes font.underlineOffset.normal as a CSS var reference (nested under font, not top-level)', () => {
    const value = staticVars.font.underlineOffset.normal;
    expect(typeof value).toBe('string');
    expect(value).toContain('var(');
    expect((staticVars as Record<string, unknown>).underlineOffset).toBeUndefined();
  });

  it('emits font.underlineOffset.normal as exactly var(--panux-font-underlineoffset-normal)', () => {
    // Pinned as a fact because `Link.css.ts`'s real-build guard and
    // consumers' `className` snippets both reference this literal name.
    expect(staticVars.font.underlineOffset.normal).toBe('var(--panux-font-underlineoffset-normal)');
  });

  it('pins the underlineOffset primitive value (em-based so it scales with the font size)', () => {
    expect(primitiveScale.underlineOffset).toEqual({ normal: '0.15em' });
  });

  // Regression pin — the *raw primitive* values (not the generated var()
  // references) for every pre-existing fontSize/lineHeight step, so a future
  // edit can't silently revalue one while adding something new nearby.
  it('pins pre-existing fontSize primitive values unchanged', () => {
    expect(primitiveScale.fontSize).toMatchObject({
      xs: '0.75rem',
      sm: '0.875rem',
      md: '1rem',
      lg: '1.125rem',
      xl: '1.25rem',
      '2xl': '1.5rem',
      '3xl': '1.875rem',
      '4xl': '2.25rem',
    });
  });

  it('pins pre-existing lineHeight primitive values unchanged', () => {
    expect(primitiveScale.lineHeight).toMatchObject({
      tight: '1.2',
      normal: '1.5',
      relaxed: '1.7',
    });
  });
});

// --- FD0 M1b — control height / target / density / container tokens and the
// TS-only breakpoint scale. Additive only: the pins above stay untouched. ---
describe('@panux-ui/tokens — FD0 M1b additions', () => {
  it('emits control.height.* as exactly --panux-control-height-sm|md|lg (nested keys, not the lowercased --panux-controlheight-*)', () => {
    expect(staticVars.control.height.sm).toBe('var(--panux-control-height-sm)');
    expect(staticVars.control.height.md).toBe('var(--panux-control-height-md)');
    expect(staticVars.control.height.lg).toBe('var(--panux-control-height-lg)');
    expect((staticVars as Record<string, unknown>).controlHeight).toBeUndefined();
  });

  it('emits target.min as exactly --panux-target-min', () => {
    expect(staticVars.target.min).toBe('var(--panux-target-min)');
  });

  it('emits size.container.* as exactly --panux-size-container-sm|md|lg|xl (not nested under font)', () => {
    expect(staticVars.size.container.sm).toBe('var(--panux-size-container-sm)');
    expect(staticVars.size.container.md).toBe('var(--panux-size-container-md)');
    expect(staticVars.size.container.lg).toBe('var(--panux-size-container-lg)');
    expect(staticVars.size.container.xl).toBe('var(--panux-size-container-xl)');
  });

  it('exposes --panux-density only through densityVars (a separate contract, not part of staticVars)', () => {
    expect(densityVars.density).toBe('var(--panux-density)');
    expect(JSON.stringify(staticVars)).not.toContain('--panux-density');
    expect((staticVars as Record<string, unknown>).density).toBeUndefined();
  });

  it('pins the control height, target size and density primitive values', () => {
    expect(primitiveScale.controlHeight).toEqual({ sm: '2rem', md: '2.5rem', lg: '3rem' });
    expect(primitiveScale.targetSize).toEqual({
      minPx: '24px',
      minRem: '1.5rem',
      coarsePx: '44px',
      coarseRem: '2.75rem',
      min: 'max(24px, 1.5rem)',
      coarse: 'max(44px, 2.75rem)',
    });
    expect(primitiveScale.density).toEqual({
      compact: '0.875',
      comfortable: '1',
      spacious: '1.125',
    });
  });

  it('pins the breakpoint primitive and the media map, and emits no breakpoint CSS variable', () => {
    expect(primitiveScale.breakpoint).toEqual({
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
    });
    expect(media).toEqual({
      sm: '(min-width: 640px)',
      md: '(min-width: 768px)',
      lg: '(min-width: 1024px)',
      xl: '(min-width: 1280px)',
    });
    expect((staticVars as Record<string, unknown>).breakpoint).toBeUndefined();
    expect(JSON.stringify(staticVars)).not.toContain('breakpoint');
  });

  it('adds the new names to the staticVars walk and to no colorVars name (uniqueness)', () => {
    const names = [
      '--panux-control-height-sm',
      '--panux-control-height-md',
      '--panux-control-height-lg',
      '--panux-target-min',
      '--panux-size-container-sm',
    ];
    const walk = (value: unknown, out: string[] = []): string[] => {
      if (typeof value === 'string') {
        const m = /^var\((--[a-zA-Z0-9-]+)\)$/.exec(value);
        if (m) out.push(m[1]!);
      } else if (value && typeof value === 'object') {
        for (const nested of Object.values(value)) walk(nested, out);
      }
      return out;
    };
    for (const name of names) {
      expect(walk(staticVars)).toContain(name);
      expect(walk(colorVars)).not.toContain(name);
    }
  });
});

// --- Phase 2 (Typography) Step 0 review fix pass — cross-contract CSS
// var()-name uniqueness regression guard (see the code-review finding this
// closes). `colorVars` and `staticVars` are two separate `createGlobalTheme`
// contracts (semantic/colorVars.css.ts, semantic/staticVars.css.ts) that both
// flatten into the same `--panux-*` custom-property namespace on
// `.panux-ui-theme` — nothing in vanilla-extract enforces uniqueness *across*
// two different contracts (only within one). `focusRing` is a near-miss
// already: `colorVars.focusRing` -> `--panux-focusring`, while
// `staticVars.focusRing.width` -> `--panux-focusring-width` — different
// today, but one character away from a real collision if either contract's
// key path ever shifts. packages/react got a real build-output guard test
// for its own (structurally different) collision risk — see
// packages/react/scripts/verify-css-scoping.test.ts — this is the
// packages/tokens-side equivalent: walk both contracts' `var(--panux-*)`
// string values and assert no generated custom-property name is produced by
// both. If a future edit ever renames/adds a key path that collides (e.g.
// staticVars grows a `focusRing` -> `--panux-focusring` alias, or colorVars
// grows a `focusRing.width`), this test starts failing with the colliding
// name(s) listed — that's the regression this guards against; today's state
// is clean (verified manually during review: 117 vars, 0 duplicates).
describe('@panux-ui/tokens — cross-contract CSS variable name uniqueness', () => {
  function collectVarNames(value: unknown, out: string[] = []): string[] {
    if (typeof value === 'string') {
      const match = /^var\((--[a-zA-Z0-9-]+)\)$/.exec(value);
      if (match) out.push(match[1]!);
    } else if (value && typeof value === 'object') {
      for (const nested of Object.values(value)) collectVarNames(nested, out);
    }
    return out;
  }

  it('emits no --panux-* var() name shared between colorVars and staticVars', () => {
    const colorVarNames = collectVarNames(colorVars);
    const staticVarNames = collectVarNames(staticVars);

    // Sanity check that this test is actually exercising real output, not
    // silently walking an empty/malformed object.
    expect(colorVarNames.length).toBeGreaterThan(0);
    expect(staticVarNames.length).toBeGreaterThan(0);

    const seen = new Set(colorVarNames);
    const collisions = staticVarNames.filter((name) => seen.has(name));

    expect(collisions).toEqual([]);
  });

  // Names the `font.underlineOffset` addition specifically (Phase 2
  // Typography `Link` pass): its generated name must appear in the
  // staticVars walk (so the generic guard above really covers it) and in no
  // colorVars name.
  it('covers --panux-font-underlineoffset-normal in the walk and finds it in no colorVars name', () => {
    const name = '--panux-font-underlineoffset-normal';
    expect(collectVarNames(staticVars)).toContain(name);
    expect(collectVarNames(colorVars)).not.toContain(name);
  });

  // F1 (Forms) Step 1: the additive form-control edge token. Pinned as a fact
  // because every form control recipe and the colors.forms.test.ts contrast
  // rows address it by this contract path, and the uniqueness walk above covers it.
  it('emits border.control as exactly var(--panux-border-control), covered by the walk and absent from staticVars', () => {
    expect(colorVars.border.control).toBe('var(--panux-border-control)');
    expect(collectVarNames(colorVars)).toContain('--panux-border-control');
    expect(collectVarNames(staticVars)).not.toContain('--panux-border-control');
  });
});
