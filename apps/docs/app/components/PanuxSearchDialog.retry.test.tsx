import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchHarness, TEXT_RESULTS, type SearchItemFixture } from './PanuxSearchDialog.harness';

// Fumadocs' static client caches the index load per `from` URL, a rejection
// included. This mock reproduces that: a URL that failed once keeps failing
// forever; a URL it has not seen yet succeeds once the "network" is back.
const net = vi.hoisted(() => ({
  online: false,
  failedFrom: new Set<string>(),
  froms: [] as string[],
}));
vi.mock('fumadocs-core/search/client/orama-static', () => ({
  oramaStaticClient: ({ from }: { from: string }) => ({
    deps: [],
    search: async (): Promise<SearchItemFixture[]> => {
      net.froms.push(from);
      if (net.failedFrom.has(from)) throw new Error('cached rejection for ' + from);
      if (!net.online) {
        net.failedFrom.add(from);
        throw new Error('failed to fetch exported search indexes');
      }
      return TEXT_RESULTS;
    },
  }),
}));

beforeEach(() => {
  net.online = false;
  net.failedFrom.clear();
  net.froms.length = 0;
});

async function openAndType(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.click(await screen.findByRole('button', { name: 'Search' }));
  const input = await screen.findByRole('combobox');
  await user.type(input, text);
  return input;
}

describe('PanuxSearchDialog retries after a failed index fetch', () => {
  it('the next keystroke retries with a fresh cache key and recovers without a reload', async () => {
    const user = userEvent.setup();
    render(<SearchHarness />);
    const input = await openAndType(user, 'a');
    await screen.findByText('Search is unavailable right now.');
    expect(net.froms).toEqual(['/api/search']);
    net.online = true;
    await user.type(input, 'b');
    expect(await screen.findAllByRole('option')).toHaveLength(3);
    expect(screen.queryByText('Search is unavailable right now.')).toBeNull();
    expect(net.froms).toEqual(['/api/search', '/api/search?retry=1']);
  });

  it('closing and reopening the dialog after a failure retries the same query', async () => {
    const user = userEvent.setup();
    render(<SearchHarness />);
    await openAndType(user, 'a');
    await screen.findByText('Search is unavailable right now.');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    net.online = true;
    await user.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findAllByRole('option')).toHaveLength(3);
    expect(screen.queryByText('Search is unavailable right now.')).toBeNull();
    expect(net.froms).toEqual(['/api/search', '/api/search?retry=1']);
  });

  it('keeps failing visibly (and keeps retrying with new keys) while the network stays down', async () => {
    const user = userEvent.setup();
    render(<SearchHarness />);
    const input = await openAndType(user, 'a');
    await screen.findByText('Search is unavailable right now.');
    await user.type(input, 'b');
    await waitFor(() => expect(net.froms).toEqual(['/api/search', '/api/search?retry=1']));
    expect(await screen.findByText('Search is unavailable right now.')).toBeInTheDocument();
    await user.type(input, 'c');
    await waitFor(() => expect(net.froms).toEqual(['/api/search', '/api/search?retry=1', '/api/search?retry=2']));
  });

  it('a healthy session never changes the cache key', async () => {
    net.online = true;
    const user = userEvent.setup();
    render(<SearchHarness />);
    const input = await openAndType(user, 'te');
    await screen.findAllByRole('option');
    await user.type(input, 'xt');
    await screen.findAllByRole('option');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(screen.getByRole('button', { name: 'Search' }));
    await screen.findAllByRole('option');
    expect(new Set(net.froms)).toEqual(new Set(['/api/search']));
  });
});
