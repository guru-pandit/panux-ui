import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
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
});
