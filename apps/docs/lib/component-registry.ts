import registryData from './component-registry.json';

/**
 * The single source of truth for every documented `@panux-ui/react`
 * component — see .claude/context/architecture.md §Where New Code Goes
 * ("Docs component registry entry"). `apps/docs/scripts/generate-docs-meta.mjs`
 * reads this same data to generate both the Components sidebar
 * (`content/docs/components/meta.json`) and the `/docs/components` index
 * card grid (`ComponentsIndex.tsx`) — one generated source drives both, so a
 * component can never appear in the sidebar without a card or vice versa.
 *
 * Data lives in the sibling `component-registry.json` file (not inline TS)
 * so `generate-docs-meta.mjs` — a plain Node script with no TypeScript
 * loader available (see that script's own header comment) — can read it
 * with a bare `JSON.parse`, without importing this `.ts` module. This file
 * is the *typed* accessor the rest of the docs app (React/Next components)
 * imports; `component-registry.json` is the literal data both sides share.
 *
 * `thumbnail`: deliberately NOT a component reference here — this file must
 * stay plain-data/JSON-safe so the Node script can read it without a
 * bundler. The live miniature preview per slug is a separate lookup table in
 * `apps/docs/app/components/ComponentThumbnails.tsx`, keyed by `slug`.
 */
export interface ComponentRegistryEntry {
  /** URL slug — matches `content/docs/components/<slug>.mdx` and the kebab-case package subpath. */
  slug: string;
  /** Display name shown on the index card and in the sidebar. */
  name: string;
  /** Sidebar category — canonical order/category names from architecture.md §Component Scope. */
  category: 'Layout' | 'Typography' | 'Buttons' | 'Forms' | 'Data Display' | 'Feedback' | 'Utilities';
  /**
   * One-line description — copied verbatim from the component's MDX page
   * frontmatter `description` so there's no day-one drift; the generator
   * script fails the build if the two differ.
   */
  description: string;
}

// Authored in canonical order (architecture.md §Component Scope: Layout's
// fixed component order, then Typography's, then Buttons, then Forms, then Data Display, then Feedback, with Utilities last), grouped by category — the
// generator script derives its group headings by walking this array in
// order and starting a new group whenever `category` changes, rather than
// re-sorting, so this array's own order IS the canonical sidebar order.
export const componentRegistry: ComponentRegistryEntry[] = registryData as ComponentRegistryEntry[];
