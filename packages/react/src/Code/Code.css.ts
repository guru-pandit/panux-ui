import { colorVars, staticVars } from '@panux-ui/tokens';
import { createGlobalThemeContract } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { inlineCode } from '../styles/typography.css';

/**
 * Component-tier CSS variable contract — copies `Text.css.ts`'s/
 * `Mark.css.ts`'s shape (the template for this Typography category, see
 * .claude/context/architecture.md §Design Token System and
 * .claude/context/coding-standards.md's naming-convention row), narrowed to
 * the SIX-token set the approved `Code` plan's Scope section enumerates
 * exactly: `color`, `background`, `borderColor`, `borderWidth`,
 * `borderRadius`, `paddingInline`. Unlike `Text`/`Heading`/`Mark`, `Code`
 * has NO `fontSize`/`fontWeight`/`lineHeight`/`letterSpacing` token — those
 * axes are deliberately not part of Code's contract (D7, approved as-is
 * over the fixed-`sm` alternative): a `<code>` fragment inside someone
 * else's type context has no correct independent font-metrics answer, so it
 * inherits them instead, the same reasoning `Em`/`Mark` already established.
 *
 * `font-family` (mono) IS Code's own — but is deliberately declared as a
 * plain literal property in `base` below, reading `inlineCode.fontFamily`
 * directly, NOT wired through this six-token `codeVars` contract: the
 * approved plan's Scope section fixes the token set at exactly six names,
 * and there is no per-instance-override use case for the mono family the
 * way there is for a color/geometry token.
 *
 * Same `createGlobalThemeContract` (NOT `createThemeContract`) reasoning as
 * every other Typography component's own token contract: `createThemeContract`
 * routes through this package's `identifiers` option (`panuxUiIdentifiers`),
 * which always appends a hash — that would turn a documented
 * `--panux-code-background` into an undocumentable, un-overridable
 * `--panux-code-background-<hash>`. `createGlobalThemeContract` returns
 * `var(--<name>)` for exactly the literal string written, no hash, which is
 * what makes the CSS Variables docs table possible at all.
 */
const CODE_VAR_NAMES = {
  color: 'panux-code-color',
  background: 'panux-code-background',
  borderColor: 'panux-code-border-color',
  borderWidth: 'panux-code-border-width',
  borderRadius: 'panux-code-border-radius',
  paddingInline: 'panux-code-padding-inline',
} as const;

export const codeVars = createGlobalThemeContract(CODE_VAR_NAMES);

export const codeRecipe = recipe({
  base: {
    // `color`/`backgroundColor`/`borderColor`/`borderWidth`/`borderRadius`/
    // `paddingInline` are declared exactly once here, each reading from its
    // own var — matches `Text.css.ts`/`Mark.css.ts`'s established pattern
    // (the CSS property is declared once, in `base`, reading a var; every
    // variant step below ONLY reassigns the var itself via `vars`, never
    // redeclares the property) OUTSIDE `@media (forced-colors: active)` —
    // `subtle`/`outline` deliberately override `background-color`/`color`/
    // `border-color` as literal properties inside their own forced-colors
    // block, to win the cascade only when that media condition matches (see
    // each step's own comment below). `borderWidth` holds unconditionally,
    // everywhere; `borderStyle` holds everywhere EXCEPT `plain` under
    // forced-colors, which narrows it to `'none'` (see that step's own
    // comment for why) — both scopes are exactly what this file's real-build
    // guard pins, not a single blanket invariant.
    //
    // `backgroundColor`, not the `background` shorthand — same lesson as
    // `Mark.css.ts`'s own code review (the shorthand would reset
    // `background-image`/`-clip`/`-origin`/`-position` on every `<Code>`,
    // fighting a consumer who layers a gradient via `className`).
    color: codeVars.color,
    backgroundColor: codeVars.background,
    borderColor: codeVars.borderColor,
    // A fixed literal, not a var — in normal rendering, every variant paints
    // either a solid border (a real color) or an invisible one (a
    // transparent color), never a different border STYLE, so switching
    // `variant` never reflows surrounding text (D6's zero-layout-shift
    // structure). Declared exactly once here, alongside `borderWidth`
    // below — `plain`'s own step below is the one documented exception,
    // narrowing this to `'none'` under `@media (forced-colors: active)`
    // only (see that step's comment for why the exception doesn't reopen
    // this invariant).
    borderStyle: 'solid',
    borderWidth: codeVars.borderWidth,
    borderRadius: codeVars.borderRadius,
    paddingInline: codeVars.paddingInline,
    // Code's one own font property (D7) — every other typographic metric
    // (`fontSize`/`fontWeight`/`lineHeight`/`letterSpacing`) genuinely
    // inherits from whatever ancestor renders `<Code>`; there is no `size`
    // prop and no component token for any of them. A plain literal
    // property, not wired through `codeVars` above (see this file's header
    // comment).
    fontFamily: inlineCode.fontFamily,
    // D9 — the composition substitute for the `truncate` axis Code
    // deliberately doesn't ship (D3: truncating code destroys its meaning
    // and copyability, a stronger case than `Mark`'s). Long tokens (file
    // paths, shell commands) wrap onto a new line instead of overflowing or
    // being silently clipped. A literal, not a var — always on, no
    // per-instance override, and declared with the exact property name
    // (`overflow-wrap`, not `overflow`/`text-overflow`) that
    // `verify-css-scoping.test.ts`'s "no truncate leak" guard must NOT
    // false-match when checking for the ABSENCE of `overflow:`/
    // `text-overflow:` elsewhere in this stylesheet.
    overflowWrap: 'break-word',
    vars: {
      [codeVars.color]: inlineCode.color as string,
      // `--panux-code-border-color` defaults to `transparent` — a literal
      // structural default, not a themed value (D6): this is what lets
      // `borderStyle`/`borderWidth` be declared unconditionally above with
      // zero layout shift between variants — a "no border" variant is a
      // TRANSPARENT-colored border, never an absent declaration.
      // `staticVars.borderWidth.hairline` (D6 — `borderWidth`'s first real
      // recipe consumer; the scale itself already exists in
      // `@panux-ui/tokens`, added in `Text`'s pass).
      [codeVars.borderColor]: 'transparent',
      [codeVars.borderWidth]: staticVars.borderWidth.hairline,
      [codeVars.borderRadius]: inlineCode.borderRadius as string,
      [codeVars.paddingInline]: inlineCode.paddingInline as string,
      // `background` is NEVER assigned here — same precedent as
      // `Mark.css.ts`'s own `background` var: `defaultVariants.variant`
      // guarantees a `variant` step always applies, so there is no "unset"
      // case in practice, and every step below (including `subtle`, the
      // default) assigns it explicitly for clarity/robustness.
      //
      // `inlineCode.color`/`.borderRadius`/`.paddingInline`'s declared
      // `StyleRule` type admits a bare `number` (unitless values are valid
      // CSS for some properties), which `vars` can't accept (must be
      // `string`) — the runtime value here is always a token `var(...)`
      // string, never a number. Same cast pattern as `Text.css.ts`'s
      // `bodyMetrics.fontSize`/`.lineHeight` and `Mark.css.ts`'s
      // `mark.color`/`.borderRadius`/`.paddingInline`.
    },
  },
  variants: {
    // Every step below ONLY assigns `codeVars.background`/`.borderColor`
    // (and, for `plain`, `.paddingInline`) via `vars` — never redeclares a
    // CSS property directly — outside their own `@media
    // (forced-colors: active)` key, where `subtle`/`outline` intentionally
    // declare `background-color`/`color`/`border-color` as literal
    // properties instead, scoped to that media condition (see each step's
    // comment). The property is otherwise declared exactly once, in `base`
    // above, reading from the var — same "declared once in base, variants
    // only reassign the var" pattern `Text.css.ts`'s/`Mark.css.ts`'s own
    // variant axes already establish.
    variant: {
      // Default (D2) — filled `bg.subtle` background, transparent border —
      // today's `inlineCode` look, unchanged in appearance from before this
      // component existed.
      subtle: {
        vars: {
          [codeVars.background]: inlineCode.backgroundColor as string,
          // Explicit, even though it's already the base-seeded default —
          // for clarity/robustness (matches Mark.css.ts's own precedent of
          // every step reassigning its axis var explicitly).
          [codeVars.borderColor]: 'transparent',
        },
        // D5 — restores a visible, bordered surface under forced-colors:
        // without this, `subtle`'s only distinguishing feature (an author
        // background color) would be stripped with nothing to replace it,
        // the same defect class `Mark`'s own forced-colors block fixed for
        // highlighted text (see Mark.css.ts's header comment). Mapped to
        // `Canvas`/`CanvasText` (NOT `Mark`/`MarkText` — this is a code
        // span, not a highlight). `borderColor` is overridden here as a
        // literal `CanvasText`, not via `vars`, since it only needs to win
        // the cascade against `base`'s var-driven declaration when this
        // media condition matches — same technique `Mark.css.ts` uses for
        // its own `backgroundColor`/`color` overrides.
        //
        // Scoped to THIS variant step only (not a shared `base`-level
        // block) — see `plain`'s own step below for why that scoping is
        // load-bearing, not incidental (D5's highest-risk item).
        '@media': {
          '(forced-colors: active)': {
            backgroundColor: 'Canvas',
            color: 'CanvasText',
            borderColor: 'CanvasText',
          },
        },
      },
      // Transparent background, visible hairline border — the border is
      // DECORATIVE (approved decision): it does not itself meet WCAG 1.4.11
      // (non-text contrast) against `bg.canvas`, because Code is identified
      // by its monospace font and content, not by its border, the same way
      // `Mark` is identified by its background and `Em` by its italics.
      // `colorVars.border.default` (NOT `colorVars.fg.muted`) per the
      // approved decision — do not "fix" this by swapping in a
      // higher-contrast token; the low ratio is the accurate, intended
      // outcome, recorded (not silently gated) in
      // `packages/tokens/src/primitives/colors.test.ts`.
      outline: {
        vars: {
          [codeVars.background]: 'transparent',
          [codeVars.borderColor]: colorVars.border.default,
        },
        // Same D5 forced-colors treatment as `subtle` above — `outline`'s
        // only distinguishing feature under normal rendering IS its border,
        // which forced-colors mode would otherwise also strip.
        '@media': {
          '(forced-colors: active)': {
            backgroundColor: 'Canvas',
            color: 'CanvasText',
            borderColor: 'CanvasText',
          },
        },
      },
      // No visible background, no visible border, no inline padding —
      // monospace only. Foreground is NOT inherited here either — `base`'s
      // forced `color: codeVars.color` (seeded from `fg.default`) applies to
      // `plain` exactly like every other step, since nothing below
      // reassigns `codeVars.color`. The composition hook for
      // `<pre><Code variant="plain">…</Code></pre>` (D4) and for `Prose`'s
      // future `pre > code` descendant styling. `borderRadius` is
      // deliberately left alone (not zeroed) — with no visible background
      // or border, a border-radius is moot either way, and leaving `base`'s
      // value in place (rather than adding a fourth reassignment) is the
      // simpler, equally-correct choice; document this rather than silently
      // picking one. The border box itself (a transparent-colored 1px
      // border) also stays present under the hood, per D6's zero-layout-
      // shift structure — `plain` never reassigns `borderStyle`/
      // `borderWidth`, which are declared unconditionally in `base`.
      //
      // `plain` DOES carry its own `'@media'` key, corrected here after a
      // live `/e2e-qa` forced-colors emulation pass found a real defect: a
      // browser quirk (confirmed in Chromium) normalizes ANY `border-color`
      // — including an explicit `'transparent'` — to the system `CanvasText`
      // color whenever forced-colors mode is active and `border-style` is
      // anything other than `none`. Since `base` declares
      // `borderStyle: 'solid'` unconditionally (D6's zero-layout-shift
      // structure), `plain` inherited a visible 1px `CanvasText` box under
      // forced-colors even though its `border-color` var was correctly
      // `'transparent'` — reassigning the COLOR var alone (the fix that
      // works for `subtle`/`outline`, whose border is meant to be visible
      // there) cannot suppress this, because the browser ignores the
      // author's color and paints the border regardless. The only reliable
      // fix is removing the border itself: `borderStyle: 'none'` under
      // forced-colors, scoped to this step only. This does NOT reopen D6's
      // zero-layout-shift concern — `plain` already differs in layout from
      // `subtle`/`outline` in normal rendering (`paddingInline: '0'` vs
      // their shared inline padding), so it was never part of that
      // invariant; `borderStyle: 'none'` collapsing the border box to zero
      // width only under forced-colors, only for the one variant that never
      // has a visible border in ANY rendering mode, changes nothing that
      // invariant was protecting. Verified against real compiled output in
      // `../scripts/verify-css-scoping.test.ts` (mutation-tested) and
      // re-verified in a real browser under `forced-colors: active`
      // emulation.
      plain: {
        vars: {
          [codeVars.background]: 'transparent',
          [codeVars.borderColor]: 'transparent',
          [codeVars.paddingInline]: '0',
        },
        '@media': {
          '(forced-colors: active)': {
            borderStyle: 'none',
          },
        },
      },
    },
  },
  defaultVariants: {
    variant: 'subtle',
  },
});

// No exported `CodeVariants = RecipeVariants<typeof codeRecipe>` type here,
// same reasoning as `Text.css.ts`/`Mark.css.ts`: every `RecipeVariants`-
// derived shape was verified to break `react-docgen-typescript`'s prop-table
// extraction. `Code.tsx` hand-declares its `variant` union instead.
