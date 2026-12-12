import { REACT_VERSION, RELEASE_STAGE } from '../../lib/version';
import styles from './VersionBadge.module.css';

/**
 * The `@panux-ui/react` version with its release stage, for the docs footer
 * and sidebar. The version is read from the package at build time
 * (`lib/version.ts`), so it never drifts from what is published. A Server
 * Component: static text, no client JavaScript.
 */
export function VersionBadge({ className }: { className?: string }) {
  return (
    <p className={className ? `${styles.badge} ${className}` : styles.badge} data-docs-version>
      <span className={styles.name}>@panux-ui/react</span>
      <span className={styles.version}>v{REACT_VERSION}</span>
      <span className={styles.stage}>{RELEASE_STAGE}</span>
    </p>
  );
}
