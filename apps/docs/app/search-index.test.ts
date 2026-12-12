// @vitest-environment node
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { structure } from 'fumadocs-core/mdx-plugins';
import { initAdvancedSearch, type AdvancedIndex } from 'fumadocs-core/search/server';
import { describe, expect, it } from 'vitest';
import { gzipSync } from 'node:zlib';
import {
  buildIndex,
  propNamesForPage,
  propsKeysForPage,
  slimContents,
  slimExport,
  slugToComponentName,
  summarizeStructure,
  SLIM_DEFAULTS,
  SUMMARY_INTRO_MAX_CHARS,
  type IndexablePage,
  type PropsTablesJson,
} from '../lib/search-index';
import { tocFromMarkdown } from '../lib/docsContent';
import { CANDIDATE_LIMIT, RESULT_LIMIT, rankSearchResults } from '../lib/search-boost';
import relevanceQueries from '../lib/search-relevance-queries.json';
import searchAliases from '../.generated/search-aliases.json';

/**
 * Unit tests for the docs search index (`lib/search-index.ts`) and the route
 * module that wires it (`app/api/search/route.ts`). Relevance is pinned with
 * `initAdvancedSearch` over fixture indexes, the same Orama pipeline the route
 * exports, using the same English tokenizer settings as the route.
 *
 * `route.ts` imports `lib/source.ts`, which imports the compiled `.source`
 * (loaded through fumadocs-mdx's `?collection=docs` import attributes, which
 * Vitest does not resolve), so the route is checked by reading its source text.
 */

const propsJson: PropsTablesJson = {
  Text: { props: { size: {}, lineClamp: {}, colorScheme: {}, asChild: {} } },
  Heading: { props: { level: {}, size: {}, truncate: {} } },
  BlockquoteRoot: { props: { cite: {}, variant: {} } },
  BlockquoteContent: { props: { cite: {}, asChild: {} } },
  AspectRatio: { props: { ratio: {} } },
};

const textMdx = `## Usage

Text is an inline element.

\`\`\`tsx
import { Text } from '@panux-ui/react';
\`\`\`

## Sizes

Use the size prop.

## Props

<PropsTable component="Text" />

## Data Attributes

| Attribute | Value | When |
| --- | --- | --- |
| \`data-state\` | \`"open"\` | The surface is open |
`;

function page(url: string, title: string, structuredData: AdvancedIndex['structuredData']): IndexablePage {
  return { url, data: { title, description: `${title} page`, structuredData } };
}

async function textPage(): Promise<IndexablePage> {
  return page('/docs/components/text', 'Text', await structure(textMdx));
}

describe('search index', () => {
  it('maps a page to an advanced index record with the page url as its id', async () => {
    const index = await buildIndex(await textPage(), propsJson);
    expect(index.id).toBe('/docs/components/text');
    expect(index.url).toBe('/docs/components/text');
    expect(index.title).toBe('Text');
    expect(index.description).toBe('Text page');
    expect(index.structuredData.headings.map((h) => h.id)).toEqual([
      'usage',
      'sizes',
      'props',
      'data-attributes',
    ]);
  });

  it('accepts structuredData given as a function', async () => {
    const structured = await structure(textMdx);
    const index = await buildIndex(
      { url: '/docs/styling', data: { title: 'Styling', structuredData: async () => structured } },
      propsJson,
    );
    expect(index.structuredData.headings).toHaveLength(structured.headings.length);
  });

  it('throws a named error for a page with no structuredData', async () => {
    await expect(
      buildIndex({ url: '/docs/x', data: { title: 'X' } }, propsJson),
    ).rejects.toThrow('/docs/x has no structuredData');
  });

  it('appends part names, then prop names, under the props heading for a component page', async () => {
    const index = await buildIndex(await textPage(), propsJson);
    const added = index.structuredData.contents.filter((c) => c.heading === 'props');
    expect(added.map((c) => c.content)).toContain('Text size lineClamp colorScheme asChild');
  });

  it('indexes every part name as one word, so SelectTrigger (no dot) is found (ISSUE-F4-5)', async () => {
    const json: PropsTablesJson = {
      Select: { props: { name: {} } },
      SelectRoot: { props: { value: {} } },
      SelectTrigger: { props: { variant: {} } },
    };
    const index = await buildIndex(page('/docs/components/select', 'Select', { headings: [], contents: [] }), json);
    const entry = index.structuredData.contents.find((c) => c.heading === 'props')!;
    expect(entry.content.split(' ').slice(0, 3)).toEqual(['Select', 'SelectRoot', 'SelectTrigger']);
    const server = initAdvancedSearch({ indexes: [index], language: 'english', sort: { enabled: false } });
    const results = await server.search('SelectTrigger');
    expect(results.some((r) => r.url === '/docs/components/select#props')).toBe(true);
  });

  it('adds prop names only for component pages present in props-tables.json', async () => {
    const structured = await structure(textMdx);
    const unknownComponent = await buildIndex(
      page('/docs/components/not-generated', 'X', structured),
      propsJson,
    );
    const guide = await buildIndex(page('/docs/get-started', 'Get started', structured), propsJson);
    const componentsIndex = await buildIndex(page('/docs/components', 'Components', structured), propsJson);
    for (const index of [unknownComponent, guide, componentsIndex]) {
      expect(index.structuredData.contents).toEqual(slimContents(structured.contents));
    }
    expect(propsKeysForPage('/docs/components/index', propsJson)).toEqual([]);
  });

  it('maps a kebab-case slug to its PascalCase component and owns its extended part keys', () => {
    expect(slugToComponentName('aspect-ratio')).toBe('AspectRatio');
    expect(propsKeysForPage('/docs/components/aspect-ratio', propsJson)).toEqual(['AspectRatio']);
    expect(propsKeysForPage('/docs/components/blockquote', propsJson)).toEqual([
      'BlockquoteRoot',
      'BlockquoteContent',
    ]);
    expect(propNamesForPage('/docs/components/blockquote', propsJson)).toEqual([
      'cite',
      'variant',
      'asChild',
    ]);
  });

  it('does not index code-fence text (structure() output on a fixture MDX string)', async () => {
    const structured = await structure(textMdx);
    const everything = [
      ...structured.headings.map((h) => h.content),
      ...structured.contents.map((c) => c.content),
    ].join('\n');
    expect(everything).not.toContain("import { Text } from '@panux-ui/react'");
    expect(everything).not.toContain('@panux-ui/react');
    // ...while prose and table cells are indexed.
    expect(everything).toContain('Text is an inline element.');
    expect(everything).toContain('data-state');
  });
});

describe('summary search tier', () => {
  const longIntro = Array.from({ length: 90 }, (_, i) => `word${i}`).join(' ');
  const summaryMdx = `${longIntro}

## Button

### Variants

Variant text that a summary page must not index.

\`\`\`tsx
# not a heading
\`\`\`

## Forms

Paragraph under forms that a summary page must not index.

#### Deep

Deep text.
`;

  async function summaryPage(over: Partial<IndexablePage['data']> = {}): Promise<IndexablePage> {
    const structured = await structure(summaryMdx);
    return {
      url: '/docs/styling/css-variables',
      data: {
        title: 'CSS variables',
        description: 'Every variable.',
        structuredData: structured,
        toc: tocFromMarkdown(summaryMdx, structured.headings),
        searchTier: 'summary',
        ...over,
      },
    };
  }

  it('tocFromMarkdown skips code fences and pairs depths with the extracted ids in order', async () => {
    const structured = await structure(summaryMdx);
    expect(tocFromMarkdown(summaryMdx, structured.headings)).toEqual([
      { url: '#button', depth: 2 },
      { url: '#variants', depth: 3 },
      { url: '#forms', depth: 2 },
      { url: '#deep', depth: 4 },
    ]);
    expect(() => tocFromMarkdown('## One\n\n## Two', structured.headings)).toThrow('toc:');
  });

  it('keeps the title, the description, the headings at depth 2 and the capped intro, and nothing else', async () => {
    const index = await buildIndex(await summaryPage(), { Button: { props: { variant: {} } } }, ['/docs/styling/css-variables']);
    expect(index.title).toBe('CSS variables');
    expect(index.description).toBe('Every variable.');
    expect(index.structuredData.headings.map((h) => h.id)).toEqual(['button', 'forms']);
    expect(index.structuredData.contents).toHaveLength(1);
    const intro = index.structuredData.contents[0]!;
    expect(intro.heading).toBeUndefined();
    expect(intro.content.length).toBeLessThanOrEqual(SUMMARY_INTRO_MAX_CHARS);
    expect(intro.content.startsWith('word0 word1')).toBe(true);
    expect(intro.content.endsWith('...')).toBe(true);
    const everything = JSON.stringify(index.structuredData);
    for (const dropped of ['must not index', 'Variants', 'Deep', 'not a heading']) expect(everything).not.toContain(dropped);
  });

  it('indexes no props names even on a component URL', async () => {
    const index = await buildIndex(await summaryPage({}), { CssVariables: { props: { colorScheme: {} } } }, ['/docs/components/css-variables']);
    expect(JSON.stringify(index)).not.toContain('colorScheme');
    const onComponentUrl = await buildIndex({ ...(await summaryPage()), url: '/docs/components/text' }, propsJson);
    expect(onComponentUrl.structuredData.contents.some((c) => c.heading === 'props')).toBe(false);
  });

  it('falls back to the first chunk when the page has no text before its first heading', () => {
    const structured = { headings: [{ id: 'a', content: 'A' }], contents: [{ heading: 'a', content: '**First** chunk.' }, { heading: 'a', content: 'Second.' }] };
    expect(summarizeStructure(structured, [{ url: '#a', depth: 2 }]).contents).toEqual([{ heading: 'a', content: 'First chunk.' }]);
    expect(summarizeStructure({ headings: [], contents: [] }, []).contents).toEqual([]);
  });

  it('drops a heading that has no toc entry instead of guessing a depth', () => {
    const structured = { headings: [{ id: 'a', content: 'A' }, { id: 'b', content: 'B' }], contents: [] };
    expect(summarizeStructure(structured, [{ url: '#a', depth: 2 }]).headings.map((h) => h.id)).toEqual(['a']);
  });

  it('throws a named error when a summary page has no toc', async () => {
    await expect(buildIndex(await summaryPage({ toc: undefined }), propsJson)).rejects.toThrow('summary page /docs/styling/css-variables has no toc');
  });

  it('a page with searchTier full, or none, is indexed in full exactly as before', async () => {
    const structured = await structure(textMdx);
    const base = page('/docs/components/text', 'Text', structured);
    const none = await buildIndex(base, propsJson);
    const full = await buildIndex({ ...base, data: { ...base.data, searchTier: 'full', toc: [] } }, propsJson);
    expect(full).toEqual(none);
    expect(none.structuredData.contents.length).toBeGreaterThan(1);
  });

  it('is smaller than the full index of the same page', async () => {
    const summary = await buildIndex(await summaryPage(), propsJson);
    const full = await buildIndex(await summaryPage({ searchTier: 'full' }), propsJson);
    expect(JSON.stringify(summary).length).toBeLessThan(JSON.stringify(full).length);
  });
});

describe('search index edge cases', () => {
  const empty: AdvancedIndex['structuredData'] = { headings: [], contents: [] };

  it('an empty props JSON, or a key with no props object, adds nothing and does not throw', async () => {
    const structured = await structure(textMdx);
    const slimmed = slimContents(structured.contents);
    const none = await buildIndex(page('/docs/components/text', 'Text', structured), {});
    expect(none.structuredData.contents).toEqual(slimmed);
    const bad = await buildIndex(
      page('/docs/components/text', 'Text', structured),
      { Text: {} as unknown as PropsTablesJson[string] },
    );
    // A key with no props object still names a part, so the page indexes that name and nothing else.
    expect(bad.structuredData.contents).toEqual([...slimmed, { heading: 'props', content: 'Text' }]);
    const emptyProps = await buildIndex(page('/docs/components/text', 'Text', structured), {
      Text: { props: {} },
    });
    expect(emptyProps.structuredData.contents).toEqual([...slimmed, { heading: 'props', content: 'Text' }]);
  });

  it('a page with empty structured data still gets its props entry, and the input is not mutated', async () => {
    const input = { headings: [], contents: [] as AdvancedIndex['structuredData']['contents'] };
    const index = await buildIndex(page('/docs/components/text', 'Text', input), propsJson);
    expect(index.structuredData.contents).toEqual([
      { heading: 'props', content: 'Text size lineClamp colorScheme asChild' },
    ]);
    expect(input.contents).toEqual([]);
  });

  it('keeps very long prop lists whole (one entry, every name, first-seen order, no duplicates)', async () => {
    const many = Object.fromEntries(Array.from({ length: 600 }, (_, i) => [`prop${i}`, {}]));
    const json: PropsTablesJson = { Text: { props: { ...many, prop0: {} } } };
    const index = await buildIndex(page('/docs/components/text', 'Text', empty), json);
    const entry = index.structuredData.contents.find((c) => c.heading === 'props');
    const names = entry!.content.split(' ');
    expect(names).toHaveLength(601);
    expect(names[0]).toBe('Text');
    expect(names[1]).toBe('prop0');
    expect(names[600]).toBe('prop599');
  });

  it('a page whose own text contains a heading-less paragraph keeps it as page-level content', async () => {
    const index = await buildIndex(
      page('/docs/get-started', 'Get started', {
        headings: [],
        contents: [{ heading: undefined, content: 'Install the package.' }],
      }),
      propsJson,
    );
    expect(index.structuredData.contents).toEqual([{ heading: undefined, content: 'Install the package.' }]);
  });

  it('falls back to the url for a page with no title, and leaves the description undefined', async () => {
    const index = await buildIndex({ url: '/docs/x', data: { structuredData: empty } }, propsJson);
    expect(index.title).toBe('/docs/x');
    expect(index.description).toBeUndefined();
  });

  it('search result anchors: a heading result links to url#id, a props hit links to url#props, a page hit has no hash', async () => {
    const indexes = [
      await buildIndex(await textPage(), propsJson),
      await buildIndex(
        page('/docs/styling', 'Styling', await structure('## Sizes\n\nUse the size prop.\n')),
        propsJson,
      ),
    ];
    const server = initAdvancedSearch({ indexes, language: 'english', sort: { enabled: false } });
    const sizes = await server.search('sizes');
    const urls = sizes.map((r) => r.url);
    // Same heading slug on two pages: each result keeps its own page's url.
    expect(urls).toContain('/docs/components/text#sizes');
    expect(urls).toContain('/docs/styling#sizes');
    expect(new Set(sizes.map((r) => r.id)).size).toBe(sizes.length);
    const page_ = (await server.search('Styling')).find((r) => r.type === 'page');
    expect(page_?.url).toBe('/docs/styling');
  });
});

describe('search index against the real content', () => {
  const contentDir = resolve(process.cwd(), 'content/docs/components');
  const generated = JSON.parse(
    readFileSync(resolve(process.cwd(), '.generated/props-tables.json'), 'utf8'),
  ) as PropsTablesJson;
  const slugs = readdirSync(contentDir)
    .filter((file) => file.endsWith('.mdx') && file !== 'index.mdx')
    .map((file) => file.replace(/\.mdx$/, ''));

  it('every <PropsTable component="X"> on a component page is owned by that page, so its prop names are indexed', () => {
    const unowned: string[] = [];
    for (const slug of slugs) {
      const mdx = readFileSync(resolve(contentDir, `${slug}.mdx`), 'utf8');
      const owned = propsKeysForPage(`/docs/components/${slug}`, generated);
      for (const match of mdx.matchAll(/<PropsTable component="([A-Za-z0-9]+)"/g)) {
        if (!owned.includes(match[1]!)) unowned.push(`${slug}: ${match[1]}`);
      }
    }
    expect(unowned).toEqual([]);
  });

  it('every component page that owns props has a "## Props" heading, so the appended names anchor to #props', () => {
    const missing = slugs.filter((slug) => {
      const owns = propsKeysForPage(`/docs/components/${slug}`, generated).length > 0;
      const mdx = readFileSync(resolve(contentDir, `${slug}.mdx`), 'utf8');
      return owns && !/^## Props\s*$/m.test(mdx);
    });
    expect(missing).toEqual([]);
  });

  it('no prop name contains whitespace (the names are joined with single spaces)', () => {
    for (const slug of slugs) {
      const names = propNamesForPage(`/docs/components/${slug}`, generated);
      for (const name of names) expect(name).not.toMatch(/\s/);
    }
  });
});

describe('search relevance', () => {
  async function server() {
    const indexes = await Promise.all([
      buildIndex(page('/docs/components/heading', 'Heading', { headings: [{ id: 'sizes', content: 'Sizes' }], contents: [{ heading: 'sizes', content: 'Pick a level.' }] }), propsJson),
      buildIndex(await textPage(), propsJson),
      buildIndex(
        page('/docs/components/box', 'Box', {
          headings: [],
          contents: [{ heading: undefined, content: 'A heading-free box primitive.' }],
        }),
        propsJson,
      ),
    ]);
    return initAdvancedSearch({ indexes, language: 'english', sort: { enabled: false } });
  }

  it('ranks the Heading page ahead of a page that only mentions the word in passing (query "heading")', async () => {
    // Relative order, not an exact slot: the Box page's body text also contains "heading".
    const results = await (await server()).search('heading');
    const headingAt = results.findIndex((r) => r.type === 'page' && r.url === '/docs/components/heading');
    const boxAt = results.findIndex((r) => r.url.startsWith('/docs/components/box'));
    expect(headingAt).toBeGreaterThanOrEqual(0);
    expect(headingAt).toBeLessThan(3);
    if (boxAt >= 0) expect(headingAt).toBeLessThan(boxAt);
  });

  it('matches a prefix of a prop name ("colorSch")', async () => {
    const results = await (await server()).search('colorSch');
    expect(results.some((r) => r.url === '/docs/components/text#props')).toBe(true);
  });

  it('matches a prop name regardless of case ("lineclamp")', async () => {
    const results = await (await server()).search('lineclamp');
    expect(results.some((r) => r.url === '/docs/components/text#props')).toBe(true);
  });

  it('matches a data-attributes table cell ("data-state")', async () => {
    const results = await (await server()).search('data-state');
    expect(results.some((r) => r.url === '/docs/components/text#data-attributes')).toBe(true);
  });

  it('returns nothing for a nonsense query', async () => {
    expect(await (await server()).search('zzzqqqxxx')).toEqual([]);
  });
});

describe('hyphenated and camelCase queries', () => {
  // Diagnosis (live e2e, D3): `data-state` returned nothing because no page under
  // content/docs contains that token. Orama's English tokenizer keeps a hyphen inside
  // a token (`data-truncate` is one token), so a hyphenated query finds exactly the
  // pages that contain it, a prefix of it, or a case variant. These pins use fixture
  // pages that DO contain the tokens.
  const dialogMdx = [
    '## Data Attributes',
    '',
    '| Attribute | When |',
    '| --- | --- |',
    '| `data-state` | `open` while the surface is shown |',
    '| `data-disabled` | present while disabled |',
    '',
  ].join('\n');

  async function server() {
    const dialogProps: PropsTablesJson = { Dialog: { props: { dataState: {}, open: {} } } };
    const indexes = await Promise.all([
      buildIndex(page('/docs/components/dialog', 'Dialog', await structure(dialogMdx)), dialogProps),
      buildIndex(page('/docs/components/text', 'Text', await structure(textMdx)), propsJson),
    ]);
    return initAdvancedSearch({ indexes, language: 'english', sort: { enabled: false } });
  }

  const urls = (results: Awaited<ReturnType<Awaited<ReturnType<typeof server>>['search']>>) =>
    results.slice(0, 5).map((r) => r.url);

  it.each(['data-state', 'data-disabled', 'DATA-STATE'])('"%s" finds the page whose Data Attributes table lists it', async (query) => {
    const hits = urls(await (await server()).search(query));
    expect(hits).toContain('/docs/components/dialog#data-attributes');
  });

  it('a prefix of a hyphenated token ("data-dis") finds it', async () => {
    const hits = urls(await (await server()).search('data-dis'));
    expect(hits).toContain('/docs/components/dialog#data-attributes');
  });

  it('a camelCase prop name is one case-insensitive token ("dataState" and "datastate")', async () => {
    for (const query of ['dataState', 'datastate']) {
      const hits = urls(await (await server()).search(query));
      expect(hits).toContain('/docs/components/dialog#props');
    }
  });

  it('a hyphenated token that no page contains finds nothing ("data-hover")', async () => {
    expect(await (await server()).search('data-hover')).toEqual([]);
  });

  const builtBody = resolve(process.cwd(), '.next/server/app/api/search.body');

  // Skipped when there is no build. CI runs `pnpm test` BEFORE `pnpm build`, so the docs tests cannot require a build; the built
  // index's contract (pages, headings, prop names, sizes, markup, URLs) is checked at build time by scripts/verify-search-index.mjs, which `next build` runs on the real output.
  it.skipIf(!existsSync(builtBody))('on the real built index, a hyphenated data attribute that exists ("data-truncate") finds a Data Attributes section', async () => {
    const { oramaStaticClient } = await import('fumadocs-core/search/client/orama-static');
    const body = readFileSync(builtBody, 'utf8');
    const original = globalThis.fetch;
    globalThis.fetch = (async () => ({ ok: true, json: async () => JSON.parse(body) })) as unknown as typeof fetch;
    try {
      const results = await oramaStaticClient({ from: '/test-index' }).search('data-truncate');
      expect(results.slice(0, 10).some((r) => r.url.endsWith('#data-attributes'))).toBe(true);
    } finally {
      globalThis.fetch = original;
    }
  });
});

describe('prop key ownership between pages whose names share a prefix', () => {
  const keys: PropsTablesJson = {
    Icon: { props: { name: {} } },
    IconButton: { props: { label: {} } },
    IconButtonGroup: { props: { spacing: {} } },
    Text: { props: { size: {} } },
    TextField: { props: { placeholder: {} } },
  };
  const pages = [
    '/docs/components/icon',
    '/docs/components/icon-button',
    '/docs/components/text',
    '/docs/components/text-field',
  ];

  it('the Icon page does not own IconButton or IconButtonGroup when an IconButton page exists', () => {
    expect(propsKeysForPage('/docs/components/icon', keys, pages)).toEqual(['Icon']);
    expect(propNamesForPage('/docs/components/icon', keys, pages)).toEqual(['name']);
  });

  it('the IconButton page owns IconButton and its extended part keys, and Text does not own TextField', () => {
    expect(propsKeysForPage('/docs/components/icon-button', keys, pages)).toEqual(['IconButton', 'IconButtonGroup']);
    expect(propsKeysForPage('/docs/components/text', keys, pages)).toEqual(['Text']);
    expect(propsKeysForPage('/docs/components/text-field', keys, pages)).toEqual(['TextField']);
  });

  it('buildIndex passes the page list through, so Icon does not index IconButton prop names', async () => {
    const structured = await structure('## Props\n');
    const index = await buildIndex(page('/docs/components/icon', 'Icon', structured), keys, pages);
    expect(index.structuredData.contents.filter((c) => c.heading === 'props').map((c) => c.content)).toEqual(['Icon name']);
  });
});

describe('search route module', () => {
  // Source-text assertions on purpose (see the header: `.source` is not importable in Vitest).
  const route = readFileSync(resolve(process.cwd(), 'app/api/search/route.ts'), 'utf8');

  it('passes every page url to buildIndex so prop keys go to the page with the longest matching name', () => {
    expect(route).toMatch(/const pageUrls = source\.getPages\(\)\.map\(\(page\) => page\.url\);/);
    expect(route).toContain('buildIndex(page, propsTables, pageUrls)');
  });

  it('exports revalidate = false so the handler is prerendered once', () => {
    expect(route).toMatch(/export const revalidate = false;/);
  });

  it('exports GET as the slimmed static export of an Orama index built with the English tokenizer', () => {
    expect(route).toMatch(/const search = createFromSource\(source,/);
    expect(route).toContain('export async function GET(): Promise<Response>');
    expect(route).toContain('Response.json(slimExport(await search.export()))');
    expect(route).toContain("language: 'english'");
    expect(route).toContain("from 'fumadocs-core/search/server'");
    expect(route).not.toMatch(/@orama\/orama/);
  });
});

describe('slimContents', () => {
  type Chunks = Parameters<typeof slimContents>[0];
  const opts = { ...SLIM_DEFAULTS, mergeMaxChars: 400 };
  const total = (chunks: Chunks) => chunks.reduce((n, c) => n + c.content.length, 0);

  it('keeps short prose whole and leaves the input untouched', () => {
    const input: Chunks = [{ heading: 'usage', content: 'Use `asChild` to change the element.' }];
    const copy = structuredClone(input);
    expect(slimContents(input)).toEqual(input);
    expect(input).toEqual(copy);
  });

  it('cuts a long chunk at a word boundary under the chunk cap, in prose and in reference sections', () => {
    const long = Array.from({ length: 200 }, (_, i) => `word${i}`).join(' ');
    const prose = slimContents([{ heading: 'usage', content: long }]);
    expect(prose[0]!.content.length).toBeLessThanOrEqual(SLIM_DEFAULTS.chunkMaxChars);
    expect(prose[0]!.content.endsWith('...')).toBe(true);
    const words = prose[0]!.content.slice(0, -3);
    expect(long.startsWith(words)).toBe(true);
    expect(long.charAt(words.length)).toBe(' ');
    const reference = slimContents([{ heading: 'accessibility', content: long }]);
    expect(reference[0]!.content.length).toBeLessThanOrEqual(SLIM_DEFAULTS.referenceChunkMaxChars);
  });

  it('ends a cut at a sentence end when one is near the limit, and marks any other cut with an ellipsis', () => {
    const sentences = `${'word '.repeat(50).trim()}. Tail sentence that is cut off and never shown in full here at all, no.`;
    const out = slimContents([{ heading: 'usage', content: sentences }], { ...opts, chunkMaxChars: 300 });
    expect(out[0]!.content.endsWith('word.')).toBe(true);
    const noStop = slimContents([{ heading: 'usage', content: 'alpha '.repeat(80).trim() }]);
    expect(noStop[0]!.content.endsWith('alpha...')).toBe(true);
    const whole = slimContents([{ heading: 'usage', content: 'A short sentence.' }]);
    expect(whole[0]!.content).toBe('A short sentence.');
  });

  it('never leaves an unclosed inline-code span after a cut', () => {
    const text = `${'a '.repeat(150)}\`data-state\` and more words after the span`;
    const out = slimContents([{ heading: 'usage', content: text }], { ...opts, chunkMaxChars: 304 });
    expect((out[0]!.content.match(/`/g) ?? []).length % 2).toBe(0);
    const text2 = `${'a '.repeat(100)}\`data-state-and-a-long-name\``;
    const out2 = slimContents([{ heading: 'usage', content: text2 }], { ...opts, chunkMaxChars: 210 });
    expect((out2[0]!.content.match(/`/g) ?? []).length % 2).toBe(0);
  });

  it('caps the characters kept per section (the first chunks win) and per reference section', () => {
    const chunks: Chunks = Array.from({ length: 40 }, (_, i) => ({
      heading: 'usage',
      content: `Paragraph number ${i} of the usage section with enough words to matter here ok.`,
    }));
    const kept = slimContents(chunks);
    expect(total(kept)).toBeLessThanOrEqual(SLIM_DEFAULTS.sectionMaxChars + kept.length);
    expect(kept[0]!.content).toContain('Paragraph number 0');
    expect(kept.map((c) => c.content).join(' ')).not.toContain('Paragraph number 39');
    const reference = slimContents(chunks.map((c) => ({ ...c, heading: 'accessibility' })));
    expect(total(reference)).toBeLessThan(total(kept));
    expect(total(reference)).toBeLessThanOrEqual(SLIM_DEFAULTS.referenceSectionMaxChars + reference.length);
  });

  it('drops a piece that would only get a sliver of the section budget instead of indexing a stub', () => {
    const chunks: Chunks = [
      { heading: 'accessibility', content: `First ${'word '.repeat(150)}`.trim() },
      { heading: 'accessibility', content: `Second ${'word '.repeat(150)}`.trim() },
      { heading: 'accessibility', content: `Third ${'word '.repeat(150)}`.trim() },
      { heading: 'accessibility', content: `Fourth ${'word '.repeat(150)}`.trim() },
      { heading: 'accessibility', content: `Fifth ${'word '.repeat(150)}`.trim() },
      { heading: 'accessibility', content: `Sixth ${'word '.repeat(150)}`.trim() },
      { heading: 'accessibility', content: `Seventh ${'word '.repeat(150)}`.trim() },
      { heading: 'accessibility', content: 'Reduced motion matters a great deal to many people who read this page.' },
    ];
    const text = slimContents(chunks).map((c) => c.content).join(' ');
    // No stub such as "Re...": a cut always keeps a real stretch of text before its ellipsis.
    expect(text).not.toMatch(/(^|\s)\S{1,3}\.\.\./);
    expect(text).toContain('Seventh');
    expect(text).not.toContain('Reduced');
  });

  it('drops a repeated chunk under the same heading but keeps it under a different one', () => {
    const out = slimContents([
      { heading: 'usage', content: 'Same sentence.' },
      { heading: 'usage', content: 'Same   sentence.' },
      { heading: 'ref', content: 'Same sentence.' },
    ]);
    expect(out.map((c) => c.content).join('|')).toBe('Same sentence.|Same sentence.');
    expect(out.map((c) => c.heading)).toEqual(['usage', 'ref']);
  });

  it('merges consecutive pieces of one heading into one record up to the merge cap, and never across headings', () => {
    const chunks: Chunks = [
      { heading: 'usage', content: 'First short paragraph.' },
      { heading: 'usage', content: 'Second short paragraph.' },
      { heading: 'sizes', content: 'Third paragraph.' },
    ];
    expect(slimContents(chunks)).toEqual([
      { heading: 'usage', content: 'First short paragraph. Second short paragraph.' },
      { heading: 'sizes', content: 'Third paragraph.' },
    ]);
    const many = Array.from({ length: 10 }, (_, i) => ({ heading: 'usage', content: `Paragraph ${i} ${'x'.repeat(100)}` }));
    const out = slimContents(many, opts);
    expect(out.length).toBeGreaterThan(1);
    for (const c of out) expect(c.content.length).toBeLessThanOrEqual(SLIM_DEFAULTS.mergeMaxChars);
  });

  it('reduces a table section to its inline-code names and values (css variables, data attributes, keys)', () => {
    const out = slimContents([
      { heading: 'css-variables', content: 'Token' },
      { heading: 'css-variables', content: '`--panux-button-bg`' },
      { heading: 'css-variables', content: '`var(--panux-control-height-md)`' },
      { heading: 'css-variables', content: 'Background color at rest.' },
      { heading: 'keyboard-interactions', content: '`Enter`' },
      { heading: 'keyboard-interactions', content: 'Activates the button.' },
    ]);
    expect(out.map((c) => c.content)).toEqual([
      '`--panux-button-bg` `var(--panux-control-height-md)`',
      '`Enter`',
    ]);
  });

  it('strips emphasis markers, blockquote prefixes and extra whitespace, and drops empty chunks', () => {
    const out = slimContents([
      { heading: 'usage', content: '> **Coming soon:**   not built\n yet' },
      { heading: 'usage', content: '   ' },
    ]);
    expect(out).toEqual([{ heading: 'usage', content: 'Coming soon: not built yet' }]);
  });

  it('retains component names, prop names, data attributes, CSS variable names and keys through the slimmed index', async () => {
    const mdx = [
      '## Usage',
      '',
      'Text renders a `<span>` and takes `lineClamp`, `asChild` and `colorScheme`.',
      '',
      '## Data Attributes',
      '',
      '| Attribute | When |',
      '| --- | --- |',
      '| `data-truncate` | Set while `lineClamp` clips the text, which is a long explanation nobody searches for |',
      '',
      '## CSS Variables',
      '',
      '| Token | Default |',
      '| --- | --- |',
      '| `--panux-text-size` | `var(--panux-font-size-md)` |',
      '',
      '## Keyboard Interactions',
      '',
      '| Key | Behavior |',
      '| --- | --- |',
      '| `Escape` | Closes it |',
    ].join('\n');
    const index = await buildIndex(page('/docs/components/text', 'Text', await structure(mdx)), propsJson);
    const everything = [
      index.title,
      ...index.structuredData.contents.map((c) => c.content),
    ].join(' ');
    for (const name of ['Text', 'lineClamp', 'asChild', 'colorScheme', 'data-truncate', '--panux-text-size', 'var(--panux-font-size-md)', 'Escape', 'size']) {
      expect(everything).toContain(name);
    }
  });

  it('buildIndex applies the slimming, and still appends the whole prop-name list unmodified', async () => {
    const long = Array.from({ length: 300 }, (_, i) => `w${i}`).join(' ');
    const index = await buildIndex(
      page('/docs/components/text', 'Text', { headings: [{ id: 'usage', content: 'Usage' }], contents: [{ heading: 'usage', content: long }] }),
      propsJson,
    );
    const usage = index.structuredData.contents.find((c) => c.heading === 'usage')!;
    expect(usage.content.length).toBeLessThan(long.length);
    expect(index.structuredData.contents.find((c) => c.heading === 'props')!.content).toBe(
      'Text size lineClamp colorScheme asChild',
    );
  });
});

describe('slimExport', () => {
  interface ExportShape {
    docs: unknown;
    index: { searchableProperties: unknown; searchablePropertiesWithTypes: unknown; frequencies: object };
  }
  async function exported() {
    const indexes = [
      await buildIndex(await textPage(), propsJson),
      await buildIndex(page('/docs/styling', 'Styling', await structure('## Sizes\n\nUse the size prop.\n')), propsJson),
    ];
    return initAdvancedSearch({ indexes, language: 'english', sort: { enabled: false } }).export() as Promise<ExportShape>;
  }

  /** Searches an export the way the browser does: `oramaStaticClient` over a fetched body. */
  async function clientSearch(body: unknown, query: string) {
    const { oramaStaticClient } = await import('fumadocs-core/search/client/orama-static');
    const original = globalThis.fetch;
    globalThis.fetch = (async () => ({ ok: true, json: async () => JSON.parse(JSON.stringify(body)) })) as unknown as typeof fetch;
    try {
      return await oramaStaticClient({ from: `/slim-${Math.random()}` }).search(query);
    } finally {
      globalThis.fetch = original;
    }
  }

  it('keeps only the content index and the page_id type, and is smaller than the full export', async () => {
    const full = await exported();
    const slim = slimExport(full);
    const index = slim.index as unknown as Record<string, Record<string, unknown>>;
    for (const section of ['indexes', 'frequencies', 'tokenOccurrences', 'avgFieldLength', 'fieldLengths']) {
      expect(Object.keys(index[section]!)).toEqual(['content']);
    }
    expect(index.vectorIndexes).toEqual({});
    expect(slim.index.searchableProperties).toEqual(['content']);
    expect(slim.index.searchablePropertiesWithTypes).toEqual({ content: 'string', page_id: 'string' });
    expect(JSON.stringify(slim).length).toBeLessThan(JSON.stringify(full).length * 0.85);
    // The documents (url, type, breadcrumbs, content) are untouched.
    expect(slim.docs).toEqual(full.docs);
    // No mutation of the input.
    expect(Object.keys(full.index.frequencies as object)).toContain('url');
  });

  it('answers the same queries as the full export through the real client (page hits, heading hits, prop names, grouping)', async () => {
    const full = await exported();
    const slim = slimExport(full);
    for (const query of ['sizes', 'Styling', 'colorSch', 'lineclamp', 'data-state', 'inline', 'zzzqqq']) {
      const a = (await clientSearch(full, query)).map((r) => `${r.type}:${r.url}`);
      const b = (await clientSearch(slim, query)).map((r) => `${r.type}:${r.url}`);
      expect(b).toEqual(a);
    }
    expect((await clientSearch(slim, 'sizes')).some((r) => r.url === '/docs/styling#sizes')).toBe(true);
  });

  it('returns anything that is not an advanced Orama export unchanged', () => {
    const simple = { type: 'simple', index: {} };
    expect(slimExport(simple)).toBe(simple);
    expect(slimExport(null)).toBeNull();
    expect(slimExport('x')).toBe('x');
    const i18n = { type: 'i18n', data: {} };
    expect(slimExport(i18n)).toBe(i18n);
  });
});

describe('search relevance on the real docs content (before and after slimming)', () => {
  // The real MDX through the same `structure()` pass Fumadocs runs, so this needs no build.
  const contentRoot = resolve(process.cwd(), 'content/docs');
  const generated = JSON.parse(
    readFileSync(resolve(process.cwd(), '.generated/props-tables.json'), 'utf8'),
  ) as PropsTablesJson;

  function mdxFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((entry) => {
      const full = join(dir, entry);
      return statSync(full).isDirectory() ? mdxFiles(full) : entry.endsWith('.mdx') ? [full] : [];
    });
  }

  function urlFor(file: string): string {
    const parts = relative(contentRoot, file).split(sep);
    const last = parts.pop()!.replace(/\.mdx$/, '');
    if (last !== 'index') parts.push(last);
    return ['/docs', ...parts].join('/');
  }

  async function realPages(): Promise<IndexablePage[]> {
    return Promise.all(
      mdxFiles(contentRoot).map(async (file) => {
        const source = readFileSync(file, 'utf8');
        const front = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(source);
        const field = (name: string) =>
          new RegExp(`^${name}:\\s*(.+)$`, 'm').exec(front?.[1] ?? '')?.[1]?.trim().replace(/^['"]|['"]$/g, '');
        const body = source.slice(front?.[0].length ?? 0);
        const structured = await structure(body);
        const searchTier = field('searchTier') === 'summary' ? ('summary' as const) : undefined;
        return {
          url: urlFor(file),
          data: {
            title: field('title') ?? urlFor(file),
            description: field('description'),
            structuredData: structured,
            searchTier,
            // Only a summary page reads the toc, and deriving it is only exact for MDX without headings inside JSX.
            toc: searchTier ? tocFromMarkdown(body, structured.headings) : undefined,
          },
        };
      }),
    );
  }

  async function searchOver(exportBody: unknown, boost = true) {
    const { oramaStaticClient } = await import('fumadocs-core/search/client/orama-static');
    const original = globalThis.fetch;
    globalThis.fetch = (async () => ({ ok: true, json: async () => JSON.parse(JSON.stringify(exportBody)) })) as unknown as typeof fetch;
    // The shipped list is the dialog's: a longer candidate list, boosted, trimmed (PanuxSearchDialog.tsx); the raw one is the client's default.
    const client = oramaStaticClient({ from: `/real-${Math.random()}`, search: boost ? { limit: CANDIDATE_LIMIT } : undefined });
    await client.search('warm-up');
    globalThis.fetch = original;
    // The dialog's wrapper (PanuxSearchDialog.tsx) runs the same function over the client's list.
    return async (query: string) => {
      const results = await client.search(query);
      return boost ? rankSearchResults(results, query, searchAliases) : results;
    };
  }

  async function failures(search: (q: string) => PromiseLike<{ url: string }[]> | { url: string }[]) {
    const missed: string[] = [];
    for (const { q, pages, top } of relevanceQueries.queries) {
      const order: string[] = [];
      for (const hit of await search(q)) {
        const url = hit.url.split('#')[0]!;
        if (!order.includes(url)) order.push(url);
      }
      if (!order.slice(0, top).some((url) => pages.includes(url))) missed.push(`${q} -> ${order.slice(0, 4).join(' ')}`);
    }
    return missed;
  }

  it('every recorded query finds its page before slimming (the baseline) and after (what ships)', async () => {
    const pages = await realPages();
    const pageUrls = pages.map((p) => p.url);
    // Before: the raw structured data plus the prop names, no slimming at all.
    const unslimmed = await Promise.all(
      pages.map(async (p) => {
        const structured = typeof p.data.structuredData === 'function' ? await p.data.structuredData() : p.data.structuredData!;
        const names = [...propsKeysForPage(p.url, generated, pageUrls), ...propNamesForPage(p.url, generated, pageUrls)];
        return {
          id: p.url,
          title: p.data.title ?? p.url,
          description: p.data.description,
          url: p.url,
          structuredData: {
            headings: structured.headings,
            contents: names.length > 0 ? [...structured.contents, { heading: 'props', content: names.join(' ') }] : structured.contents,
          },
        };
      }),
    );
    const before = await initAdvancedSearch({ indexes: unslimmed, language: 'english', sort: { enabled: false } }).export();
    expect(await failures(await searchOver(before))).toEqual([]);
    // After: what the route exports.
    const after = slimExport(
      await initAdvancedSearch({
        indexes: await Promise.all(pages.map((p) => buildIndex(p, generated, pageUrls))),
        language: 'english',
        sort: { enabled: false },
      }).export(),
    );
    expect(await failures(await searchOver(after))).toEqual([]);
    const bytes = (body: unknown) => gzipSync(JSON.stringify(body)).length;
    expect(bytes(after)).toBeLessThan(bytes(before) * 0.65);
  }, 60_000);

  async function shippedSearch() {
    const pages = await realPages();
    const pageUrls = pages.map((p) => p.url);
    const body = slimExport(
      await initAdvancedSearch({
        indexes: await Promise.all(pages.map((p) => buildIndex(p, generated, pageUrls))),
        language: 'english',
        sort: { enabled: false },
      }).export(),
    );
    return { pages, search: await searchOver(body), raw: await searchOver(body, false) };
  }

  /** The distinct page URLs of a result list, in order. */
  function pageOrder(results: { url: string }[]): string[] {
    const order: string[] = [];
    for (const hit of results) {
      const url = hit.url.split('#')[0]!;
      if (!order.includes(url)) order.push(url);
    }
    return order;
  }

  it('derived: a query equal to a page title puts that page first, for every page', async () => {
    const { pages, search } = await shippedSearch();
    const wrong: string[] = [];
    for (const p of pages) {
      const order = pageOrder(await search(p.data.title!));
      if (order[0] !== p.url) wrong.push(`${p.data.title} -> ${order[0]} (wanted ${p.url})`);
    }
    expect(wrong).toEqual([]);
  }, 60_000);

  it('derived: every search alias puts its page first whenever the search returns that page at all', async () => {
    const { pages, search, raw } = await shippedSearch();
    const urls = new Set(pages.map((p) => p.url));
    const wrong: string[] = [];
    const unreachable: string[] = [];
    for (const [alias, url] of Object.entries(searchAliases)) {
      expect(urls.has(url), `${alias} points at a page that exists`).toBe(true);
      const candidates = pageOrder(await search(alias));
      if (!pageOrder(await raw(alias)).includes(url) && candidates.length === 0) {
        // A one-word export name (`formroot`) that no page text contains returns nothing at all; the boost
        // only reorders what the search found, so there is nothing to move (reported, not hidden).
        unreachable.push(alias);
        continue;
      }
      if (candidates.length > 0 && candidates[0] !== url && candidates.includes(url)) wrong.push(`${alias} -> ${candidates[0]} (wanted ${url})`);
    }
    expect(wrong).toEqual([]);
    // Most aliases are also component names, which the search does find; keep the unreachable set small and visible.
    // Every part name is indexed as one word (`SelectTrigger`, ISSUE-F4-5), so the F4 aliases are reachable and the
    // original half bound holds again for all of them.
    expect(unreachable.length).toBeLessThan(Object.keys(searchAliases).length / 2);
    // Test-engineer guard: the loosened bound must not hide a regression on the older pages. Measured at review: 32 of the
    // 78 aliases that point at a page other than the two F4 ones were unreachable (41 percent); the original strict
    // half bound still holds for them (the F4 aliases are held to it too, by the bound above).
    const isF4 = (alias: string) => /^(select|segmentedcontrol)/.test(alias);
    const older = Object.keys(searchAliases).filter((a) => !isF4(a));
    expect(unreachable.filter((a) => !isF4(a)).length).toBeLessThan(older.length / 2);
  }, 60_000);

  it('derived: every Base.Part spelling of a multi-part export (Form.Submit, Field.Label) puts its component page first', async () => {
    const { search } = await shippedSearch();
    const spec = JSON.parse(readFileSync(resolve(process.cwd(), '.generated/panux.spec.json'), 'utf8')) as {
      components: Array<{ slug: string; docsPath: string; parts: Array<{ name: string }> }>;
    };
    const wrong: string[] = [];
    let checked = 0;
    for (const component of spec.components.filter((c) => c.parts.length > 1)) {
      const base = slugToComponentName(component.slug);
      for (const part of component.parts) {
        const query = `${base}.${part.name}`;
        const order = pageOrder(await search(query));
        checked += 1;
        if (order[0] !== component.docsPath) wrong.push(`${query} -> ${order[0]} (wanted ${component.docsPath})`);
      }
    }
    expect(checked).toBeGreaterThan(10);
    expect(wrong).toEqual([]);
  }, 60_000);

  it('the shipped list is the raw list with exact matches moved up: same length, no duplicates, untouched when nothing matches', async () => {
    const { search, raw } = await shippedSearch();
    for (const q of ['form', 'Form.Submit', 'styling', 'button', 'theme', 'input', 'icon button', 'validation', 'density']) {
      const before = await raw(q);
      const after = await search(q);
      expect(after.length, q).toBe(before.length);
      expect(new Set(after.map((r) => r.id)).size, q).toBe(after.length);
      expect(after.length).toBeLessThanOrEqual(RESULT_LIMIT);
    }
    // No exact title or alias: the list is exactly the client's own.
    for (const q of ['theme', 'density', 'keyboard', 'asChild']) {
      expect((await search(q)).map((r) => r.id), q).toEqual((await raw(q)).map((r) => r.id));
    }
  }, 60_000);
});
