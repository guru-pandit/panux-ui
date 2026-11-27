import Link from 'fumadocs-core/link';
import type { ReactNode } from 'react';
import { loadFacts, type LandingFacts } from '../_landing/facts';
import styles from './IntroBlocks.module.css';

/*
 * Server components for the docs intro pages, registered in the MDX components
 * map (app/docs/[[...slug]]/page.tsx). No client JavaScript: they are plain
 * markup styled by IntroBlocks.module.css.
 */

/** A numbered, ordered list of steps. Put a `## heading` inside each `Step` to give it a table-of-contents entry. */
export function Steps({ children }: { children: ReactNode }) {
  // `role="list"` keeps the list semantics that Safari drops when `list-style` is none.
  return (
    <ol className={styles.steps} role="list">
      {children}
    </ol>
  );
}

export function Step({ children }: { children: ReactNode }) {
  return (
    <li className={styles.step}>
      <div className={styles.stepBody}>{children}</div>
    </li>
  );
}

function Arrow() {
  return (
    <svg className={styles.cardArrow} viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false">
      <path
        d="M4 10h11m0 0-4.5-4.5M15 10l-4.5 4.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A short list of link cards. Each `SectionCard` is one link: its title and text are the link's accessible name. */
export function SectionCards({ children }: { children: ReactNode }) {
  return (
    <ul className={`not-prose ${styles.cards}`} role="list">
      {children}
    </ul>
  );
}

export function SectionCard({
  href,
  title,
  children,
}: {
  href: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <li className={styles.cardItem}>
      <Link href={href} className={styles.card}>
        <span className={styles.cardTitle}>
          {title}
          <Arrow />
        </span>
        {/* A space between the two spans keeps the link name readable ("Styling Three ways..."); flex layout ignores it visually. */}
        {' '}
        <span className={styles.cardText}>{children}</span>
      </Link>
    </li>
  );
}

/**
 * What ships today, from the docs component registry through the landing page's
 * facts module: the count and each category with its components linking to
 * their pages. Nothing here is typed by hand. `facts` is a test seam.
 */
export function BuiltInventory({ facts }: { facts?: LandingFacts }) {
  const { componentCount, categories } = facts ?? loadFacts();
  return (
    <div className={`not-prose ${styles.inventory}`}>
      <p className={styles.inventorySummary}>
        {componentCount} {componentCount === 1 ? 'component is' : 'components are'} built and
        documented today, in {categories.length}{' '}
        {categories.length === 1 ? 'category' : 'categories'}.
      </p>
      <ul className={styles.tiles} role="list">
        {categories.map((category) => (
          <li key={category.name} className={styles.tile}>
            <p className={styles.tileTitle}>
              {category.name}{' '}
              <span className={styles.tileCount}>
                {category.count}
                <span className={styles.srOnly}>
                  {' '}
                  {category.count === 1 ? 'component' : 'components'}
                </span>
              </span>
            </p>
            <ul className={styles.chips} role="list">
              {category.components.map((component) => (
                <li key={component.slug} className={styles.chipItem}>
                  <Link className={styles.chip} href={component.href}>
                    {component.name}
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
