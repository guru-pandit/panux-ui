import { CodeBlock, Pre } from 'fumadocs-ui/components/codeblock';
import type { ComponentProps } from 'react';
import styles from './mdxElements.module.css';

/**
 * Builds the MDX `pre` mapping for ONE page render. Fumadocs' `CodeBlock` puts
 * `role="region"` on its scrollable viewport; axe's `landmark-unique` requires
 * every landmark of the same role to have a distinct accessible name, so each
 * code block on a page is named by its position in the document. The counter
 * lives in a closure created per render (the page calls this inside its
 * component body), so every page starts at 1 and nothing is shared across
 * requests.
 *
 * The result is Fumadocs' own `CodeBlock` + `Pre` (same markup, copy button,
 * and keyboard-focusable `tabindex="0"` scroller as the default mapping) with
 * the name passed through Fumadocs' supported `viewportProps` hook. A Server
 * Component — no `'use client'`.
 */
export function createDocsPre() {
  let count = 0;
  return function DocsPre(props: ComponentProps<typeof CodeBlock>) {
    count += 1;
    return (
      <CodeBlock {...props} viewportProps={{ 'aria-label': `Code block ${count}` }}>
        <Pre>{props.children}</Pre>
      </CodeBlock>
    );
  };
}

/**
 * MDX `table` mapping: Fumadocs' default wraps tables in a horizontal scroller
 * (`overflow-auto`) that is not keyboard-reachable when a table overflows, an
 * axe `scrollable-region-focusable` violation. The wrapper is a focusable
 * labelled group so keyboard users can scroll it. The group role is not a
 * landmark, so repeated names are legal, but a page with several tables
 * (PropsTable) passes a distinct `label`; the default name for MDX tables is
 * "Scrollable table".
 */
export function DocsTable({
  label = 'Scrollable table',
  ...props
}: ComponentProps<'table'> & { label?: string }) {
  return (
    <div
      className={`relative overflow-auto prose-no-margin my-6 ${styles.scroller}`}
      tabIndex={0}
      role="group"
      aria-label={label}
    >
      <table {...props} />
    </div>
  );
}
