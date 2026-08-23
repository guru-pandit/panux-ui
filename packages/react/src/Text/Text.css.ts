import { colorVars, staticVars } from '@panux-ui/tokens';
import { createGlobalThemeContract } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { bodyMetrics, textBase } from '../styles/typography.css';

/**
 * Component-tier CSS variable contract — `Text` is the template the other 8
 * Typography components (Heading, Em, Mark, Code, Highlight, Link,
 * Blockquote, Prose) copy this shape for. See
 * .claude/context/architecture.md §Design Token System and
 * .claude/context/coding-standards.md's naming-convention row.
 *
 * `createGlobalThemeContract` (NOT `createThemeContract`) — this distinction
 * is load-bearing, not a style preference:
 * - `createThemeContract` runs its leaf values through vanilla-extract's own
 *   `generateIdentifier`, which in turn goes through this package's
 *   `identifiers` option (`panuxUiIdentifiers`, wired in both
 *   `tsup.config.ts` and `vitest.config.ts`). That function ALWAYS appends a
 *   hash — deliberate, fixing a real cross-component class-name collision
 *   (see `vanilla-extract-identifiers.ts`'s header comment and
 *   `scripts/verify-css-scoping.test.ts`) — which would produce hashed,
 *   undocumentable, un-overridable variable names like
 *   `--panux-text-color-<hash>`, silently breaking the entire point of a
 *   documented CSS Variables table (a consumer can't type a hash they don't
 *   know).
 * - `createGlobalThemeContract` takes literal string var names and returns
 *   `var(--<name>)` directly (verified against the installed
 *   `@vanilla-extract/css@1.21.1` typings: its `tokens` leaves ARE the var
 *   name, no `identifiers`/`generateIdentifier` call in its implementation)
 *   — so the six vars below are always exactly `--panux-text-*`, stable and
 *   documentable, matching CLAUDE.md's Naming Conventions.
 *
 * Approved six-token set (fixed shape — don't add/remove without a new
 * approved plan): `color`, `fontSize`, `fontWeight`, `lineHeight`,
 * `letterSpacing`, `lineClamp`. Every default value below reads a semantic
 * token (`colorVars.*`) or the static contract (`staticVars.*`) — never a
 * primitive — per architecture.md's hard rule.
 */
const TEXT_VAR_NAMES = {
  color: 'panux-text-color',
  fontSize: 'panux-text-font-size',
  fontWeight: 'panux-text-font-weight',
  lineHeight: 'panux-text-line-height',
  letterSpacing: 'panux-text-letter-spacing',
  lineClamp: 'panux-text-line-clamp',
} as const;

export const textVars = createGlobalThemeContract(TEXT_VAR_NAMES);

/**
 * Raw `--panux-text-line-clamp` custom-property name (not wrapped in
 * `var()`) — `Text.tsx` needs the bare name to set the dynamic `lineClamp`
 * prop's value via inline `style` (same "genuinely open-ended value applied
 * via inline style, not a recipe variant" pattern as `AspectRatio.ratio`/
 * `Grid.columns`/`SimpleGrid.columns`), while the `clamp` recipe variant
 * below reads the same var via `textVars.lineClamp`.
 */
export const textLineClampVarName = `--${TEXT_VAR_NAMES.lineClamp}`;

export const textRecipe = recipe({
  base: {
    ...textBase,
    vars: {
      // `fontSize`/`lineHeight` default FROM `bodyMetrics` — this is what
      // makes `bodyMetrics` genuinely load-bearing. (A previous shape here
      // spread `...bodyMetrics` into `base` and separately hardcoded
      // `staticVars.font.size.md` in the `size.md` variant below — the
      // spread contributed nothing, since the property declarations further
      // down this object always won; the two literals could silently drift
      // since nothing tied them together. Fixed: `bodyMetrics.fontSize`/
      // `.lineHeight` ARE `size="md"`'s default values now, read once here
      // instead of duplicated as a second independent literal — see the
      // `size.md` variant's own comment below, and
      // styles/styles.test.ts's `bodyMetrics` vs. `body` sync assertions.)
      // Cast to `string`: `bodyMetrics`'s declared type
      // (`Pick<StyleRule, 'fontSize' | 'lineHeight'>`) admits a bare
      // `number` for `lineHeight` (unitless line-height is valid CSS), which
      // `vars` can't accept (must be `string`) — the runtime value is always
      // a token `var(...)` string, never a number.
      [textVars.fontSize]: bodyMetrics.fontSize as string,
      [textVars.lineHeight]: bodyMetrics.lineHeight as string,
      // `letterSpacing` has no owning prop/variant axis on `Text`, and no
      // owning role value either — `body`/`bodyMetrics` never set one (see
      // `bodyMetrics`'s `Pick<>` type, which excludes it) — so it defaults
      // from the static token directly, the one place `base` assigns (not
      // just reads) this component-token var.
      // `color`/`fontWeight` are NEVER assigned here: `colorScheme`/`weight`
      // are each the ONLY thing that ever assigns their own var (see the
      // variants below), and `defaultVariants` guarantees one of their
      // variant classes always applies, so there is no "unset" case in
      // practice.
      [textVars.letterSpacing]: staticVars.font.letterSpacing.normal,
    },
    // --- Conflict B (color) ---
    // `textBase.color` (spread above) sets `colorVars.fg.default`. This
    // re-declaration wins — a later key in the same object literal always
    // overrides an earlier one — and is the ONLY `color` property
    // declaration in this recipe. Every `colorScheme` variant below only
    // ever assigns `textVars.color` via `vars`, never `color` directly.
    color: textVars.color,
    // --- Conflict A (fontWeight) ---
    // `body`'s role object (styles/typography.css.ts) sets `fontWeight`,
    // which would collide with the independent `weight` variant axis below
    // if this recipe composed `body` itself. `bodyMetrics` (used for the
    // `fontSize`/`lineHeight` defaults above) deliberately has NO
    // `fontWeight` key (see styles/typography.css.ts's `*Metrics` comment)
    // — so there is no second `fontWeight` source to collide with
    // `textVars.fontWeight` below, structurally, not just by object-literal
    // key order. This is the recipe's one `fontWeight` property declaration,
    // reading from the var only the `weight` axis ever assigns.
    fontWeight: textVars.fontWeight,
    fontSize: textVars.fontSize,
    lineHeight: textVars.lineHeight,
    letterSpacing: textVars.letterSpacing,
  },
  variants: {
    // `size`/`weight`/`colorScheme` are the token-backed axes: every step
    // below ONLY assigns a var (`vars: { [textVars.x]: ... }`) — never
    // redeclares a CSS property directly. The property is declared exactly
    // once, in `base` above, reading from the var. `align`/`truncate`/
    // `clamp` have no component token (not part of the approved six-token
    // set — see this file's header comment) and so declare their CSS
    // properties directly instead.
    size: {
      xs: { vars: { [textVars.fontSize]: staticVars.font.size.xs } },
      sm: { vars: { [textVars.fontSize]: staticVars.font.size.sm } },
      // No-op: `base.vars` above already defaults `textVars.fontSize` to
      // `bodyMetrics.fontSize`, which IS `staticVars.font.size.md`. Kept as
      // an explicit (empty) step — rather than omitted from this object —
      // so `Object.keys(textRecipe.classNames.variants.size)` stays 1:1 with
      // the public `size` union `Text.tsx` documents (see
      // Text.css.test.ts's recipe-keys-match-unions pin).
      md: {},
      lg: { vars: { [textVars.fontSize]: staticVars.font.size.lg } },
      xl: { vars: { [textVars.fontSize]: staticVars.font.size.xl } },
    },
    weight: {
      regular: { vars: { [textVars.fontWeight]: staticVars.font.weight.regular } },
      medium: { vars: { [textVars.fontWeight]: staticVars.font.weight.medium } },
      semibold: { vars: { [textVars.fontWeight]: staticVars.font.weight.semibold } },
      bold: { vars: { [textVars.fontWeight]: staticVars.font.weight.bold } },
    },
    // Renamed from `color` (breaking, approved — see the changeset's
    // migration note) and extended from 4 to 6 values: `default` → `neutral`,
    // plus new `success`/`warning`. Every value reads a semantic `*.text`/
    // `fg.*` token, never a primitive.
    colorScheme: {
      neutral: { vars: { [textVars.color]: colorVars.fg.default } },
      muted: { vars: { [textVars.color]: colorVars.fg.muted } },
      accent: { vars: { [textVars.color]: colorVars.accent.text } },
      danger: { vars: { [textVars.color]: colorVars.danger.text } },
      success: { vars: { [textVars.color]: colorVars.success.text } },
      warning: { vars: { [textVars.color]: colorVars.warning.text } },
    },
    // Logical values only (`start`/`end`, never `left`/`right`) so this
    // flips correctly under `dir="rtl"` — no default, so unset `align`
    // inherits from an ancestor instead of forcing `start`.
    //
    // Deliberately NOT given a `display` change the way `truncate` above
    // was: `text-align` only affects a block container's own line boxes,
    // and Text's default `<span>` is a plain inline box, so `align` is a
    // no-op unless the consumer also renders a block-level element (`as`/
    // `asChild` — see Text.tsx's `align` JSDoc). Changing `align`'s default
    // display to compensate (e.g. to `block`) would be far more invasive
    // than `truncate`'s fix — it would change Text's default inline-flow
    // layout contract for every consumer who sets `align`, not just widen
    // one box's own overflow behavior — so the fix here is documentation,
    // not CSS.
    align: {
      start: { textAlign: 'start' },
      center: { textAlign: 'center' },
      end: { textAlign: 'end' },
      justify: { textAlign: 'justify' },
    },
    // `display: 'inline-block'` is not optional polish — without it, this
    // variant was a functional no-op on Text's default `<span>`. Per CSS
    // Overflow 3 / CSS Text, `overflow`/`text-overflow` only apply to block
    // CONTAINERS (a box that establishes its own block-level content area),
    // and a plain inline box (a bare `<span>`) never establishes one, so
    // neither property ever did anything — the same defect class the
    // sibling `clamp` variant below already accounts for via its own
    // `display: '-webkit-box'` (that variant's author clearly knew a
    // display change was required for N lines; this one never got the
    // equivalent treatment for a single line). `inline-block` is a block
    // container (so `overflow`/`text-overflow` now apply to its own
    // content) that is ALSO still an inline-LEVEL box (so it keeps
    // participating in the surrounding text flow instead of forcing a line
    // break the way `display: 'block'` would) — this is what keeps the
    // non-`truncate` case's inline-by-default contract untouched; only
    // `truncate: true` gets this treatment.
    //
    // `maxWidth: '100%'` alongside it is load-bearing, not decorative:
    // `whiteSpace: 'nowrap'` removes every soft-wrap opportunity, which
    // makes this box's min-content and max-content inline sizes identical
    // (both equal to the text's full, unwrapped width). Per the CSS2.1
    // shrink-to-fit formula for an auto-width inline-block —
    // `min(max(min-content, available), max-content)` — when min-content
    // equals max-content the result is always that same full width,
    // regardless of the available width, so an `inline-block` with no width
    // constraint of its own would simply overflow its container instead of
    // ever being clamped down to it. `max-width: 100%` (resolved against
    // the containing block) is what forces the shrink-to-fit result down to
    // whatever width IS actually available, which is what makes
    // `overflow: hidden` / `text-overflow: ellipsis` trigger for real. This
    // is the standard "truncate an inline-level element" CSS pattern
    // (`display: inline-block; max-width: 100%`), not a Text-specific
    // invention — verified against the real compiled output in
    // ../scripts/verify-css-scoping.test.ts.
    truncate: {
      true: {
        display: 'inline-block',
        maxWidth: '100%',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      },
      false: {},
    },
    // Internal — not a public prop (`Text.tsx` has no `clamp` prop). Derived
    // from the public `lineClamp` prop: `clamp: lineClamp !== undefined`.
    // `lineClamp`'s actual numeric value is applied dynamically via inline
    // style on `textLineClampVarName` (a genuinely open-ended integer, same
    // reasoning as `AspectRatio.ratio`/`SimpleGrid.columns`), which this
    // variant's `WebkitLineClamp` declaration reads back via `textVars.lineClamp`.
    // `lineClamp` wins over `truncate` when both are set — see Text.tsx.
    clamp: {
      true: {
        display: '-webkit-box',
        WebkitBoxOrient: 'vertical',
        // `1` fallback so a consumer who never sets `lineClamp` (and so
        // never assigns `--panux-text-line-clamp` via Text.tsx's inline
        // style) still gets a defined, non-`initial` clamp value instead of
        // undefined behavior — `textLineClampVarName` (not a hand-typed var
        // name) keeps this in sync with the contract above.
        WebkitLineClamp: `var(${textLineClampVarName}, 1)`,
        overflow: 'hidden',
      },
      false: {},
    },
  },
  defaultVariants: {
    size: 'md',
    weight: 'regular',
    colorScheme: 'neutral',
    truncate: false,
    clamp: false,
  },
});

// No exported `TextVariants = RecipeVariants<typeof textRecipe>` type here,
// unlike Container/Heading — `Text.tsx`'s public prop unions are
// hand-declared instead (see Text.tsx's header comment for why: every
// `RecipeVariants`-derived shape was verified to break
// `react-docgen-typescript`'s extraction), and nothing else in the package
// references a `TextVariants` type, verified by a repo-wide grep. Keeping an
// unused export here would be dead weight with no consumer.
