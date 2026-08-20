import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import type { ReactNode } from 'react';
import { source } from '../../lib/source';
import { ThemeSwitcher } from '../ThemeSwitcher';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <DocsLayout
      tree={source.pageTree}
      nav={{ title: <span style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>Panux UI</span> }}
      // Swaps Fumadocs' own theme switch (next-themes, unrelated to
      // @panux-ui/react's ThemeProvider) for ours, in the same top-right
      // navbar slot — see app/ThemeSwitcher.tsx.
      themeSwitch={{ component: <ThemeSwitcher /> }}
      // Tab row (Get Started · Components · Styling · Theming) intentionally
      // NOT hardcoded here — `tabs` is left unset so DocsLayout falls back to
      // its own `getLayoutTabs(tree)` derivation (verified by reading
      // fumadocs-ui's dist/layouts/docs/index.js: `tabs: layoutTabs = _tabs`
      // then `if (layoutTabs !== false) return getLayoutTabs(tree)`), which
      // walks the page tree for folders whose meta.json sets `root: true`
      // (content/docs/{get-started,components,styling,theming}/meta.json) —
      // "one generated source drives both the sidebar and the tabs" per
      // .claude/context/architecture.md. Don't hand-list tabs here; add a
      // new tab by adding a new `root: true` folder instead.
      //
      // tabMode MUST be explicit: fumadocs-ui's DocsLayout only renders the
      // horizontal LayoutTabs strip when tabMode === 'top' (verified by
      // reading dist/layouts/docs/client.js:
      // `tabMode === "top" && tabs.length > 0 && jsx(LayoutTabs, ...)`).
      // The default is 'auto', which discards the computed tabs and shows
      // them only as a sidebar dropdown — never as the top nav row that
      // docs-page-pattern.md §1 requires.
      tabMode="top"
    >
      {children}
    </DocsLayout>
  );
}
