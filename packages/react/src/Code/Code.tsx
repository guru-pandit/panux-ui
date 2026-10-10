import { Slot } from '@panux-ui/core/slot';
import { forwardRef, type ComponentPropsWithoutRef, type ElementType } from 'react';
import { codeRecipe } from './Code.css';

export type CodeProps = ComponentPropsWithoutRef<'code'> & {
  /**
   * Visual surface. Unlike `Mark`'s `colorScheme` (semantic — a highlight
   * TYPE), `Code`'s surface is conventionally ONE correct look, so this is a
   * `variant` axis instead. `subtle` (default) is the conventional
   * inline-code look: a filled `bg.subtle` background with a transparent
   * border. `outline` is a transparent background with a visible hairline
   * border; that border is DECORATIVE — it does not itself meet WCAG 1.4.11
   * (non-text contrast) against the surrounding canvas, because `Code` is
   * identified by its monospace font and content, not by its border, the
   * same way `Mark` is identified by its background and `Em` by its
   * italics — don't rely on the border alone to convey that something is
   * code. `plain` has no visible background, no visible border, and no
   * inline padding — monospace only; a transparent-colored 1px border box
   * stays present under the hood in normal rendering (so switching between
   * variants never reflows text — see `Code.css.ts`'s zero-layout-shift
   * structure; forced-colors mode is the one documented exception, where
   * `plain` removes the border outright rather than relying on its color)
   * and `border-radius` is deliberately left at its base value rather than
   * zeroed, since it's moot with no painted surface to round. Foreground is
   * still FORCED to `fg.default` on `plain` too, same as every other
   * variant — `plain` does not inherit color from its parent (see the
   * component JSDoc below). `plain` is the composition hook for
   * `<pre><Code variant="plain">…</Code></pre>` and for `Prose`'s future
   * `pre > code` descendant styling.
   * @default 'subtle'
   */
  variant?: 'subtle' | 'outline' | 'plain';
  /** Render onto the single child instead of Code's own element. Takes priority over `as`. */
  asChild?: boolean;
  /** Element/component to render as. @default 'code' */
  as?: ElementType;
};

/**
 * Inline code (`<code>`) for a short code fragment, file name, command, or
 * literal value inside a sentence. Unlike `Em`, `Code` paints a real
 * surface — background, border, radius, inline padding — backed by a
 * `--panux-code-*` component-tier token contract (`color`, `background`,
 * `border-color`, `border-width`, `border-radius`, `padding-inline`; see
 * `Code.css.ts`).
 *
 * Font metrics INHERIT — no `size` prop, and no `fontSize`/`fontWeight`/
 * `lineHeight`/`letterSpacing` in the recipe. Only `font-family` (mono) is
 * Code's own; every other metric comes from whatever ancestor renders it
 * (`<Text size="lg"><Code>…</Code></Text>` sizes the code fragment exactly
 * like its surrounding sentence) — the same "fragment inside someone else's
 * type context" reasoning `Em`/`Mark` already establish.
 *
 * Foreground is FORCED, not inherited — deliberately the opposite choice
 * from the font-metrics one above. `Code.css.ts`'s `base` declares `color`
 * exactly once, reading `--panux-code-color`, seeded from the shared
 * `inlineCode` role object's `fg.default`; no `variant` step (including
 * `plain`) reassigns it in normal rendering — `subtle`/`outline` only
 * override `color` (to `CanvasText`) inside their own
 * `@media (forced-colors: active)` block, never unconditionally. Same
 * "forced foreground" contract `Mark` establishes for its own
 * background+foreground pairing — a code span keeps a legible, known
 * foreground regardless of an ancestor's `colorScheme`. Under forced-colors,
 * `subtle`/`outline` map to the system `Canvas`/`CanvasText` pair instead
 * (a code span, not a highlight — unlike `Mark`'s `Mark`/`MarkText`).
 * `plain` carries a narrower forced-colors override of its own
 * (`border-style: none`, not a `Canvas`/`CanvasText` surface-restoring
 * pair) — found by a live `/e2e-qa` forced-colors pass: Chromium normalizes
 * ANY `border-color` (including an explicit `transparent`) to the system
 * `CanvasText` whenever `border-style` is anything but `none`, so `plain`
 * needs to remove the border outright rather than rely on its color alone
 * (see `Code.css.ts`'s `plain` step for the full explanation).
 *
 * No `truncate`/`align`/`lineClamp` axis — truncating code destroys its
 * meaning and copyability (a clipped shell command or file path is wrong,
 * not just shorter), a stronger case than `Mark`'s. Long tokens (file
 * paths, commands) wrap onto a new line instead of overflowing or being
 * clipped (`overflow-wrap: break-word`, declared once in `Code.css.ts`'s
 * `base`). Wrap a `<Code>` in `<Text truncate>` instead when the
 * SURROUNDING sentence needs to clip.
 *
 * Inline `<code>` only — no `Pre`/`CodeBlock` compound companion. For a
 * multi-line block, compose `<pre><Code variant="plain">…</Code></pre>`
 * yourself; `variant="plain"` removes the visible padding/background/border
 * that would otherwise conflict with `<pre>`'s own block-level styling
 * (the underlying transparent border box and unchanged radius stay
 * present but invisible — see the `variant` prop's own JSDoc above).
 *
 * No `announce` prop (unlike `Mark`, a code span's meaning is carried by the
 * surrounding sentence and literal reading, not a highlight type that needs
 * calling out to assistive tech). No `radius` axis (`--panux-code-border-
 * radius` is the per-instance override path — a fourth axis on a component
 * this small is prop explosion). No `data-*` attribute of its own (no
 * boolean state to expose).
 *
 * `<code>` maps to the DOM lib's `HTMLElement` interface, not a dedicated
 * `HTMLCodeElement` (there isn't one) — hence the ref type below.
 *
 * The public `variant` union above is hand-declared, not derived via
 * `RecipeVariants<typeof codeRecipe>` (see `Code.css.ts`) — every
 * `RecipeVariants`-derived shape was verified (in `Text`'s own pipeline,
 * which this component copies) to silently break
 * `react-docgen-typescript`'s prop extraction.
 */
export const Code = forwardRef<HTMLElement, CodeProps>(function Code(
  { asChild, as: As = 'code', variant, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : As;
  const recipeClassName = codeRecipe({ variant });
  return (
    <Comp
      ref={ref}
      className={className ? `${recipeClassName} ${className}` : recipeClassName}
      {...props}
    />
  );
});
