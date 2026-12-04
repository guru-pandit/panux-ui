import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it, vi } from 'vitest';
import { SectionTabs } from './SectionTabs';

const mocks = vi.hoisted(() => ({
  tabs: [
    { title: 'Get Started', url: '/docs/get-started' },
    { title: 'Components', url: '/docs/components' },
  ] as Array<{ title: string; url: string }>,
  pathname: '/docs/components/link',
}));
vi.mock('fumadocs-ui/layouts/docs', () => ({
  useDocsLayout: () => ({ props: { tabs: mocks.tabs } }),
}));
vi.mock('next/navigation', () => ({ usePathname: () => mocks.pathname }));

describe('SectionTabs a11y', () => {
  it('has zero axe violations beside a main landmark', async () => {
    const { container } = render(
      <>
        <SectionTabs />
        <main>
          <h1>Page</h1>
        </main>
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('sanity: the harness can fail (a second navigation landmark with the same name is landmark-unique)', async () => {
    const { container } = render(
      <>
        <SectionTabs />
        <nav aria-label="Documentation sections">
          <a href="/x">x</a>
        </nav>
        <main>
          <h1>Page</h1>
        </main>
      </>,
    );
    expect((await axe(container)).violations.map((v) => v.id)).toContain('landmark-unique');
  });
});

describe('SectionTabs a11y with eight tabs', () => {
  it('has zero axe violations with every tab present and the last one current', async () => {
    mocks.tabs = ['Get Started', 'Components', 'Icons', 'Examples', 'Styling', 'Theming', 'Contract', 'Accessibility'].map((title) => ({
      title,
      url: `/docs/${title.toLowerCase().replace(' ', '-')}`,
    }));
    mocks.pathname = '/docs/accessibility';
    const { container } = render(
      <>
        <SectionTabs />
        <main>
          <h1>Page</h1>
        </main>
      </>,
    );
    expect(container.querySelectorAll('nav a')).toHaveLength(8);
    expect(await axe(container)).toHaveNoViolations();
  });
});
