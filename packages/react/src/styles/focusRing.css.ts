import { colorVars, staticVars } from '@panux-ui/tokens';
import type { StyleRule } from '@vanilla-extract/css';

/**
 * Shared `:focus-visible` treatment — a plain exported style-rule object
 * (NOT a `style()` call returning a class name) so a component recipe can
 * compose it straight into its own `base` (`base: [focusRingStyle, {...}]`,
 * vanilla-extract's `ComplexStyleRule` accepts an array of style-rule
 * objects) rather than depending on a generated class name. See
 * .claude/context/coding-standards.md §File Structure.
 *
 * Deliberately never `outline: none` without a token-driven replacement
 * (coding-standards.md §Forbidden Patterns doesn't call this out by name,
 * but silently removing focus indication is the same class of accessibility
 * regression) — this rule *replaces* the default outline with a
 * token-colored one on `:focus-visible` only, leaving `:focus` (mouse
 * clicks) untouched so focus rings don't flash on pointer interaction.
 *
 * `@media (forced-colors: active)` maps the ring to the system `Highlight`
 * color so it survives Windows High Contrast Mode, where every
 * `--panux-*` custom property is force-overridden to a small system
 * palette and `colorVars.focusRing` would otherwise resolve to a color the
 * OS has already flattened.
 */
export const focusRingStyle: StyleRule = {
  ':focus-visible': {
    outline: `${staticVars.focusRing.width} solid ${colorVars.focusRing}`,
    outlineOffset: staticVars.focusRing.offset,
  },
  '@media': {
    '(forced-colors: active)': {
      ':focus-visible': {
        outline: `${staticVars.focusRing.width} solid Highlight`,
        outlineOffset: staticVars.focusRing.offset,
      },
    },
  },
};
