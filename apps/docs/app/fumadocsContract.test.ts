import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Canary for the installed `fumadocs-ui` `dist` markup this app depends on.
 *
 * `app/docs/[[...slug]]/page.tsx`, `app/docs/layout.tsx`, `app/layout.tsx`,
 * `app/SectionTabs.tsx`, `app/DocsThemeBridge.tsx`, `app/fumadocs-theme.css`,
 * `app/components/DocsTocPopover.tsx` and `app/components/mdxElements.tsx` reach into Fumadocs through props and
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
});
