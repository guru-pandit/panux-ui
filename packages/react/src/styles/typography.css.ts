import { colorVars, staticVars } from '@panux-ui/tokens';
import type { StyleRule } from '@vanilla-extract/css';

/**
 * Shared typography style fragments — plain exported style-rule objects
 * (NOT `style()` class-name calls), composed into component recipes'
 * `base` (`base: [textBase, heading1, {...}]`) per
 * .claude/context/coding-standards.md §File Structure. Every value below is
 * token-derived — zero literal colors/px — per CLAUDE.md's hard rule.
 *
 * The full per-role set ships now even though none of these have real
 * consumers yet — `Text`/`Heading` still define their own inline recipe
 * values today; they'll be rebuilt onto `body`/`heading1`–`heading6` in
 * their own `/component` runs later this phase, refactoring
 * `Text.css.ts`/`Heading.css.ts` onto these objects instead of their current
 * inline values (out of scope for this pass, see the approved plan). The shape is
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
 * `borderLeftWidth` deliberately reuses the `space` scale, not a dedicated
 * border-width primitive — there is no `borderWidth` token tier yet (same
 * documented class of gap as the missing breakpoint scale — see
 * Container.css.ts's maxWidth steps and .claude/context/coding-standards.md).
 * Tracked, not fixed here: adding a real `borderWidth` scale is out of scope
 * for this pass.
 */
export const blockquote: StyleRule = {
  ...textBase,
  color: colorVars.fg.muted,
  borderLeftWidth: staticVars.space['1'],
  borderLeftStyle: 'solid',
  borderLeftColor: colorVars.border.default,
  paddingLeft: staticVars.space['4'],
  marginTop: staticVars.space['4'],
  marginBottom: staticVars.space['4'],
};

/**
 * Inline link — accent text color, underline that thickens on hover.
 *
 * `textUnderlineOffset` also deliberately reuses the `space` scale for the
 * same reason as `blockquote.borderLeftWidth` above — no dedicated
 * underline-offset primitive exists; `space['1']` is a reasonable small
 * offset, not a semantically-correct one.
 */
export const link: StyleRule = {
  color: colorVars.accent.text,
  textDecorationLine: 'underline',
  textDecorationColor: colorVars.accent.border,
  textUnderlineOffset: staticVars.space['1'],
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
