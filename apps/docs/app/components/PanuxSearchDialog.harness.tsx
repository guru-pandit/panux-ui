import { FrameworkProvider } from 'fumadocs-core/framework';
import { SearchProvider, useSearchContext } from 'fumadocs-ui/contexts/search';
import { useState, type ReactNode } from 'react';
import { vi } from 'vitest';
import { PanuxSearchDialog } from './PanuxSearchDialog';

/**
 * Test-only harness shared by PanuxSearchDialog.test.tsx and
 * PanuxSearchDialog.a11y.test.tsx (never imported by app code). It mounts
 * Fumadocs' real `SearchProvider` (hotkey, open state, Suspense) around
 * `PanuxSearchDialog`, with a router spy injected through `FrameworkProvider`
 * (Fumadocs' dialog reads its router from there) and these openers:
 * a hidden icon trigger, the visible full trigger (the fallback target), and a
 * removable opener that stands in for an arbitrary focused element.
 */

// jsdom has no ResizeObserver; Fumadocs' result list observes its viewport height.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub;

export const router = { push: vi.fn(), refresh: vi.fn() };

export interface SearchItemFixture {
  id: string;
  type: 'page' | 'heading' | 'text';
  content: string;
  url: string;
  breadcrumbs?: string[];
}

export const TEXT_RESULTS: SearchItemFixture[] = [
  { id: '/docs/components/text', type: 'page', content: 'Text', url: '/docs/components/text', breadcrumbs: ['Components'] },
  { id: 'h-sizes', type: 'heading', content: 'Sizes', url: '/docs/components/text#sizes', breadcrumbs: ['Components', 'Text'] },
  { id: 't-props', type: 'text', content: 'size lineClamp colorScheme', url: '/docs/components/text#props', breadcrumbs: ['Components', 'Text'] },
];

function Openers({ removable, mobile }: { removable: boolean; mobile: boolean }) {
  const { setOpenSearch } = useSearchContext();
  const [removed, setRemoved] = useState(false);
  const iconTrigger = (
    <button type="button" data-search style={mobile ? undefined : { display: 'none' }} onClick={() => setOpenSearch(true)}>
      Icon trigger
    </button>
  );
  const fullTrigger = (
    <button type="button" data-search-full style={mobile ? { display: 'none' } : undefined} onClick={() => setOpenSearch(true)}>
      Search
    </button>
  );
  return (
    <>
      {/* The hidden trigger comes first in DOM order in both layouts, so a fallback that ignores visibility picks the wrong one. */}
      {mobile ? fullTrigger : iconTrigger}
      {mobile ? iconTrigger : fullTrigger}
      {removable && !removed ? (
        <button type="button" onClick={() => setOpenSearch(true)}>
          Other opener
        </button>
      ) : null}
      {removable ? (
        <button type="button" onClick={() => setRemoved(true)}>
          Remove opener
        </button>
      ) : null}
    </>
  );
}

export function SearchHarness({
  delayMs = 0,
  removable = false,
  mobile = false,
  children,
}: {
  delayMs?: number;
  removable?: boolean;
  /** Mobile header: the icon trigger shows and the full sidebar trigger is hidden. */
  mobile?: boolean;
  children?: ReactNode;
}) {
  return (
    <FrameworkProvider
      useRouter={() => router}
      usePathname={() => '/docs'}
      useParams={() => ({})}
    >
      <SearchProvider
        SearchDialog={PanuxSearchDialog}
        options={{ delayMs, api: '/api/search' }}
      >
        <Openers removable={removable} mobile={mobile} />
        {children}
      </SearchProvider>
    </FrameworkProvider>
  );
}
