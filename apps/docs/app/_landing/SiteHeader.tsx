import Link from 'next/link';
import { ThemeSwitcher } from '../ThemeSwitcher';
import styles from './landing.module.css';
import { Wordmark } from './Wordmark';

/**
 * The landing page header: the wordmark, the two top-level destinations and
 * the theme switcher (the one client island, shared with the docs shell).
 * A Server Component.
 */
export function SiteHeader() {
  return (
    <header className={styles.header}>
      <div className={`${styles.wrap} ${styles.headerInner}`}>
        <Wordmark />
        <div className={styles.nav}>
          <nav aria-label="Primary">
            <ul className={styles.navList}>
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
            </ul>
          </nav>
          <ThemeSwitcher />
        </div>
      </div>
    </header>
  );
}
