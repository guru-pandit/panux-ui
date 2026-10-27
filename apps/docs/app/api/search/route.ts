import { createFromSource } from 'fumadocs-core/search/server';
import propsTables from '../../../.generated/props-tables.json';
import { buildIndex } from '../../../lib/search-index';
import { source } from '../../../lib/source';

/**
 * The docs search index, exported once at build time as static JSON. The
 * browser loads this body and searches it client-side
 * (`fumadocs-core/search/client/orama-static`, wired in
 * `app/components/PanuxSearchDialog.tsx`); there is no server-side query
 * handling, so no `?query=` parameter is read. `revalidate = false` keeps the
 * handler prerendered (never re-run per request), and
 * `scripts/verify-search-index.mjs` checks the prerendered body after every
 * `next build`. The default English tokenizer is used with no custom stemming.
 */
export const revalidate = false;

// Every page url, so a prop key goes to the page with the longest matching name.
const pageUrls = source.getPages().map((page) => page.url);

export const { staticGET: GET } = createFromSource(source, {
  buildIndex: (page) => buildIndex(page, propsTables, pageUrls),
  language: 'english',
  // Nothing sorts results by a field (relevance order only), and Orama's default
  // per-property sort index was about 18% of the exported JSON.
  sort: { enabled: false },
});
