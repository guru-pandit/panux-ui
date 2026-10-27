// @vitest-environment node
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { structure } from 'fumadocs-core/mdx-plugins';
import { initAdvancedSearch, type AdvancedIndex } from 'fumadocs-core/search/server';
import { describe, expect, it } from 'vitest';
import {
  buildIndex,
  propNamesForPage,
  propsKeysForPage,
  slugToComponentName,
  type IndexablePage,
  type PropsTablesJson,
} from '../lib/search-index';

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

  it('appends prop names under the props heading for a component page', async () => {
    const index = await buildIndex(await textPage(), propsJson);
    const added = index.structuredData.contents.filter((c) => c.heading === 'props');
    expect(added.map((c) => c.content)).toContain('size lineClamp colorScheme asChild');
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
      expect(index.structuredData.contents).toEqual(structured.contents);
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

describe('search index edge cases', () => {
  const empty: AdvancedIndex['structuredData'] = { headings: [], contents: [] };

  it('an empty props JSON, or a key with no props object, adds nothing and does not throw', async () => {
    const structured = await structure(textMdx);
    const none = await buildIndex(page('/docs/components/text', 'Text', structured), {});
    expect(none.structuredData.contents).toEqual(structured.contents);
    const bad = await buildIndex(
      page('/docs/components/text', 'Text', structured),
      { Text: {} as unknown as PropsTablesJson[string] },
    );
    expect(bad.structuredData.contents).toEqual(structured.contents);
    const emptyProps = await buildIndex(page('/docs/components/text', 'Text', structured), {
      Text: { props: {} },
    });
    expect(emptyProps.structuredData.contents).toEqual(structured.contents);
  });

  it('a page with empty structured data still gets its props entry, and the input is not mutated', async () => {
    const input = { headings: [], contents: [] as AdvancedIndex['structuredData']['contents'] };
    const index = await buildIndex(page('/docs/components/text', 'Text', input), propsJson);
    expect(index.structuredData.contents).toEqual([
      { heading: 'props', content: 'size lineClamp colorScheme asChild' },
    ]);
    expect(input.contents).toEqual([]);
  });

  it('keeps very long prop lists whole (one entry, every name, first-seen order, no duplicates)', async () => {
    const many = Object.fromEntries(Array.from({ length: 600 }, (_, i) => [`prop${i}`, {}]));
    const json: PropsTablesJson = { Text: { props: { ...many, prop0: {} } } };
    const index = await buildIndex(page('/docs/components/text', 'Text', empty), json);
    const entry = index.structuredData.contents.find((c) => c.heading === 'props');
    const names = entry!.content.split(' ');
    expect(names).toHaveLength(600);
    expect(names[0]).toBe('prop0');
    expect(names[599]).toBe('prop599');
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
    expect(index.structuredData.contents.filter((c) => c.heading === 'props').map((c) => c.content)).toEqual(['name']);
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

  it('exports GET from the static export of an Orama index built with the English tokenizer', () => {
    expect(route).toMatch(/export const \{ staticGET: GET \} = createFromSource\(source,/);
    expect(route).toContain("language: 'english'");
    expect(route).toContain("from 'fumadocs-core/search/server'");
    expect(route).not.toMatch(/@orama\/orama/);
  });
});
