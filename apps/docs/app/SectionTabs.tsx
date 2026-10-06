'use client';

import { useDocsLayout } from 'fumadocs-ui/layouts/docs';
import { isLayoutTabActive } from 'fumadocs-ui/layouts/shared';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMemo } from 'react';
import styles from './SectionTabs.module.css';

/**
 * Docs-owned section tabs (Get Started, Components, Styling, Theming).
 * Fumadocs renders the same tabs as a plain `<div>` strip with no landmark,
 * which axe reports under `region`; that strip is hidden in
 * `fumadocs-theme.css` and this `<nav aria-label="Documentation sections">`
 * takes its place, reading the tabs Fumadocs derives from the page tree
 * (`useDocsLayout().props.tabs`) and its own active-tab rule
 * (`isLayoutTabActive`), so there is still one source for both the sidebar
 * and the tabs.
 *
 * Must render as a child of `DocsLayout` (that is where `useDocsLayout`'s
 * context exists; Fumadocs throws a clear error otherwise). It is placed in
 * the grid's `main` area by `SectionTabs.module.css`. The active tab carries
 * `aria-current="page"`. Hidden below `md`, like Fumadocs' own strip.
 */
export function SectionTabs() {
  const { props } = useDocsLayout();
  const tabs = props.tabs;
  const pathname = usePathname();
  // The LAST active tab wins (Fumadocs' own rule), so a nested root folder
  // beats its parent. `findLast` is ES2023 and not in this project's `lib`.
  const selected = useMemo(
    () => [...tabs].reverse().find((tab) => isLayoutTabActive(tab, pathname)),
    [tabs, pathname],
  );

  if (tabs.length === 0) return null;

  return (
    <nav aria-label="Documentation sections" className={styles.nav}>
      {tabs.map((tab) => {
        const isSelected = selected === tab;
        if (tab.unlisted && !isSelected) return null;
        return (
          <Link
            key={tab.url}
            href={tab.url}
            className={styles.tab}
            aria-current={isSelected ? 'page' : undefined}
          >
            {tab.title}
          </Link>
        );
      })}
    </nav>
  );
}
