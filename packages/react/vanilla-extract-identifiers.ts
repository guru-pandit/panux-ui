/**
 * Forces every vanilla-extract generated CSS variable/class name to carry the
 * `panux-` prefix required by CLAUDE.md — vanilla-extract does not prefix
 * identifiers by default (unconfigured, it produces names like
 * `--bg-canvas__sij84e0`). `debugId` reflects the token/recipe's key path;
 * `hash` is the fallback when no debugId is available (e.g. anonymous
 * `style()` calls).
 *
 * This package's copy is NOT identical to packages/tokens's copy (it used to
 * be, verbatim — see docs/adr/0001-styling-engine-and-rsc-strategy.md) — see
 * the comment on packages/tokens's copy for the full writeup of why the two
 * diverged in the Phase 2 (Typography) Step 0 review fix pass: this package's `identifiers`
 * option only ever runs over `recipe()`/`style()` calls, where the same
 * variant key path (e.g. `size-md`) is reused across many different
 * components' recipes, so `debugId` alone is not enough to avoid a collision.
 */
export function panuxUiIdentifiers({ hash, debugId }: { hash: string; debugId?: string }): string {
  const readable = (debugId ?? hash).replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase();
  // Always append `hash` even when `debugId` is present: `debugId` reflects a
  // key path (e.g. `size-md`) that is NOT unique across recipes/components —
  // two different recipes can both have a `size-md` variant. Dropping `hash`
  // here collapses those into the same literal class name and the cascade
  // resolves to whichever stylesheet loads last (see the CSS-scoping guard
  // test in packages/react/scripts/verify-css-scoping.test.ts).
  return `panux-${readable}-${hash}`;
}
