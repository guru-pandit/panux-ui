import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CANDIDATE_LIMIT } from '../../lib/search-boost';
import { optionIdFor } from './PanuxSearchDialog';
import { SearchHarness, TEXT_RESULTS, router, type SearchItemFixture } from './PanuxSearchDialog.harness';

// The Orama client is replaced (its index is a build artefact, covered by
// scripts/verify-search-index.mjs); Fumadocs' dialog parts, `useDocsSearch`,
// Radix Dialog and the provider's hotkey are all real.
const search = vi.hoisted(() => ({
  impl: async (_query: string): Promise<SearchItemFixture[]> => [],
  options: [] as unknown[],
}));
vi.mock('fumadocs-core/search/client/orama-static', () => ({
  oramaStaticClient: (options: unknown) => {
    search.options.push(options);
    return { deps: [], search: (query: string) => search.impl(query) };
  },
}));

const ARROW_RESULTS: SearchItemFixture[] = TEXT_RESULTS;

beforeEach(() => {
  router.push.mockClear();
  search.impl = async (query) => {
    if (query === 'zzz') return [];
    return ARROW_RESULTS;
  };
});

async function setup(options: { removable?: boolean; pointerEventsCheck?: number } = {}) {
  const user = userEvent.setup({ pointerEventsCheck: options.pointerEventsCheck });
  render(<SearchHarness removable={options.removable} />);
  const trigger = await screen.findByRole('button', { name: 'Search' });
  return { user, trigger };
}

async function openAndType(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.click(screen.getByRole('button', { name: 'Search' }));
  const input = await screen.findByRole('combobox');
  await user.type(input, text);
  await screen.findAllByRole('option');
  return input;
}

describe('PanuxSearchDialog opening', () => {
  it('opens from the full search trigger with focus in the input and a collapsed combobox', async () => {
    const { user } = await setup();
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Search' }));
    const input = await screen.findByRole('combobox', { name: 'Search documentation' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveAttribute('aria-autocomplete', 'list');
    expect(input).not.toHaveAttribute('aria-controls');
    expect(input).not.toHaveAttribute('aria-activedescendant');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it.each([
    ['Ctrl+K', '{Control>}k{/Control}'],
    ['Cmd+K', '{Meta>}k{/Meta}'],
  ])('%s opens and then closes the dialog (toggle)', async (_name, keys) => {
    const { user } = await setup();
    await user.keyboard(keys);
    expect(await screen.findByRole('combobox')).toHaveFocus();
    await user.keyboard(keys);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});

describe('PanuxSearchDialog exact-title ranking', () => {
  const FIELD: SearchItemFixture[] = [
    { id: '/docs/components/field', type: 'page', content: 'Field', url: '/docs/components/field' },
    { id: 'f-1', type: 'text', content: 'Inside a form', url: '/docs/components/field#x' },
  ];
  const FORM: SearchItemFixture[] = [
    { id: '/docs/components/form', type: 'page', content: '<mark>Form</mark>', url: '/docs/components/form' },
    { id: 'h-usage', type: 'heading', content: 'Usage', url: '/docs/components/form#usage' },
  ];

  it('puts the page whose title is the query first, and asks the client for a longer candidate list', async () => {
    search.options = [];
    search.impl = async () => [...FIELD, ...FORM];
    const { user } = await setup();
    await openAndType(user, 'form');
    const options = screen.getAllByRole('option');
    expect(options[0]).toHaveTextContent('Form');
    expect(options.map((o) => o.textContent)).toEqual(['Form', 'Usage', 'Field', 'Inside a form']);
    expect(search.options.length).toBeGreaterThan(0);
    for (const given of search.options) expect(given).toMatchObject({ search: { limit: CANDIDATE_LIMIT } });
  });

  it('puts the component page first for the dotted export spelling (alias)', async () => {
    search.impl = async () => [...FIELD, ...FORM];
    const { user } = await setup();
    await openAndType(user, 'Form.Submit');
    expect(screen.getAllByRole('option')[0]).toHaveTextContent('Form');
  });

  it('leaves the order alone for a query that is no title, and trims to 60 items', async () => {
    const many: SearchItemFixture[] = Array.from({ length: 70 }, (_, i) => ({
      id: `t-${i}`,
      type: 'text' as const,
      content: `row ${i}`,
      url: `/docs/x#${i}`,
    }));
    search.impl = async () => [...FIELD, ...FORM, ...many];
    const { user } = await setup();
    await openAndType(user, 'zq');
    const options = screen.getAllByRole('option');
    expect(options[0]).toHaveTextContent('Field');
    expect(options).toHaveLength(60);
  });
});

describe('PanuxSearchDialog results', () => {
  it('renders one role="option" per result inside a labelled listbox the input controls', async () => {
    const { user } = await setup();
    const input = await openAndType(user, 'text');
    const listbox = screen.getByRole('listbox', { name: 'Search results' });
    const options = within(listbox).getAllByRole('option');
    expect(options).toHaveLength(3);
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(input).toHaveAttribute('aria-controls', listbox.id);
    expect(options[0]).toHaveTextContent('Text');
    expect(options[1]).toHaveTextContent('Sizes');
  });

  it('marks the first result active through aria-activedescendant and aria-selected', async () => {
    const { user } = await setup();
    const input = await openAndType(user, 'text');
    const options = screen.getAllByRole('option');
    await waitFor(() => expect(input).toHaveAttribute('aria-activedescendant', options[0]!.id));
    expect(options.map((o) => o.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);
    const listId = screen.getByRole('listbox').id.replace(/-listbox$/, '');
    expect(options[0]!.id).toBe(optionIdFor(listId, TEXT_RESULTS[0]!.id));
    expect(new Set(options.map((o) => o.id)).size).toBe(3);
  });

  it('ArrowDown and ArrowUp move aria-activedescendant and aria-selected, wrapping at both ends', async () => {
    const { user } = await setup();
    const input = await openAndType(user, 'text');
    const expectActive = async (index: number) => {
      const options = screen.getAllByRole('option');
      await waitFor(() => expect(input).toHaveAttribute('aria-activedescendant', options[index]!.id));
      expect(options.map((o) => o.getAttribute('aria-selected'))).toEqual(
        options.map((_, i) => String(i === index)),
      );
    };
    await expectActive(0);
    await user.keyboard('{ArrowDown}');
    await expectActive(1);
    await user.keyboard('{ArrowDown}{ArrowDown}');
    await expectActive(0);
    await user.keyboard('{ArrowUp}');
    await expectActive(2);
    expect(input).toHaveFocus();
  });

  it('no <button> carries aria-selected unless it is an option, and every option carries it', async () => {
    const { user } = await setup();
    await openAndType(user, 'text');
    expect(document.querySelectorAll('button[aria-selected]:not([role="option"])')).toHaveLength(0);
    for (const option of screen.getAllByRole('option')) {
      expect(option).toHaveAttribute('aria-selected');
    }
  });

  it('keeps the live region in the header and the list or the empty message as the content last child', async () => {
    // Fumadocs' content classes (`*:last:border-b-0`, `*:has-[+:last-child[data-empty=true]]:border-b-0`)
    // only draw the right dividers when nothing trails the list.
    const { user } = await setup();
    await user.click(screen.getByRole('button', { name: 'Search' }));
    const input = await screen.findByRole('combobox');
    const content = screen.getByRole('dialog');
    expect(screen.getByRole('status').parentElement).toBe(input.parentElement);
    const last = () => content.lastElementChild as HTMLElement;
    expect(last()).toHaveAttribute('data-docs-search', 'list');
    expect(last()).toHaveAttribute('data-empty', 'true');
    await user.type(input, 'text');
    await screen.findAllByRole('option');
    expect(last()).toHaveAttribute('data-docs-search', 'list');
    expect(last()).toHaveAttribute('data-empty', 'false');
    await user.clear(input);
    await user.type(input, 'zzz');
    await screen.findByText('No results found');
    expect(last()).toHaveTextContent('No results found');
    expect(last()).toHaveAttribute('data-empty', 'true');
  });

  it('shows "No results found" outside any listbox and removes the combobox expansion for an empty result set', async () => {
    const { user } = await setup();
    await user.click(screen.getByRole('button', { name: 'Search' }));
    const input = await screen.findByRole('combobox');
    await user.type(input, 'zzz');
    expect(await screen.findByText('No results found')).toBeInTheDocument();
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('announces the result count, then "No results", in a polite live region', async () => {
    const { user } = await setup();
    const input = await openAndType(user, 'text');
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    await waitFor(() => expect(status).toHaveTextContent('3 results'));
    await user.clear(input);
    await user.type(input, 'zzz');
    await waitFor(() => expect(status).toHaveTextContent('No results'));
  });

  it('says "Search is unavailable" when the index cannot be searched', async () => {
    search.impl = async () => {
      throw new Error('failed to fetch exported search indexes');
    };
    const { user } = await setup();
    await user.click(screen.getByRole('button', { name: 'Search' }));
    await user.type(await screen.findByRole('combobox'), 'text');
    expect(await screen.findByText('Search is unavailable right now.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Search is unavailable'));
  });
});

describe('PanuxSearchDialog selection', () => {
  it('Enter navigates to the active result and does NOT restore focus to the opener', async () => {
    const { user, trigger } = await setup();
    await user.click(trigger);
    const input = await screen.findByRole('combobox');
    await user.type(input, 'text');
    await screen.findAllByRole('option');
    await user.keyboard('{ArrowDown}');
    await waitFor(() =>
      expect(input).toHaveAttribute('aria-activedescendant', screen.getAllByRole('option')[1]!.id),
    );
    await user.keyboard('{Enter}');
    expect(router.push).toHaveBeenCalledWith('/docs/components/text#sizes');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(trigger).not.toHaveFocus();
    expect(document.body).toHaveFocus();
  });

  it('clicking a result navigates to it and does not restore focus to the opener', async () => {
    const { user, trigger } = await setup();
    await openAndType(user, 'text');
    await user.click(screen.getAllByRole('option')[2]!);
    expect(router.push).toHaveBeenCalledWith('/docs/components/text#props');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(trigger).not.toHaveFocus();
  });

  it('does not navigate on Enter or arrows while an IME composition is in progress', async () => {
    const { user } = await setup();
    const input = await openAndType(user, 'text');
    const before = input.getAttribute('aria-activedescendant');
    // The standard flag, and Safari's form (isComposing false, keyCode 229).
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
    fireEvent.keyDown(input, { key: 'ArrowDown', isComposing: true });
    fireEvent.keyDown(input, { key: 'ArrowDown', keyCode: 229 });
    expect(router.push).not.toHaveBeenCalled();
    expect(input).toHaveAttribute('aria-activedescendant', before ?? '');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('PanuxSearchDialog focus return on dismiss', () => {
  it('Escape closes the dialog and returns focus to the opener', async () => {
    const { user, trigger } = await setup();
    await user.click(trigger);
    await screen.findByRole('combobox');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(trigger).toHaveFocus();
  });

  it('the close button closes the dialog and returns focus to the opener', async () => {
    const { user, trigger } = await setup();
    await user.click(trigger);
    await screen.findByRole('combobox');
    await user.click(screen.getByRole('button', { name: 'ESC, close search' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(trigger).toHaveFocus();
  });

  it('the close button accessible name contains its visible text (label in name)', async () => {
    const { user, trigger } = await setup();
    await user.click(trigger);
    await screen.findByRole('combobox');
    const close = screen.getByRole('button', { name: /close search/i });
    expect(close.textContent).toBe('ESC');
    expect(close.getAttribute('aria-label')?.toLowerCase()).toContain((close.textContent ?? '').toLowerCase());
  });

  it('clicking the overlay closes the dialog and returns focus to the opener', async () => {
    const { user, trigger } = await setup({ pointerEventsCheck: 0 });
    await user.click(trigger);
    await screen.findByRole('combobox');
    const overlay = document.querySelector('[data-docs-search="overlay"]');
    expect(overlay).not.toBeNull();
    await user.click(overlay as Element);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(trigger).toHaveFocus();
  });

  it('the Cmd+K toggle closes the dialog and returns focus to the opener', async () => {
    const { user, trigger } = await setup();
    await user.click(trigger);
    await screen.findByRole('combobox');
    await user.keyboard('{Meta>}k{/Meta}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(trigger).toHaveFocus();
  });

  it('returns focus to whichever element opened it, not always the same trigger', async () => {
    const { user } = await setup({ removable: true });
    const other = screen.getByRole('button', { name: 'Other opener' });
    await user.click(other);
    await screen.findByRole('combobox');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(other).toHaveFocus();
  });

  it('falls back to the visible search trigger when the opener left the DOM', async () => {
    const { user, trigger } = await setup({ removable: true });
    const other = screen.getByRole('button', { name: 'Other opener' });
    const hiddenIconTrigger = document.querySelector<HTMLElement>('[data-search]');
    await user.click(other);
    await screen.findByRole('combobox');
    // The harness's own button unmounts the opener (fireEvent: the button is behind the modal).
    fireEvent.click(screen.getByText('Remove opener'));
    await waitFor(() => expect(other.isConnected).toBe(false));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(trigger).toHaveFocus();
    expect(hiddenIconTrigger).not.toHaveFocus();
  });

  it('records a fresh opener on every open', async () => {
    const { user, trigger } = await setup({ removable: true });
    const other = screen.getByRole('button', { name: 'Other opener' });
    await user.click(trigger);
    await screen.findByRole('combobox');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveFocus());
    await user.click(other);
    await screen.findByRole('combobox');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(other).toHaveFocus());
  });
});
