import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DocsTocPopover } from './DocsTocPopover';

// The real `TOCPopover` needs Fumadocs' DocsLayout + TOC contexts, which a
// jsdom render cannot provide. It is replaced by a stand-in with the same
// outer shape (a container carrying `data-toc-popover` around a bare
// `<header>`). This mock does not prove the real shape: app/fumadocsContract.test.ts
// reads the installed dist and asserts the markers this component relies on
// (data-toc-popover, data-toc-popover-trigger, the ProgressCircle
// role="progressbar" inside the trigger, and the popover's own <header>).
vi.mock('fumadocs-ui/layouts/docs/page/slots/toc', () => ({
  TOCPopover: () => (
    <div data-toc-popover="">
      <header>
        <button type="button" data-toc-popover-trigger="">
          <svg role="progressbar" aria-valuenow={0.0357} aria-valuemin={0} aria-valuemax={1} />
          <span>Prose</span> <span>Usage</span>
        </button>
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

  it('hides the reading-progress ring so the trigger name is its visible text, not "0.0357 Prose Usage"', () => {
    render(<DocsTocPopover />);
    expect(document.querySelector('[role="progressbar"]')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('button', { name: 'Prose Usage' })).toBeInTheDocument();
  });

  it("keeps Fumadocs' trigger reachable inside the wrapper", () => {
    render(<DocsTocPopover />);
    expect(screen.getByRole('navigation', { name: 'On this page' })).toContainElement(
      screen.getByRole('button', { name: 'Prose Usage' }),
    );
  });
});
