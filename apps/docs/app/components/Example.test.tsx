import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setPreviewDirection } from '../previewDirection';
import { highlightCode } from '../../lib/highlight';
import { DemoSourceProvider } from './DemoSourceProvider';
import { Example } from './Example';

// `highlightCode` lazily loads Shiki's WASM-backed engine — far too heavy
// (and unrelated to what this test file covers) for a unit test. Mocked to
// a synchronous, deterministic stand-in; Shiki's own highlighting output
// isn't this component's responsibility to verify. Escapes like a real
// highlighter would, so the source's own `<`/`>` land in the DOM as text via
// `dangerouslySetInnerHTML`, not as parsed elements.
vi.mock('../../lib/highlight', () => ({
  highlightCode: vi.fn(async (code: string) => `<pre><code>${escapeHtml(code)}</code></pre>`),
}));

function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Unit/interaction coverage for the Preview/Code `Example` block — see
 * .claude/context/docs-page-pattern.md §4. `Example` takes no `code` prop;
 * its source comes from `DemoSourceProvider`/`useDemoSource()` (populated at
 * build time by scripts/generate-demo-source.mjs) — these tests exercise
 * that contract directly via the provider, not the generator.
 */
describe('Example', () => {
  it('renders the preview (children) by default', () => {
    render(
      <DemoSourceProvider source="<div>hi</div>">
        <Example>
          <button type="button">Click me</button>
        </Example>
      </DemoSourceProvider>,
    );
    expect(screen.getByRole('button', { name: 'Click me' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Preview' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Code' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('switches to the Code tab and shows the highlighted source', async () => {
    const user = userEvent.setup();
    render(
      <DemoSourceProvider source="<button>Click me</button>">
        <Example>
          <button type="button">Click me</button>
        </Example>
      </DemoSourceProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Code' }));

    expect(screen.getByRole('button', { name: 'Code' })).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => {
      expect(screen.getByText('<button>Click me</button>')).toBeInTheDocument();
    });
  });

  it('shows the raw source in a fallback <pre> before highlighting resolves', async () => {
    // Never-resolving highlight call — deterministically keeps the
    // component in its pre-highlight state regardless of timing, rather
    // than racing a fast-resolving mock.
    vi.mocked(highlightCode).mockImplementationOnce(() => new Promise(() => {}));
    const user = userEvent.setup();
    render(
      <DemoSourceProvider source="<span>raw</span>">
        <Example>
          <span>raw</span>
        </Example>
      </DemoSourceProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Code' }));

    expect(screen.getByText('<span>raw</span>').closest('pre')).toBeInTheDocument();
  });

  it('copies the exact source to the clipboard and shows a transient confirmation', async () => {
    // `userEvent.setup()` attaches its own real Clipboard stub to
    // `navigator.clipboard` (jsdom implements none) — read it back via
    // `readText()` rather than asserting on a hand-rolled spy, since the
    // stub isn't a vitest mock and setup() unconditionally overwrites
    // whatever `navigator.clipboard` was defined as beforehand.
    const user = userEvent.setup();
    render(
      <DemoSourceProvider source="<Foo bar=&quot;baz&quot; />">
        <Example>
          <div />
        </Example>
      </DemoSourceProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Copy' }));

    await expect(navigator.clipboard.readText()).resolves.toBe('<Foo bar="baz" />');
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
  });

  it('renders a visible role="alert" fallback in the Code tab when no DemoSourceProvider is present', async () => {
    const user = userEvent.setup();
    render(
      <Example>
        <div>no provider wired</div>
      </Example>,
    );

    await user.click(screen.getByRole('button', { name: 'Code' }));

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(within(screen.getByRole('alert')).getByText(/no source available/i)).toBeInTheDocument();
  });

  it('disables the Copy button when no source is available', () => {
    render(
      <Example>
        <div>no provider wired</div>
      </Example>,
    );
    expect(screen.getByRole('button', { name: 'Copy' })).toBeDisabled();
  });

  describe('RTL preview toggle', () => {
    afterEach(() => {
      setPreviewDirection('ltr');
      window.localStorage.clear();
    });

    const paneOf = (container: HTMLElement) =>
      container.querySelector<HTMLElement>('[data-docs-preview-pane]');

    it('renders the preview pane left-to-right by default', () => {
      const { container } = render(
        <DemoSourceProvider source="x">
          <Example>
            <span>live</span>
          </Example>
        </DemoSourceProvider>,
      );
      expect(paneOf(container)).toHaveAttribute('dir', 'ltr');
    });

    it('puts dir="rtl" on the preview pane only when the toggle store is rtl, and the toolbar stays ltr', () => {
      setPreviewDirection('rtl');
      const { container } = render(
        <DemoSourceProvider source="x">
          <Example>
            <span>live</span>
          </Example>
        </DemoSourceProvider>,
      );
      const pane = paneOf(container)!;
      expect(pane).toHaveAttribute('dir', 'rtl');
      expect(within(pane).getByText('live')).toBeInTheDocument();
      const toolbar = screen.getByRole('button', { name: 'Preview' }).closest('[dir]')!;
      expect(toolbar).toHaveAttribute('dir', 'ltr');
      expect(pane.contains(toolbar)).toBe(false);
    });

    it('never puts dir on the Example root: only the pane follows the toggle', () => {
      setPreviewDirection('rtl');
      const { container } = render(
        <DemoSourceProvider source="x">
          <Example>
            <span>live</span>
          </Example>
        </DemoSourceProvider>,
      );
      const root = container.firstElementChild!;
      expect(root).not.toHaveAttribute('dir');
      // exactly one element in the whole block is right-to-left: the pane
      expect(container.querySelectorAll('[dir="rtl"]')).toHaveLength(1);
      expect(paneOf(container)).toHaveAttribute('dir', 'rtl');
    });

    it('keeps the "No source available" alert left-to-right when the toggle is rtl', async () => {
      setPreviewDirection('rtl');
      const user = userEvent.setup();
      render(
        <Example>
          <span>live</span>
        </Example>,
      );
      await user.click(screen.getByRole('button', { name: 'Code' }));
      expect(screen.getByRole('alert')).toHaveAttribute('dir', 'ltr');
    });

    it('updates a mounted pane when the direction changes', () => {
      const { container } = render(
        <DemoSourceProvider source="x">
          <Example>
            <span>live</span>
          </Example>
        </DemoSourceProvider>,
      );
      act(() => setPreviewDirection('rtl'));
      expect(paneOf(container)).toHaveAttribute('dir', 'rtl');
    });

    it('keeps the Code panel left-to-right, outside the pane, even when the toggle is rtl', async () => {
      setPreviewDirection('rtl');
      const user = userEvent.setup();
      const { container } = render(
        <DemoSourceProvider source="<b>code</b>">
          <Example>
            <span>live</span>
          </Example>
        </DemoSourceProvider>,
      );
      await user.click(screen.getByRole('button', { name: 'Code' }));
      await waitFor(() => {
        expect(screen.getByText('<b>code</b>')).toBeInTheDocument();
      });
      expect(paneOf(container)).toBeNull();
      const panel = screen.getByRole('group', { name: 'Source code' });
      expect(panel).toHaveAttribute('dir', 'ltr');
      expect(panel).toHaveAttribute('tabindex', '0');
    });

    it('keeps the fallback <pre> left-to-right and keyboard-reachable', async () => {
      setPreviewDirection('rtl');
      vi.mocked(highlightCode).mockImplementationOnce(() => new Promise(() => {}));
      const user = userEvent.setup();
      render(
        <DemoSourceProvider source="<i>raw</i>">
          <Example>
            <span>live</span>
          </Example>
        </DemoSourceProvider>,
      );
      await user.click(screen.getByRole('button', { name: 'Code' }));
      const pre = screen.getByText('<i>raw</i>').closest('pre')!;
      expect(pre).toHaveAttribute('dir', 'ltr');
      expect(pre).toHaveAttribute('tabindex', '0');
    });

    it('hydrates an rtl-stored preference without a hydration error (server renders ltr, then re-renders rtl)', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      window.localStorage.setItem('panux-docs-preview-dir', 'rtl');
      setPreviewDirection('rtl');
      const tree = (
        <DemoSourceProvider source="x">
          <Example>
            <span>live</span>
          </Example>
        </DemoSourceProvider>
      );
      const html = renderToString(tree);
      expect(html).toContain('dir="ltr"');
      const host = document.createElement('div');
      host.innerHTML = html;
      document.body.appendChild(host);
      await act(async () => {
        hydrateRoot(host, tree);
      });
      expect(error).not.toHaveBeenCalled();
      expect(paneOf(host)).toHaveAttribute('dir', 'rtl');
      host.remove();
      error.mockRestore();
    });
  });
});
