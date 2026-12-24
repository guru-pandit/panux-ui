import { keyframes } from '@vanilla-extract/css';
import type { StyleRule } from '@vanilla-extract/css';

/**
 * The shared rotation for every CSS-drawn spinner ring (Button's pending
 * layer today, `Spinner` next). One keyframes rule: the built `index.css`
 * holds exactly one rotate-360 keyframes (guarded in
 * `scripts/verify-css-scoping.test.ts`). It lives in a `.css.ts` file because
 * vanilla-extract compiles `keyframes()` only there.
 */
export const spin = keyframes({ to: { transform: 'rotate(360deg)' } });

/**
 * A CSS-drawn ring in `currentColor` (so it follows the variant, disabled and
 * forced-colors text color), as a plain style-rule object like
 * `focusRingStyle`: a component composes it into its own `style()` (`style(
 * spinnerRingRule({ size, thickness }))`) so the rule carries that component's
 * own variables. `size` and `thickness` are CSS values (typically `var()`
 * references).
 *
 * The period is a literal, not `staticVars.duration`: that token collapses to
 * 0.01ms under reduced motion, which would turn an infinite animation into a
 * flicker. Reduced motion stops the spin and leaves the static open ring.
 */
export function spinnerRingRule({
  size,
  thickness,
}: {
  size: string;
  thickness: string;
}): StyleRule {
  return {
    boxSizing: 'border-box',
    inlineSize: size,
    blockSize: size,
    flexShrink: 0,
    borderStyle: 'solid',
    borderWidth: thickness,
    borderColor: 'currentColor',
    borderInlineEndColor: 'transparent',
    borderRadius: '50%',
    animation: `${spin} 0.8s linear infinite`,
    '@media': {
      '(prefers-reduced-motion: reduce)': {
        animation: 'none',
      },
    },
  };
}
