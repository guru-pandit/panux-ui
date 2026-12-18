// @vitest-environment node
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compactKey } from '../lib/search-boost';
import { CONTENT_ROOT, readDocsPageFiles, readDocsPages } from '../lib/docsContent';
import stableUrls from '../lib/stable-urls.json';
import searchAliases from '../.generated/search-aliases.json';
import referenceData from '../.generated/reference-data.json';

/**
 * Information-architecture guards for the docs site (EX-1a, completed by EX-1b). They
 * pin the shape of the sidebar and the tab row, so a page added later cannot
 * silently break the structure.
 *
 * The root `meta.json` order is a list of required tabs and PENDING slots. A
 * pending slot may be absent now and, when it appears, must keep its place in the
 * order. A tab joins the root only with its index page and at least one real
 * child (the "at least two pages" rule below), so a tab is never an empty promise.
 */

/** The final tab order. `required` slots must be present; the others may appear later, at this position. */
const ROOT_SLOTS: ReadonlyArray<{ name: string; required: boolean; note?: string }> = [
  { name: 'index', required: true },
  { name: 'get-started', required: true },
  { name: 'components', required: true },
  { name: 'icons', required: false, note: 'pending: Icons track IC I-3' },
  { name: 'examples', required: false, note: 'pending: EX-3 (the tab joins with its index and the first real example)' },
  { name: 'styling', required: true },
  { name: 'theming', required: true },
  { name: 'contract', required: true },
  { name: 'accessibility', required: true },
];

/**
 * The names of the reference components that render derived tables. A page whose MDX
 * uses any of them must set `searchTier: summary`, and each must be registered in the
 * MDX components map of app/docs/[[...slug]]/page.tsx (tested below). Renaming one is
 * a one-line edit here.
 */
export const REFERENCE_COMPONENTS = [
  'DataAttributesReference',
  'CssVariablesReference',
  'KeyboardReference',
  'TokensReference',
  'ContrastReference',
  'SpecExplorer',
  'LintRulesReference',
  'SizeBudgetsReference',
  'WarningsReference',
] as const;

/** Which category list of reference-data.json a reference component's `##` headings must equal; `null` means it has no category headings. */
export const REFERENCE_CATEGORY_FIELD: Record<(typeof REFERENCE_COMPONENTS)[number], 'dataAttributes' | 'cssVariables' | 'keyboard' | null> = {
  DataAttributesReference: 'dataAttributes',
  CssVariablesReference: 'cssVariables',
  KeyboardReference: 'keyboard',
  TokensReference: null,
  ContrastReference: null,
  SpecExplorer: null,
  LintRulesReference: null,
  SizeBudgetsReference: null,
  WarningsReference: null,
};

interface RootMeta {
  title?: string;
  pages?: string[];
  root?: boolean;
}

const readJson = <T,>(file: string): T => JSON.parse(readFileSync(file, 'utf8')) as T;
const rootMeta = () => readJson<RootMeta>(join(CONTENT_ROOT, 'meta.json'));

/** The names a meta `pages` array points at: separators (`---x---`), rest markers and links are not names. */
export function pageNames(pages: readonly string[]): string[] {
  return pages.filter((entry) => !/^---.*---$/.test(entry) && entry !== '...' && !/^\[.*\]\(.*\)$/.test(entry) && !entry.startsWith('!') && !entry.startsWith('z...'));
}

/** `##` headings of an MDX body outside code fences. */
export function h2Headings(markdown: string): string[] {
  const out: string[] = [];
  let fenced = false;
  for (const line of markdown.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) fenced = !fenced;
    else if (!fenced) {
      const match = /^##\s+(.+?)\s*$/.exec(line);
      if (match) out.push(match[1]!);
    }
  }
  return out;
}

/** The reference components an MDX body renders, in order of first use. */
export function referenceComponentsUsed(markdown: string): Array<(typeof REFERENCE_COMPONENTS)[number]> {
  return REFERENCE_COMPONENTS.filter((name) => new RegExp(`<${name}(\\s|/|>)`).test(markdown));
}

/** Problems with a derived page's `##` headings against the categories that have data (empty when it conforms). */
export function referenceHeadingProblems(
  body: string,
  categories: Record<'dataAttributes' | 'cssVariables' | 'keyboard', readonly string[]>,
): string[] {
  const problems: string[] = [];
  const used = referenceComponentsUsed(body);
  const withCategories = used.filter((name) => REFERENCE_CATEGORY_FIELD[name] !== null);
  if (withCategories.length === 0) return problems;
  const fields = new Set(withCategories.map((name) => REFERENCE_CATEGORY_FIELD[name]!));
  if (fields.size > 1) return [`one page renders reference lists of different kinds (${[...fields].join(', ')})`];
  const expected = categories[[...fields][0]!];
  const actual = h2Headings(body);
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    problems.push(`## headings [${actual.join(', ')}] must equal the registry categories that have data [${expected.join(', ')}]`);
  }
  return problems;
}

describe('root meta.json', () => {
  it('lists the tabs in the final order, with only pending slots missing', () => {
    const pages = rootMeta().pages ?? [];
    const present = ROOT_SLOTS.filter((slot) => pages.includes(slot.name)).map((slot) => slot.name);
    expect(pages, 'only known slots, in the final order').toEqual(present);
    for (const slot of ROOT_SLOTS.filter((s) => s.required)) expect(pages, `required slot ${slot.name}`).toContain(slot.name);
  });

  it('names no folder or page that is missing', () => {
    for (const name of pageNames(rootMeta().pages ?? [])) {
      const asPage = existsSync(join(CONTENT_ROOT, `${name}.mdx`));
      const asFolder = existsSync(join(CONTENT_ROOT, name, 'meta.json')) || existsSync(join(CONTENT_ROOT, name, 'index.mdx'));
      expect(asPage || asFolder, `root meta names "${name}"`).toBe(true);
    }
  });

  it('every pending slot, once present, has its own folder with an index page', () => {
    for (const slot of ROOT_SLOTS.filter((s) => !s.required)) {
      if (!(rootMeta().pages ?? []).includes(slot.name)) continue;
      expect(existsSync(join(CONTENT_ROOT, slot.name, 'index.mdx')), `${slot.name}/index.mdx`).toBe(true);
    }
  });
});

describe('folders', () => {
  const folders = readdirSync(CONTENT_ROOT).filter((entry) => statSync(join(CONTENT_ROOT, entry)).isDirectory());
  const pagesIn = (folder: string) => readDocsPageFiles().filter((p) => p.relativePath.startsWith(`${folder}/`));

  it('every root folder has a meta.json marked root, and every tab folder is listed in the root meta', () => {
    for (const folder of folders) {
      const meta = readJson<RootMeta>(join(CONTENT_ROOT, folder, 'meta.json'));
      expect(meta.root, `${folder}/meta.json root`).toBe(true);
      expect(rootMeta().pages, `${folder} is a tab and must be in the root meta`).toContain(folder);
    }
  });

  it('every root folder holds at least two pages (a tab is never a single-page promise), with no exception', () => {
    for (const folder of folders) expect(pagesIn(folder).length, `${folder} page count`).toBeGreaterThanOrEqual(2);
  });

  it('every root folder meta carries a one-line description for the mobile section dropdown', () => {
    for (const folder of folders) {
      const meta = readJson<RootMeta & { description?: string }>(join(CONTENT_ROOT, folder, 'meta.json'));
      expect(meta.description, `${folder}/meta.json description`).toBeTruthy();
      expect(meta.description, `${folder}/meta.json description is one line`).not.toMatch(/\n/);
    }
  });

  it('the folder metas open each tab with its index page and keep reference pages under a ---Reference--- group', () => {
    for (const folder of folders) {
      const pages = readJson<RootMeta>(join(CONTENT_ROOT, folder, 'meta.json')).pages ?? [];
      expect(pages[0], `${folder} starts with its index`).toBe('index');
    }
    for (const folder of ['styling', 'theming', 'contract', 'accessibility']) {
      const pages = readJson<RootMeta>(join(CONTENT_ROOT, folder, 'meta.json')).pages ?? [];
      expect(pages, `${folder} has a Reference group`).toContain('---Reference---');
    }
    const getStarted = readJson<RootMeta>(join(CONTENT_ROOT, 'get-started', 'meta.json')).pages ?? [];
    expect(getStarted).toEqual(expect.arrayContaining(['---Frameworks---', 'nextjs', 'vite', 'server-components', '---Guides---', 'validation']));
  });

  it('every folder meta names only existing pages, and every page is named by its folder meta (no orphans)', () => {
    for (const folder of folders) {
      const meta = readJson<RootMeta>(join(CONTENT_ROOT, folder, 'meta.json'));
      const names = pageNames(meta.pages ?? []);
      for (const name of names) {
        expect(existsSync(join(CONTENT_ROOT, folder, `${name}.mdx`)), `${folder}/meta.json names "${name}"`).toBe(true);
      }
      const onDisk = pagesIn(folder).map((p) => p.relativePath.slice(folder.length + 1).replace(/\.mdx$/, ''));
      for (const file of onDisk) expect(names, `${folder}/${file}.mdx is an orphan: not in ${folder}/meta.json`).toContain(file);
    }
  });

  it('the root index page exists and no stray mdx sits at the root next to the folders', () => {
    const rootFiles = readdirSync(CONTENT_ROOT).filter((entry) => entry.endsWith('.mdx'));
    expect(rootFiles).toEqual(['index.mdx']);
  });
});

describe('pages', () => {
  const files = readDocsPageFiles();

  it('every page has a title and a description', () => {
    for (const page of files) {
      expect(page.frontmatter.title, `${page.relativePath} title`).toBeTruthy();
      expect(page.frontmatter.description, `${page.relativePath} description`).toBeTruthy();
    }
  });

  it('page titles are unique across the site', () => {
    const seen = new Map<string, string>();
    for (const page of files) {
      const key = page.frontmatter.title!.trim().toLowerCase();
      expect(seen.get(key), `"${page.frontmatter.title}" in ${page.relativePath} repeats ${seen.get(key)}`).toBeUndefined();
      seen.set(key, page.relativePath);
    }
  });

  it('no search alias equals the title of a different page (the boost could not tell which page to put first)', () => {
    const byCompact = new Map(files.map((p) => [compactKey(p.frontmatter.title!), p.url]));
    for (const [alias, url] of Object.entries(searchAliases)) {
      const owner = byCompact.get(alias);
      expect(owner === undefined || owner === url, `alias "${alias}" -> ${url} but "${alias}" is the title of ${owner}`).toBe(true);
    }
  });

  it('a page that renders a reference component is a summary page', () => {
    for (const page of files) {
      const used = referenceComponentsUsed(page.body);
      if (used.length === 0) continue;
      expect(page.frontmatter.searchTier, `${page.relativePath} renders ${used.join(', ')}`).toBe('summary');
    }
  });

  it('every page has a searchTier that is absent, full or summary', () => {
    for (const page of files) expect([undefined, 'full', 'summary'], page.relativePath).toContain(page.frontmatter.searchTier);
  });

  it('every page has at least one ## heading, so the right-rail table of contents is never empty (the Components card index is the one page of cards)', () => {
    const without = files.filter((page) => h2Headings(page.body).length === 0).map((page) => page.url);
    expect(without).toEqual(['/docs/components']);
  });

  it("each derived page's ## headings equal the registry categories that have data", () => {
    const categories = referenceData.categories as Record<'dataAttributes' | 'cssVariables' | 'keyboard', string[]>;
    for (const page of files) expect(referenceHeadingProblems(page.body, categories), page.relativePath).toEqual([]);
  });
});

describe('the searchTier frontmatter field', () => {
  it('is declared in the page schema as full or summary, optional', () => {
    const config = readFileSync(resolve(process.cwd(), 'source.config.ts'), 'utf8');
    expect(config).toMatch(/searchTier:\s*z\.enum\(\['full', 'summary'\]\)\.optional\(\)/);
  });
});

describe('the reference components', () => {
  it('every one is registered in the MDX components map the pages render with', () => {
    const page = readFileSync(resolve(process.cwd(), 'app', 'docs', '[[...slug]]', 'page.tsx'), 'utf8');
    const start = page.indexOf('const staticMdxComponents = {');
    const map = page.slice(start, page.indexOf('};', start));
    for (const name of REFERENCE_COMPONENTS) expect(map, `${name} in staticMdxComponents`).toMatch(new RegExp(`\\b${name}\\b`));
  });

  it('every derived page has the ## headings its component kind needs and at least one reference component', () => {
    const derived = readDocsPageFiles().filter((p) => referenceComponentsUsed(p.body).length > 0);
    expect(derived.map((p) => p.url).sort()).toEqual(
      [
        '/docs/accessibility/contrast',
        '/docs/accessibility/keyboard',
        '/docs/contract/lint-rules',
        '/docs/contract/size-budgets',
        '/docs/contract/spec-explorer',
        '/docs/contract/warnings',
        '/docs/styling/css-variables',
        '/docs/styling/data-attributes',
        '/docs/theming/tokens',
      ].sort(),
    );
  });

  it('the Get Started index is titled Installation and keeps its URL', () => {
    const page = readDocsPageFiles().find((p) => p.url === '/docs/get-started');
    expect(page?.frontmatter.title).toBe('Installation');
  });
});

describe('the reference-page helpers (the guards above can fail)', () => {
  const categories = { dataAttributes: ['Buttons', 'Forms', 'Data Display'], cssVariables: ['Buttons'], keyboard: ['Buttons'] };

  it('detects reference components, ignoring prose mentions and lookalike names', () => {
    expect(referenceComponentsUsed('<DataAttributesReference />\n\n<TokensReference>x</TokensReference>')).toEqual(['DataAttributesReference', 'TokensReference']);
    expect(referenceComponentsUsed('The DataAttributesReference component and <DataAttributesReferenceExtra />')).toEqual([]);
  });

  it('accepts matching category headings and flags a missing, extra or reordered one', () => {
    const ok = '## Buttons\n\n<DataAttributesReference category="Buttons" />\n\n## Forms\n\n<DataAttributesReference category="Forms" />\n\n## Data Display\n\n<DataAttributesReference category="Data Display" />\n';
    expect(referenceHeadingProblems(ok, categories)).toEqual([]);
    expect(referenceHeadingProblems('## Buttons\n\n<DataAttributesReference />', categories)).toHaveLength(1);
    // Data Display sits after Forms: a missing or a misplaced heading is flagged.
    expect(referenceHeadingProblems('## Buttons\n## Forms\n<DataAttributesReference />', categories)).toHaveLength(1);
    expect(referenceHeadingProblems('## Buttons\n## Data Display\n## Forms\n<DataAttributesReference />', categories)).toHaveLength(1);
    expect(referenceHeadingProblems('## Forms\n## Buttons\n<DataAttributesReference />', categories)).toHaveLength(1);
    expect(referenceHeadingProblems('## Buttons\n## Forms\n## Layout\n<DataAttributesReference />', categories)).toHaveLength(1);
    expect(referenceHeadingProblems('<TokensReference />', categories)).toEqual([]);
    expect(referenceHeadingProblems('## A\n<DataAttributesReference />\n<KeyboardReference />', categories)[0]).toMatch(/different kinds/);
  });

  it('ignores ## lines inside code fences', () => {
    expect(h2Headings('## One\n```md\n## Fake\n```\n## Two')).toEqual(['One', 'Two']);
  });

  it('pageNames drops separators, rest markers and links', () => {
    expect(pageNames(['index', '---Layout---', 'box', '...', '[Docs](https://x.y)', '!hidden'])).toEqual(['index', 'box']);
  });
});

describe('stable URLs and anchors', () => {
  it('the snapshot lists 36 URLs and every one still resolves to a page', () => {
    expect(stableUrls.urls).toHaveLength(36);
    const urls = new Set(readDocsPageFiles().map((p) => p.url));
    const missing = stableUrls.urls.filter((url) => !urls.has(url));
    expect(missing, 'a published URL was removed or renamed').toEqual([]);
  });

  it('every URL added after the snapshot still resolves to a page', () => {
    const urls = new Set(readDocsPageFiles().map((p) => p.url));
    const added = Object.values((stableUrls as unknown as { added: Record<string, string[]> }).added).flat();
    expect(added.length).toBeGreaterThanOrEqual(14);
    expect(added.filter((url) => !urls.has(url)), 'a URL published by EX-1b was removed or renamed').toEqual([]);
  });

  it('every listed anchor is still a heading id of its page', async () => {
    const pages = new Map((await readDocsPages()).map((p) => [p.url, p]));
    const missing: string[] = [];
    let count = 0;
    for (const [url, ids] of Object.entries(stableUrls.anchors as Record<string, string[]>)) {
      for (const id of ids) {
        count += 1;
        if (!pages.get(url)?.structured.headings.some((h) => h.id === id)) missing.push(`${url}#${id}`);
      }
    }
    expect(count).toBeGreaterThanOrEqual(8);
    expect(missing, 'a published anchor was removed or renamed').toEqual([]);
  }, 60_000);

  it('the snapshot includes the anchors named in the EX-1 plan', () => {
    const anchors = stableUrls.anchors as Record<string, string[]>;
    expect(anchors['/docs/theming']).toEqual(expect.arrayContaining(['density', 'breakpoints']));
    expect(anchors['/docs/styling']).toContain('2-extending-the-recipe');
    expect(anchors['/docs/get-started']).toEqual(expect.arrayContaining(['machine-readable-spec', 'cli', 'frameworks']));
    expect(anchors['/docs/components/button']).toEqual(expect.arrayContaining(['customization', 'css-variables']));
  });
});

describe('the reference data the derived pages read', () => {
  it('exists, is the current schema and has the sections the pages need', () => {
    expect(referenceData.schema).toBe(1);
    expect(existsSync(resolve(dirname(CONTENT_ROOT), '..', '.generated', 'reference-data.json'))).toBe(true);
    for (const key of ['tokens', 'lintRules', 'sizeBudgets', 'contrast', 'clientEntries', 'components', 'categories'] as const) {
      expect(referenceData, key).toHaveProperty(key);
    }
  });
});
