import type { AdvancedIndex } from 'fumadocs-core/search/server';
import type { StructuredData } from 'fumadocs-core/mdx-plugins';

/**
 * Pure helpers that turn a Fumadocs page into the Orama "advanced" index
 * record the docs search serves (`app/api/search/route.ts` wires them to
 * `createFromSource`). Kept free of `.source` imports so Vitest can exercise
 * them against fixture pages.
 *
 * What is indexed per page: the title (the page document), the frontmatter
 * description, every heading, every paragraph/table cell the MDX structure
 * pass extracts (Fumadocs' `structure()` skips code fences, so no code is
 * indexed), plus, for component pages only, the NAMES of the component's props
 * from `.generated/props-tables.json` appended under the page's `props`
 * heading. The `<PropsTable>` element is a JSX flow element with no text of
 * its own, so without this step a search for `lineClamp` finds nothing.
 */

/** Shape of `.generated/props-tables.json` that this module reads: component name to its props. */
export type PropsTablesJson = Record<string, { props: Record<string, unknown> }>;

/** The slice of a Fumadocs page `buildIndex` reads. */
export interface IndexablePage {
  url: string;
  data: {
    title?: string;
    description?: string;
    structuredData?: StructuredData | (() => StructuredData | Promise<StructuredData>);
  };
}

/** The heading id every component page's `## Props` section slugs to. */
export const PROPS_HEADING_ID = 'props';

const COMPONENT_URL = /^\/docs\/components\/([a-z0-9-]+)$/;

/** `aspect-ratio` to `AspectRatio`, the key style `props-tables.json` uses. */
export function slugToComponentName(slug: string): string {
  return slug
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

/** `/docs/components/aspect-ratio` to `AspectRatio`; null for the index page and non-component pages. */
function componentNameForUrl(url: string): string | null {
  const slug = COMPONENT_URL.exec(url)?.[1];
  return slug && slug !== 'index' ? slugToComponentName(slug) : null;
}

/** Whether `key` is `name` itself or extends it at an uppercase boundary (`IconButton` extends `Icon`). */
function extendsName(key: string, name: string): boolean {
  return key === name || (key.startsWith(name) && /^[A-Z]/.test(key.slice(name.length)));
}

/**
 * Which `props-tables.json` keys belong to a component page: the key equal to
 * the page's PascalCase slug, plus keys that extend it with an uppercase letter
 * (Blockquote owns `BlockquoteRoot`, `BlockquoteContent` and `BlockquoteCaption`).
 * A key belongs to the page with the LONGEST matching name among `allPageUrls`,
 * so an `Icon` page does not claim `IconButton` or `IconButtonGroup` when an
 * `IconButton` page exists. `allPageUrls` defaults to this page alone, which
 * is only right when no sibling page's name extends this one. The components
 * index page and every non-component page own nothing.
 */
export function propsKeysForPage(
  url: string,
  propsJson: PropsTablesJson,
  allPageUrls: readonly string[] = [url],
): string[] {
  const mine = componentNameForUrl(url);
  if (!mine) return [];
  const names = allPageUrls.map(componentNameForUrl).filter((name): name is string => name !== null);
  return Object.keys(propsJson).filter((key) => {
    const owner = names
      .filter((name) => extendsName(key, name))
      .reduce<string | null>((best, name) => (best === null || name.length > best.length ? name : best), null);
    return owner === mine;
  });
}

/** Prop names for a page, deduplicated and in first-seen order. */
export function propNamesForPage(
  url: string,
  propsJson: PropsTablesJson,
  allPageUrls?: readonly string[],
): string[] {
  const names: string[] = [];
  for (const key of propsKeysForPage(url, propsJson, allPageUrls)) {
    for (const prop of Object.keys(propsJson[key]?.props ?? {})) {
      if (!names.includes(prop)) names.push(prop);
    }
  }
  return names;
}

export async function buildIndex(
  page: IndexablePage,
  propsJson: PropsTablesJson,
  allPageUrls?: readonly string[],
): Promise<AdvancedIndex> {
  const raw = page.data.structuredData;
  const structured = typeof raw === 'function' ? await raw() : raw;
  if (!structured) {
    throw new Error(`search index: page ${page.url} has no structuredData`);
  }
  const names = propNamesForPage(page.url, propsJson, allPageUrls);
  const contents = [...structured.contents];
  if (names.length > 0) {
    contents.push({ heading: PROPS_HEADING_ID, content: names.join(' ') });
  }
  return {
    id: page.url,
    title: page.data.title ?? page.url,
    description: page.data.description,
    url: page.url,
    structuredData: { headings: structured.headings, contents },
  };
}
