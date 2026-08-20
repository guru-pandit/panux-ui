/**
 * Forces every vanilla-extract generated CSS variable/class name to carry the
 * `panux-` prefix required by CLAUDE.md — vanilla-extract does not prefix
 * identifiers by default (unconfigured, it produces names like
 * `--bg-canvas__sij84e0`). `debugId` reflects the token's key path (e.g.
 * `bg-canvas`); `hash` is the fallback when no debugId is available (e.g.
 * anonymous `style()` calls).
 *
 * NOT identical to packages/react's copy of this function — deliberately, as
 * of the Phase 2 (Typography) Step 0 review fix pass (see the code-review
 * finding this comment closes). The two packages exercise vanilla-extract's
 * `identifiers` option
 * on structurally different things:
 *
 * - packages/react's copy runs over `recipe()`/`style()` calls, where the
 *   same variant key path (e.g. `size-md`) is reused across many different
 *   components' recipes — `debugId` alone collides there, so that copy always
 *   appends `hash` to guarantee uniqueness (see its own file for the full
 *   writeup and the CSS-scoping guard test in
 *   packages/react/scripts/verify-css-scoping.test.ts).
 * - This copy runs ONLY over this package's `createGlobalTheme` calls
 *   (colorVars.css.ts, staticVars.css.ts) — there is exactly one theme
 *   contract, so every token's key path is already globally unique and
 *   collision-free. Forcing `hash` in here would put a non-deterministic
 *   suffix on every published `--panux-*` custom property (e.g.
 *   `--panux-bg-canvas` -> `--panux-bg-canvas-hbtw0w0`), which breaks
 *   CLAUDE.md's Naming Conventions contract (`--panux-color-bg-canvas`,
 *   `--panux-space-4` — stable, hash-free) and is a breaking change to the
 *   published token contract that CLAUDE.md's Hard Rules require an approved
 *   plan for. Keep this copy hash-free-when-debugId-present; only add
 *   forced hashing here if this package ever grows a second construct whose
 *   key paths can genuinely collide (not the case today).
 */
export function panuxUiIdentifiers({ hash, debugId }: { hash: string; debugId?: string }): string {
  const readable = (debugId ?? hash).replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase();
  return `panux-${readable}`;
}
