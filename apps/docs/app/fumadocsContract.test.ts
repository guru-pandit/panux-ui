import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Canary for the installed `fumadocs-ui` `dist` markup this app depends on.
 *
 * `app/docs/[[...slug]]/page.tsx`, `app/docs/layout.tsx`, `app/layout.tsx`,
 * `app/SectionTabs.tsx`, `app/DocsThemeBridge.tsx`, `app/fumadocs-theme.css`,
 * `app/components/DocsTocPopover.tsx`, `app/components/mdxElements.tsx` and
 * `app/components/PanuxSearchDialog.tsx` (plus `app/api/search/route.ts`) reach into Fumadocs through props and
 * class names that are not a published contract. Fumadocs versions are
 * deliberately NOT pinned (the project accepts caret ranges); this test is
 * the alarm instead: after a bump it reads the installed files and fails
 * naming the assumption that moved, rather than letting axe or the layout
 * regress silently.
 *
 * It reads source text on purpose (a jsdom render cannot reproduce the real
 * grid, TOC, or popover). Each assertion names the file it covers.
 */
// Vitest runs with `apps/docs` as the working directory (see vitest.config.ts).
const dist = (relative: string) =>
  readFileSync(resolve(process.cwd(), 'node_modules/fumadocs-ui/dist', relative), 'utf8');
const coreDist = (relative: string) =>
  readFileSync(resolve(process.cwd(), 'node_modules/fumadocs-core/dist', relative), 'utf8');

describe('fumadocs-ui contract', () => {
  it('DocsPage forwards unknown props to the article container (role="main")', () => {
    const page = dist('layouts/docs/page/index.js');
    expect(page).toMatch(/\.\.\.containerProps\s*}\s*=\s*\{\}|\.\.\.containerProps\s*\}\)/);
    expect(page).toMatch(/slots\.container,\s*\{\s*\.\.\.containerProps/);
    const container = dist('layouts/docs/page/slots/container.js');
    expect(container).toContain('jsx("article"');
    expect(container).toMatch(/id: "nd-page"[\s\S]*\.\.\.props/);
    expect(container).toContain('[grid-area:main]');
  });

  it('DocsPage passes tableOfContent.container through to the desktop TOC and renders tableOfContentPopover.component in place of its popover', () => {
    const page = dist('layouts/docs/page/index.js');
    expect(page).toContain('tableOfContent: {');
    expect(page).toContain('...tocProps');
    expect(page).toContain('tableOfContentPopover: {');
    expect(page).toContain('...tocPopoverProps');
    const toc = dist('layouts/docs/page/slots/toc.js');
    // desktop rail: `<div id="nd-toc" {...container}>`
    expect(toc).toMatch(/id: "nd-toc",\s*\.\.\.container/);
    // mobile popover: `component` replaces it, and TOCPopover is a public export
    expect(page).toContain('tocPopoverProps.component ??');
    expect(toc).toMatch(/export \{[^}]*TOCPopover/);
    // ...which still places itself in the toc-popover grid area, hidden from xl up
    expect(toc).toContain('[grid-area:toc-popover]');
    // anchored to the popover's own className: `max-xl:hidden` on the desktop rail also contains "xl:hidden"
    expect(toc).toMatch(/\[grid-area:toc-popover\][^"]*\sxl:hidden/);
  });

  it('the desktop TOC heading keeps id="toc-title" (aria-labelledby target) and the popover keeps its own <header>', () => {
    const toc = dist('layouts/docs/page/slots/toc.js');
    expect(toc).toContain('id: "toc-title"');
    expect(toc).toMatch(/jsxs?\("header"/);
  });

  it('the popover trigger keeps data-toc-popover-trigger and its ProgressCircle keeps role="progressbar" (DocsTocPopover hides it)', () => {
    const toc = dist('layouts/docs/page/slots/toc.js');
    // outer container DocsTocPopover wraps
    expect(toc).toContain('"data-toc-popover": ""');
    // the trigger carries the marker DocsTocPopover's selector starts from...
    expect(toc).toContain('"data-toc-popover-trigger": ""');
    // ...and renders the ring inside it (the trigger's children, not elsewhere)
    expect(toc).toMatch(/"data-toc-popover-trigger": ""[\s\S]{0,300}jsx\(ProgressCircle/);
    // ...whose svg is the role="progressbar" element the selector ends on
    expect(toc).toMatch(/function ProgressCircle[\s\S]*role: "progressbar"/);
  });

  it('LayoutTabs keeps the `items-end` and `[grid-area:main]` classes the hide rule targets, and tabMode="top" still renders it', () => {
    const client = dist('layouts/docs/client.js');
    expect(client).toContain('items-end');
    expect(client).toContain('[grid-area:main]');
    expect(client).toMatch(/tabMode === "top" && tabs\.length > 0/);
    const css = readFileSync(resolve(process.cwd(), 'app/fumadocs-theme.css'), 'utf8');
    expect(css).toContain("#nd-docs-layout > [class*='[grid-area:main]'][class*='items-end']");
  });

  it('useDocsLayout().props exposes `tabs`, and isLayoutTabActive is exported from layouts/shared', () => {
    const client = dist('layouts/docs/client.js');
    expect(client).toMatch(/props: \{\s*tabMode,\s*tabs,/);
    expect(client).toMatch(/export \{[^}]*useDocsLayout/);
    const docs = dist('layouts/docs/index.js');
    expect(docs).toMatch(/export \{[^}]*useDocsLayout/);
    const shared = dist('layouts/shared/index.js');
    expect(shared).toMatch(/export \{[^}]*isLayoutTabActive/);
  });

  it('the docs grid keeps the single "main" row and `#nd-docs-layout` id the tab placement relies on', () => {
    const container = dist('layouts/docs/slots/container.js');
    expect(container).toContain('id: "nd-docs-layout"');
    expect(container).toContain('"sidebar sidebar main toc toc"');
  });

  it('provider/base re-exports next-themes useTheme and spreads the `theme` option onto its ThemeProvider', () => {
    const base = dist('provider/base.js');
    expect(base).toMatch(/export \{[^}]*\buseTheme\b/);
    expect(base).toContain('attribute: "class"');
    expect(base).toContain('...theme');
    expect(base).toMatch(/theme\?\.enabled !== false/);
  });

  it('CodeBlock keeps role="region", tabIndex 0 and the viewportProps hook on its scroller', () => {
    const codeblock = dist('components/codeblock.js');
    // the spread itself, not `...viewportProps.style` further down
    expect(codeblock).toMatch(/\.\.\.viewportProps,/);
    expect(codeblock).toContain('role: "region"');
    expect(codeblock).toContain('tabIndex: 0');
  });

  it('the default MDX `table` mapping is still a bare overflow wrapper that DocsTable replaces', () => {
    const mdx = dist('mdx.js');
    expect(mdx).toContain('overflow-auto prose-no-margin');
  });

  it('SearchDialogContent spreads consumer props (onOpenAutoFocus, onCloseAutoFocus) onto the Radix DialogContent', () => {
    const search = dist('components/dialog/search.js');
    // `props` comes after the default `aria-describedby`, so the handlers reach DialogContent...
    expect(search).toMatch(/function SearchDialogContent\(\{ children, \.\.\.props \}\)/);
    expect(search).toMatch(/jsxs\(DialogContent, \{\s*"aria-describedby": void 0,\s*\.\.\.props,/);
    // ...which is Radix's DialogContent: PanuxSearchDialog's focus return depends on its
    // onCloseAutoFocus (Radix's own handler focuses a Trigger this dialog does not have).
    expect(search).toContain('from "@radix-ui/react-dialog"');
  });

  it('SearchDialogOverlay forwards consumer props (the data-docs-search hook) onto the Radix DialogOverlay', () => {
    const search = dist('components/dialog/search.js');
    expect(search).toMatch(/function SearchDialogOverlay\(props\)[\s\S]*?jsx\(DialogOverlay, \{\s*\.\.\.props,/);
  });

  it('SearchDialogInput spreads consumer props (role, aria-*) onto the input', () => {
    const search = dist('components/dialog/search.js');
    expect(search).toMatch(/function SearchDialogInput\(props\)[\s\S]*?jsx\("input", \{\s*\.\.\.props,\s*value: search,/);
  });

  it('SearchDialogList takes an Item render prop, an Empty renderer and spreads the rest onto its root', () => {
    const search = dist('components/dialog/search.js');
    expect(search).toMatch(/function SearchDialogList\(\{ items = null, Empty = [\s\S]*?Item = [\s\S]*?\.\.\.props \}\)/);
    // Item is called as a plain function with { item, onClick } inside the list's context...
    expect(search).toMatch(/Item\(\{\s*item,\s*onClick: \(\) => onSelect\(item\)\s*\}\)/);
    // ...so useSearchList().active is readable from a component the Item returns.
    expect(search).toMatch(/export \{[^}]*\buseSearchList\b/);
    expect(search).toMatch(/jsx\("div", \{\s*\.\.\.props,\s*ref,\s*"data-empty": items === null,/);
  });

  it('SearchDialogList renders its overflow scroller as the first child of the wrapper that receives the list props', () => {
    const search = dist('components/dialog/search.js');
    expect(search).toMatch(
      /jsx\("div", \{\s*\.\.\.props,\s*ref,[\s\S]*?children: \/\* @__PURE__ \*\/ jsx\("div", \{\s*className: cn\("w-full flex flex-col overflow-y-auto max-h-\[460px\] p-1"/,
    );
  });

  it('SearchDialogListItem lets consumer props override aria-selected', () => {
    const search = dist('components/dialog/search.js');
    // The default is set BEFORE the `...props` spread, so role="option" and a consumer aria-selected win.
    expect(search).toMatch(/"aria-selected": active,[\s\S]*?onPointerMove: \(\) => setActive\(item\.id\),\s*\.\.\.props,/);
    expect(search).toMatch(/jsx\("button", \{\s*type: "button"/);
  });

  it('RootProvider forwards search.SearchDialog and search.options to the SearchProvider', () => {
    const base = dist('provider/base.js');
    expect(base).toMatch(/jsx\(SearchProvider, \{\s*\.\.\.search,/);
    const context = dist('contexts/search.js');
    expect(context).toMatch(/function SearchProvider\(\{ SearchDialog = DefaultSearchDialog,/);
    expect(context).toMatch(/jsx\(SearchDialog, \{\s*open: isOpen,\s*onOpenChange: setIsOpen,\s*links,\s*\.\.\.options/);
  });

  it('the static search client defaults to /api/search, the path app/api/search/route.ts serves', () => {
    expect(coreDist('search/client/orama-static.js')).toContain('from = join(BASE_PATH, "/api/search")');
    const route = readFileSync(resolve(process.cwd(), 'app/api/search/route.ts'), 'utf8');
    expect(route).toContain('export async function GET()');
    const layout = readFileSync(resolve(process.cwd(), 'app/layout.tsx'), 'utf8');
    expect(layout).toContain("api: '/api/search'");
  });

  it('the sidebar search triggers keep the data-search and data-search-full markers PanuxSearchDialog falls back to', () => {
    const trigger = dist('layouts/shared/slots/search-trigger.js');
    expect(trigger).toContain('"data-search": ""');
    expect(trigger).toContain('"data-search-full": ""');
    expect(trigger).toContain('setOpenSearch(true)');
  });

  it('the search dialog animates its content, overlay and list height through the utilities the reduced-motion rule overrides', () => {
    const search = dist('components/dialog/search.js');
    expect(search).toContain('data-[state=open]:animate-fd-dialog-in');
    expect(search).toContain('data-[state=closed]:animate-fd-dialog-out');
    expect(search).toContain('data-[state=open]:animate-fd-fade-in');
    expect(search).toContain('transition-[height]');
    const css = readFileSync(resolve(process.cwd(), 'app/fumadocs-theme.css'), 'utf8').replace(/\r\n/g, '\n');
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{\s*\[data-docs-search\] \{\s*animation: none;\s*transition: none;/,
    );
    const component = readFileSync(resolve(process.cwd(), 'app/components/PanuxSearchDialog.tsx'), 'utf8');
    expect(component.match(/data-docs-search="(overlay|content|list)"/g)).toHaveLength(3);
  });

  it('SearchProvider mounts its dialog only after the first open when preload is false', () => {
    const context = dist('contexts/search.js');
    expect(context).toContain('useState(preload ? false : void 0)');
    expect(context).toMatch(/isOpen !== void 0 && \/\* @__PURE__ \*\/ jsx\(SearchDialog,/);
    expect(context).toContain('setIsOpen((open) => !open)');
  });

  it('the active search result is told apart from the others only by a background, so forced colors needs its own outline', () => {
    const search = dist('components/dialog/search.js');
    // Fumadocs marks the active row with a background utility alone (no border or outline)...
    expect(search).toContain('active && "bg-fd-accent text-fd-accent-foreground"');
    expect(search).not.toMatch(/active && "[^"]*(outline|border|ring)/);
    // ...which forced-colors mode replaces with Canvas, so the docs stylesheet adds the outline.
    const css = readFileSync(resolve(process.cwd(), 'app/fumadocs-theme.css'), 'utf8').replace(/\r\n/g, '\n');
    expect(css).toMatch(
      /@media \(forced-colors: active\) \{\s*\[data-docs-search='list'\] \[role='option'\]\[aria-selected='true'\] \{\s*outline: 2px solid Highlight;/,
    );
  });

  it('the active search result breadcrumb takes the accent foreground so it clears 4.5:1 on the highlight', () => {
    const search = dist('components/dialog/search.js');
    // The row highlight and the breadcrumb classes the override targets.
    expect(search).toContain('active && "bg-fd-accent text-fd-accent-foreground"');
    expect(search).toContain('text-fd-muted-foreground text-xs empty:hidden');
    const css = readFileSync(resolve(process.cwd(), 'app/fumadocs-theme.css'), 'utf8').replace(/\r\n/g, '\n');
    expect(css).toContain(
      "[data-docs-search='list'] [role='option'][aria-selected='true'] .text-fd-muted-foreground {\n  color: var(--color-fd-accent-foreground);",
    );
  });
});

describe('fumadocs palette bridge (app/fumadocs-theme.css)', () => {
  type Theme = 'light' | 'dark' | 'contrast';
  const themes: Theme[] = ['light', 'dark', 'contrast'];

  const bridgeCss = readFileSync(resolve(process.cwd(), 'app/fumadocs-theme.css'), 'utf8').replace(/\r\n/g, '\n');
  // The compiled token contract, one `--panux-*: #hex` map per theme.
  const tokenCss = readFileSync(resolve(process.cwd(), '../../packages/tokens/dist/index.css'), 'utf8');
  const tokens: Record<Theme, Record<string, string>> = { light: {}, dark: {}, contrast: {} };
  for (const m of tokenCss.matchAll(
    /\.panux-ui-theme(?:\[data-theme=(\w+)\]|:not\(\[data-theme\]\))[^{]*\{([^}]*)\}/g,
  )) {
    const theme = (m[1] ?? 'light') as Theme;
    for (const d of m[2]!.matchAll(/--panux-([\w-]+):\s*(#[0-9a-fA-F]{6})/g)) {
      tokens[theme][d[1]!] = d[2]!.toLowerCase();
    }
  }

  // The `--color-fd-*` blocks, keyed by selector, as { name: { value, token } }.
  type Decl = { value: string; token: string };
  const blocks: Record<string, Record<string, Decl>> = {};
  for (const m of bridgeCss.matchAll(
    /\n(html\.light,\nhtml\.contrast|html\.contrast|html\.dark) \{([^}]*)\}/g,
  )) {
    const decls: Record<string, Decl> = {};
    for (const d of m[2]!.matchAll(/--color-fd-([\w-]+):\s*(#[0-9a-fA-F]{6});\s*\/\*\s*--panux-([\w-]+)/g)) {
      decls[d[1]!] = { value: d[2]!.toLowerCase(), token: d[3]! };
    }
    blocks[m[1]!] = decls;
  }
  const shared = blocks['html.light,\nhtml.contrast']!;
  const effective: Record<Theme, Record<string, Decl>> = {
    light: shared,
    dark: blocks['html.dark']!,
    contrast: { ...shared, ...blocks['html.contrast'] },
  };

  const channel = (hex: string, i: number) => {
    const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const luminance = (hex: string) => 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2);
  const ratio = (a: string, b: string) => {
    const [x, y] = [luminance(a), luminance(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  /** `fg` painted at `alpha` over `bg`, as an opaque hex. */
  const blend = (fg: string, bg: string, alpha: number) =>
    '#' +
    [0, 1, 2]
      .map((i) =>
        Math.round(
          parseInt(fg.slice(1 + i * 2, 3 + i * 2), 16) * alpha + parseInt(bg.slice(1 + i * 2, 3 + i * 2), 16) * (1 - alpha),
        )
          .toString(16)
          .padStart(2, '0'),
      )
      .join('');

  it('maps every --color-fd-* variable on html.light, html.dark and html.contrast', () => {
    const required = [
      'background', 'foreground', 'muted', 'muted-foreground', 'card', 'card-foreground', 'popover',
      'popover-foreground', 'border', 'primary', 'primary-foreground', 'secondary', 'secondary-foreground',
      'accent', 'accent-foreground', 'ring', 'error', 'success', 'warning', 'info', 'idea',
    ];
    for (const theme of themes) {
      for (const name of required) expect(effective[theme][name], `${theme}: --color-fd-${name}`).toBeDefined();
    }
  });

  it('every --color-fd-* value mirrors the Panux token it names, in all three themes', () => {
    for (const theme of themes) {
      for (const [name, decl] of Object.entries(effective[theme])) {
        expect(tokens[theme][decl.token], `${theme}: token --panux-${decl.token} exists`).toBeDefined();
        expect(decl.value, `${theme}: --color-fd-${name} vs --panux-${decl.token}`).toBe(tokens[theme][decl.token]);
      }
    }
  });

  it('keeps teal as the only interactive accent and never maps pink', () => {
    for (const theme of themes) {
      expect(effective[theme].primary!.token).toBe('accent-text');
      expect(effective[theme].ring!.token).toBe('focusring');
      for (const decl of Object.values(effective[theme])) expect(decl.token).not.toMatch(/pink|magenta/);
    }
  });

  it('every documented chrome pairing meets its WCAG threshold in all three themes', () => {
    for (const theme of themes) {
      const c = (name: string) => effective[theme][name]!.value;
      const check = (fg: string, bg: string, min = 4.5) =>
        expect(ratio(c(fg), c(bg)), `${theme}: ${fg} on ${bg}`).toBeGreaterThanOrEqual(min);
      for (const surface of ['background', 'muted', 'card', 'popover', 'accent']) {
        check('foreground', surface);
        check('muted-foreground', surface);
        check('primary', surface);
        check('ring', surface, 3);
      }
      check('card-foreground', 'card');
      check('popover-foreground', 'popover');
      check('secondary-foreground', 'secondary');
      check('accent-foreground', 'accent');
      check('primary-foreground', 'primary');
      for (const status of ['error', 'success', 'warning', 'info', 'idea']) {
        check(status, 'background');
        check(status, 'card');
      }
      // Alpha pairings, composited the way Fumadocs paints them.
      expect(
        ratio(c('muted-foreground'), blend(c('secondary'), c('background'), 0.5)),
        `${theme}: muted-foreground on secondary/50`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        ratio(c('primary'), blend(c('primary'), c('background'), 0.1)),
        `${theme}: primary on primary/10`,
      ).toBeGreaterThanOrEqual(4.5);
      // The active sidebar item: text-fd-primary on bg-fd-primary/10 over the sidebar's card surface.
      expect(
        ratio(c('primary'), blend(c('primary'), c('card'), 0.1)),
        `${theme}: primary on primary/10 over card (active nav)`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });
});
