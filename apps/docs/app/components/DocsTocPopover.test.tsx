import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DocsTocPopover } from './DocsTocPopover';

// The real `TOCPopover` needs Fumadocs' DocsLayout + TOC contexts, which a
// jsdom render cannot provide. It is replaced by a stand-in with the same
// outer shape (a container carrying `data-toc-popover` around a bare
// `<header>`); app/fumadocsContract.test.ts reads the installed dist to prove
// the real component still has that shape.
vi.mock('fumadocs-ui/layouts/docs/page/slots/toc', () => ({
  TOCPopover: () => (
    <div data-toc-popover="">
      <header>
        <button type="button">On this page</button>
      </header>
    </div>
  ),
}));

describe('DocsTocPopover', () => {
  it('wraps the popover in a navigation landmark named "On this page"', () => {
    render(<DocsTocPopover />);
    const nav = screen.getByRole('navigation', { name: 'On this page' });
    expect(nav.tagName).toBe('NAV');
    expect(nav.querySelector('[data-toc-popover]')).not.toBeNull();
  });

  it('the popover <header> is a descendant of the <nav> element (generic, not a page banner; axe verifies the banner part)', () => {
    render(<DocsTocPopover />);
    const header = document.querySelector('header')!;
    expect(header.closest('nav')).toHaveAttribute('aria-label', 'On this page');
  });

  it('keeps Fumadocs\' trigger reachable inside the wrapper', () => {
    render(<DocsTocPopover />);
    expect(screen.getByRole('navigation', { name: 'On this page' })).toContainElement(
      screen.getByRole('button', { name: 'On this page' }),
    );
  });
});
