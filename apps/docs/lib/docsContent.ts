import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { structure, type StructuredData } from 'fumadocs-core/mdx-plugins';
import { parseFrontmatter } from '../scripts/lib/frontmatter.mjs';

/**
 * Reads the real MDX under `content/docs` for the docs guards (the IA, link and
 * search tests). Tests only: nothing in the site imports this file. The page
 * model is the same one the site builds from, minus the MDX compile: the URL the
 * file maps to, its flat frontmatter, its body, the heading ids Fumadocs'
 * `structure()` extracts and a TOC derived from the heading lines.
 */

export const CONTENT_ROOT = resolve(process.cwd(), 'content', 'docs');

export interface DocsPageFile {
  /** Absolute path of the `.mdx` file. */
  file: string;
  /** Path under `content/docs` with forward slashes, for example `components/button.mdx`. */
  relativePath: string;
  /** The page URL, for example `/docs/components/button`; `index.mdx` maps to its folder. */
  url: string;
  /** Flat frontmatter fields as strings. */
  frontmatter: Record<string, string>;
  /** The MDX after the frontmatter block. */
  body: string;
}

export interface DocsPage extends DocsPageFile {
  structured: StructuredData;
  /** `{ url: '#id', depth }` per heading line outside a code fence (a `##` is depth 2). */
  toc: Array<{ url: string; depth: number }>;
}

function mdxFilesIn(dir: string): string[] {
  return readdirSync(dir)
    .sort()
    .flatMap((entry) => {
      const full = join(dir, entry);
      return statSync(full).isDirectory() ? mdxFilesIn(full) : entry.endsWith('.mdx') ? [full] : [];
    });
}

/** `content/docs/components/button.mdx` to `/docs/components/button`; an `index.mdx` is its folder's URL. */
export function urlForContentFile(file: string, root: string = CONTENT_ROOT): string {
  const parts = relative(root, file).split(sep);
  const last = parts.pop()!.replace(/\.mdx$/, '');
  if (last !== 'index') parts.push(last);
  return ['/docs', ...parts].join('/');
}

/** Every `.mdx` page, in path order, without the structure pass (cheap: no MDX parsing). */
export function readDocsPageFiles(root: string = CONTENT_ROOT): DocsPageFile[] {
  return mdxFilesIn(root).map((file) => {
    const source = readFileSync(file, 'utf8');
    const front = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(source);
    return {
      file,
      relativePath: relative(root, file).split(sep).join('/'),
      url: urlForContentFile(file, root),
      frontmatter: parseFrontmatter(source) as Record<string, string>,
      body: source.slice(front?.[0].length ?? 0),
    };
  });
}

/**
 * The TOC entries Fumadocs would produce for an MDX source: one per heading line
 * outside a code fence, paired in order with the ids `structure()` extracted from
 * the same source. Throws when the counts differ (a heading written inside JSX
 * has an id but no heading line), because then the depths cannot be trusted.
 */
export function tocFromMarkdown(
  markdown: string,
  headings: ReadonlyArray<{ id: string }>,
): Array<{ url: string; depth: number }> {
  const depths: number[] = [];
  let fenced = false;
  for (const line of markdown.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) fenced = !fenced;
    else if (!fenced) {
      const match = /^(#{1,6})\s+\S/.exec(line);
      if (match) depths.push(match[1]!.length);
    }
  }
  if (depths.length !== headings.length) {
    throw new Error(`toc: ${depths.length} heading lines but ${headings.length} structured headings`);
  }
  return headings.map((heading, i) => ({ url: `#${heading.id}`, depth: depths[i]! }));
}

/** Every page with its structured data; the structure pass is the same one the search index uses. */
export async function readDocsPages(root: string = CONTENT_ROOT): Promise<DocsPage[]> {
  return Promise.all(
    readDocsPageFiles(root).map(async (pageFile) => {
      const structured = await structure(pageFile.body);
      return { ...pageFile, structured, toc: tocFromMarkdown(pageFile.body, structured.headings) };
    }),
  );
}
