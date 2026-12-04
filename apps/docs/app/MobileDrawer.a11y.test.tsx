import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FrameworkProvider } from 'fumadocs-core/framework';
import { SidebarDrawerContent, SidebarProvider, SidebarTrigger } from 'fumadocs-ui/components/sidebar/base';
import { axe } from 'jest-axe';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

/**
 * The mobile documentation drawer. Fumadocs ships the drawer (`SidebarDrawerContent`,
 * `#nd-sidebar-mobile`) as a bare `<aside>`: no role, no name, no Escape, no focus trap,
 * and focus lands on `<body>` when it closes. A `pnpm patch` of fumadocs-ui (developer decision
 * 2026-12-04, see .claude/context/dependencies.md Patches) wraps it in Radix Dialog, which
 * Fumadocs already depends on for its search dialog, and renders it as a `<div>` because axe
 * rejects role="dialog" on an `<aside>` (aria-allowed-role). This file renders the patched component
 * for real in jsdom (the layout's own `layouts/docs/slots/sidebar.js` only composes it, so
 * there is one copy of the behaviour) and pins the patched source. The live 3-engine browser
 * run covers layout, animation and the real focus order.
 */
const require = createRequire(import.meta.url);

function Drawer() {
  return (
    <FrameworkProvider usePathname={() => '/docs/get-started'} useRouter={() => ({ push() {}, refresh() {} })} useParams={() => ({})}>
      <SidebarProvider>
        <header>
          <SidebarTrigger>Menu</SidebarTrigger>
        </header>
        <main>
          <h1>Page</h1>
          <a href="/docs/elsewhere">Behind the drawer</a>
        </main>
        <SidebarDrawerContent>
          <a href="/docs/get-started">Get Started</a>
          <a href="/docs/components">Components</a>
          <button type="button">Last</button>
        </SidebarDrawerContent>
      </SidebarProvider>
    </FrameworkProvider>
  );
}

describe('mobile documentation drawer', () => {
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

  it('renders nothing while closed and has zero axe violations', async () => {
    const { container } = render(<Drawer />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.getElementById('nd-sidebar-mobile')).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('opens as a modal dialog named "Documentation navigation" and keeps the id the trigger controls', async () => {
    const user = userEvent.setup();
    render(<Drawer />);
    const trigger = screen.getByRole('button', { name: 'Open Sidebar' });
    await user.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: 'Documentation navigation' });
    expect(dialog.tagName).toBe('DIV');
    expect(dialog).toHaveAttribute('id', 'nd-sidebar-mobile');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('data-state', 'open');
    expect(trigger).toHaveAttribute('aria-controls', 'nd-sidebar-mobile');
  });

  it('moves focus into the drawer and traps it through ten Tab presses', async () => {
    const user = userEvent.setup();
    render(<Drawer />);
    await user.click(screen.getByRole('button', { name: 'Open Sidebar' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    for (let i = 0; i < 10; i += 1) {
      await user.tab();
      expect(dialog.contains(document.activeElement), `Tab ${i + 1} stayed inside`).toBe(true);
    }
    for (let i = 0; i < 4; i += 1) {
      await user.tab({ shift: true });
      expect(dialog.contains(document.activeElement), `Shift+Tab ${i + 1} stayed inside`).toBe(true);
    }
  });

  it('hides the page behind it from assistive technology while open', async () => {
    const user = userEvent.setup();
    render(<Drawer />);
    await user.click(screen.getByRole('button', { name: 'Open Sidebar' }));
    await screen.findByRole('dialog');
    expect(screen.queryByRole('link', { name: 'Behind the drawer' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Components' })).toBeInTheDocument();
  });

  it('closes on Escape and returns focus to the Open Sidebar trigger', async () => {
    const user = userEvent.setup();
    render(<Drawer />);
    const trigger = screen.getByRole('button', { name: 'Open Sidebar' });
    await user.click(trigger);
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it('returns focus to the trigger when the drawer is closed by a click outside it', async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    render(<Drawer />);
    const trigger = screen.getByRole('button', { name: 'Open Sidebar' });
    await user.click(trigger);
    await screen.findByRole('dialog');
    await user.click(document.body);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it('has zero axe violations while open', async () => {
    const user = userEvent.setup();
    render(<Drawer />);
    await user.click(screen.getByRole('button', { name: 'Open Sidebar' }));
    await screen.findByRole('dialog');
    expect(await axe(document.body)).toHaveNoViolations();
  });

  it('pins the patched source (a Fumadocs bump that drops the patch fails here)', () => {
    const dist = join(dirname(require.resolve('fumadocs-ui/components/sidebar/base')), '..', '..');
    const source = readFileSync(join(dist, 'components/sidebar/base.js'), 'utf8');
    expect(source).toContain('from "@radix-ui/react-dialog"');
    expect(source).toContain('"Documentation navigation"');
    expect(source).toMatch(/jsxs\("div", \{\s*id: "nd-sidebar-mobile"/);
    expect(source).toMatch(/jsx\(DialogContent, \{\s*asChild: true,\s*"aria-modal"/);
  });
});
