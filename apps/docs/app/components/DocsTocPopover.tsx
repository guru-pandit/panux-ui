'use client';

import { TOCPopover } from 'fumadocs-ui/layouts/docs/page/slots/toc';
import { useEffect, useRef } from 'react';
import styles from './DocsTocPopover.module.css';

/**
 * Mobile / tablet "On this page" popover, wrapped in a real `<nav>`.
 *
 * Fumadocs renders the popover's bar as a bare `<header>`, which assistive
 * technology and axe treat as a page-level `banner` landmark (a second one
 * beside the mobile `#nd-subnav` header: `landmark-no-duplicate-banner`, and
 * `landmark-banner-is-top-level` once it is inside a landmark). A `<header>`
 * inside a `<nav>` ELEMENT is generic, so the popover is wrapped in one; a
 * `role="navigation"` on Fumadocs' own container does not achieve this (axe
 * still reports the banner). Passed to `DocsPage` through the supported
 * `tableOfContentPopover.component` prop; `app/fumadocsContract.test.ts`
 * guards that prop (test: 'DocsPage passes tableOfContent.container through to the
 * desktop TOC and renders tableOfContentPopover.component in place of its popover')
 * and the popover's own `<header>` (test: 'the desktop TOC heading keeps
 * id="toc-title" (aria-labelledby target) and the popover keeps its own
 * <header>'). The wrapper is `display: contents` so Fumadocs' grid placement
 * and sticky positioning on the popover itself are unchanged (see
 * `DocsTocPopover.module.css`).
 *
 * Fumadocs' trigger button also contains a `role="progressbar"` SVG (the
 * reading-progress ring) that is named as part of the button's content, so the
 * button's accessible name leaked its value ("0.0357... Prose Usage"). The
 * ring is decorative next to the visible section name, and Fumadocs offers no
 * prop to hide it, so an effect marks it `aria-hidden="true"` (re-applied if
 * the subtree is re-rendered). The name then comes from the trigger's text
 * content: the page name plus the active section title. One of those spans is
 * only opacity-hidden, not `aria-hidden`, so a screen reader can read both;
 * that is a third-party limitation. The selector depends on Fumadocs' private
 * markup, guarded by `app/fumadocsContract.test.ts` (test: 'the popover trigger
 * keeps data-toc-popover-trigger and its ProgressCircle keeps role="progressbar"
 * (DocsTocPopover hides it)'). A leaf Client Component only for that effect.
 */
export function DocsTocPopover() {
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const hideProgress = () => {
      nav
        .querySelectorAll('[data-toc-popover-trigger] [role="progressbar"]')
        .forEach((ring) => ring.setAttribute('aria-hidden', 'true'));
    };
    hideProgress();
    const observer = new MutationObserver(hideProgress);
    observer.observe(nav, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  return (
    <nav ref={navRef} aria-label="On this page" className={styles.nav}>
      <TOCPopover />
    </nav>
  );
}
