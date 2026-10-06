import Image from 'next/image';
import logoMark from '../../public/brand/logo-mark.png';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import type { ReactNode } from 'react';
import { source } from '../../lib/source';
import { PreviewDirectionToggle } from '../PreviewDirectionToggle';
import { SectionTabs } from '../SectionTabs';
import { ThemeSwitcher } from '../ThemeSwitcher';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <DocsLayout
      tree={source.pageTree}
      nav={{
        title: (
          // The mark is decorative: the visible "Panux UI" text beside it is the link's name.
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              whiteSpace: 'nowrap',
              fontWeight: 600,
            }}
          >
            <Image src={logoMark} alt="" width={24} height={24} />
            Panux UI
          </span>
        ),
      }}
      // Replaces Fumadocs' own theme switch, which is never rendered, with ours
      // (see app/ThemeSwitcher.tsx). Ours writes the same next-themes state
      // (see app/DocsThemeBridge.tsx), and offers no "system" option.
      // DocsLayout's own header is `md:hidden`, so this slot renders in the
      // sidebar footer on desktop and the drawer header on mobile — there is
      // no top-right navbar. The RTL toggle sits beside the switcher: it flips
      // only the Example preview panes (see app/PreviewDirectionToggle.tsx).
      themeSwitch={{
        component: (
          <>
            <ThemeSwitcher />
            <PreviewDirectionToggle />
          </>
        ),
      }}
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
      // tabMode is kept explicit as 'top'. `useDocsLayout().props.tabs` is
      // filled whenever `tabs !== false`, whatever the mode (verified by
      // reading fumadocs-ui's dist/layouts/docs/index.js and client.js), so
      // the mode is not what feeds <SectionTabs />. What it decides is the
      // rendering: 'top' renders Fumadocs' own LayoutTabs strip (un-landmarked,
      // hidden in app/fumadocs-theme.css and replaced by <SectionTabs />, a
      // labelled <nav> over the same tabs), while the default 'auto' would
      // instead add a second tab switcher as a dropdown in the desktop sidebar.
      tabMode="top"
    >
      <SectionTabs />
      {children}
    </DocsLayout>
  );
}
