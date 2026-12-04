import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FrameworkProvider } from 'fumadocs-core/framework';
import { SidebarProvider } from 'fumadocs-ui/components/sidebar/base';
import { SidebarTabsDropdown } from 'fumadocs-ui/components/sidebar/tabs/dropdown';
import { axe } from 'jest-axe';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

/**
 * The mobile section picker. Below `md` the tab row is hidden and the drawer shows
 * Fumadocs' own `SidebarTabsDropdown` (no custom code, EX-1 plan). The six real tabs
 * with their one-line descriptions stand in for the options.
 *
 * The popover content is a role="dialog"; Fumadocs ships it without a name, which axe
 * reports as `aria-dialog-name`. A `pnpm patch` of fumadocs-ui (patches/, developer decision
 * 2026-12-04, see .claude/context/dependencies.md Patches) names it "Documentation sections".
 * This file renders the copy in `components/sidebar/tabs/dropdown.js`. The drawer on the real
 * pages renders its twin copy inside `layouts/docs/slots/sidebar.js`, which is not exported, so
 * the last test pins that file's source too; the live browser run covers it rendered. */
const require = createRequire(import.meta.url);

const OPTIONS = [
  { title: 'Get Started', url: '/docs/get-started', description: 'Install and wire the packages.' },
  { title: 'Components', url: '/docs/components', description: 'Every component.' },
  { title: 'Styling', url: '/docs/styling', description: 'Variables and data attributes.' },
  { title: 'Theming', url: '/docs/theming', description: 'Tokens and modes.' },
  { title: 'Contract', url: '/docs/contract', description: 'The machine-readable spec.' },
  { title: 'Accessibility', url: '/docs/accessibility', description: 'Keys and contrast.' },
];

function Dropdown() {
  return (
    <FrameworkProvider usePathname={() => '/docs/contract'} useRouter={() => ({ push() {}, refresh() {} })} useParams={() => ({})}>
      <SidebarProvider>
        <SidebarTabsDropdown options={OPTIONS} />
        <main>
          <h1>Page</h1>
        </main>
      </SidebarProvider>
    </FrameworkProvider>
  );
}

describe('mobile section dropdown a11y', () => {
  // The drawer decides its mode from a media query (jsdom has no matchMedia): a narrow screen.
  beforeAll(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: true,
      media: query,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
      onchange: null,
    }));
  });
  afterAll(() => vi.unstubAllGlobals());

  it('shows the current section and has zero axe violations while closed', async () => {
    const { container } = render(<Dropdown />);
    expect(screen.getByRole('button', { name: /Contract/ })).toHaveAttribute('aria-expanded', 'false');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('opens by keyboard and lists every tab as a link', async () => {
    const user = userEvent.setup();
    render(<Dropdown />);
    screen.getByRole('button', { name: /Contract/ }).focus();
    await user.keyboard('{Enter}');
    for (const tab of OPTIONS) expect(await screen.findByRole('link', { name: new RegExp(tab.title) })).toHaveAttribute('href', tab.url);
  });

  it('has zero axe violations while open and names the dialog', async () => {
    const user = userEvent.setup();
    render(<Dropdown />);
    await user.click(screen.getByRole('button', { name: /Contract/ }));
    await screen.findByRole('link', { name: /Accessibility/ });
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Documentation sections');
    expect(await axe(document.body)).toHaveNoViolations();
  });

  it('keeps the name on the twin copy inside the docs layout sidebar (patched source)', () => {
    const dist = join(dirname(require.resolve('fumadocs-ui/components/sidebar/tabs/dropdown')), '..', '..', '..');
    for (const file of ['layouts/docs/slots/sidebar.js', 'components/sidebar/tabs/dropdown.js']) {
      const source = readFileSync(join(dist, file), 'utf8');
      expect(source, file).toMatch(/jsx\(PopoverContent, \{\s*"aria-label": "Documentation sections"/);
    }
  });
});
