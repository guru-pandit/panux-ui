import styles from './PageHeaderControls.module.css';

export interface PageHeaderControlsProps {
  status?: 'stable' | 'beta' | 'experimental';
  source?: string;
  recipe?: string;
  storybook?: string;
}

/**
 * Header row for a docs page: a status badge and Source/Recipe/Storybook
 * links, driven by the page's own MDX frontmatter (`status`/`source`/
 * `recipe`/`storybook` — see source.config.ts's schema extension). Replaces
 * the hand-pasted link line that used to sit at the bottom of every
 * component page (e.g. container.mdx) — see
 * .claude/context/docs-page-pattern.md §3.1.
 *
 * Structured as a single flex row so the (explicitly deferred, not built in
 * this pass) Copy Page control can be appended to the same row later
 * without a layout rewrite — see docs-page-pattern.md §5.
 *
 * Styled via PageHeaderControls.module.css (not inline `CSSProperties`
 * objects) — matches the sibling ComponentsIndex.tsx's styling approach, per
 * .claude/context/coding-standards.md §Forbidden Patterns.
 */
export function PageHeaderControls({ status, source, recipe, storybook }: PageHeaderControlsProps) {
  if (!status && !source && !recipe && !storybook) return null;

  return (
    <div className={styles.row}>
      {status ? (
        <span className={styles.badge} data-status={status}>
          {status}
        </span>
      ) : null}
      {source ? (
        <a href={source} target="_blank" rel="noopener noreferrer" className={styles.link}>
          Source
        </a>
      ) : null}
      {recipe ? (
        <a href={recipe} target="_blank" rel="noopener noreferrer" className={styles.link}>
          Recipe
        </a>
      ) : null}
      {storybook ? (
        <a href={storybook} target="_blank" rel="noopener noreferrer" className={styles.link}>
          Storybook
        </a>
      ) : null}
    </div>
  );
}
