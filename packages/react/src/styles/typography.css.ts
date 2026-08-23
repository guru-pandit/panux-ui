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
 * `Text.css.ts` is the first real consumer: its recipe composes `textBase`
 * (the shared reset) directly and `bodyMetrics` (below) as the source of its
 * `size="md"` default `fontSize`/`lineHeight`. `Heading` and the rest of the
 * Typography category (`Em`, `Mark`, `Code`, `Highlight`, `Link`,
 * `Blockquote`, `Prose`) still define their own inline recipe values today;
 * they'll be rebuilt onto `body`/`heading1`–`heading6` (and their `*Metrics`
 * siblings) in their own `/component` runs later this phase. The shape is
 * settled once, here, because `Prose` (built last in the Typography
 * category) styles descendant `h1`–`h6`/`p`/`code`/`blockquote`/`a`/`mark`
 * elements via `globalStyle`, and needs to pass these exact same objects
 * into a descendant selector rather than a second, drifted copy.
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

/** Inline code (`<code>`) — mono font, muted surface, tight padding. */
export const inlineCode: StyleRule = {
  fontFamily: staticVars.font.family.mono,
  fontSize: staticVars.font.size.sm,
  lineHeight: staticVars.font.lineHeight.normal,
  color: colorVars.fg.default,
  background: colorVars.bg.subtle,
  borderRadius: staticVars.radius.sm,
  paddingTop: staticVars.space['1'],
  paddingBottom: staticVars.space['1'],
  paddingLeft: staticVars.space['2'],
  paddingRight: staticVars.space['2'],
};

/**
 * Blockquote — a muted left border and indent, no literal px.
 *
 * `borderLeftWidth` reads the real `borderWidth` primitive scale (`thick`,
 * closest to the previous `space['1']`/4px placeholder value) — see
 * .claude/context/architecture.md §Design Token System and
 * `packages/tokens/src/primitives/scale.ts`'s `borderWidth` comment for why
 * it was added in this pass.
 */
export const blockquote: StyleRule = {
  ...textBase,
  color: colorVars.fg.muted,
  borderLeftWidth: staticVars.borderWidth.thick,
  borderLeftStyle: 'solid',
  borderLeftColor: colorVars.border.default,
  paddingLeft: staticVars.space['4'],
  marginTop: staticVars.space['4'],
  marginBottom: staticVars.space['4'],
};

/**
 * Inline link — accent text color, underline that thickens on hover.
 *
 * `textUnderlineOffset` reads `borderWidth.thin` — not semantically an
 * underline-offset primitive (there isn't one yet), but the closest
 * available token and a real, documented CSS variable rather than a
 * borrowed `space` step. A dedicated underline-offset primitive is deferred
 * to `Link`'s own `/component` pass (see the approved Text plan).
 */
export const link: StyleRule = {
  color: colorVars.accent.text,
  textDecorationLine: 'underline',
  textDecorationColor: colorVars.accent.border,
  textUnderlineOffset: staticVars.borderWidth.thin,
  ':hover': {
    textDecorationColor: colorVars.accent.text,
  },
};

/** `<mark>` highlight — warning-scale background, default foreground. */
export const mark: StyleRule = {
  background: colorVars.warning.bg,
  color: colorVars.fg.default,
  borderRadius: staticVars.radius.sm,
  paddingLeft: staticVars.space['1'],
  paddingRight: staticVars.space['1'],
};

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
 * `fontWeight`/`color` — `Prose` (built last in this category) still needs
 * the whole role object, unmodified, to pass into a `globalStyle` descendant
 * selector.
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
