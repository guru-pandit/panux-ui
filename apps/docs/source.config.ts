import { defineConfig, defineDocs } from 'fumadocs-mdx/config';
import { remarkNpm } from 'fumadocs-core/mdx-plugins';
import { pageSchema } from 'fumadocs-core/source/schema';
import { z } from 'zod';
import { panuxShikiDark, panuxShikiLight } from './lib/shiki-theme';

/**
 * Extends Fumadocs' default page frontmatter schema with the fields
 * apps/docs/app/components/PageHeaderControls.tsx renders — a status badge
 * and Source/Recipe/Storybook links — per
 * .claude/context/docs-page-pattern.md §3.1/§3.5. All four are optional so
 * non-component pages (get-started, styling, theming, the components index)
 * don't need to set them. `zod` is a direct dependency here even though
 * apps/docs doesn't otherwise use it at runtime — it's already resolved in
 * the workspace lockfile as fumadocs-core's own peer dependency (same
 * 4.4.3), so declaring it explicitly adds no new supply-chain surface, only
 * makes `pageSchema.extend()` importable under pnpm's strict isolation.
 */
const pageSchemaWithControls = pageSchema.extend({
  status: z.enum(['stable', 'beta', 'experimental']).optional(),
  // `z.httpUrl()` — these three are interpolated straight into an `href` in
  // PageHeaderControls.tsx with no further validation, so the schema is the
  // only gate standing between frontmatter and that `href`. Plain
  // `z.string().url()` only validates that the value parses as *some* URL —
  // it still accepts `javascript:`/`data:` URIs, which `z.httpUrl()` rejects
  // by construction (it checks the URL's protocol against zod's own
  // `/^https?$/` regex — see node_modules/zod/v4/core/regexes.ts's
  // `httpProtocol`). A malformed or non-http(s) value fails the MDX build,
  // not silently render a broken/unsafe link. This is still a build-time
  // check on repo-authored frontmatter, not a sanitizer for user input — see
  // .claude/context/security-baseline.md for the docs site's actual
  // user-input risk surface (the live playground sandbox).
  source: z.httpUrl().optional(),
  recipe: z.httpUrl().optional(),
  storybook: z.httpUrl().optional(),
  // How much of the page the search index carries (lib/search-index.ts). `full`
  // (the default when omitted) indexes every paragraph the way a prose page
  // needs. `summary` indexes the title, the description, the headings down to
  // TOC depth 2 and the intro paragraph only: it is for the reference pages that
  // render derived tables, whose body repeats text that already lives on the
  // component pages. app/docsIa.test.ts requires `summary` on every page whose
  // MDX renders a reference component.
  searchTier: z.enum(['full', 'summary']).optional(),
});

export const docs = defineDocs({
  dir: 'content/docs',
  docs: {
    schema: pageSchemaWithControls,
  },
});

/**
 * Fumadocs highlights plain markdown code fences (every ```tsx/```bash block
 * in MDX prose) through its own pipeline, separate from
 * app/components/Example.tsx's Code tab (lib/highlight.ts) — both must use
 * the same custom on-brand theme, not Fumadocs' default "github-light"/
 * "github-dark", per .claude/context/design-system.md §Originality
 * Requirement and CLAUDE.md's "no copied default highlighter theme" rule.
 * `defaultColor: false` matches lib/highlight.ts's approach: emit both
 * --shiki-light/--shiki-dark per token, apps/docs/app/shiki.css picks the
 * active one from [data-theme].
 */
export default defineConfig({
  mdxOptions: {
    // A ```npm fence renders pnpm / npm / yarn / bun tabs (`CodeBlockTabs`, in the
    // MDX components map through Fumadocs' defaults). The npm-to-yarn converter
    // is fumadocs-core's own transitive dependency; it is never imported here.
    remarkPlugins: [remarkNpm],
    rehypeCodeOptions: {
      themes: { light: panuxShikiLight, dark: panuxShikiDark },
      defaultColor: false,
    },
  },
});
