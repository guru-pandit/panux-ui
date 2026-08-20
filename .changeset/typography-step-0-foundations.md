---
"@panux-ui/tokens": minor
"@panux-ui/react": minor
---

Phase 2 (Typography) Step 0 — shared foundations and docs-platform prerequisites, no Typography component included.

**`@panux-ui/tokens`** (additive only, no existing value changes):
- New `font.letterSpacing` scale (`tighter`/`tight`/`normal`/`wide`)
- `font.size` gains `4xl` (xs–3xl unchanged)
- `font.lineHeight` gains `snug`, inserted between `tight` and `normal`
- New top-level `measure` scale (`narrow`/`default`/`wide`, ~65ch default) — a layout width, not a font property, so it's not nested under `font`
- New top-level `focusRing` static scale (`width`/`offset`), mirroring the existing `colorVars.focusRing` key name — color is theme-mode dependent so it stays in the color contract; geometry doesn't vary by mode so it lives in the static contract

**`@panux-ui/react`**:
- New internal `src/styles/` directory (`focusRing.css.ts`, `typography.css.ts`) — shared, cross-component style-rule fragments consumed by future component recipes (Text/Heading refactor and the rest of the Typography category land in later, separate passes). Not exported from the package barrel.
- New per-component subpath exports for every component under `src/` (`@panux-ui/react/container`, `@panux-ui/react/heading`, etc.) plus `@panux-ui/react/theme-provider`, alongside the existing barrel and `./styles.css` — see `.claude/context/api-conventions.md` §Package Export Conventions.
- **Removed** the `Placeholder` export (a Phase 1 scaffold component, never a real deliverable — no recipe, no variants, no a11y test). This is technically a public API removal, but the package is unpublished at `0.0.0`, so no consumer is affected. `apps/docs` and `apps/playground` were updated to render real components instead.

Also: the `/docs/components` index (searchable card grid), a four-tab docs shell (Get Started · Components · Styling · Theming), a generated Components sidebar (`content/docs/components/meta.json`, generated from `apps/docs/lib/component-registry.json`/`.ts` and enforced against drift via `generate-docs-meta.mjs`), and a full `docs-page-pattern.md`-spec backfill of `container.mdx` as the exemplar for the remaining Layout/Typography page backfills.
