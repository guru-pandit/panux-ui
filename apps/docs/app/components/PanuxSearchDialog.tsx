'use client';

import { VisuallyHidden } from '@panux-ui/react';
import { useDocsSearch } from 'fumadocs-core/search/client';
import {
  SearchDialog,
  SearchDialogClose,
  SearchDialogContent,
  SearchDialogHeader,
  SearchDialogIcon,
  SearchDialogInput,
  SearchDialogList,
  SearchDialogListItem,
  SearchDialogOverlay,
  useSearchList,
  type SearchItemType,
} from 'fumadocs-ui/components/dialog/search';
import type { SharedProps } from 'fumadocs-ui/contexts/search';
import searchAliases from '../../.generated/search-aliases.json';
import { CANDIDATE_LIMIT, rankSearchResults } from '../../lib/search-boost';
import {
  use,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';

/**
 * The docs site's Cmd+K search dialog. It is composed from Fumadocs' own
 * dialog parts and the static Orama client (the same wiring as Fumadocs'
 * `search-default`), and changes the stock dialog in five ways:
 *
 * Focus return. The stock provider mounts a Radix Dialog controlled and with no
 * `Trigger`, so closing it drops focus on `<body>` (WCAG 2.4.3). This dialog
 * records `document.activeElement` when it opens, and on a dismiss (Escape,
 * overlay click, close button, or the Cmd+K toggle) puts focus back on that
 * element, or on the visible search trigger when the opener is gone. Selecting
 * a result is navigation, not dismissal, so focus is deliberately not restored.
 *
 * Combobox semantics. The input is an APG combobox that controls a listbox and
 * names the active option through `aria-activedescendant`; each result is a
 * `role="option"`. The stock list item puts `aria-selected` on a button with no
 * role, which axe rejects (`aria-allowed-attr`), so each item is given
 * `role="option"` instead (a button may carry that role).
 *
 * Announcements. A visually hidden polite live region reports the result count,
 * and "No results" renders outside the listbox so the listbox is never an
 * option-less container.
 *
 * Exact titles first. The wrapper around `client.search` asks for a longer
 * candidate list, runs `boostExactTitle` (lib/search-boost.ts) over it and trims
 * it to the usual 60 items (`rankSearchResults`), so a query that is a page's title
 * or one of its export names (`form`, `Form.Submit`, `FormRoot`) puts that
 * page first; the aliases come from the generated `search-aliases.json`.
 *
 * Inert results. Fumadocs' stock result renderer feeds the index text through a
 * markdown pipeline with raw HTML enabled, and its highlighter inserts the
 * `<mark>` tags as unescaped HTML, so any markup that ever reached the index
 * would become live elements. `renderSafeMarkdown` replaces it: everything is
 * rendered as text, and only the highlighter's `<mark>` and backtick code spans
 * get an element.
 */

type OramaStaticModule = typeof import('fumadocs-core/search/client/orama-static');
// Loaded on first render of the dialog, like Fumadocs' own default dialog, so
// the Orama runtime stays out of the main chunk. A rejected load is forgotten so
// that a later render (the lazy boundary's retry) fetches it again.
let STATIC: Promise<OramaStaticModule> | undefined;

export function loadOramaStatic(
  importer: () => Promise<OramaStaticModule> = () => import('fumadocs-core/search/client/orama-static'),
): Promise<OramaStaticModule> {
  if (!STATIC) {
    const attempt = importer();
    STATIC = attempt;
    attempt.catch(() => {
      if (STATIC === attempt) STATIC = undefined;
    });
  }
  return STATIC;
}

/** Test seam: forget the cached module promise. */
export function resetOramaStaticCache(): void {
  STATIC = undefined;
}

const MARK_PATTERN = /(<mark>[\s\S]*?<\/mark>)/;
const CODE_PATTERN = /(`[^`]+`)/;

function renderCodeSpans(text: string, keyPrefix: string): ReactNode[] {
  return text.split(CODE_PATTERN).map((part, index) =>
    part.length > 2 && part.startsWith('`') && part.endsWith('`') ? (
      <code
        key={keyPrefix + index}
        className="border rounded-md px-px bg-fd-secondary text-fd-secondary-foreground"
      >
        {part.slice(1, -1)}
      </code>
    ) : (
      part
    ),
  );
}

/**
 * Renders a search result's text without ever creating elements from it. The
 * only elements produced are the highlighter's `<mark>` (as the same underlined
 * span Fumadocs uses) and backtick code spans; every other character, including
 * anything that looks like a tag, is a React text child and so is escaped.
 */
export function renderSafeMarkdown(content: string): ReactNode {
  return content.split(MARK_PATTERN).map((part, index) => {
    if (part.startsWith('<mark>') && part.endsWith('</mark>')) {
      return (
        <span key={index} className="text-fd-primary underline">
          {part.slice('<mark>'.length, -'</mark>'.length)}
        </span>
      );
    }
    return <span key={index}>{renderCodeSpans(part, index + '-')}</span>;
  });
}

export interface PanuxSearchDialogProps extends SharedProps {
  /** URL of the exported static search index. */
  api?: string;
  /** Debounce, in milliseconds, between typing and searching. */
  delayMs?: number;
}

/** Keys the stock list listens to on `window` that must not act while an IME composes. */
const LIST_KEYS = new Set(['ArrowDown', 'ArrowUp', 'Enter']);

/** Injective, id-safe form of a result id (`/docs/text#sizes` has `/` and `#`). */
export function optionIdFor(listId: string, itemId: string): string {
  return `${listId}-opt-${itemId.replace(/[^A-Za-z0-9-]/g, (c) => `_${c.charCodeAt(0).toString(16)}_`)}`;
}

function isVisible(element: Element): boolean {
  for (let node: Element | null = element; node; node = node.parentElement) {
    if (node.hasAttribute('hidden')) return false;
    const style = getComputedStyle(node);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
  }
  return true;
}

/** The sidebar search trigger that is currently displayed (the icon one is hidden when the full one shows, and vice versa). */
function findVisibleSearchTrigger(): HTMLElement | null {
  const candidates = document.querySelectorAll<HTMLElement>('[data-search-full], [data-search]');
  for (const candidate of candidates) {
    if (isVisible(candidate)) return candidate;
  }
  return null;
}

function isMeaningfulFocusTarget(element: Element | null): element is HTMLElement {
  return (
    element instanceof HTMLElement &&
    element !== document.body &&
    element !== document.documentElement
  );
}

interface OptionProps {
  item: SearchItemType;
  onClick: () => void;
  optionId: string;
  onActive: (optionId: string) => void;
}

/** One result. Rendered inside `SearchDialogList`, so it can read which item is active. */
function SearchOption({ item, onClick, optionId, onActive }: OptionProps) {
  const { active } = useSearchList();
  const isActive = active === item.id;
  useEffect(() => {
    if (isActive) onActive(optionId);
  }, [isActive, optionId, onActive]);
  return (
    <SearchDialogListItem
      item={item}
      onClick={onClick}
      renderMarkdown={renderSafeMarkdown}
      role="option"
      id={optionId}
      aria-selected={isActive}
      tabIndex={-1}
      // The input keeps focus (APG combobox); a press on an option must not steal it.
      onMouseDown={(event) => event.preventDefault()}
    />
  );
}

interface BodyProps {
  items: SearchItemType[] | null;
  isLoading: boolean;
  failed: boolean;
  delayMs: number;
}

/** Everything inside the dialog content; split out so it can read the dialog context. */
function SearchBody({ items, isLoading, failed, delayMs }: BodyProps) {
  const listId = useId();
  const wrapperId = listId + '-list';
  const listboxId = listId + '-listbox';
  const [reportedActive, setReportedActive] = useState<string | null>(null);
  const hasItems = items !== null && items.length > 0;
  const activeOptionId =
    hasItems && reportedActive && items.some((item) => optionIdFor(listId, item.id) === reportedActive)
      ? reportedActive
      : undefined;
  const onActive = useCallback((optionId: string) => setReportedActive(optionId), []);

  // Fumadocs' list puts its props on an overflow-hidden wrapper and renders the
  // options inside an inner scroller it gives no props to. That scroller is a
  // scrollable region with no tab stop, which axe reports as
  // `scrollable-region-focusable` (serious) as soon as results overflow. axe skips
  // a scroller that is itself a combobox popup (role listbox whose id the combobox
  // names in aria-controls), and a listbox owning its options directly is also the
  // better tree, so the scroller is made the listbox here. Focus stays in the
  // input; the options are reached through aria-activedescendant, so no tab stop
  // is added. app/fumadocsContract.test.ts pins the wrapper-and-scroller shape.
  useLayoutEffect(() => {
    const scroller = hasItems ? document.getElementById(wrapperId)?.firstElementChild : null;
    if (!scroller) return;
    scroller.setAttribute('role', 'listbox');
    scroller.setAttribute('id', listboxId);
    scroller.setAttribute('aria-label', 'Search results');
    return () => {
      for (const name of ['role', 'id', 'aria-label']) scroller.removeAttribute(name);
    };
  }, [hasItems, wrapperId, listboxId]);

  // Result-count announcement, debounced to the search delay so a burst of
  // keystrokes announces once, not once per intermediate result set.
  const [announcement, setAnnouncement] = useState('');
  const message = failed
    ? 'Search is unavailable'
    : isLoading || items === null
      ? ''
      : items.length === 0
        ? 'No results'
        : `${items.length} ${items.length === 1 ? 'result' : 'results'}`;
  useEffect(() => {
    if (message === '') {
      setAnnouncement('');
      return;
    }
    const timer = window.setTimeout(() => setAnnouncement(message), delayMs);
    return () => window.clearTimeout(timer);
  }, [message, delayMs]);

  return (
    <>
      <SearchDialogHeader>
        <SearchDialogIcon />
        <SearchDialogInput
          role="combobox"
          aria-label="Search documentation"
          aria-autocomplete="list"
          aria-expanded={hasItems}
          aria-controls={hasItems ? listboxId : undefined}
          aria-activedescendant={activeOptionId}
          autoComplete="off"
          spellCheck={false}
          onKeyDownCapture={(event: ReactKeyboardEvent<HTMLInputElement>) => {
            // The stock list handles ArrowUp/Down/Enter on `window` and already
            // ignores `isComposing`; Safari reports the Enter that commits an IME
            // composition with isComposing false and keyCode 229, so stop those here.
            if (
              LIST_KEYS.has(event.key) &&
              (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)
            ) {
              event.stopPropagation();
            }
          }}
        />
        {/* The visible text is Esc, so the accessible name starts with it (WCAG 2.5.3 Label in Name); the stock aria-label is "Close Search". */}
        <SearchDialogClose aria-label="ESC, close search" />
        {/* Inside the header (absolutely positioned, so it takes no space) to keep the message or the list as the content's last child; Fumadocs' border classes depend on that. */}
        <VisuallyHidden role="status" aria-live="polite" aria-atomic="true">
          {announcement}
        </VisuallyHidden>
      </SearchDialogHeader>
      <SearchDialogList
        data-docs-search="list"
        id={wrapperId}
        aria-busy={isLoading || undefined}
        items={items}
        Empty={() => null}
        Item={({ item, onClick }) => (
          <SearchOption
            item={item}
            onClick={onClick}
            optionId={optionIdFor(listId, item.id)}
            onActive={onActive}
          />
        )}
      />
      {failed || (items !== null && items.length === 0) ? (
        <div
          className="py-12 text-center text-sm text-fd-muted-foreground"
          // Fumadocs' content classes drop the border above a last child marked data-empty.
          data-empty="true"
        >
          {failed ? 'Search is unavailable right now.' : 'No results found'}
        </div>
      ) : null}
    </>
  );
}

export function PanuxSearchDialog({
  open,
  onOpenChange,
  api = '/api/search',
  delayMs = 100,
}: PanuxSearchDialogProps) {
  const oramaStatic = use(loadOramaStatic());
  // Fumadocs' static client caches the index load per `from` URL for the life of
  // the page, a rejection included, so one failed fetch would make every later
  // search fail until a reload. Each failure therefore moves the next search to a
  // fresh cache key (the static export ignores the query string). The next
  // keystroke retries by itself; reopening the dialog after a failure retries too,
  // through `retryToken` changing the client's deps.
  const failuresRef = useRef(0);
  const [retryToken, setRetryToken] = useState(0);
  const client = {
    deps: [retryToken],
    search: async (term: string) => {
      const from = failuresRef.current === 0 ? api : api + '?retry=' + failuresRef.current;
      try {
        const candidates = await oramaStatic.oramaStaticClient({ from, search: { limit: CANDIDATE_LIMIT } }).search(term);
        return rankSearchResults(candidates, term, searchAliases);
      } catch (error) {
        failuresRef.current += 1;
        throw error;
      }
    },
  };
  const { search, setSearch, query } = useDocsSearch({ client, delayMs });
  const failedRef = useRef(false);
  failedRef.current = query.error !== undefined;
  const wasOpenRef = useRef(open);
  useEffect(() => {
    if (open && !wasOpenRef.current && failedRef.current) setRetryToken((token) => token + 1);
    wasOpenRef.current = open;
  }, [open]);

  const openerRef = useRef<HTMLElement | null>(null);
  const navigatedRef = useRef(false);

  const items: SearchItemType[] | null =
    query.data !== 'empty' ? (query.data ?? null) : null;

  return (
    <SearchDialog
      open={open}
      onOpenChange={onOpenChange}
      search={search}
      onSearchChange={setSearch}
      isLoading={query.isLoading}
      // Fumadocs calls this after it has pushed the route and closed the dialog:
      // a selection is navigation, so the close that follows must not restore focus.
      onSelect={() => {
        navigatedRef.current = true;
      }}
    >
      <SearchDialogOverlay data-docs-search="overlay" />
      <SearchDialogContent
        data-docs-search="content"
        // Radix fires this before it moves focus into the dialog, so
        // `document.activeElement` is still the opener.
        onOpenAutoFocus={() => {
          navigatedRef.current = false;
          openerRef.current = isMeaningfulFocusTarget(document.activeElement)
            ? document.activeElement
            : null;
        }}
        // The first Escape of an IME composition cancels the composition; only a
        // second, non-composing Escape dismisses the dialog.
        onEscapeKeyDown={(event) => {
          if (event.isComposing || event.keyCode === 229) event.preventDefault();
        }}
        onCloseAutoFocus={(event) => {
          if (navigatedRef.current) return;
          event.preventDefault();
          const opener = openerRef.current;
          openerRef.current = null;
          if (opener?.isConnected) {
            opener.focus();
            if (document.activeElement === opener) return;
          }
          findVisibleSearchTrigger()?.focus();
        }}
      >
        <SearchBody
          items={items}
          isLoading={query.isLoading}
          failed={query.error !== undefined}
          delayMs={delayMs}
        />
      </SearchDialogContent>
    </SearchDialog>
  );
}
