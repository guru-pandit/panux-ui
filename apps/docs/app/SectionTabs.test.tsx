import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SectionTabs } from './SectionTabs';

// SectionTabs reads Fumadocs' layout context and the router; those two seams
// are replaced, while `isLayoutTabActive` is Fumadocs' real implementation.
const mocks = vi.hoisted(() => ({
  tabs: [] as Array<{ title: string; url: string; unlisted?: boolean }>,
  pathname: '/docs',
}));
vi.mock('fumadocs-ui/layouts/docs', () => ({
  useDocsLayout: () => ({ props: { tabs: mocks.tabs } }),
}));
vi.mock('next/navigation', () => ({ usePathname: () => mocks.pathname }));

const TABS = [
  { title: 'Get Started', url: '/docs/get-started' },
  { title: 'Components', url: '/docs/components' },
  { title: 'Styling', url: '/docs/styling' },
  { title: 'Theming', url: '/docs/theming' },
];

describe('SectionTabs', () => {
  beforeEach(() => {
    mocks.tabs = TABS;
    mocks.pathname = '/docs/components/link';
  });

  it('is a navigation landmark named "Documentation sections" with one link per tab', () => {
    render(<SectionTabs />);
    const nav = screen.getByRole('navigation', { name: 'Documentation sections' });
    const links = Array.from(nav.querySelectorAll('a'));
    expect(links.map((a) => a.textContent)).toEqual(['Get Started', 'Components', 'Styling', 'Theming']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(TABS.map((t) => t.url));
  });

  it('marks only the active tab with aria-current="page"', () => {
    render(<SectionTabs />);
    expect(screen.getByRole('link', { name: 'Components' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Styling' })).not.toHaveAttribute('aria-current');
    expect(screen.getAllByRole('link').filter((l) => l.hasAttribute('aria-current'))).toHaveLength(1);
  });

  it('follows the pathname', () => {
    mocks.pathname = '/docs/theming/overview';
    render(<SectionTabs />);
    expect(screen.getByRole('link', { name: 'Theming' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Components' })).not.toHaveAttribute('aria-current');
  });

  it('the LAST matching tab wins, so a nested root folder beats its parent', () => {
    mocks.tabs = [
      { title: 'Components', url: '/docs/components' },
      { title: 'Typography', url: '/docs/components/typography' },
    ];
    mocks.pathname = '/docs/components/typography/link';
    render(<SectionTabs />);
    expect(screen.getByRole('link', { name: 'Typography' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Components' })).not.toHaveAttribute('aria-current');
  });

  it('marks nothing current when no tab matches the path', () => {
    mocks.pathname = '/docs';
    render(<SectionTabs />);
    expect(document.querySelector('[aria-current]')).toBeNull();
  });

  it('omits an unlisted tab unless it is the active one', () => {
    mocks.tabs = [...TABS, { title: 'Hidden', url: '/docs/hidden', unlisted: true }];
    const { unmount } = render(<SectionTabs />);
    expect(screen.queryByRole('link', { name: 'Hidden' })).toBeNull();
    unmount();
    mocks.pathname = '/docs/hidden/page';
    render(<SectionTabs />);
    expect(screen.getByRole('link', { name: 'Hidden' })).toHaveAttribute('aria-current', 'page');
  });

  it('renders nothing when there are no tabs', () => {
    mocks.tabs = [];
    const { container } = render(<SectionTabs />);
    expect(container).toBeEmptyDOMElement();
  });
});
