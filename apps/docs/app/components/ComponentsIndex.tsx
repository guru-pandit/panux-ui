'use client';

import Link from 'next/link';
import { useId, useMemo, useState } from 'react';
import { componentRegistry } from '../../lib/component-registry';
import { ComponentThumbnail } from './ComponentThumbnails';
import styles from './ComponentsIndex.module.css';

/**
 * The `/docs/components` index — a searchable, filterable card grid, one
 * card per `component-registry.ts` entry, sorted alphabetically across
 * categories (the sidebar does the category grouping; this index doesn't
 * re-group). See .claude/context/docs-page-pattern.md §2.
 *
 * A component in `packages/react/src/` with no entry here can't happen by
 * construction — `generate-docs-meta.mjs` fails the build if a component
 * directory has no registry entry, and this component reads that same
 * registry directly (see component-registry.ts's header comment for why the
 * registry itself stays plain-data/JSON-backed).
 */

// Derived once from the module-level `componentRegistry` constant — not
// recomputed per render, so this belongs at module scope rather than behind
// a `useMemo` with an empty dependency array (coding-standards.md §React
// Idioms: `useMemo` is for measurably expensive work or a dependency-identity
// contract, not a value that never changes across renders in the first place).
const categories = Array.from(new Set(componentRegistry.map((entry) => entry.category))).sort();

export function ComponentsIndex() {
  const searchId = useId();
  const categoryId = useId();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('all');

  const entries = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return componentRegistry
      .filter((entry) => category === 'all' || entry.category === category)
      .filter(
        (entry) =>
          normalizedQuery === '' ||
          entry.name.toLowerCase().includes(normalizedQuery) ||
          entry.description.toLowerCase().includes(normalizedQuery),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [query, category]);

  return (
    <div>
      <div className={styles.controls}>
        <div>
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
        <div>
          <label htmlFor={categoryId} className={styles.srOnly}>
            Filter by category
          </label>
          <select
            id={categoryId}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className={styles.categorySelect}
          >
            <option value="all">All categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {entries.length === 0 ? (
        <p className={styles.empty}>No components match &quot;{query}&quot;.</p>
      ) : (
        <div className={styles.grid}>
          {entries.map((entry) => (
            <Link key={entry.slug} href={`/docs/components/${entry.slug}`} className={styles.card}>
              <div className={styles.thumbnail} aria-hidden="true">
                <ComponentThumbnail slug={entry.slug} />
              </div>
              <div className={styles.body}>
                <p className={styles.name}>{entry.name}</p>
                <p className={styles.description}>{entry.description}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
