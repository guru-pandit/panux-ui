import { recipe } from '@vanilla-extract/recipes';
import { em } from '../styles/typography.css';

/**
 * `Em` is the library's deliberate zero-variant exception to the
 * `Text.css.ts` component-tier-token template every other Typography
 * component copies (see .claude/context/architecture.md §Design Token
 * System and .claude/context/coding-standards.md's naming-convention row).
 * Per the approved Q5 resolution (`.claude/PROGRESS.md`, 2026-08-19): `Em`
 * renders `<em>`, a semantic stress-emphasis wrapper around a fragment of
 * someone else's type context — `<Text size="lg"><Em size="sm">` has no
 * correct answer, so `Em` ships NO `size`/`weight`/`colorScheme`/`align`/
 * `truncate`/`lineClamp` axes at all, and therefore needs no
 * `createGlobalThemeContract` token contract either (there is nothing for a
 * consumer to override per-instance beyond what `font-style: italic` already
 * is).
 *
 * `base` composes the shared `em` style-rule object
 * (`../styles/typography.css.ts`) directly — `{ fontStyle: 'italic' }`, and
 * nothing else. No `variants` key, no `defaultVariants` key: `Em.css.test.ts`
 * pins this recipe to zero variant keys as a verified fact, not an
 * assertion, and the real-build inheritance guard in
 * `../scripts/verify-css-scoping.test.ts` asserts every other typographic
 * CSS property is genuinely absent from Em's compiled stylesheet.
 */
export const emRecipe = recipe({
  base: em,
});
