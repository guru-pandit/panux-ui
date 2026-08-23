import { colorVars, staticVars } from '@panux-ui/tokens';
import { createGlobalThemeContract } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { heading1Metrics, heading2Metrics, heading3Metrics, heading4Metrics, heading5Metrics, heading6Metrics } from '../styles/typography.css';

/**
 * Component-tier CSS variable contract — copied directly from `Text.css.ts`'s
 * shape (the template for this Typography category, see
 * .claude/context/architecture.md §Design Token System and
 * .claude/context/coding-standards.md's naming-convention row). Same
 * `createGlobalThemeContract` (NOT `createThemeContract`) reasoning applies
 * unchanged: `createThemeContract` runs every leaf through this package's
 * `identifiers` option (`panuxUiIdentifiers`), which always appends a hash —
 * that would turn a documented `--panux-heading-color` into an
 * undocumentable, un-overridable `--panux-heading-color-<hash>`.
 * `createGlobalThemeContract` returns `var(--<name>)` for exactly the literal
 * string written, no hash, which is what makes the CSS Variables docs table
 * possible at all.
 *
 * Same approved six-token set as Text: `color`, `fontSize`, `fontWeight`,
 * `lineHeight`, `letterSpacing`, `lineClamp`. Every default value below reads
 * a semantic token (`colorVars.*`) or the static contract (`staticVars.*`) —
 * never a primitive.
 */
const HEADING_VAR_NAMES = {
  color: 'panux-heading-color',
  fontSize: 'panux-heading-font-size',
  fontWeight: 'panux-heading-font-weight',
  lineHeight: 'panux-heading-line-height',
  letterSpacing: 'panux-heading-letter-spacing',
  lineClamp: 'panux-heading-line-clamp',
} as const;

export const headingVars = createGlobalThemeContract(HEADING_VAR_NAMES);

/**
 * Raw `--panux-heading-line-clamp` custom-property name (not wrapped in
 * `var()`) — `Heading.tsx` needs the bare name to set the dynamic `lineClamp`
 * prop's value via inline `style`, same pattern as `Text.tsx`/
 * `textLineClampVarName`.
 */
export const headingLineClampVarName = `--${HEADING_VAR_NAMES.lineClamp}`;

export const headingRecipe = recipe({
  base: {
    margin: 0,
    fontFamily: staticVars.font.family.ui,
    vars: {
      // `fontSize`/`lineHeight` default FROM `heading4Metrics` — `size="md"`'s
      // default. Cast to `string`: `heading4Metrics`'s declared type
      // (`Pick<StyleRule, 'fontSize' | 'lineHeight'>`) admits a bare `number`
      // for `lineHeight` (unitless line-height is valid CSS), which `vars`
      // can't accept (must be `string`) — the runtime value is always a
      // token `var(...)` string, never a number. Same pattern as
      // Text.css.ts's `bodyMetrics.fontSize`/`.lineHeight` casts.
      [headingVars.fontSize]: heading4Metrics.fontSize as string,
      [headingVars.lineHeight]: heading4Metrics.lineHeight as string,
      // `heading4Metrics` has no `letterSpacing` key (heading4-6 never set
      // one — see typography.css.ts's `*Metrics` header comment), so this
      // defaults from the static token directly, the one place `base`
      // assigns (not just reads) this component-token var.
      [headingVars.letterSpacing]: staticVars.font.letterSpacing.normal,
      // `color`/`fontWeight` are NEVER assigned here: `colorScheme`/`weight`
      // are each the ONLY thing that ever assigns their own var (see the
      // variants below), and `defaultVariants` guarantees one of their
      // variant classes always applies, so there is no "unset" case in
      // practice. Same structural-conflict resolution as Text.css.ts's
      // "Conflict A/B" — `heading1Metrics`–`heading6Metrics` deliberately
      // exclude `fontWeight`/`color`, so there is no second source of either
      // property for this recipe to collide with.
    },
    color: headingVars.color,
    fontWeight: headingVars.fontWeight,
    fontSize: headingVars.fontSize,
    lineHeight: headingVars.lineHeight,
    letterSpacing: headingVars.letterSpacing,
  },
  variants: {
    // `size`/`weight`/`colorScheme` are the token-backed axes: every step
    // below ONLY assigns a var (`vars: { [headingVars.x]: ... }`) — never
    // redeclares a CSS property directly. The property is declared exactly
    // once, in `base` above, reading from the var. `align`/`truncate`/
    // `clamp` have no component token (not part of the approved six-token
    // set) and so declare their CSS properties directly instead.
    //
    // Extended 4 → 6 steps, composed against `heading1Metrics`–
    // `heading6Metrics` (packages/react/src/styles/typography.css.ts).
    // `sm`/`md`/`lg`/`xl`'s `fontSize` values are byte-identical to what this
    // recipe shipped before this pass — verified against the pre-change
    // recipe and pinned in Heading.css.test.ts. Accepted, plan-stated visual
    // delta: `base` previously set `lineHeight: tight` for every size; `xs`–
    // `lg` now render `snug` (1.35 vs 1.2, from `heading4Metrics`/
    // `heading5Metrics`/`heading6Metrics`/`heading3Metrics`), and `lg`/`xl`/
    // `2xl` now gain negative `letterSpacing` — intentional, not a
    // regression (see the approved plan).
    size: {
      xs: {
        vars: {
          [headingVars.fontSize]: heading6Metrics.fontSize as string,
          [headingVars.lineHeight]: heading6Metrics.lineHeight as string,
        },
      },
      sm: {
        vars: {
          [headingVars.fontSize]: heading5Metrics.fontSize as string,
          [headingVars.lineHeight]: heading5Metrics.lineHeight as string,
        },
      },
      // No-op: `base.vars` above already defaults `headingVars.fontSize`/
      // `.lineHeight` to `heading4Metrics`. Kept as an explicit (empty) step
      // — rather than omitted — so
      // `Object.keys(headingRecipe.classNames.variants.size)` stays 1:1 with
      // the public `size` union `Heading.tsx` documents (see
      // Heading.css.test.ts's recipe-keys-match-unions pin), same precedent
      // as Text.css.ts's `size.md`.
      md: {},
      lg: {
        vars: {
          [headingVars.fontSize]: heading3Metrics.fontSize as string,
          [headingVars.lineHeight]: heading3Metrics.lineHeight as string,
          [headingVars.letterSpacing]: heading3Metrics.letterSpacing as string,
        },
      },
      xl: {
        vars: {
          [headingVars.fontSize]: heading2Metrics.fontSize as string,
          [headingVars.lineHeight]: heading2Metrics.lineHeight as string,
          [headingVars.letterSpacing]: heading2Metrics.letterSpacing as string,
        },
      },
      '2xl': {
        vars: {
          [headingVars.fontSize]: heading1Metrics.fontSize as string,
          [headingVars.lineHeight]: heading1Metrics.lineHeight as string,
          [headingVars.letterSpacing]: heading1Metrics.letterSpacing as string,
        },
      },
    },
    // Unchanged from before this pass — Heading keeps its own 2-value
    // `weight` axis (`semibold | bold`), does not need to match Text's 4
    // ("extend, don't rename" applies to the axis name, not forcing an
    // identical value set — see api-conventions.md).
    weight: {
      semibold: { vars: { [headingVars.fontWeight]: staticVars.font.weight.semibold } },
      bold: { vars: { [headingVars.fontWeight]: staticVars.font.weight.bold } },
    },
    // Renamed from `color` (breaking, approved) and extended from 3 to 6
    // values — same rename/extension Text already shipped: `default` →
    // `neutral`, plus new `danger`/`success`/`warning`. Every value reads a
    // semantic `fg.*`/`*.text` token, never a primitive.
    colorScheme: {
      neutral: { vars: { [headingVars.color]: colorVars.fg.default } },
      muted: { vars: { [headingVars.color]: colorVars.fg.muted } },
      accent: { vars: { [headingVars.color]: colorVars.accent.text } },
      danger: { vars: { [headingVars.color]: colorVars.danger.text } },
      success: { vars: { [headingVars.color]: colorVars.success.text } },
      warning: { vars: { [headingVars.color]: colorVars.warning.text } },
    },
    // Logical values only (`start`/`end`, never `left`/`right`) so this
    // flips correctly under `dir="rtl"` — no default, so unset `align`
    // inherits from an ancestor instead of forcing `start`. Unlike Text,
    // this needs no accompanying `display` change: `<h1>`–`<h6>` are
    // `display: block` by default, and `text-align` already applies to a
    // block box's own line boxes — see Heading.tsx's `align` JSDoc for the
    // asChild-onto-an-inline-target caveat.
    align: {
      start: { textAlign: 'start' },
      center: { textAlign: 'center' },
      end: { textAlign: 'end' },
      justify: { textAlign: 'justify' },
    },
    // DELIBERATELY DOES NOT COPY Text's `truncate` variant shape. Text's
    // `<span>` is inline by default, so its `truncate` variant needs
    // `display: inline-block; max-width: 100%` to make `overflow`/
    // `text-overflow` apply at all (see Text.css.ts's `truncate` comment for
    // the full CSS-spec reasoning). Heading's `<h1>`–`<h6>` are `display:
    // block` by default: a block box already establishes its own block
    // container (so `overflow`/`text-overflow` already apply) and is already
    // width-constrained by its containing block (so no `max-width: 100%`
    // rescue is needed). Adding `display: inline-block` here would be an
    // ACTIVE REGRESSION, not a no-op: it would make the heading shrink-to-fit
    // instead of filling its container, which then visibly breaks `align` on
    // the same instance (a shrunk box has no extra line-box width for
    // `text-align` to distribute text within) — exactly the failure mode
    // flagged as a risk for Heading during Text's own `/checkpoint` gate.
    // Heading's `truncate` variant is ONLY the three overflow-clipping
    // properties. Pinned against real compiled CSS output (adversarial
    // mutation-tested) in ../scripts/verify-css-scoping.test.ts.
    truncate: {
      true: {
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      },
      false: {},
    },
    // Internal — not a public prop (`Heading.tsx` has no `clamp` prop).
    // Derived from the public `lineClamp` prop: `clamp: lineClamp !==
    // undefined`. Copied verbatim from Text.css.ts's `clamp` variant —
    // `display: -webkit-box` already works identically regardless of the
    // element's own default display, so there's no Heading-specific
    // divergence here the way there is for `truncate` above. `lineClamp`
    // wins over `truncate` when both are set — see Heading.tsx.
    clamp: {
      true: {
        display: '-webkit-box',
        WebkitBoxOrient: 'vertical',
        // `1` fallback so a consumer who never sets `lineClamp` (and so
        // never assigns `--panux-heading-line-clamp` via Heading.tsx's
        // inline style) still gets a defined, non-`initial` clamp value
        // instead of undefined behavior.
        WebkitLineClamp: `var(${headingLineClampVarName}, 1)`,
        overflow: 'hidden',
      },
      false: {},
    },
  },
  defaultVariants: {
    size: 'md',
    weight: 'semibold',
    colorScheme: 'neutral',
    truncate: false,
    clamp: false,
  },
});

// No exported `HeadingVariants = RecipeVariants<typeof headingRecipe>` type
// here, unlike this file's own pre-this-pass shape — `Heading.tsx`'s public
// prop unions are hand-declared instead (see Heading.tsx's header comment),
// same reasoning as Text.tsx: every `RecipeVariants`-derived shape was
// verified to break `react-docgen-typescript`'s extraction. Verified by a
// repo-wide grep that nothing outside this file's own prior version
// referenced `HeadingVariants` before deleting it — dist/ build output
// doesn't count as a real consumer.
