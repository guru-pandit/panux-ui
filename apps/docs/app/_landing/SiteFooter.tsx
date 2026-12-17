import Link from 'next/link';
import { TAGLINE } from '../../scripts/lib/site.mjs';
import { VersionBadge } from '../components/VersionBadge';
import styles from './landing.module.css';

/**
 * The landing page footer. There is no GitHub link and no licence line: they
 * appear only once `REPO_PUBLIC` in `scripts/lib/site.mjs` is true and the
 * repository has a `LICENSE` file (design-system.md Landing page, Honesty), and
 * both are still false. A Server Component.
 */
export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={`${styles.wrap} ${styles.footerInner}`}>
        <div>
          <p className={styles.footerName}>Panux UI</p>
          <p className={styles.footerTagline}>{TAGLINE}</p>
          <p className={styles.footerNote}>Alpha release: the API may change</p>
          <VersionBadge />
        </div>
        <nav aria-label="Footer">
          <ul className={styles.footerList}>
            <li>
              <Link className={styles.navLink} href="/docs">
                Docs
              </Link>
            </li>
            <li>
              <Link className={styles.navLink} href="/docs/components">
                Components
              </Link>
            </li>
            <li>
              <Link className={styles.navLink} href="/docs/get-started">
                Get started
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
