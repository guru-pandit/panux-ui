// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readDocsPages, type DocsPage } from '../lib/docsContent';

/**
 * Link guard (EX-1a). Every LITERAL internal link the site's authored files carry
 * must land on something that exists:
 *
 * - MDX under `content/docs`: markdown links `[text](/docs/...)`, `[text](#id)` and
 *   JSX `href="..."`, outside code fences and inline code.
 * - Non-test `.tsx` under `app`: `href="/..."` and `href={'/...'}` string literals.
 *   Template-literal hrefs (`href={`/docs/components/${slug}`}`) are SKIPPED: the
 *   target is built at run time from the registry and is covered by
 *   `component-registry.test.ts` (every slug has a page).
 *
 * A target is valid when it is a docs page URL (derived from `content/docs`), one
 * of the static routes below, or on the commented allowlist; a `#fragment` must be
 * a heading id of the target page (a same-page `#fragment` in MDX is checked
 * against that page). External links (`https:`, `mailto:`) are out of scope: this
 * test never touches the network.
 */

const APP_ROOT = resolve(process.cwd(), 'app');

/** Routes served by `app/` that are not docs pages. */
const STATIC_ROUTES = new Set(['/', '/llms.txt', '/panux.spec.json', '/panux.spec.schema.json']);

/**
 * Links that are allowed to point at something this test cannot resolve. Each entry
 * names the file, the target and why. Empty on purpose: add an entry only with a
 * reason and an owner, never to silence a broken link.
 */
const ALLOWLIST: ReadonlyArray<{ file: string; target: string; reason: string }> = [];

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return tsxFiles(full);
    return entry.endsWith('.tsx') && !/\.(test|a11y\.test)\.tsx$/.test(entry) ? [full] : [];
  });
}

/** MDX with fenced code blocks and inline code removed, so a link shown as an example is not checked. */
export function stripCode(markdown: string): string {
  return markdown.replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, '').replace(/`[^`\n]+`/g, '');
}

/** Literal internal link targets in MDX (`/path`, `/path#id` and `#id`). */
export function mdxLinkTargets(markdown: string): string[] {
  const text = stripCode(markdown);
  const targets: string[] = [];
  for (const match of text.matchAll(/\]\(\s*<?([^)\s>]+)>?[^)]*\)/g)) targets.push(match[1]!);
  for (const match of text.matchAll(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*(?:"([^"]*)"|'([^']*)')\s*\})/g)) {
    targets.push((match[1] ?? match[2] ?? match[3] ?? match[4])!);
  }
  return targets.filter((t) => t.startsWith('/') || t.startsWith('#'));
}

/** Literal internal `href` strings in a `.tsx` file; template literals are skipped. */
export function tsxLinkTargets(source: string): string[] {
  const targets: string[] = [];
  for (const match of source.matchAll(/\bhref\s*=\s*(?:"([^"]*)"|\{\s*(?:"([^"]*)"|'([^']*)')\s*\})/g)) {
    targets.push((match[1] ?? match[2] ?? match[3])!);
  }
  return targets.filter((t) => t.startsWith('/'));
}

interface Resolution {
  ok: boolean;
  why?: string;
}

function resolveTarget(target: string, from: DocsPage | null, pages: Map<string, DocsPage>): Resolution {
  const hashAt = target.indexOf('#');
  const withoutHash = hashAt === -1 ? target : target.slice(0, hashAt);
  const fragment = hashAt === -1 ? null : decodeURIComponent(target.slice(hashAt + 1));
  const path = withoutHash.split('?')[0]!.replace(/(.)\/$/, '$1');
  let page: DocsPage | undefined;
  if (path === '') {
    if (!from) return { ok: false, why: 'a same-page fragment outside an MDX page' };
    page = from;
  } else if (STATIC_ROUTES.has(path)) {
    return fragment ? { ok: false, why: `${path} is a static route, no heading ids to check ${fragment}` } : { ok: true };
  } else {
    page = pages.get(path);
    if (!page) return { ok: false, why: `no page at ${path}` };
  }
  if (fragment === null || fragment === '') return { ok: true };
  const ids = new Set(page.structured.headings.map((h) => h.id));
  return ids.has(fragment) ? { ok: true } : { ok: false, why: `${page.url} has no heading with id "${fragment}"` };
}

describe('the link scanners', () => {
  it('reads markdown links and JSX hrefs outside code, and ignores external and relative links', () => {
    const mdx = [
      'See [the guide](/docs/get-started#frameworks) and [here](#local) and [out](https://example.com/docs).',
      '<SectionCard href="/docs/styling" title="x" />',
      '<a href={"/docs/theming"}>x</a>',
      '[mail](mailto:a@b.c) [rel](./sibling) [angle](</docs/components/box>)',
      '`[inline](/docs/never)`',
      '```tsx',
      '<a href="/docs/never-either">x</a>',
      '```',
      '~~~',
      '[fenced](/docs/never-three)',
      '~~~',
    ].join('\n');
    expect(mdxLinkTargets(mdx)).toEqual(['/docs/get-started#frameworks', '#local', '/docs/components/box', '/docs/styling', '/docs/theming']);
  });

  it('reads literal tsx hrefs and skips template literals, expressions and fragments', () => {
    const tsx = [
      '<Link href="/docs/components/link">x</Link>',
      "<Link href={'/docs'}>x</Link>",
      '<Link href={`/docs/components/${slug}`}>x</Link>',
      '<Link href={entry.href}>x</Link>',
      '<a href="#top">x</a>',
      '<a href="https://example.com">x</a>',
    ].join('\n');
    expect(tsxLinkTargets(tsx)).toEqual(['/docs/components/link', '/docs']);
  });

  it('resolveTarget fails an unknown page, an unknown heading id and a fragment on a static route, and passes the rest', () => {
    const page = {
      url: '/docs/styling',
      structured: { headings: [{ id: 'one', content: 'One' }], contents: [] },
    } as unknown as DocsPage;
    const pages = new Map([[page.url, page]]);
    expect(resolveTarget('/docs/styling', null, pages).ok).toBe(true);
    expect(resolveTarget('/docs/styling/', null, pages).ok).toBe(true);
    expect(resolveTarget('/docs/styling?x=1#one', null, pages).ok).toBe(true);
    expect(resolveTarget('#one', page, pages).ok).toBe(true);
    expect(resolveTarget('/docs/nowhere', null, pages).ok).toBe(false);
    expect(resolveTarget('/docs/styling#two', null, pages).ok).toBe(false);
    expect(resolveTarget('#two', page, pages).ok).toBe(false);
    expect(resolveTarget('#one', null, pages).ok).toBe(false);
    expect(resolveTarget('/llms.txt', null, pages).ok).toBe(true);
    expect(resolveTarget('/llms.txt#x', null, pages).ok).toBe(false);
    expect(resolveTarget('/', null, pages).ok).toBe(true);
  });
});

describe('internal links in the authored files', () => {
  it('every literal link in the MDX resolves to a page and a heading id', async () => {
    const pages = await readDocsPages();
    const byUrl = new Map(pages.map((p) => [p.url, p]));
    const broken: string[] = [];
    let checked = 0;
    for (const page of pages) {
      for (const target of mdxLinkTargets(page.body)) {
        checked += 1;
        const result = resolveTarget(target, page, byUrl);
        const allowed = ALLOWLIST.some((a) => a.file === page.relativePath && a.target === target);
        if (!result.ok && !allowed) broken.push(`${page.relativePath}: ${target} (${result.why})`);
      }
    }
    expect(checked).toBeGreaterThan(100);
    expect(broken).toEqual([]);
  }, 60_000);

  it('every literal href in the non-test tsx resolves to a page and a heading id', async () => {
    const pages = await readDocsPages();
    const byUrl = new Map(pages.map((p) => [p.url, p]));
    const broken: string[] = [];
    let checked = 0;
    for (const file of tsxFiles(APP_ROOT)) {
      const rel = relative(process.cwd(), file).split(sep).join('/');
      for (const target of tsxLinkTargets(readFileSync(file, 'utf8'))) {
        checked += 1;
        const result = resolveTarget(target, null, byUrl);
        const allowed = ALLOWLIST.some((a) => a.file === rel && a.target === target);
        if (!result.ok && !allowed) broken.push(`${rel}: ${target} (${result.why})`);
      }
    }
    expect(checked).toBeGreaterThan(30);
    expect(broken).toEqual([]);
  }, 60_000);

  it('the allowlist carries a reason for every entry', () => {
    for (const entry of ALLOWLIST) expect(entry.reason.length).toBeGreaterThan(10);
  });
});
