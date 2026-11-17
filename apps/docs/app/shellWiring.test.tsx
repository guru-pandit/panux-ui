import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import RootLayout from './layout';

// next/font/google is resolved by Next's SWC transform, which vitest does not run.
vi.mock('next/font/google', () => {
  const font = (variable: string) => () => ({ variable, className: `${variable}-class` });
  return { Inter: font('inter-var'), Geist_Mono: font('mono-var') };
});


/**
 * Wiring guards for the docs shell files that cannot be rendered in jsdom
 * (`app/docs/layout.tsx` needs the generated page tree and DocsLayout;
 * `app/docs/[[...slug]]/page.tsx` is an async Server Component fed by the
 * content source). They are read as source, with each assertion naming the
 * regression it stops. app/fumadocsContract.test.ts covers the other side
 * (Fumadocs' dist still honours these hooks). Vitest runs with `apps/docs` as
 * the working directory.
 */
const read = (relative: string) =>
  readFileSync(resolve(process.cwd(), relative), 'utf8').replace(/\r\n/g, '\n');

describe('app/layout.tsx (rendered on the server)', () => {
  let html = '';
  beforeAll(() => {
    // next-themes reads matchMedia while rendering; jsdom has none.
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({ matches: false, addEventListener() {}, removeEventListener() {} }),
    );
    html = renderToStaticMarkup(
      <RootLayout>
        <p>page</p>
      </RootLayout>,
    );
  }, 30_000);
  afterAll(() => vi.unstubAllGlobals());

  it('renders the Panux ThemeProvider root, so DocsThemeBridge is mounted inside RootProvider', () => {
    expect(html).toContain('panux-ui-theme');
    expect(html).toMatch(/class="[^"]*panux-ui-theme[^"]*"/);
    expect(html).toContain('<p>page</p>');
  });

  it('puts the RTL-preview pre-paint script in <head> and sets no <html dir>', () => {
    const head = /<head>([\s\S]*?)<\/head>/.exec(html)?.[1] ?? '';
    expect(head).toContain('panux-docs-preview-dir');
    expect(html).not.toMatch(/<html[^>]*\sdir=/);
    expect(html).toMatch(/<html[^>]*lang="en"/);
  });
});

describe('app/layout.tsx source', () => {
  const layout = read('app/layout.tsx');

  it('nests DocsThemeBridge inside RootProvider with the shared theme option', () => {
    expect(layout).toMatch(
      /<RootProvider\s+theme=\{rootProviderTheme\}[\s\S]*?>\s*<DocsThemeBridge>\{children\}<\/DocsThemeBridge>\s*<\/RootProvider>/,
    );
  });

  it('hands RootProvider the lazy PanuxSearchDialog, preload off, and the static /api/search index', () => {
    expect(layout).toContain("from './components/PanuxSearchDialogLazy'");
    expect(layout).toMatch(
      /search=\{\{\s*SearchDialog: PanuxSearchDialogLazy,\s*preload: false,\s*options: \{ api: '\/api\/search' \},?\s*\}\}/,
    );
  });

  it('the layout reaches the search dialog only through the lazy boundary (no static import of the dialog module)', () => {
    expect(layout).not.toMatch(/from ['"]\.\/components\/PanuxSearchDialog['"]/);
    expect(layout).not.toMatch(/from ['"]fumadocs-ui\/components\/dialog/);
    const lazy = read('app/components/PanuxSearchDialogLazy.tsx');
    expect(lazy.trimStart().startsWith("'use client'")).toBe(true);
    expect(lazy).toMatch(/createLazySearchDialog\(\(\) =>\s*import\('\.\/PanuxSearchDialog'\)\)/);
    // A type-only import is erased at build time; a value import would defeat the boundary.
    expect(lazy).not.toMatch(/^import (?!type\b).* from '\.\/PanuxSearchDialog'/m);
  });

  it('does not add a second theme system (no Panux ThemeScript or uncontrolled ThemeProvider)', () => {
    expect(layout).not.toMatch(/<ThemeScript/);
    expect(layout).not.toMatch(/<ThemeProvider/);
    expect(layout).toContain('suppressHydrationWarning');
  });
});

describe('app/docs/layout.tsx source', () => {
  const layout = read('app/docs/layout.tsx');

  it('keeps tabMode="top" (so the desktop sidebar adds no second tab dropdown beside SectionTabs)', () => {
    expect(layout).toMatch(/tabMode="top"/);
  });

  it('renders SectionTabs as a DocsLayout child, before the page', () => {
    expect(layout).toMatch(/<SectionTabs \/>\s*\{children\}/);
  });

  it('puts both ThemeSwitcher and PreviewDirectionToggle in the themeSwitch slot', () => {
    expect(layout).toMatch(
      /themeSwitch=\{\{\s*component: \(\s*<>\s*<ThemeSwitcher \/>\s*<PreviewDirectionToggle \/>\s*<\/>\s*\),/,
    );
  });

  it('does not hardcode tabs (the page tree stays the single source)', () => {
    expect(layout).not.toMatch(/\btabs=\{/);
  });
});

describe('app/docs/[[...slug]]/page.tsx source', () => {
  const page = read('app/docs/[[...slug]]/page.tsx');

  it('makes the article the single main landmark and names the desktop TOC rail via its heading', () => {
    expect(page).toMatch(/\brole="main"/);
    expect(page).toContain(
      "tableOfContent={{ container: { role: 'navigation', 'aria-labelledby': 'toc-title' } }}",
    );
  });

  it('renders the mobile popover through the nav-wrapping DocsTocPopover', () => {
    expect(page).toContain('tableOfContentPopover={{ component: <DocsTocPopover /> }}');
  });

  it('builds the code-block mapping per render inside the component, never at module scope', () => {
    expect(page).toMatch(/pre: createDocsPre\(\)/);
    const moduleScope = page.slice(0, page.indexOf('export default async function Page'));
    expect(moduleScope).not.toContain('createDocsPre()');
    expect(page).toMatch(/table: DocsTable/);
  });
});

describe('docs CSS bridges', () => {
  it('preview-direction.css targets only the Example preview pane, under the opt-in html attribute', () => {
    const css = read('app/preview-direction.css').replace(/\/\*[\s\S]*?\*\//g, '');
    const rules = css.match(/[^{}]+\{[^}]*\}/g) ?? [];
    expect(rules).toHaveLength(1);
    expect(rules[0]!.replace(/\s+/g, ' ').trim()).toBe(
      "html[data-docs-preview-dir='rtl'] [data-docs-preview-pane] { direction: rtl; }",
    );
  });

  it('fumadocs-theme.css hides only the un-landmarked LayoutTabs strip and scopes the palette mapping to the three html theme classes (never a bare :root)', () => {
    const css = read('app/fumadocs-theme.css').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css).toMatch(
      /#nd-docs-layout > \[class\*='\[grid-area:main\]'\]\[class\*='items-end'\]\s*\{\s*display: none;\s*\}/,
    );
    expect(css).toMatch(/html\.light,\s*html\.contrast\s*\{[^}]*--color-fd-background:/);
    expect(css).toMatch(/html\.dark\s*\{[^}]*--color-fd-background:/);
    expect(css).toMatch(
      /:root:not\(\.light\):not\(\.dark\):not\(\.contrast\)\s*\{\s*--color-fd-muted-foreground:/,
    );
    expect(css).not.toMatch(/^:root,/m);
  });
});

describe('stale theme-wiring claims', () => {
  const files = [
    'app/layout.tsx',
    'app/docsTheme.ts',
    'app/DocsThemeBridge.tsx',
    'app/ThemeSwitcher.tsx',
    'app/fumadocs-theme.css',
    'app/docs/layout.tsx',
    'app/components/PageHeaderControls.module.css',
  ];
  it.each(files)(
    '%s no longer claims two unsynced theme systems or a light-only chrome',
    (file) => {
      const text = read(file);
      expect(text).not.toMatch(/two theme systems/i);
      expect(text).not.toMatch(/isn't (wired|driven)|not wired|unsynced|isn't driven by/i);
      expect(text).not.toMatch(/chrome (only ever|stays) (renders? )?light/i);
    },
  );
});

describe('live demos inside the docs article', () => {
  // The article carries role="main" (app/docs/[[...slug]]/page.tsx), so a demo
  // that renders its own main landmark makes axe report landmark-no-duplicate-main,
  // landmark-main-is-top-level and landmark-unique on that page. Found live on
  // /docs/components/container, where a demo used <Box as="main">.
  const demoFiles = readdirSync(resolve(process.cwd(), 'app/components'))
    .filter((name) => /Demos\.tsx$/.test(name))
    .map((name) => `app/components/${name}`);

  it('finds the demo files this guard is meant to cover', () => {
    expect(demoFiles).toEqual(
      expect.arrayContaining(['app/components/ComponentDemos.tsx', 'app/components/LinkDemos.tsx']),
    );
  });

  it.each(demoFiles)(
    '%s renders no main landmark (no <main>, as="main" or role="main")',
    (file) => {
      const text = read(file);
      expect(text).not.toMatch(/<main[\s>]/);
      expect(text).not.toMatch(/\bas=["']main["']/);
      expect(text).not.toMatch(/\brole=["']main["']/);
    },
  );
});
