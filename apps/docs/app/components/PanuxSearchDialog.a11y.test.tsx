import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchHarness, TEXT_RESULTS, type SearchItemFixture } from './PanuxSearchDialog.harness';

// Same seam as PanuxSearchDialog.test.tsx: only the Orama client is replaced.
const search = vi.hoisted(() => ({
  impl: async (_query: string): Promise<SearchItemFixture[]> => [],
}));
vi.mock('fumadocs-core/search/client/orama-static', () => ({
  oramaStaticClient: () => ({ deps: [], search: (query: string) => search.impl(query) }),
}));

const THEME_CLASSES = ['light', 'dark', 'contrast'] as const;

beforeEach(() => {
  search.impl = async (query) => (query === 'zzz' ? [] : TEXT_RESULTS);
});

afterEach(() => {
  document.documentElement.className = '';
});

/** Axe runs over the whole body: the dialog is portaled out of the render container. */
async function violations() {
  return (await axe(document.body)).violations;
}

async function openDialog() {
  const user = userEvent.setup();
  render(<SearchHarness />);
  await user.click(await screen.findByRole('button', { name: 'Search' }));
  const input = await screen.findByRole('combobox');
  return { user, input };
}

describe.each(THEME_CLASSES)('PanuxSearchDialog a11y (%s)', (theme) => {
  beforeEach(() => {
    document.documentElement.className = theme === 'light' ? '' : theme;
    if (theme === 'dark') document.documentElement.classList.add('dark');
  });

  it('has zero axe violations while closed', async () => {
    render(<SearchHarness />);
    await screen.findByRole('button', { name: 'Search' });
    expect(await violations()).toEqual([]);
  });

  it('has zero axe violations open with an empty query', async () => {
    await openDialog();
    expect(await violations()).toEqual([]);
  });

  it('has zero axe violations while a search is loading', async () => {
    search.impl = () => new Promise<SearchItemFixture[]>(() => {});
    const { user, input } = await openDialog();
    await user.type(input, 'text');
    await waitFor(() => expect(document.querySelector('[aria-busy="true"]')).not.toBeNull());
    expect(await violations()).toEqual([]);
  });

  it('has zero axe violations with results and the first item active', async () => {
    const { user, input } = await openDialog();
    await user.type(input, 'text');
    await screen.findAllByRole('option');
    await waitFor(() => expect(input).toHaveAttribute('aria-activedescendant'));
    expect(await violations()).toEqual([]);
  });

  it('has zero axe violations with results after ArrowDown', async () => {
    const { user, input } = await openDialog();
    await user.type(input, 'text');
    const options = await screen.findAllByRole('option');
    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(input).toHaveAttribute('aria-activedescendant', options[1]!.id));
    expect(await violations()).toEqual([]);
  });

  it('has zero axe violations with no results', async () => {
    const { user, input } = await openDialog();
    await user.type(input, 'zzz');
    await screen.findByText('No results found');
    expect(await violations()).toEqual([]);
  });

  it('has zero axe violations when the index cannot be loaded', async () => {
    search.impl = async () => {
      throw new Error('failed to fetch exported search indexes');
    };
    const { user, input } = await openDialog();
    await user.type(input, 'text');
    await screen.findByText('Search is unavailable right now.');
    expect(await violations()).toEqual([]);
  });
});

describe('PanuxSearchDialog a11y harness', () => {
  it('sanity: the harness can fail (aria-selected on a plain button is aria-allowed-attr)', async () => {
    // The shape Fumadocs' stock list item renders: a role-less button with aria-selected.
    const { container } = render(
      <button type="button" aria-selected="true">
        Result
      </button>,
    );
    expect((await axe(container)).violations.map((v) => v.id)).toContain('aria-allowed-attr');
  });
});

// jsdom has no layout, so axe's `scrollable-region-focusable` rule never sees an
// overflowing list. These stubs give the result scroller a taller scrollHeight than
// clientHeight, an auto overflow-y and options that sit outside its box, which is
// what the rule's matcher looks for in a real browser.
function stubOverflowingList(scroller: HTMLElement) {
  scroller.style.overflowY = 'auto';
  Object.defineProperty(scroller, 'scrollHeight', { configurable: true, value: 3000 });
  Object.defineProperty(scroller, 'clientHeight', { configurable: true, value: 460 });
  const rect = (top: number, bottom: number) =>
    ({ top, bottom, left: 0, right: 600, width: 600, height: bottom - top, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;
  scroller.getBoundingClientRect = () => rect(0, 460);
  for (const option of scroller.querySelectorAll<HTMLElement>('[role="option"]')) {
    option.getBoundingClientRect = () => rect(1000, 1040);
  }
  // scroll-into-view-if-needed (the list scrolls the active option) calls Element.scroll, which jsdom lacks.
  Element.prototype.scroll = () => {};
  Range.prototype.getClientRects = () => [rect(1000, 1040)] as unknown as DOMRectList;
}

describe('PanuxSearchDialog a11y with an overflowing result list', () => {
  async function openWithResults() {
    const { user, input } = await openDialog();
    await user.type(input, 'text');
    await screen.findAllByRole('option');
    await waitFor(() => expect(input).toHaveAttribute('aria-activedescendant'));
    return { user, input };
  }

  it.each(THEME_CLASSES)('has zero axe violations with results overflowing the scroller (%s)', async (theme) => {
    document.documentElement.className = theme === 'light' ? '' : theme === 'dark' ? 'dark' : 'contrast';
    const { user, input } = await openWithResults();
    stubOverflowingList(screen.getByRole('listbox'));
    expect(await violations()).toEqual([]);
    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(input).toHaveAttribute('aria-activedescendant', screen.getAllByRole('option')[1]!.id));
    expect(await violations()).toEqual([]);
  });

  it('makes the overflow scroller itself the listbox that the combobox controls (axe skips combobox popups)', async () => {
    const { input } = await openWithResults();
    const scroller = screen.getByRole('listbox');
    expect(scroller.className).toContain('overflow-y-auto');
    expect(scroller.id).toBe(input.getAttribute('aria-controls'));
    expect(scroller.tabIndex).toBe(-1);
    for (const option of scroller.children) expect(option).toHaveAttribute('role', 'option');
  });

  it('sanity: the stubs make axe report scrollable-region-focusable when the scroller is not the listbox', async () => {
    const { input } = await openWithResults();
    const scroller = screen.getByRole('listbox');
    scroller.removeAttribute('role');
    scroller.removeAttribute('id');
    input.removeAttribute('aria-controls');
    stubOverflowingList(scroller);
    const ids = (await violations()).map((v) => v.id);
    expect(ids).toContain('scrollable-region-focusable');
  });
});
