import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setPreviewDirection } from '../previewDirection';
import { DemoSourceProvider } from './DemoSourceProvider';
import { Example } from './Example';

vi.mock('../../lib/highlight', () => ({
  highlightCode: vi.fn(async (code: string) => `<pre><code>${code}</code></pre>`),
}));

/**
 * Zero-axe-violations gate for the `Example` Preview/Code block, across
 * every documented state — CLAUDE.md holds apps/docs to the same
 * zero-violation bar as the component library. See
 * .claude/context/docs-page-pattern.md §4/§7.
 */
describe('Example a11y', () => {
  it('has zero axe violations in the default Preview state', async () => {
    const { container } = render(
      <DemoSourceProvider source="<div>hi</div>">
        <Example>
          <button type="button">Click me</button>
        </Example>
      </DemoSourceProvider>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations in the Code tab state', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <DemoSourceProvider source="<button>Click me</button>">
        <Example>
          <button type="button">Click me</button>
        </Example>
      </DemoSourceProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Code' }));
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations in the no-source alert-fallback state', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <Example>
        <div>no provider wired</div>
      </Example>,
    );
    await user.click(screen.getByRole('button', { name: 'Code' }));
    expect(await axe(container)).toHaveNoViolations();
  });

  describe('RTL preview', () => {
    afterEach(() => {
      setPreviewDirection('ltr');
      window.localStorage.clear();
    });

    it('has zero axe violations in the Preview state with the RTL toggle on', async () => {
      setPreviewDirection('rtl');
      const { container } = render(
        <DemoSourceProvider source="<div>hi</div>">
          <Example>
            <button type="button">Click me</button>
          </Example>
        </DemoSourceProvider>,
      );
      expect(await axe(container)).toHaveNoViolations();
    });

    it('has zero axe violations in the Code state with the RTL toggle on', async () => {
      setPreviewDirection('rtl');
      const user = userEvent.setup();
      const { container } = render(
        <DemoSourceProvider source="<button>Click me</button>">
          <Example>
            <button type="button">Click me</button>
          </Example>
        </DemoSourceProvider>,
      );
      await user.click(screen.getByRole('button', { name: 'Code' }));
      expect(await axe(container)).toHaveNoViolations();
    });
  });
});
