import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it, vi } from 'vitest';
import { DocsTocPopover } from './DocsTocPopover';

// Same stand-in shape as DocsTocPopover.test.tsx (real TOCPopover needs the
// DocsLayout context). jsdom axe cannot run `region`/layout/colour rules but
// it DOES run landmark-no-duplicate-banner and landmark-unique, which is the
// reason the wrapper exists: without the <nav>, this tree has two banners.
vi.mock('fumadocs-ui/layouts/docs/page/slots/toc', () => ({
  TOCPopover: () => (
    <div data-toc-popover="">
      <header>
        <button type="button">On this page</button>
      </header>
    </div>
  ),
}));

describe('DocsTocPopover a11y', () => {
  it('has zero axe violations beside the mobile sub-nav banner, and the main landmark (the desktop rail is a second "On this page" nav, hidden at the complementary breakpoint, so it is never exposed together)', async () => {
    const { container } = render(
      <div>
        <header id="nd-subnav">
          <a href="/">Panux UI</a>
        </header>
        <DocsTocPopover />
        <main>
          <h1>Page</h1>
        </main>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('sanity: without the <nav> wrapper the same tree DOES violate (the harness can fail)', async () => {
    const { container } = render(
      <div>
        <header id="nd-subnav">
          <a href="/">Panux UI</a>
        </header>
        <header>
          <button type="button">On this page</button>
        </header>
        <main>
          <h1>Page</h1>
        </main>
      </div>,
    );
    const results = await axe(container);
    expect(results.violations.map((v) => v.id)).toContain('landmark-no-duplicate-banner');
  });
});
