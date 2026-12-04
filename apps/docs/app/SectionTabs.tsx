'use client';

import { useDocsLayout } from 'fumadocs-ui/layouts/docs';
import { isLayoutTabActive } from 'fumadocs-ui/layouts/shared';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useRef } from 'react';
import styles from './SectionTabs.module.css';

/**
 * Brings `link` inside the visible span of `nav`, horizontally only, without
 * animation. It keeps `scrollPaddingInline` of the nav as the margin, so the
 * neighbouring tab stays partly visible as a hint that the row scrolls. The move
 * is a plain `scrollLeft` delta, so it works in either writing direction, and it
 * never scrolls the page itself (a `scrollIntoView` call with `block: 'nearest'`
 * could, when the row is above the viewport).
 */
export function revealInline(nav: HTMLElement, link: HTMLElement): void {
  const navBox = nav.getBoundingClientRect();
  const linkBox = link.getBoundingClientRect();
  const style = getComputedStyle(nav);
  const start = parseFloat(style.scrollPaddingInlineStart) || 0;
  const end = parseFloat(style.scrollPaddingInlineEnd) || 0;
  // Physical edges: with a left-to-right row "start" is the left edge; a right-to-left row
  // would swap them, so the margins follow the direction.
  const rtl = style.direction === 'rtl';
  const leftMargin = rtl ? end : start;
  const rightMargin = rtl ? start : end;
  if (linkBox.left < navBox.left + leftMargin) {
    nav.scrollLeft += linkBox.left - (navBox.left + leftMargin);
  } else if (linkBox.right > navBox.right - rightMargin) {
    nav.scrollLeft += linkBox.right - (navBox.right - rightMargin);
  }
}

/**
 * Docs-owned section tabs, one link per root folder of the docs tree (Get
 * Started, Components, Styling, Theming and the tabs added after them).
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
 *
 * The row does not wrap and does not shrink its tabs: when they do not fit it
 * scrolls horizontally (a thin scrollbar, `overflow-x: auto`), every tab stays a
 * link in the tab order, and when the pathname changes (and on first render) the
 * active tab is scrolled into view by `revealInline`, so a deep link to a tab
 * that sits past the right edge still shows where you are. A tab that receives
 * keyboard focus is revealed the same way (on `focus`, which React delivers as
 * `focusin`), because Chromium leaves a focused tab clipped in this row; the
 * reveal moves `scrollLeft` only, in either writing direction.
 */
export function SectionTabs() {
  const { props } = useDocsLayout();
  const tabs = props.tabs;
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  // The LAST active tab wins (Fumadocs' own rule), so a nested root folder
  // beats its parent. `findLast` is ES2023 and not in this project's `lib`.
  const selected = useMemo(
    () => [...tabs].reverse().find((tab) => isLayoutTabActive(tab, pathname)),
    [tabs, pathname],
  );

  useEffect(() => {
    const nav = navRef.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (nav && active) revealInline(nav, active);
  }, [pathname, selected]);

  if (tabs.length === 0) return null;

  return (
    <nav ref={navRef} aria-label="Documentation sections" className={styles.nav}>
      {tabs.map((tab) => {
        const isSelected = selected === tab;
        if (tab.unlisted && !isSelected) return null;
        return (
          <Link
            key={tab.url}
            href={tab.url}
            className={styles.tab}
            aria-current={isSelected ? 'page' : undefined}
            onFocus={(event) => {
              if (navRef.current) revealInline(navRef.current, event.currentTarget);
            }}
          >
            {tab.title}
          </Link>
        );
      })}
    </nav>
  );
}
