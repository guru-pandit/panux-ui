import { colorVars } from '@panux-ui/tokens';
import { createGlobalThemeContract } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { mark } from '../styles/typography.css';

/**
 * Component-tier CSS variable contract — copies `Text.css.ts`'s shape (the
 * template for this Typography category, see
 * .claude/context/architecture.md §Design Token System and
 * .claude/context/coding-standards.md's naming-convention row), narrowed to
 * the four-token set the approved `Mark` plan settles on (D4): `background`,
 * `color`, `borderRadius`, `paddingInline`. Unlike `Text`/`Heading`, `Mark`
 * has no `fontSize`/`fontWeight`/`lineHeight`/`letterSpacing`/`lineClamp`
 * tokens — those axes are deliberately not part of Mark's contract (D3: a
 * `<mark>` fragment inside someone else's type context has no correct
 * independent font-metrics answer, so it inherits them instead).
 *
 * Same `createGlobalThemeContract` (NOT `createThemeContract`) reasoning as
 * every other Typography component's own token contract: `createThemeContract`
 * routes through this package's `identifiers` option (`panuxUiIdentifiers`),
 * which always appends a hash — that would turn a documented
 * `--panux-mark-background` into an undocumentable, un-overridable
 * `--panux-mark-background-<hash>`. `createGlobalThemeContract` returns
 * `var(--<name>)` for exactly the literal string written, no hash, which is
 * what makes the CSS Variables docs table possible at all.
 */
const MARK_VAR_NAMES = {
  background: 'panux-mark-background',
  color: 'panux-mark-color',
  borderRadius: 'panux-mark-border-radius',
  paddingInline: 'panux-mark-padding-inline',
} as const;

export const markVars = createGlobalThemeContract(MARK_VAR_NAMES);

export const markRecipe = recipe({
  base: {
    // `background`/`color`/`borderRadius`/`paddingInline` are declared
    // exactly once here, each reading from its own var — matches
    // `Text.css.ts`/`Heading.css.ts`'s established pattern (the CSS property
    // is declared once, in `base`, reading a var; every variant step below
    // ONLY reassigns the var itself via `vars`, never redeclares the
    // property). `background` is declared here alongside the other three —
    // but, unlike them, `base.vars` below deliberately gives it NO seeded
    // default (see that block's comment): `defaultVariants.colorScheme`
    // guarantees a `colorScheme` step always applies, so `markVars.background`
    // always resolves from a variant step on every real render, never from
    // an unset `base` value.
    //
    // `backgroundColor`, not the `background` shorthand — the var is named
    // `--panux-mark-background` (per the approved plan's D4 token set) but
    // the CSS property it feeds is the longhand, matching `color`/
    // `borderRadius`/`paddingInline`'s longhand siblings. The shorthand would
    // reset `background-image`/`-clip`/`-origin`/`-position` on every
    // `<Mark>`, fighting a consumer who layers a gradient via `className`,
    // and would make the public token accept a whole shorthand value where a
    // malformed one drops the entire declaration instead of just the color.
    backgroundColor: markVars.background,
    color: markVars.color,
    borderRadius: markVars.borderRadius,
    paddingInline: markVars.paddingInline,
    vars: {
      // `color`/`borderRadius`/`paddingInline` default FROM the shared
      // `mark` role object (`../styles/typography.css.ts`)'s own literal
      // values — this is what makes that object genuinely load-bearing
      // rather than a dead source of truth nobody reads (see its own header
      // comment for the full "why", including the "Conflict A/B"-style
      // reasoning `Text.css.ts` established). `mark.paddingInline`'s
      // declared `StyleRule` type admits a bare `number` (unitless values
      // are valid CSS for some properties), which `vars` can't accept (must
      // be `string`) — the runtime value here is always a token `var(...)`
      // string, never a number. Same cast pattern as
      // `Text.css.ts`'s `bodyMetrics.fontSize`/`.lineHeight`.
      [markVars.color]: mark.color as string,
      [markVars.borderRadius]: mark.borderRadius as string,
      [markVars.paddingInline]: mark.paddingInline as string,
      // `background` is NEVER assigned here — `colorScheme` is the ONLY
      // thing that ever assigns `markVars.background` (see the variants
      // below), and `defaultVariants` guarantees a `colorScheme` step
      // always applies, so there is no "unset" case in practice. Matches
      // `Text.css.ts`'s "color/fontWeight are NEVER assigned in base"
      // precedent for its own variant-only-assigned vars.
    },
    // `@media (forced-colors: active)` — same precedent as
    // `styles/focusRing.css.ts`'s forced-colors branch, but here it fixes a
    // real defect rather than pre-empting one: a genuine `<mark>` element
    // gets the browser's `Mark`/`MarkText` system-color treatment for free
    // from the UA stylesheet, but that treatment is keyed to the literal
    // tag name — `<Mark as="span">` or `<Mark asChild>` onto a non-`<mark>`
    // element gets none of it, so `--panux-mark-background`/`-color` (both
    // author colors) get stripped by forced-colors mode with nothing to
    // replace them, and the highlight silently vanishes. Found by a live
    // `/e2e-qa` forced-colors emulation pass on the "As Another Element"
    // docs example, not by reasoning about it. Setting `Mark`/`MarkText`
    // explicitly here makes every render path — real `<mark>`, `as`, and
    // `asChild` — get the identical system-color treatment regardless of
    // the underlying element; on a genuine `<mark>` this is a harmless
    // no-op duplicate of what the UA stylesheet already does.
    '@media': {
      '(forced-colors: active)': {
        backgroundColor: 'Mark',
        color: 'MarkText',
      },
    },
  },
  variants: {
    // Every step below ONLY assigns `markVars.background` via `vars` — never
    // redeclares the `background` CSS property directly. The property is
    // declared exactly once, in `base` above (reading `markVars.background`),
    // same "declared once in base, variants only reassign the var" pattern
    // `Text.css.ts`'s `colorScheme`/`Heading.css.ts`'s `colorScheme` already
    // establish. 5 values, no `muted` (D2, approved as-is) — there is no
    // `muted.bg` semantic token, and `Mark`'s defining surface IS a
    // background, so `muted` has no correct mapping. Every value reads a
    // semantic `*.bg` token, never a primitive.
    colorScheme: {
      neutral: { vars: { [markVars.background]: colorVars.neutral.bg } },
      accent: { vars: { [markVars.background]: colorVars.accent.bg } },
      danger: { vars: { [markVars.background]: colorVars.danger.bg } },
      success: { vars: { [markVars.background]: colorVars.success.bg } },
      warning: { vars: { [markVars.background]: colorVars.warning.bg } },
    },
  },
  defaultVariants: {
    // `warning`, not `neutral` — deliberate (D2): matches the shared `mark`
    // role object's hardcoded `warning.bg` default, keeping this standalone
    // component in agreement with what `Prose` will later consume from that
    // same object.
    colorScheme: 'warning',
  },
});

// No exported `MarkVariants = RecipeVariants<typeof markRecipe>` type here,
// same reasoning as `Text.css.ts`/`Heading.css.ts`: every
// `RecipeVariants`-derived shape was verified to break
// `react-docgen-typescript`'s prop-table extraction. `Mark.tsx` hand-declares
// its `colorScheme` union as a literal string type instead.
