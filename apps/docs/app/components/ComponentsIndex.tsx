'use client';

import Link from 'next/link';
import { useId, useMemo, useState } from 'react';
import { componentRegistry } from '../../lib/component-registry';
import { ComponentThumbnail } from './ComponentThumbnails';
import styles from './ComponentsIndex.module.css';

/**
 * The `/docs/components` index: a large search field, a sticky bar of
 * category pills (with counts) and one section per category, each a grid of
 * soft stage tiles. Every tile is one link to the component's page and holds
 * a live miniature of the real component. Everything is read from
 * `component-registry.ts`; nothing here is a hand-typed list. A component in
 * `packages/react/src/` with no entry there can't happen by construction:
 * `generate-docs-meta.mjs` fails the build if a component directory has no
 * registry entry. See .claude/context/docs-page-pattern.md section 2.
 */

// Derived once from the module-level registry constant, in canonical order
// (the registry is authored grouped by category, in sidebar order).
const categories = Array.from(new Set(componentRegistry.map((entry) => entry.category)));

const TINT_CLASSES = [
  styles.tintAccent,
  styles.tintSuccess,
  styles.tintWarning,
  styles.tintNeutral,
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function countLabel(count: number): string {
  return `${count} ${count === 1 ? 'component' : 'components'}`;
}

export function ComponentsIndex() {
  const searchId = useId();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('all');

  // Entries matching the search text, in registry (canonical) order.
  const matches = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return componentRegistry.filter(
      (entry) =>
        normalizedQuery === '' ||
        entry.name.toLowerCase().includes(normalizedQuery) ||
        entry.description.toLowerCase().includes(normalizedQuery),
    );
  }, [query]);

  const visible = matches.filter((entry) => category === 'all' || entry.category === category);

  return (
    <div className={styles.root}>
      <div className={styles.searchWrap}>
        <label htmlFor={searchId} className={styles.srOnly}>
          Search components
        </label>
        <input
          id={searchId}
          type="search"
          placeholder="Search components…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className={styles.searchInput}
        />
      </div>

      <div className={styles.pillBar}>
        <div role="group" aria-label="Filter by category" className={styles.pills}>
          <button
            type="button"
            aria-pressed={category === 'all'}
            onClick={() => setCategory('all')}
            className={styles.pill}
          >
            All <span className={styles.pillCount}>{matches.length}</span>
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={category === cat}
              onClick={() => setCategory(cat)}
              className={styles.pill}
            >
              {cat}{' '}
              <span className={styles.pillCount}>
                {matches.filter((entry) => entry.category === cat).length}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* One polite status carries both the count and the empty message; the empty
          state is styled as a panel below, and this element is the only place it is rendered. */}
      <p
        role="status"
        className={visible.length === 0 ? `${styles.status} ${styles.empty}` : styles.status}
      >
        {visible.length === 0
          ? `No components match "${query}".`
          : `Showing ${countLabel(visible.length)}`}
      </p>

      {visible.length === 0 ? null : (
        categories.map((cat) => {
          const entries = visible.filter((entry) => entry.category === cat);
          if (entries.length === 0) return null;
          const tint = TINT_CLASSES[categories.indexOf(cat) % TINT_CLASSES.length];
          return (
            <section key={cat} aria-labelledby={`${searchId}-${slugify(cat)}`} className={styles.section}>
              <h2 id={`${searchId}-${slugify(cat)}`} className={styles.sectionTitle}>
                {cat}
              </h2>
              <div className={cat === 'Forms' ? `${styles.grid} ${styles.gridEqual}` : styles.grid}>
                {entries.map((entry) => (
                  <Link
                    key={entry.slug}
                    href={`/docs/components/${entry.slug}`}
                    className={styles.card}
                  >
                    <div className={`${styles.thumbnail} ${tint}`} aria-hidden="true">
                      <ComponentThumbnail slug={entry.slug} />
                    </div>
                    <div className={styles.body}>
                      <p className={styles.name}>{entry.name}</p>
                      <p className={styles.description}>{entry.description}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
