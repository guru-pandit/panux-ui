import { colorVars, staticVars } from '@panux-ui/tokens';
import type { StyleRule } from '@vanilla-extract/css';

/**
 * Shared typography style fragments — plain exported style-rule objects
 * (NOT `style()` class-name calls), composed into component recipes'
 * `base` (`base: [textBase, heading1, {...}]`) per
 * .claude/context/coding-standards.md §File Structure. Every value below is
 * token-derived — zero literal colors/px — per CLAUDE.md's hard rule.
 *
 * The full per-role set shipped ahead of every consumer having landed.
 * `Text.css.ts` composes `textBase` (the shared reset) directly and
 * `bodyMetrics` (below) as the source of its `size="md"` default
 * `fontSize`/`lineHeight`; `Heading.css.ts` composes `heading1Metrics`–
 * `heading6Metrics` the same way; `Em.css.ts` composes the `em` export
 * below; `Mark.css.ts` reads the `mark` export below as the source of its
 * `--panux-mark-*` component-token defaults (via `base.vars`, not a `base`
 * spread — see the `mark` export's own comment); `Code.css.ts` (Phase 2
 * Typography component 5 of 9) reads the `inlineCode` export below the same
 * way — `base.vars` seeds `codeVars.color`/`.background`/`.borderRadius`/
 * `.paddingInline` from `inlineCode.color`/`.backgroundColor`/
 * `.borderRadius`/`.paddingInline`, and `base` declares `fontFamily` as a
 * plain literal from `inlineCode.fontFamily` directly (not part of Code's
 * six-token `--panux-code-*` contract — see Code.css.ts's header comment).
 * `Code.css.ts` deliberately does NOT read `inlineCode.fontSize`/
 * `.lineHeight` into anything (D7 in the approved Code plan: font metrics
 * inherit, only `font-family` is Code's own). `Prose.css.ts` reads those two
 * keys for its `pre` rule only; its inline `code` rule leaves them out. `Highlight.css.ts` does not exist at all (D11 in its approved
 * plan) — `Highlight` paints nothing of its own; every visual comes from the
 * `Mark` elements it composes, so it has no role object here to read.
 * `Link.css.ts` (Phase 2 Typography component 7 of 9) reads the `link` export
 * below as the source of its `--panux-link-decoration-thickness`/
 * `--panux-link-decoration-thickness-hover`/`--panux-link-underline-offset`
 * defaults (via `base.vars`, the same "reads, doesn't spread" relationship
 * `Mark.css.ts` has with `mark` and `Code.css.ts` with `inlineCode`).
 * `Blockquote.css.ts` (Phase 2 Typography component 8 of 9) reads the
 * `blockquote` export below the same way: its `base.vars` seeds
 * `--panux-blockquote-rule-width`, `--panux-blockquote-indent` and the
 * neutral `--panux-blockquote-rule-color` from `blockquote`'s
 * `borderInlineStartWidth`, `paddingInlineStart` and
 * `borderInlineStartColor`. It does not read `blockquote.color` (the
 * quotation text stays `fg.default`) and does not spread the object.
 * `Prose.css.ts` (Phase 2 Typography component 9 of 9) styles descendant
 * `h1`-`h6`/`p`/`code`/`blockquote`/`a`/`mark`/`em` elements via `globalStyle`
 * and reuses these exact objects rather than a second, drifted copy: `link` and
 * `focusRingStyle`, `blockquote`, `mark`, `em` and `inlineCode` (minus
 * `fontSize`/`lineHeight`, which only its `pre` rule reads) go through
 * `splitStyleRule`; it also reads `heading1`-`heading6`'s `fontWeight`, the
 * `heading*Metrics` objects, `bodyMetrics` and `textBase`'s `color`/`margin`.
 * The "styles/typography.css — Prose reads" describe in `./styles.test.ts` pins
 * that those reads are unchanged.
 * One caveat on how, verified against vanilla-extract 1.21.1's `transformCss`:
 * `GlobalStyleRule` (`WithQueries<CSSPropertiesWithVars>`) has no pseudo keys and
 * no `selectors`, while these shared objects are typed `StyleRule`, so TypeScript
 * does NOT catch a pseudo key (such as `link[':hover']`) being passed straight
 * into `globalStyle`. At runtime a simple pseudo at the top level of a global
 * rule THROWS, a `selectors` key THROWS, and a pseudo nested inside an `@media`
 * block is SILENTLY DROPPED (the shared focus ring's forced-colors outline would
 * vanish with no error). `./splitStyleRule.ts` is the pure helper that splits such
 * an object into `globalStyle`-safe rules and throws on anything it cannot
 * translate; it is a plain `.ts` module beside this file because a `.css.ts` file
 * cannot export functions, and only `Prose.css.ts` calls it.
 *
 * CANONICAL RULE — `truncate`'s shape depends on the component's default
 * display, not on a per-component judgment call. Read this before writing
 * any Typography component's `truncate` variant:
 *   - **Inline-default element → copy `Text`'s shape**: the `truncate`
 *     variant sets `display: inline-block; max-width: 100%` alongside
 *     `white-space: nowrap; overflow: hidden; text-overflow: ellipsis`. The
 *     `max-width: 100%` is load-bearing (shrink-to-fit math), not decorative
 *     — see `Text.css.ts`'s `truncate` variant comment for the full proof.
 *     Applies to: `Text` only, among the components shipped so far — no
 *     other inline-default Typography component ships a `truncate` variant
 *     (see each exception below). `Em` is ALSO inline-default (`<em>`)
 *     but, per the approved Q5 resolution (`.claude/PROGRESS.md`,
 *     2026-08-19), ships NO variant axes at all, `truncate` included — its
 *     recipe is `{ fontStyle: 'italic' }` only, so every other typographic
 *     property (including truncation) must inherit from Em's parent
 *     instead. This rule is therefore conditionally-vacuous for `Em` unless
 *     a future approved plan adds a `truncate` axis to it — do not read this
 *     list as implying `Em` currently has one. Use `<Text truncate>` wrapping
 *     an `<Em>` instead (see `Em.stories.tsx`'s truncate-wrapping story).
 *     `Mark` is ALSO inline-default (`<mark>`) and, per its own approved plan
 *     (D1, Phase 2 Typography `Mark` pass), ships NO `truncate` axis either —
 *     not for the same "fragment of someone else's type context" reason as
 *     `Em`, but because a `<mark>` highlighting a run inside a sentence would
 *     produce a broken mid-sentence ellipsis if truncated independently, and
 *     `display: inline-block` would make a highlighted phrase unbreakable
 *     across lines, a real layout regression for `Highlight`'s multi-hit
 *     search snippets (`Highlight` is now real — Phase 2 Typography
 *     component 6 of 9 — and composes exactly this shape: one real `Mark`
 *     per hit). This rule is therefore ALSO conditionally-vacuous for `Mark`
 *     unless a future approved plan adds a `truncate` axis to it. Use
 *     `<Text truncate>` wrapping a `<Mark>` instead (see `Mark.stories.tsx`'s
 *     truncate-wrapping story).
 *     `Code` is ALSO inline-default (`<code>`) and, per its own approved
 *     plan (D3, Phase 2 Typography `Code` pass), ships NO `truncate` axis
 *     either — a THIRD, distinct reason from `Em`'s and `Mark`'s: truncating
 *     a code fragment destroys its meaning and copyability (a clipped shell
 *     command or file path is wrong, not just shorter), arguably a stronger
 *     case than `Mark`'s. Instead, `Code.css.ts` declares
 *     `overflow-wrap: break-word` once in `base` so long tokens wrap onto a
 *     new line rather than overflowing or being silently clipped. This rule
 *     is therefore ALSO conditionally-vacuous for `Code` unless a future
 *     approved plan adds a `truncate` axis to it. Use `<Text truncate>`
 *     wrapping a `<Code>` instead (see `Code.stories.tsx`'s
 *     truncate-wrapping story).
 *     `Highlight` (Phase 2 Typography component 6 of 9) is a FOURTH, distinct
 *     case, not merely another inline-default exception: it ships no
 *     `Highlight.css.ts` at all (D11 in its approved plan), so this rule is
 *     conditionally-vacuous for it in a stronger sense than `Em`/`Mark`/
 *     `Code` above — those three at least HAVE a recipe that a `truncate`
 *     axis could be added to (each currently ships zero variants, or zero
 *     `truncate` variants specifically); `Highlight` paints NOTHING of its
 *     own (every pixel comes from the `Mark` elements it composes for its
 *     hits) and has no `.css.ts` file at all, so there is no recipe to add
 *     a `truncate` variant to in the first place.
 *     Wrap a `<Highlight>` in `<Text truncate>` instead, same as the others.
 *     `Link` (Phase 2 Typography component 7 of 9) is a FIFTH exception, with
 *     its own reason: its approved plan's D3 (no `truncate`/`align`/`lineClamp`
 *     axis) rules all three out because each needs a box. `display:
 *     inline-block` on a link inside running text shifts its baseline
 *     (`overflow: hidden` on an inline-block moves the baseline to the bottom
 *     margin edge) and clips the underline and the focus ring at the box edge;
 *     `align` is a no-op on an inline box; and `lineClamp` turns the link into
 *     a block (`display: -webkit-box`). This rule is therefore ALSO
 *     conditionally-vacuous for `Link` unless a future approved plan adds one
 *     of those axes. To truncate a link, make it one element with `Text` via `asChild`
 *     (`<Link asChild href="..."><Text truncate as="a">`), not a `<Link>` inside a
 *     separate `<Text truncate>`, whose `overflow: hidden` would clip the link's
 *     focus ring.
 *   - **Block-default element → copy `Heading`'s shape**: `truncate` sets
 *     only the three clipping properties, with NO `display` override —
 *     adding `inline-block` to an already-block element makes it
 *     shrink-to-fit, which visibly breaks `align` on the same instance. See
 *     `Heading.css.ts`'s `truncate` variant comment. Applies to: `Heading`.
 *     `Blockquote` and `Prose` are NOT consumers of this bullet. `Blockquote`
 *     ships no `truncate`, `align`, or `lineClamp` axis (truncating a
 *     quotation misquotes it), and `Prose` is a container of flow content,
 *     not a text run, so there is no single line of text to clip.
 * Verify the choice against real compiled CSS (`verify-css-scoping.test.ts`
 * pattern), not just by reasoning about it — this exact defect class caused
 * `Text`'s `/checkpoint` NO-GO.
 */

/** Base reset shared by every text role — no margin, the UI font, body line-height. */
export const textBase: StyleRule = {
  margin: 0,
  fontFamily: staticVars.font.family.ui,
  lineHeight: staticVars.font.lineHeight.normal,
  color: colorVars.fg.default,
};

export const body: StyleRule = {
  ...textBase,
  fontSize: staticVars.font.size.md,
  fontWeight: staticVars.font.weight.regular,
};

export const heading1: StyleRule = {
  ...textBase,
  fontSize: staticVars.font.size['4xl'],
  fontWeight: staticVars.font.weight.bold,
  lineHeight: staticVars.font.lineHeight.tight,
  letterSpacing: staticVars.font.letterSpacing.tight,
};

export const heading2: StyleRule = {
  ...textBase,
  fontSize: staticVars.font.size['3xl'],
  fontWeight: staticVars.font.weight.bold,
  lineHeight: staticVars.font.lineHeight.tight,
  letterSpacing: staticVars.font.letterSpacing.tight,
};

export const heading3: StyleRule = {
  ...textBase,
  fontSize: staticVars.font.size['2xl'],
  fontWeight: staticVars.font.weight.semibold,
  lineHeight: staticVars.font.lineHeight.snug,
  letterSpacing: staticVars.font.letterSpacing.tighter,
};

export const heading4: StyleRule = {
  ...textBase,
  fontSize: staticVars.font.size.xl,
  fontWeight: staticVars.font.weight.semibold,
  lineHeight: staticVars.font.lineHeight.snug,
};

export const heading5: StyleRule = {
  ...textBase,
  fontSize: staticVars.font.size.lg,
  fontWeight: staticVars.font.weight.semibold,
  lineHeight: staticVars.font.lineHeight.snug,
};

export const heading6: StyleRule = {
  ...textBase,
  fontSize: staticVars.font.size.md,
  fontWeight: staticVars.font.weight.semibold,
  lineHeight: staticVars.font.lineHeight.snug,
};

/**
 * Inline code (`<code>`) — mono font, muted surface, tight padding.
 *
 * `Code.css.ts` (the standalone `Code` component's recipe, Phase 2
 * Typography component 5 of 9) reads `color`/`backgroundColor`/
 * `borderRadius`/`paddingInline` from this object as the SOURCE OF DEFAULT
 * VAR VALUES for its `--panux-code-*` component-tier token contract (same
 * "reads, doesn't supersede" relationship `Mark.css.ts` already has with the
 * `mark` export above) — but deliberately does NOT read `fontSize`/
 * `lineHeight`: Code's font metrics INHERIT (D7 in the approved Code plan,
 * approved as-is over the fixed-`sm` alternative), so those two keys are
 * read by `Prose`'s `pre` rule only (the font size and line height of a code
 * block) and not consumed by the standalone `Code` component. `fontFamily` IS consumed by
 * `Code.css.ts`, but as a plain literal property, not through the
 * `--panux-code-*` var contract (see Code.css.ts's header comment for why).
 *
 * Reshaped in the `Code` pass (D8) — three changes. The `Mark` pass
 * established the logical `paddingInline` change (2) and the dropped block
 * padding (3) for the sibling `mark` export below, and the R2 pass later gave
 * `mark` the `backgroundColor` longhand (1) as well:
 * 1. `background` (shorthand) → `backgroundColor` (longhand) — the
 *    shorthand resets `background-image`/`-clip`/`-origin`/`-position`,
 *    fighting a consumer who layers a gradient via `className`.
 * 2. Physical `paddingLeft`/`paddingRight` → the logical `paddingInline`
 *    shorthand — flips correctly under `dir="rtl"`, the physical pair
 *    doesn't.
 * 3. `paddingTop`/`paddingBottom` DROPPED entirely (not converted to
 *    `paddingBlock`) — block padding on an inline box overflows into
 *    neighboring lines once a paragraph wraps; this object already made the
 *    same call for `mark` below, for the same reason.
 * See the "styles/typography.css — inlineCode (shape/drift guard)" describe in `./styles.test.ts`, which
 * pins this exact key set and asserts the old keys are genuinely gone.
 */
export const inlineCode: StyleRule = {
  fontFamily: staticVars.font.family.mono,
  fontSize: staticVars.font.size.sm,
  lineHeight: staticVars.font.lineHeight.normal,
  color: colorVars.fg.default,
  backgroundColor: colorVars.bg.subtle,
  borderRadius: staticVars.radius.sm,
  paddingInline: staticVars.space['2'],
};

/**
 * Blockquote — a muted inline-start rule and indent, no literal px. Logical
 * properties only, so the rule and indent flip under `dir="rtl"`. No block
 * margin: `textBase`'s `margin: 0` stays, and spacing around a quotation is
 * the consumer's or `Prose`'s to set.
 *
 * `Blockquote.css.ts` (the standalone `Blockquote` component's recipe) reads
 * three values from this object as the SOURCE OF DEFAULT VAR VALUES for its
 * `--panux-blockquote-*` contract: `borderInlineStartWidth`
 * (`--panux-blockquote-rule-width`), `paddingInlineStart`
 * (`--panux-blockquote-indent`) and `borderInlineStartColor` (the neutral
 * `--panux-blockquote-rule-color`). It does NOT spread the object and does
 * NOT read `color`: the component's quotation text stays `fg.default`, and
 * this object's `fg.muted` is `Prose`'s alone. Pinned by the sync test
 * "Blockquote.css seeds its rule width, indent and neutral rule colour from the shared blockquote object" in
 * `./styles.test.ts`.
 *
 * `borderInlineStartWidth` reads the real `borderWidth` primitive scale (`thick`,
 * closest to the previous `space['1']`/4px placeholder value) — see
 * .claude/context/architecture.md §Design Token System and
 * `packages/tokens/src/primitives/scale.ts`'s `borderWidth` comment for why
 * it was added in this pass.
 */
export const blockquote: StyleRule = {
  ...textBase,
  color: colorVars.fg.muted,
  borderInlineStartWidth: staticVars.borderWidth.thick,
  borderInlineStartStyle: 'solid',
  borderInlineStartColor: colorVars.border.default,
  paddingInlineStart: staticVars.space['4'],
};

/**
 * Inline link — accent text color, a hairline underline that thickens on
 * hover.
 *
 * `Link.css.ts` (Phase 2 Typography component 7 of 9) reads
 * `textDecorationThickness`, the `:hover` `textDecorationThickness`, and
 * `textUnderlineOffset` from this object as the SOURCE OF DEFAULT VAR VALUES
 * for its `--panux-link-decoration-thickness`/
 * `--panux-link-decoration-thickness-hover`/`--panux-link-underline-offset`
 * component-tier tokens (same "reads, doesn't supersede" relationship as
 * `mark`/`inlineCode` above). `color` stays `accent.text`, the `accent`
 * colorScheme step's value, pinned by `./styles.test.ts`'s describe block
 * "styles/typography.css — link (shape/drift guard)".
 *
 * Reshaped in the `Link` pass (D7 ("reshape the shared link object")), three changes:
 * 1. `textDecorationColor` (previously the `accent.border` tint) REMOVED —
 *    with no `text-decoration-color` declared, the underline takes
 *    `currentColor`, so it always matches the link's own text contrast. The
 *    old tint measured 1.93:1 on `bg.canvas` in light mode (recorded in
 *    `packages/tokens/src/primitives/colors.test.ts`), close to invisible.
 * 2. `textDecorationThickness` ADDED (`borderWidth.hairline`), with the
 *    `:hover` step at `borderWidth.thin` — hover changes the underline's
 *    thickness only, never its color.
 * 3. `textUnderlineOffset` now reads the dedicated
 *    `font.underlineOffset.normal` token instead of borrowing
 *    `borderWidth.thin` (D4 ("font.underlineOffset.normal token"), the borrow this object previously flagged).
 * The same describe block, "styles/typography.css — link (shape/drift guard)",
 * pins this exact key set.
 */
export const link: StyleRule = {
  color: colorVars.accent.text,
  textDecorationLine: 'underline',
  textDecorationThickness: staticVars.borderWidth.hairline,
  textUnderlineOffset: staticVars.font.underlineOffset.normal,
  ':hover': {
    textDecorationThickness: staticVars.borderWidth.thin,
  },
};

/**
 * `<mark>` highlight — warning-scale background, default foreground.
 *
 * `Mark.css.ts` (the standalone `Mark` component's recipe, Phase 2
 * Typography component 4 of 9) consumes this object as the SOURCE OF
 * DEFAULT VAR VALUES for its `--panux-mark-*` component-tier token contract
 * — `base.vars` seeds `markVars.color`/`.borderRadius`/`.paddingInline` from
 * this object's literal `color`/`borderRadius`/`paddingInline` values, and
 * `base` declares each CSS property exactly once, reading back from its own
 * var. It is NOT spread into `Mark.css.ts`'s `base` (unlike `body`/
 * `heading1`–`6` above, which their consuming recipes don't spread either,
 * for the same "Conflict A/B" reason documented in `Text.css.ts`) — this
 * object stays load-bearing as the one place the literal default values are
 * written down, not a dead duplicate. `backgroundColor` is deliberately
 * excluded from what `base.vars` seeds: `Mark`'s `colorScheme` variant steps
 * are the ONLY thing that ever assigns `markVars.background` (see
 * `Mark.css.ts`), since `defaultVariants` guarantees a `colorScheme` step
 * always applies. The `backgroundColor` longhand (not the `background`
 * shorthand) is used so a consumer can layer a gradient via `className`
 * without the shorthand resetting `background-image` and friends.
 *
 * `paddingInline` (a single logical shorthand) replaces the previous
 * `paddingLeft`/`paddingRight` physical-property pair — logical properties
 * flip correctly under `dir="rtl"`, physical ones don't.
 */
export const mark: StyleRule = {
  backgroundColor: colorVars.warning.bg,
  color: colorVars.fg.default,
  borderRadius: staticVars.radius.sm,
  paddingInline: staticVars.space['1'],
};

/**
 * `<em>` stress emphasis — `font-style: italic` only, and NOTHING else.
 * Deliberately does NOT spread `textBase` (or any other role object) the way
 * every sibling export above does. `textBase` sets `color`/`lineHeight`/
 * `margin` — spreading it here would make every `<Em>` instance override its
 * parent's color/line-height/margin unconditionally, which is exactly the
 * inheritance this object exists to preserve. `<em>` is a fragment inside
 * someone else's type context (`<Text size="lg"><Em size="sm">` has no
 * correct answer — this is *why* `Em` ships zero variant axes at all, see
 * `Em.css.ts`), so every typographic property except `font-style` must
 * inherit from whatever ancestor renders it. Concretely: if this spread
 * `textBase`, `<Text colorScheme="muted"><Em>...</Em></Text>` would render
 * the emphasized run in `colorVars.fg.default` (full-strength foreground)
 * instead of inheriting the surrounding `muted` color — a real, visible
 * regression, not a hypothetical one. See `Em.css.ts`'s header comment
 * (citing the approved Q5 resolution) and
 * `../scripts/verify-css-scoping.test.ts`'s real-build inheritance guard,
 * which asserts this object's shape against Em's actual compiled CSS output.
 */
export const em: StyleRule = { fontStyle: 'italic' };

/**
 * `*Metrics` — sibling exports of `body`/`heading1`–`heading6` above,
 * holding ONLY the `fontSize`/`lineHeight`/`letterSpacing` keys that role
 * object actually sets (never `fontWeight`, never `color`). `Text`'s recipe
 * (the component-token template for this Typography category, see
 * Text.css.ts) composes `bodyMetrics` — not `body` itself — as the actual
 * source of its `base.vars` default for `textVars.fontSize`/
 * `textVars.lineHeight` (`size="md"`'s default values). This is what
 * structurally avoids two real collisions the full role objects would
 * otherwise cause: `body`'s own `fontWeight` colliding with Text's
 * independent `weight` variant axis (avoided because `bodyMetrics` has no
 * `fontWeight` key AT ALL, so there is no second `fontWeight` source to
 * collide with `textVars.fontWeight`), and `textBase`'s `color` colliding
 * with Text's `colorScheme` axis (avoided the same way: `bodyMetrics` has no
 * `color` key, and `Text.css.ts`'s own `color: textVars.color` property
 * declaration, positioned after `textBase`'s spread, is the recipe's only
 * `color` declaration) — see Text.css.ts's "Conflict A/B" comments for the
 * full resolution. Do NOT reshape `body`/`heading1`–`6` themselves to drop
 * `fontWeight`/`color`: `Prose` reads `heading1`–`heading6`'s `fontWeight` (the
 * `*Metrics` objects deliberately have none) and takes everything else it needs
 * from the `*Metrics` objects and `bodyMetrics`. It does not spread a whole
 * heading or body role object, and it reads nothing from `body` itself (see the
 * header comment for how its descendant rules are emitted).
 *
 * Deliberately plain object literals (not derived via property access off
 * `body`/`heading1`–`6`) — every `.css.ts` export vanilla-extract processes
 * must be a trivially serializable value; a duplicated literal here is
 * simpler to statically verify than a property-access chain, at the cost of
 * repeating a handful of token references already declared above. Values are
 * pinned to match their source role object exactly, enforced two ways:
 * `styles.test.ts` asserts on shape (no `fontWeight`/`color` key) AND on
 * value equality against the matching role object's `fontSize`/`lineHeight`/
 * `letterSpacing` (e.g. `bodyMetrics.fontSize` must `toBe(body.fontSize)`),
 * so an accidental drift between a role object and its `*Metrics` sibling
 * fails a test instead of silently diverging.
 */
export const bodyMetrics: Pick<StyleRule, 'fontSize' | 'lineHeight'> = {
  fontSize: staticVars.font.size.md,
  lineHeight: staticVars.font.lineHeight.normal,
};

export const heading1Metrics: Pick<StyleRule, 'fontSize' | 'lineHeight' | 'letterSpacing'> = {
  fontSize: staticVars.font.size['4xl'],
  lineHeight: staticVars.font.lineHeight.tight,
  letterSpacing: staticVars.font.letterSpacing.tight,
};

export const heading2Metrics: Pick<StyleRule, 'fontSize' | 'lineHeight' | 'letterSpacing'> = {
  fontSize: staticVars.font.size['3xl'],
  lineHeight: staticVars.font.lineHeight.tight,
  letterSpacing: staticVars.font.letterSpacing.tight,
};

export const heading3Metrics: Pick<StyleRule, 'fontSize' | 'lineHeight' | 'letterSpacing'> = {
  fontSize: staticVars.font.size['2xl'],
  lineHeight: staticVars.font.lineHeight.snug,
  letterSpacing: staticVars.font.letterSpacing.tighter,
};

export const heading4Metrics: Pick<StyleRule, 'fontSize' | 'lineHeight'> = {
  fontSize: staticVars.font.size.xl,
  lineHeight: staticVars.font.lineHeight.snug,
};

export const heading5Metrics: Pick<StyleRule, 'fontSize' | 'lineHeight'> = {
  fontSize: staticVars.font.size.lg,
  lineHeight: staticVars.font.lineHeight.snug,
};

export const heading6Metrics: Pick<StyleRule, 'fontSize' | 'lineHeight'> = {
  fontSize: staticVars.font.size.md,
  lineHeight: staticVars.font.lineHeight.snug,
};
