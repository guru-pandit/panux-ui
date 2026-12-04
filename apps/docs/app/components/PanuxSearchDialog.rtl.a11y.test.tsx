import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { router, SearchHarness, TEXT_RESULTS, type SearchItemFixture } from './PanuxSearchDialog.harness';

// Same seam as PanuxSearchDialog.a11y.test.tsx: only the Orama client is replaced.
const search = vi.hoisted(() => ({
  impl: async (_query: string): Promise<SearchItemFixture[]> => [],
}));
vi.mock('fumadocs-core/search/client/orama-static', () => ({
  oramaStaticClient: () => ({ deps: [], search: (query: string) => search.impl(query) }),
}));

/**
 * The search dialog with the document direction right-to-left, in the three themes.
 * The docs chrome is LTR by decision (EX-1 plan), but a reader's browser or an
 * embedded page can still set `dir="rtl"` on the root, and the dialog must stay
 * operable and axe-clean then: the open dialog, the results, ArrowDown, no results.
 * jsdom has no layout, so mirrored placement is a manual check (see the QA list).
 */
const THEME_CLASSES = ['light', 'dark', 'contrast'] as const;

beforeEach(() => {
  search.impl = async (query) => (query === 'zzz' ? [] : TEXT_RESULTS);
});

afterEach(() => {
  document.documentElement.className = '';
  document.documentElement.removeAttribute('dir');
  router.push.mockClear();
});

describe.each(THEME_CLASSES)('PanuxSearchDialog in RTL (%s)', (theme) => {
  beforeEach(() => {
    document.documentElement.dir = 'rtl';
    document.documentElement.className = theme === 'light' ? '' : theme;
    if (theme === 'dark') document.documentElement.classList.add('dark');
  });

  async function openDialog() {
    const user = userEvent.setup();
    render(<SearchHarness />);
    await user.click(await screen.findByRole('button', { name: 'Search' }));
    const input = await screen.findByRole('combobox');
    return { user, input };
  }

  it('has zero axe violations open, with results, after ArrowDown and with no results', async () => {
    const { user, input } = await openDialog();
    expect(document.documentElement.dir).toBe('rtl');
    expect((await axe(document.body)).violations).toEqual([]);

    await user.type(input, 'text');
    const options = await screen.findAllByRole('option');
    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(input).toHaveAttribute('aria-activedescendant', options[1]!.id));
    expect((await axe(document.body)).violations).toEqual([]);

    await user.clear(input);
    await user.type(input, 'zzz');
    await screen.findByText('No results found');
    expect((await axe(document.body)).violations).toEqual([]);
  });

  it('opens a result with Enter, as in LTR', async () => {
    const { user, input } = await openDialog();
    await user.type(input, 'text');
    await screen.findAllByRole('option');
    await user.keyboard('{Enter}');
    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/docs/components/text'));
    await waitFor(() => expect(screen.queryByRole('combobox')).toBeNull());
  });
});
