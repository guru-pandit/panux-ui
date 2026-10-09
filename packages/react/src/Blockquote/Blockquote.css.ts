import { colorVars, staticVars } from '@panux-ui/tokens';
import { createGlobalThemeContract, fallbackVar } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { blockquote, bodyMetrics, textBase } from '../styles/typography.css';

/**
 * Component-tier CSS variable contract for `Blockquote`, the first
 * presentational compound component (no context, no state, no part needing a
 * client directive of its own — see .claude/context/api-conventions.md
 * §Compound Sub-Component Contract). Same `createGlobalThemeContract` (NOT
 * `createThemeContract`) reasoning as every other Typography component:
 * `createThemeContract` routes through this package's `identifiers` option,
 * which always appends a hash and would turn `--panux-blockquote-rule-color`
 * into an undocumentable `--panux-blockquote-rule-color-<hash>`.
 *
 * Twelve variables, fixed by the approved plan: `ruleColor`, `ruleWidth`,
 * `indent`, `color`, `captionColor`, `gap`, `background`, `padding`,
 * `radius`, `fontSize`, `lineHeight`, `captionFontSize`. There is no `radius`
 * AXIS (the variable is the escape hatch) and no truncate/align/lineClamp
 * (truncating a quotation misquotes it).
 *
 * How the three recipes share the contract, and why it is built this way:
 * - The ROOT recipe seeds ALL twelve variables in its own base rule. A nested
 *   `Blockquote.Root` therefore always resets every variable and can never
 *   inherit its parent's `subtle` fill or `danger` rule by accident.
 * - The CONTENT and CAPTION recipes never declare a `--panux-blockquote-*`
 *   variable. They only READ them, through `fallbackVar(var, <the same default
 *   the root seeds>)`. Outside a `Root` (the silent misuse this exception
 *   cannot detect at runtime — see api-conventions.md) every read then falls
 *   back to the default look instead of breaking.
 * - Defaults READ the shared `blockquote` object in `../styles/typography.css`
 *   for the three values it owns (`borderInlineStartWidth`,
 *   `paddingInlineStart`, `borderInlineStartColor`) and do not spread it, the
 *   same "reads, doesn't spread" relationship `Mark`/`Code`/`Link` have with
 *   their shared objects. The object's own `color` (`fg.muted`) is NOT read:
 *   the quotation text stays `fg.default`. `blockquoteSeeds` below is the one
 *   place those three reads are written down: Root seeds from it and Content
 *   and Caption read the same values as their fallbacks.
 * - `textBase` is spread into the Content and Caption recipes (not Root) for
 *   its `margin: 0` UA reset, the UI font, and the base line height; each part
 *   then re-declares `color`, `fontSize` and `lineHeight` from its own variable
 *   reads AFTER the spread, so the variable wins.
 *
 * The rule (`border-inline-start`) is painted on CONTENT, not Root, so it
 * spans exactly the quotation and not the caption. Everything is logical
 * (`border-inline-start-*`, `padding-inline-start`), so it flips under
 * `dir="rtl"`. The rule is decorative, so WCAG 1.4.11 does not apply, and its
 * colour (`colorScheme`) carries no meaning. There is deliberately no
 * forced-colors block: a real border maps to the system text colour on its
 * own, and a `plain` rule has width 0 so there is nothing to restore.
 *
 * The public unions are hand-declared in `Blockquote.tsx`, not derived via
 * `RecipeVariants`, which was verified to break `react-docgen-typescript`'s
 * prop extraction.
 */
const BLOCKQUOTE_VAR_NAMES = {
  ruleColor: 'panux-blockquote-rule-color',
  ruleWidth: 'panux-blockquote-rule-width',
  indent: 'panux-blockquote-indent',
  color: 'panux-blockquote-color',
  captionColor: 'panux-blockquote-caption-color',
  gap: 'panux-blockquote-gap',
  background: 'panux-blockquote-background',
  padding: 'panux-blockquote-padding',
  radius: 'panux-blockquote-radius',
  fontSize: 'panux-blockquote-font-size',
  lineHeight: 'panux-blockquote-line-height',
  captionFontSize: 'panux-blockquote-caption-font-size',
} as const;

export const blockquoteVars = createGlobalThemeContract(BLOCKQUOTE_VAR_NAMES);

// The shared `blockquote` object's declared type is `StyleRule`, which admits a
// bare `number` for most properties, but `vars` requires a `string` and the
// runtime values are always token `var(...)` strings. Same cast pattern as
// `Text.css.ts`'s `bodyMetrics` reads and `Mark.css.ts`'s `mark` reads.
const sharedRuleWidth = blockquote.borderInlineStartWidth as string;
const sharedRuleColor = blockquote.borderInlineStartColor as string;
const sharedIndent = blockquote.paddingInlineStart as string;
const sharedFontSize = bodyMetrics.fontSize as string;
const sharedLineHeight = bodyMetrics.lineHeight as string;

/**
 * The values `Root` seeds from the shared `blockquote` object, keyed by the
 * variable they feed. Exported only so `../styles/styles.test.ts` can pin them
 * to the shared object (the test titled "Blockquote.css seeds its rule width,
 * indent and neutral rule colour from the shared blockquote object").
 * Content and Caption read these same values as their `fallbackVar` fallbacks,
 * so a part used outside Root renders with exactly Root's defaults.
 */
export const blockquoteSeeds = {
  ruleWidth: sharedRuleWidth,
  indent: sharedIndent,
  ruleColor: sharedRuleColor,
} as const;

// A literal zero length, not a token: `plain` zeroes the rule width and the
// indent, and `Caption` adds the two inside `calc()`, where a unitless `0` is a
// number rather than a length and would make the whole sum invalid.
const ZERO_LENGTH = '0px';

export const blockquoteRootRecipe = recipe({
  base: {
    // The `<figure>` UA margin reset (a `<figure>` carries 1em/40px margins in
    // every browser). A Tailwind preflight hides this gap on the docs site;
    // Storybook, which has no preflight, is the reference rendering.
    margin: 0,
    // Block layout with a gap, so the caption can be placed first or last in
    // the DOM and the spacing stays the same either way (no :first-child/
    // :last-child rules). `minmax(0, 1fr)` lets a long unbreakable word wrap
    // inside the quotation instead of widening the grid track.
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    gap: blockquoteVars.gap,
    // `backgroundColor`, not the `background` shorthand — the shorthand would
    // reset `background-image` and friends on a consumer who layers a gradient.
    backgroundColor: blockquoteVars.background,
    padding: blockquoteVars.padding,
    borderRadius: blockquoteVars.radius,
    vars: {
      [blockquoteVars.ruleColor]: blockquoteSeeds.ruleColor,
      [blockquoteVars.ruleWidth]: blockquoteSeeds.ruleWidth,
      [blockquoteVars.indent]: blockquoteSeeds.indent,
      [blockquoteVars.color]: colorVars.fg.default,
      [blockquoteVars.captionColor]: colorVars.fg.muted,
      [blockquoteVars.gap]: staticVars.space['2'],
      [blockquoteVars.background]: 'transparent',
      [blockquoteVars.padding]: '0',
      [blockquoteVars.radius]: staticVars.radius.md,
      [blockquoteVars.fontSize]: sharedFontSize,
      [blockquoteVars.lineHeight]: sharedLineHeight,
      [blockquoteVars.captionFontSize]: staticVars.font.size.sm,
    },
  },
  variants: {
    // Every step below ONLY reassigns variables via `vars`; the CSS properties
    // that read them are declared once, in `base` above and in the Content/
    // Caption recipes.
    variant: {
      // Default: the inline-start rule over a transparent surface. The seeds
      // above ARE this look, so the step is an explicit empty one, kept so
      // `Object.keys(blockquoteRootRecipe.classNames.variants.variant)` stays
      // 1:1 with the public union (see Blockquote.css.test.ts).
      rule: {},
      // A filled `bg.subtle` surface with padding and rounded corners, plus the
      // rule. `fg.default` and `fg.muted` text on `bg.subtle` are gated rows in
      // `@panux-ui/tokens`'s colors.test.ts.
      subtle: {
        vars: {
          [blockquoteVars.background]: colorVars.bg.subtle,
          [blockquoteVars.padding]: staticVars.space['4'],
        },
      },
      // No rule and no indent: the quotation is set off by its element and its
      // typography only. A rule of width 0 paints nothing, so there is no
      // forced-colors trap of the kind `Code`'s transparent border has.
      plain: {
        vars: {
          [blockquoteVars.ruleWidth]: ZERO_LENGTH,
          [blockquoteVars.indent]: ZERO_LENGTH,
        },
      },
    },
    // Colours the RULE only; the quotation and caption text colours do not
    // change. Every value is a semantic token, never a primitive. The status
    // schemes read `.solid`, the step that is clearly visible as a 4px rule.
    colorScheme: {
      neutral: { vars: { [blockquoteVars.ruleColor]: colorVars.border.default } },
      muted: { vars: { [blockquoteVars.ruleColor]: colorVars.border.subtle } },
      accent: { vars: { [blockquoteVars.ruleColor]: colorVars.accent.solid } },
      danger: { vars: { [blockquoteVars.ruleColor]: colorVars.danger.solid } },
      success: { vars: { [blockquoteVars.ruleColor]: colorVars.success.solid } },
      warning: { vars: { [blockquoteVars.ruleColor]: colorVars.warning.solid } },
    },
    // The quotation steps by body size; the caption sits one step smaller on the
    // font scale (xs, sm, md). The line height is constant across sizes.
    size: {
      sm: {
        vars: {
          [blockquoteVars.fontSize]: staticVars.font.size.sm,
          [blockquoteVars.captionFontSize]: staticVars.font.size.xs,
        },
      },
      // No-op: the seeds above already read `bodyMetrics.fontSize` (the `md`
      // step) and caption `font.size.sm`. Kept as an explicit empty step for the
      // same 1:1 union pin as `variant.rule`.
      md: {},
      lg: {
        vars: {
          [blockquoteVars.fontSize]: staticVars.font.size.lg,
          [blockquoteVars.captionFontSize]: staticVars.font.size.md,
        },
      },
    },
  },
  defaultVariants: {
    variant: 'rule',
    colorScheme: 'neutral',
    size: 'md',
  },
});

export const blockquoteContentRecipe = recipe({
  base: [
    // `margin: 0` (the `<blockquote>` UA margin reset), the UI font, and the
    // base line height. `textBase`'s own `color` is overridden just below.
    textBase,
    {
      color: fallbackVar(blockquoteVars.color, colorVars.fg.default),
      fontSize: fallbackVar(blockquoteVars.fontSize, sharedFontSize),
      lineHeight: fallbackVar(blockquoteVars.lineHeight, sharedLineHeight),
      // The rule: a solid inline-start border reading the variables, with the
      // indent as inline-start padding. Longhands, matching the shared object.
      borderInlineStartWidth: fallbackVar(blockquoteVars.ruleWidth, blockquoteSeeds.ruleWidth),
      borderInlineStartStyle: 'solid',
      borderInlineStartColor: fallbackVar(blockquoteVars.ruleColor, blockquoteSeeds.ruleColor),
      paddingInlineStart: fallbackVar(blockquoteVars.indent, blockquoteSeeds.indent),
      // A long unbreakable token wraps instead of overflowing or being clipped.
      overflowWrap: 'break-word',
    },
  ],
});

export const blockquoteCaptionRecipe = recipe({
  base: [
    textBase,
    {
      color: fallbackVar(blockquoteVars.captionColor, colorVars.fg.muted),
      fontSize: fallbackVar(blockquoteVars.captionFontSize, staticVars.font.size.sm),
      lineHeight: fallbackVar(blockquoteVars.lineHeight, sharedLineHeight),
      // Aligns the caption's text with the quotation's text: the rule's width
      // plus the indent, from the same fallback reads as Content. Collapses to 0
      // on `plain`, where both are zero.
      paddingInlineStart: `calc(${fallbackVar(blockquoteVars.ruleWidth, blockquoteSeeds.ruleWidth)} + ${fallbackVar(blockquoteVars.indent, blockquoteSeeds.indent)})`,
      overflowWrap: 'break-word',
    },
  ],
});

// No exported `RecipeVariants` types here, same reasoning as `Text.css.ts`:
// every derived shape was verified to break `react-docgen-typescript`'s
// prop-table extraction. `Blockquote.tsx` hand-declares its unions instead.
