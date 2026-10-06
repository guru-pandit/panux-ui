import { TOCPopover } from 'fumadocs-ui/layouts/docs/page/slots/toc';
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
 * guards that prop and the `TOCPopover` export. The wrapper is
 * `display: contents` so Fumadocs' grid placement and sticky positioning on
 * the popover itself are unchanged (see `DocsTocPopover.module.css`).
 */
export function DocsTocPopover() {
  return (
    <nav aria-label="On this page" className={styles.nav}>
      <TOCPopover />
    </nav>
  );
}
