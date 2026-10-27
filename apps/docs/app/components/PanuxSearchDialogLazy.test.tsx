import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadOramaStatic, resetOramaStaticCache } from './PanuxSearchDialog';
import { createLazySearchDialog } from './PanuxSearchDialogLazy';

// The lazy boundary is driven with a stub dialog and a controllable loader, so a
// chunk-load failure can be simulated without touching the real module graph.
function Stub({ open }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return open ? <div role="dialog">stub dialog</div> : null;
}

const noop = () => {};

describe('PanuxSearchDialogLazy', () => {
  beforeEach(() => {
    // React logs a caught render error to console.error; the test asserts the outcome instead.
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders nothing while the chunk loads (its own Suspense, no provider needed) and the dialog once it has', async () => {
    let resolve!: (module: { PanuxSearchDialog: typeof Stub }) => void;
    const Lazy = createLazySearchDialog(
      () => new Promise((res) => { resolve = res; }),
    );
    const { container } = render(<Lazy open onOpenChange={noop} />);
    expect(container).toBeEmptyDOMElement();
    resolve({ PanuxSearchDialog: Stub });
    expect(await screen.findByRole('dialog')).toHaveTextContent('stub dialog');
  });

  it('renders nothing, and does not throw, when the chunk fails to load', async () => {
    const load = vi.fn().mockRejectedValue(new Error('ChunkLoadError'));
    const Lazy = createLazySearchDialog(load);
    const { container } = render(<Lazy open onOpenChange={noop} />);
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(container).toBeEmptyDOMElement();
  });

  it('retries the load on the next open change after a failure and recovers', async () => {
    const load = vi
      .fn()
      .mockRejectedValueOnce(new Error('ChunkLoadError'))
      .mockResolvedValue({ PanuxSearchDialog: Stub });
    const Lazy = createLazySearchDialog(load);
    const { container, rerender } = render(<Lazy open onOpenChange={noop} />);
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(container).toBeEmptyDOMElement();
    // The user toggles search closed and open again (Cmd+K twice, or Escape then the trigger).
    rerender(<Lazy open={false} onOpenChange={noop} />);
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
    rerender(<Lazy open onOpenChange={noop} />);
    expect(await screen.findByRole('dialog')).toHaveTextContent('stub dialog');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('does not retry on an open change when nothing failed', async () => {
    const load = vi.fn().mockResolvedValue({ PanuxSearchDialog: Stub });
    const Lazy = createLazySearchDialog(load);
    const { rerender } = render(<Lazy open onOpenChange={noop} />);
    await screen.findByRole('dialog');
    rerender(<Lazy open={false} onOpenChange={noop} />);
    rerender(<Lazy open onOpenChange={noop} />);
    await screen.findByRole('dialog');
    expect(load).toHaveBeenCalledTimes(1);
  });
});

describe('loadOramaStatic', () => {
  beforeEach(() => resetOramaStaticCache());
  afterEach(() => resetOramaStaticCache());

  const module = { oramaStaticClient: vi.fn() } as unknown as Awaited<ReturnType<typeof loadOramaStatic>>;

  it('caches a successful load', async () => {
    const importer = vi.fn().mockResolvedValue(module);
    const first = loadOramaStatic(importer);
    const second = loadOramaStatic(importer);
    expect(second).toBe(first);
    await expect(first).resolves.toBe(module);
    expect(importer).toHaveBeenCalledTimes(1);
  });

  it('forgets a rejected load so the next call fetches again and can recover', async () => {
    const importer = vi
      .fn()
      .mockRejectedValueOnce(new Error('ChunkLoadError'))
      .mockResolvedValue(module);
    await expect(loadOramaStatic(importer)).rejects.toThrow('ChunkLoadError');
    await expect(loadOramaStatic(importer)).resolves.toBe(module);
    expect(importer).toHaveBeenCalledTimes(2);
  });
});
