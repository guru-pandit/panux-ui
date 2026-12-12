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
 * and of its parts (`SelectTrigger`) from `.generated/props-tables.json` appended
 * under the page's `props` heading. The `<PropsTable>` element is a JSX flow element with no text of
 * its own, so without this step a search for `lineClamp` finds nothing.
 *
 * The text is then slimmed (`slimContents`: capped, de-duplicated and merged
 * chunks, table sections reduced to their code names and values) and the export
 * is pruned of index data nothing queries (`slimExport`), which together keep
 * the gzipped export well under its budget (the measured sizes are recorded in
 * `.claude/PROGRESS.md`, not repeated here).
 *
 * A page whose frontmatter sets `searchTier: summary` (the derived reference
 * pages, whose body is generated tables that repeat what the component pages
 * already say) is indexed as a summary instead: its title and description (the
 * page record itself), its headings at TOC depth 2 or less, and its intro
 * paragraph capped at `SUMMARY_INTRO_MAX_CHARS` characters. Nothing else from
 * its body and no props names are indexed.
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
    /** The page's table of contents (Fumadocs' `toc`); a summary page needs it to know each heading's depth. */
    toc?: ReadonlyArray<{ url: string; depth: number }>;
    /** Frontmatter `searchTier`; absent means `full`. */
    searchTier?: 'full' | 'summary';
  };
}

/** Longest intro paragraph a summary page indexes (the same cap as a full page's longest chunk). */
export const SUMMARY_INTRO_MAX_CHARS = 320;
/** Deepest TOC depth a summary page indexes a heading at (`##` is depth 2). */
export const SUMMARY_MAX_HEADING_DEPTH = 2;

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

/** Tunables for {@link slimContents}; exported so tests and the size notes can name them. */
export interface SlimOptions {
  /** A chunk this short or shorter in a table section is a table cell: only its inline-code names and values are kept. */
  cellMaxChars: number;
  /** Consecutive pieces under one heading are merged into one record until it would pass this many characters. */
  mergeMaxChars: number;
  /** Longest single indexed chunk; longer text is cut at a word boundary. */
  chunkMaxChars: number;
  /** Total indexed characters kept per heading section (the first chunks win). */
  sectionMaxChars: number;
  /** Heading ids of the boilerplate reference sections every component page repeats; they get the tighter limits below. */
  referenceSections: readonly string[];
  /** `chunkMaxChars` for a reference section. */
  referenceChunkMaxChars: number;
  /** `sectionMaxChars` for a reference section. */
  referenceSectionMaxChars: number;
  /** Heading ids whose sections are reference tables: only their inline-code names and values are indexed. */
  tableSections: readonly string[];
}

/** The least section budget worth spending on one more piece. */
const MIN_SLIVER_CHARS = 40;

/** The limits `buildIndex` applies. See `.claude/PROGRESS.md`, "Docs search index slimming". */
export const SLIM_DEFAULTS: SlimOptions = {
  cellMaxChars: 100,
  mergeMaxChars: 400,
  chunkMaxChars: 320,
  sectionMaxChars: 900,
  referenceSections: [
    'customization',
    'adding-a-new-variant',
    'adding-a-new-size',
    'changing-the-default-size',
    'changing-the-default-variant',
    'props',
    'data-attributes',
    'css-variables',
    'keyboard-interactions',
    'accessibility',
    'composition',
    'styling',
    'ref',
  ],
  referenceChunkMaxChars: 110,
  referenceSectionMaxChars: 800,
  tableSections: ['css-variables', 'data-attributes', 'keyboard-interactions'],
};

type Contents = StructuredData['contents'];

/**
 * Cuts `text` to at most `max` characters, ending at a sentence end when one
 * falls in the last 40% of the allowance and at a word boundary otherwise, never
 * leaving an unclosed inline-code span. A cut ends in "..." (inside the `max`)
 * so a snippet does not read as a finished sentence.
 */
function cutAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const room = Math.max(max - 3, 1);
  const head = text.slice(0, room + 1);
  const stop = Math.max(head.lastIndexOf('. '), head.lastIndexOf('? '), head.lastIndexOf('! '));
  if (stop >= room * 0.6 && (head.slice(0, stop + 1).match(/`/g)?.length ?? 0) % 2 === 0) return head.slice(0, stop + 1);
  let cut = head.slice(0, Math.max(head.lastIndexOf(' '), 0)) || text.slice(0, room);
  if ((cut.match(/`/g)?.length ?? 0) % 2 === 1) cut = cut.slice(0, cut.lastIndexOf('`'));
  return `${cut.replace(/[\s,;:(-]+$/, '')}...`;
}

/**
 * Shrinks the text chunks Fumadocs extracts from a page so the exported Orama
 * index stays small, without dropping anything people search for: it collapses
 * whitespace and the `**` emphasis markers, drops empty and repeated chunks
 * (the same text under the same heading), merges consecutive short chunks under
 * one heading (table cells arrive one per chunk, and each chunk costs a whole
 * document record) into one, cuts a long chunk at a word boundary and keeps only
 * the first {@link SlimOptions.sectionMaxChars} characters of a section. Headings
 * are not touched here. The input array is not mutated.
 */
export function slimContents(contents: Contents, options: SlimOptions = SLIM_DEFAULTS): Contents {
  const seen = new Set<string>();
  const used = new Map<string | undefined, number>();
  const pieces: Contents = [];
  for (const chunk of contents) {
    let text = chunk.content
      .replace(/\*\*/g, '')
      .replace(/^>\s?/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (text === '') continue;
    const key = `${chunk.heading ?? ''}|${text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const heading = chunk.heading;
    if (heading !== undefined && options.tableSections.includes(heading) && text.length <= options.cellMaxChars) {
      // A table cell: keep only its inline-code names and values; plain labels and descriptions are dropped.
      const codes = text.match(/`[^`]+`/g);
      if (!codes) continue;
      text = codes.join(' ');
    }
    const reference = heading !== undefined && options.referenceSections.includes(heading);
    const spent = used.get(heading) ?? 0;
    const room = (reference ? options.referenceSectionMaxChars : options.sectionMaxChars) - spent;
    // A sliver of budget would only index a meaningless stub ("R..."), so the piece is dropped instead.
    if (room < Math.min(MIN_SLIVER_CHARS, text.length)) continue;
    const content = cutAtWord(text, Math.min(reference ? options.referenceChunkMaxChars : options.chunkMaxChars, room));
    if (content === '') continue;
    used.set(heading, spent + content.length + 1);
    pieces.push({ heading, content });
  }
  // One document record costs far more than its text, so consecutive pieces under one heading share a record.
  const out: Contents = [];
  let run: { heading: string | undefined; content: string } | null = null;
  for (const piece of pieces) {
    if (run && run.heading === piece.heading && run.content.length + 1 + piece.content.length <= options.mergeMaxChars) {
      run.content += ` ${piece.content}`;
    } else {
      run = { heading: piece.heading, content: piece.content };
      out.push(run);
    }
  }
  return out;
}

/** The Orama index sections `slimExport` prunes, keyed by property name. */
interface OramaIndexExport {
  indexes: Record<string, unknown>;
  vectorIndexes: Record<string, unknown>;
  searchableProperties: string[];
  searchablePropertiesWithTypes: Record<string, string>;
  frequencies: Record<string, unknown>;
  tokenOccurrences: Record<string, unknown>;
  avgFieldLength: Record<string, unknown>;
  fieldLengths: Record<string, unknown>;
}

/** The only property the search dialog queries (Fumadocs' `searchAdvanced` passes `properties: ['content']`). */
export const SEARCHED_PROPERTY = 'content';
/** The property results are grouped by; Orama only needs its declared type, not an index, to group. */
export const GROUPED_PROPERTY = 'page_id';

/**
 * Drops the Orama index data nothing queries from an "advanced" export. Fumadocs
 * indexes `page_id`, `url`, `type`, `breadcrumbs`, `tags` and `embeddings` too,
 * but its client searches `content` only and reads every other field from the
 * stored documents, so those per-property radix trees, term frequencies and
 * field lengths were about 20% of the exported bytes for nothing. `page_id`
 * keeps its declared type because `groupBy` validates it against the schema
 * (the data is not read). Anything that is not an advanced export is returned
 * unchanged.
 */
export function slimExport<T>(exported: T): T {
  if (typeof exported !== 'object' || exported === null) return exported;
  const candidate = exported as { type?: unknown; index?: Partial<OramaIndexExport> };
  const index = candidate.index;
  if (candidate.type !== 'advanced' || !index) return exported;
  const onlySearched = (section: Record<string, unknown> | undefined) =>
    section && SEARCHED_PROPERTY in section ? { [SEARCHED_PROPERTY]: section[SEARCHED_PROPERTY] } : {};
  const types = index.searchablePropertiesWithTypes ?? {};
  const slim: Partial<OramaIndexExport> = {
    ...index,
    indexes: onlySearched(index.indexes),
    vectorIndexes: {},
    frequencies: onlySearched(index.frequencies),
    tokenOccurrences: onlySearched(index.tokenOccurrences),
    avgFieldLength: onlySearched(index.avgFieldLength),
    fieldLengths: onlySearched(index.fieldLengths),
    searchableProperties: [SEARCHED_PROPERTY],
    searchablePropertiesWithTypes: Object.fromEntries(
      Object.entries(types).filter(([name]) => name === SEARCHED_PROPERTY || name === GROUPED_PROPERTY),
    ),
  };
  return { ...exported, index: slim };
}

/**
 * The summary form of a page's structured data: the headings whose TOC depth is
 * at most `SUMMARY_MAX_HEADING_DEPTH` and the intro paragraph (the first text
 * chunk that sits before any heading, or failing that the first chunk of the
 * page), cut at a word boundary to `SUMMARY_INTRO_MAX_CHARS`. A heading with no
 * TOC entry is dropped rather than guessed at.
 */
export function summarizeStructure(
  structured: StructuredData,
  toc: NonNullable<IndexablePage['data']['toc']>,
): StructuredData {
  const depthById = new Map<string, number>();
  for (const entry of toc) depthById.set(entry.url.replace(/^#/, ''), entry.depth);
  const headings = structured.headings.filter((heading) => {
    const depth = depthById.get(heading.id);
    return depth !== undefined && depth <= SUMMARY_MAX_HEADING_DEPTH;
  });
  const clean = (text: string) => text.replace(/\*\*/g, '').replace(/^>\s?/, '').replace(/\s+/g, ' ').trim();
  const intro =
    structured.contents.find((chunk) => chunk.heading === undefined && clean(chunk.content) !== '') ??
    structured.contents.find((chunk) => clean(chunk.content) !== '');
  const contents: Contents = intro
    ? [{ heading: intro.heading, content: cutAtWord(clean(intro.content), SUMMARY_INTRO_MAX_CHARS) }]
    : [];
  return { headings, contents };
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
  if (page.data.searchTier === 'summary') {
    if (!page.data.toc) {
      throw new Error(`search index: summary page ${page.url} has no toc`);
    }
    return {
      id: page.url,
      title: page.data.title ?? page.url,
      description: page.data.description,
      url: page.url,
      structuredData: summarizeStructure(structured, page.data.toc),
    };
  }
  const names = propNamesForPage(page.url, propsJson, allPageUrls);
  // The part names (`SelectTrigger`, written without the dot) go in front of the prop names: the
  // tokenizer splits `Select.Trigger` into two words, so the one-word spelling of an export only
  // matches when it is itself indexed (ISSUE-F4-5).
  const parts = propsKeysForPage(page.url, propsJson, allPageUrls);
  const contents = slimContents(structured.contents);
  if (names.length > 0 || parts.length > 0) {
    contents.push({ heading: PROPS_HEADING_ID, content: [...parts, ...names].join(' ') });
  }
  return {
    id: page.url,
    title: page.data.title ?? page.url,
    description: page.data.description,
    url: page.url,
    structuredData: { headings: structured.headings, contents },
  };
}
