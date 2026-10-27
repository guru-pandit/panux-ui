import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FrameworkProvider } from 'fumadocs-core/framework';
import { Suspense } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setPreviewDirection } from '../previewDirection';
import { PanuxSearchDialog, optionIdFor } from './PanuxSearchDialog';
import { SearchHarness, TEXT_RESULTS, router, type SearchItemFixture } from './PanuxSearchDialog.harness';

// Edge-case coverage added in the Phase 3 test review. Same seam as
// PanuxSearchDialog.test.tsx: only the Orama client is replaced.
const search = vi.hoisted(() => ({
  impl: async (_query: string): Promise<SearchItemFixture[]> => [],
}));
vi.mock('fumadocs-core/search/client/orama-static', () => ({
  oramaStaticClient: () => ({ deps: [], search: (query: string) => search.impl(query) }),
}));

type User = ReturnType<typeof userEvent.setup>;

const ONE_RESULT = (id: string, content: string): SearchItemFixture[] => [
  { id, type: 'page', content, url: `/docs/${id}`, breadcrumbs: [] },
];

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

beforeEach(() => {
  router.push.mockClear();
  search.impl = async (query) => (query.includes('zzz') ? [] : TEXT_RESULTS);
});

async function open(user: User, name = 'Search') {
  await user.click(screen.getByRole('button', { name }));
  return screen.findByRole('combobox');
}

describe('PanuxSearchDialog openers', () => {
  it('opened from the mobile header icon toggle, Escape returns focus to that toggle', async () => {
    const user = userEvent.setup();
    render(<SearchHarness mobile />);
    const icon = await screen.findByRole('button', { name: 'Icon trigger' });
    await open(user, 'Icon trigger');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(icon).toHaveFocus();
  });

  it('on mobile, when the opener left the DOM, focus falls back to the visible icon toggle (not the hidden full trigger)', async () => {
    const user = userEvent.setup();
    render(<SearchHarness mobile removable />);
    const icon = await screen.findByRole('button', { name: 'Icon trigger' });
    const fullTrigger = document.querySelector<HTMLElement>('[data-search-full]');
    const other = screen.getByRole('button', { name: 'Other opener' });
    await user.click(other);
    await screen.findByRole('combobox');
    fireEvent.click(screen.getByText('Remove opener'));
    await waitFor(() => expect(other.isConnected).toBe(false));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(icon).toHaveFocus();
    expect(fullTrigger).not.toHaveFocus();
  });

  it('two consecutive open/close cycles end with the dialog closed and focus on the opener', async () => {
    const user = userEvent.setup();
    render(<SearchHarness />);
    const trigger = await screen.findByRole('button', { name: 'Search' });
    for (let cycle = 0; cycle < 2; cycle += 1) {
      await user.click(trigger);
      await screen.findByRole('combobox');
      await user.keyboard('{Escape}');
    }
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(trigger).toHaveFocus();
  });

  it('Escape immediately followed by Cmd+K (reopen before the close settles) leaves exactly one open dialog', async () => {
    const user = userEvent.setup();
    render(<SearchHarness />);
    const trigger = await screen.findByRole('button', { name: 'Search' });
    await user.click(trigger);
    await screen.findByRole('combobox');
    await user.keyboard('{Escape}{Meta>}k{/Meta}');
    expect(await screen.findByRole('combobox')).toHaveFocus();
    await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(1));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(trigger).toHaveFocus();
  });
});

describe('PanuxSearchDialog results edge cases', () => {
  it('a press on an option does not take focus from the input, and hovering moves the active option', async () => {
    const user = userEvent.setup();
    render(<SearchHarness />);
    const input = await open(user);
    await user.type(input, 'text');
    const options = await screen.findAllByRole('option');
    // fireEvent returns false when a handler called preventDefault (so focus stays in the input).
    expect(fireEvent.mouseDown(options[1]!)).toBe(false);
    expect(input).toHaveFocus();
    await user.hover(options[2]!);
    await waitFor(() => expect(input).toHaveAttribute('aria-activedescendant', options[2]!.id));
    expect(options[2]).toHaveAttribute('aria-selected', 'true');
    expect(input).toHaveFocus();
  });

  it('after "No results", typing a new query brings the listbox back and removes the empty message', async () => {
    const user = userEvent.setup();
    render(<SearchHarness />);
    const input = await open(user);
    await user.type(input, 'zzz');
    await screen.findByText('No results found');
    await user.clear(input);
    await user.type(input, 'text');
    expect(await screen.findAllByRole('option')).toHaveLength(3);
    expect(screen.queryByText('No results found')).toBeNull();
    expect(input).toHaveAttribute('aria-expanded', 'true');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('3 results'));
  });

  it('recovers from an index failure on the next query: the error clears and results render', async () => {
    const user = userEvent.setup();
    let calls = 0;
    search.impl = async () => {
      calls += 1;
      if (calls === 1) throw new Error('failed to fetch exported search indexes');
      return TEXT_RESULTS;
    };
    render(<SearchHarness />);
    const input = await open(user);
    await user.type(input, 'a');
    await screen.findByText('Search is unavailable right now.');
    await user.type(input, 'b');
    expect(await screen.findAllByRole('option')).toHaveLength(3);
    expect(screen.queryByText('Search is unavailable right now.')).toBeNull();
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('3 results'));
  });

  it.each([
    ['older response resolves last', true],
    ['older response resolves first', false],
  ])("a stale response never overwrites the newest query's results (%s)", async (_name, olderLast) => {
    const user = userEvent.setup();
    const pending = new Map<string, ReturnType<typeof deferred<SearchItemFixture[]>>>();
    search.impl = (query) => {
      const entry = deferred<SearchItemFixture[]>();
      pending.set(query, entry);
      return entry.promise;
    };
    render(<SearchHarness />);
    const input = await open(user);
    await user.type(input, 'a');
    await waitFor(() => expect(pending.has('a')).toBe(true));
    await user.type(input, 'b');
    await waitFor(() => expect(pending.has('ab')).toBe(true));
    const resolveOlder = () => pending.get('a')!.resolve(ONE_RESULT('older', 'Older result'));
    const resolveNewer = () => pending.get('ab')!.resolve(ONE_RESULT('newer', 'Newer result'));
    if (olderLast) {
      resolveNewer();
      await screen.findByText('Newer result');
      resolveOlder();
    } else {
      resolveOlder();
      resolveNewer();
    }
    await screen.findByText('Newer result');
    // Let any late state update from the older response land before asserting.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText('Older result')).toBeNull();
    expect(screen.getAllByRole('option')).toHaveLength(1);
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/^1 result$/));
  });

  it('does not announce while the debounce is pending; the count is announced once', async () => {
    // Fake timers make the 300 ms windows exact instead of racing the wall clock.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<SearchHarness delayMs={300} />);
      const input = await open(user);
      const status = screen.getByRole('status');
      const seen: string[] = [];
      const observer = new MutationObserver(() => seen.push(status.textContent ?? ''));
      observer.observe(status, { childList: true, characterData: true, subtree: true });
      await user.type(input, 'text');
      // The search itself waits out its debounce, then the announcement waits out its own.
      await act(() => vi.advanceTimersByTimeAsync(350));
      expect(await screen.findAllByRole('option')).toHaveLength(3);
      // Results are on screen; the announcement still waits out its own 300 ms.
      await act(() => vi.advanceTimersByTimeAsync(250));
      expect(status.textContent).toBe('');
      await act(() => vi.advanceTimersByTimeAsync(100));
      expect(status).toHaveTextContent('3 results');
      await act(() => vi.advanceTimersByTimeAsync(2000));
      observer.disconnect();
      expect(seen.filter((text) => text !== '')).toEqual(['3 results']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('Escape during an IME composition keeps the dialog open; a non-composing Escape then closes it and returns focus', async () => {
    // The first Escape of a composition cancels the composition and must not dismiss
    // the dialog (isComposing, and Safari's keyCode 229 with isComposing false).
    const user = userEvent.setup();
    render(<SearchHarness />);
    const trigger = await screen.findByRole('button', { name: 'Search' });
    const input = await open(user);
    fireEvent.keyDown(input, { key: 'Escape', isComposing: true });
    fireEvent.keyDown(input, { key: 'Escape', keyCode: 229 });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(input).toHaveFocus();
    fireEvent.keyDown(input, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(trigger).toHaveFocus();
  });
});

describe('PanuxSearchDialog ids', () => {
  it('optionIdFor is id-safe and injective across ids that sanitise to similar strings', () => {
    const ids = [
      '/docs/a#b',
      '/docs/a_b',
      '/docs/a/b',
      '/docs/a-b',
      '/docs/a b',
      '/docs/a_2f_b',
      '/docs/components/text#sizes',
      '/docs/components/text-sizes',
      '/docs/components/text_sizes',
      '/docs/x#props',
      '/docs/x/props',
      'h-sizes',
      'h_sizes',
    ];
    const out = ids.map((id) => optionIdFor('L', id));
    expect(new Set(out).size).toBe(ids.length);
    for (const id of out) expect(id).toMatch(/^L-opt-[A-Za-z0-9_-]+$/);
  });

  it('two dialog instances never share an option id or an aria-controls target', async () => {
    render(
      <FrameworkProvider useRouter={() => router} usePathname={() => '/docs'} useParams={() => ({})}>
        <Suspense fallback={null}>
          <PanuxSearchDialog open onOpenChange={() => {}} delayMs={0} />
          <PanuxSearchDialog open onOpenChange={() => {}} delayMs={0} />
        </Suspense>
      </FrameworkProvider>,
    );
    const inputs = await screen.findAllByRole('combobox', { hidden: true });
    expect(inputs).toHaveLength(2);
    // The first dialog is inert under the second (Radix modal): drive its input directly.
    for (const input of inputs) fireEvent.change(input, { target: { value: 'text' } });
    await waitFor(() => expect(screen.getAllByRole('option', { hidden: true })).toHaveLength(6));
    const optionIds = screen.getAllByRole('option', { hidden: true }).map((o) => o.id);
    expect(new Set(optionIds).size).toBe(6);
    const targets = inputs.map((input) => input.getAttribute('aria-controls'));
    expect(new Set(targets).size).toBe(2);
    for (const input of inputs) {
      const listbox = document.getElementById(input.getAttribute('aria-controls')!);
      expect(listbox).not.toBeNull();
      expect(within(listbox as HTMLElement).getAllByRole('option', { hidden: true })).toHaveLength(3);
    }
  });
});

describe('PanuxSearchDialog and the docs RTL preview toggle', () => {
  it('the preview-direction toggle does not flip the dialog (not in a preview pane, no ancestor gets dir)', async () => {
    const user = userEvent.setup();
    render(<SearchHarness />);
    try {
      setPreviewDirection('rtl');
      await open(user);
      const dialog = screen.getByRole('dialog');
      expect(dialog.closest('[data-docs-preview-pane]')).toBeNull();
      expect(dialog.closest('[dir="rtl"]')).toBeNull();
      expect(document.documentElement.hasAttribute('dir')).toBe(false);
      expect(document.documentElement.getAttribute('data-docs-preview-dir')).toBe('rtl');
    } finally {
      setPreviewDirection('ltr');
    }
  });
});
