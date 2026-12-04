import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SectionTabs, revealInline } from './SectionTabs';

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

/** Eight tabs: the final width of the row (Get Started to Accessibility, with Icons and Examples). */
const EIGHT_TABS = [
  { title: 'Get Started', url: '/docs/get-started' },
  { title: 'Components', url: '/docs/components' },
  { title: 'Icons', url: '/docs/icons' },
  { title: 'Examples', url: '/docs/examples' },
  { title: 'Styling', url: '/docs/styling' },
  { title: 'Theming', url: '/docs/theming' },
  { title: 'Contract', url: '/docs/contract' },
  { title: 'Accessibility', url: '/docs/accessibility' },
];

/**
 * jsdom does no layout, so the row's geometry is described by hand: the nav is 600px
 * wide at x = 0 and every tab is 100px wide with 24px gaps, laid out from x = 24 and
 * moved left by the nav's scrollLeft, the way a scrolled flex row is.
 */
function installGeometry(nav: HTMLElement, state: { scrollLeft: number }, padding = '24px', direction = 'ltr') {
  Object.defineProperty(nav, 'scrollLeft', {
    configurable: true,
    get: () => state.scrollLeft,
    set: (value: number) => {
      state.scrollLeft = value;
    },
  });
  nav.getBoundingClientRect = () => ({ left: 0, right: 600, width: 600, top: 0, bottom: 40, height: 40, x: 0, y: 0, toJSON: () => ({}) });
  const links = Array.from(nav.querySelectorAll('a'));
  links.forEach((link, index) => {
    link.getBoundingClientRect = () => {
      const left = 24 + index * 124 - state.scrollLeft;
      return { left, right: left + 100, width: 100, top: 0, bottom: 30, height: 30, x: left, y: 0, toJSON: () => ({}) };
    };
  });
  const original = window.getComputedStyle;
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const real = original(element, pseudo);
    if (element !== nav) return real;
    return new Proxy(real, {
      get(target, property) {
        if (property === 'scrollPaddingInlineStart' || property === 'scrollPaddingInlineEnd') return padding;
        if (property === 'direction') return direction;
        const value = Reflect.get(target, property);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
  });
}

/**
 * Like `installGeometry`, but patched on the prototypes so it is in place BEFORE the first
 * render (the effect runs inside `render`). Restored by `afterEach` below.
 */
function patchGeometry(state: { scrollLeft: number }) {
  const box = (left: number, width: number) => ({ left, right: left + width, width, top: 0, bottom: 30, height: 30, x: left, y: 0, toJSON: () => ({}) });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    if (this.tagName === 'NAV') return box(0, 600);
    if (this.tagName === 'A') return box(24 + Array.from(this.parentElement!.children).indexOf(this) * 124 - state.scrollLeft, 100);
    return box(0, 0);
  });
  Object.defineProperty(HTMLElement.prototype, 'scrollLeft', {
    configurable: true,
    get: () => state.scrollLeft,
    set: (value: number) => {
      state.scrollLeft = value;
    },
  });
  const original = window.getComputedStyle;
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const real = original(element, pseudo);
    if (element.tagName !== 'NAV') return real;
    return new Proxy(real, {
      get(target, property) {
        if (property === 'scrollPaddingInlineStart' || property === 'scrollPaddingInlineEnd') return '24px';
        if (property === 'direction') return 'ltr';
        const value = Reflect.get(target, property);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
  });
}

describe('SectionTabs with eight tabs', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollLeft');
  });

  beforeEach(() => {
    mocks.tabs = EIGHT_TABS;
    mocks.pathname = '/docs/components/link';
    vi.restoreAllMocks();
  });

  it('renders one link per tab, in order, all reachable with the Tab key', async () => {
    render(<SectionTabs />);
    const nav = screen.getByRole('navigation', { name: 'Documentation sections' });
    const links = Array.from(nav.querySelectorAll('a'));
    expect(links.map((a) => a.textContent)).toEqual(EIGHT_TABS.map((t) => t.title));
    const user = userEvent.setup();
    const reached: string[] = [];
    for (let i = 0; i < links.length; i += 1) {
      await user.tab();
      reached.push(document.activeElement?.textContent ?? '');
    }
    expect(reached).toEqual(EIGHT_TABS.map((t) => t.title));
  });

  it('marks exactly one tab current, including one past the right edge of the row', () => {
    mocks.pathname = '/docs/accessibility/keyboard';
    render(<SectionTabs />);
    const current = screen.getAllByRole('link').filter((l) => l.hasAttribute('aria-current'));
    expect(current.map((l) => l.textContent)).toEqual(['Accessibility']);
  });

  it('scrolls the active tab into view on first render when it sits past the right edge', () => {
    const state = { scrollLeft: 0 };
    patchGeometry(state);
    mocks.pathname = '/docs/accessibility';
    render(<SectionTabs />);
    // Last tab: left = 24 + 7 * 124 = 892, right = 992; the row shows 0..600 with a 24px margin.
    expect(state.scrollLeft).toBe(992 - (600 - 24));
    expect(screen.getByRole('link', { name: 'Accessibility' })).toHaveAttribute('aria-current', 'page');
  });

  it('does not scroll on first render when the active tab is already visible', () => {
    const state = { scrollLeft: 0 };
    patchGeometry(state);
    mocks.pathname = '/docs/components/link';
    render(<SectionTabs />);
    expect(state.scrollLeft).toBe(0);
  });

  it('keeps the active tab visible when the pathname moves between tabs, in both directions', () => {
    const state = { scrollLeft: 0 };
    mocks.pathname = '/docs/get-started';
    const { rerender } = render(<SectionTabs />);
    const nav = screen.getByRole('navigation', { name: 'Documentation sections' });
    installGeometry(nav, state);
    const visible = () => {
      const link = nav.querySelector<HTMLElement>('[aria-current="page"]')!;
      const box = link.getBoundingClientRect();
      return box.left >= 0 && box.right <= 600;
    };
    for (const path of ['/docs/accessibility', '/docs/contract', '/docs/icons', '/docs/get-started', '/docs/theming', '/docs/components']) {
      mocks.pathname = path;
      rerender(<SectionTabs />);
      expect(visible(), path).toBe(true);
    }
  });

  it('does not scroll when the active tab is already inside the visible span', () => {
    const state = { scrollLeft: 0 };
    mocks.pathname = '/docs/components';
    const { rerender } = render(<SectionTabs />);
    const nav = screen.getByRole('navigation', { name: 'Documentation sections' });
    installGeometry(nav, state);
    mocks.pathname = '/docs/styling';
    rerender(<SectionTabs />);
    // Styling: left 24 + 4 * 124 = 520, right 620 > 600 - 24, so it does scroll; Components (24..124) does not.
    expect(state.scrollLeft).toBe(620 - (600 - 24));
    state.scrollLeft = 0;
    mocks.pathname = '/docs/components';
    rerender(<SectionTabs />);
    expect(state.scrollLeft).toBe(0);
  });

  it('revealInline scrolls back to the left edge for a tab that is cut off there', () => {
    render(<SectionTabs />);
    const nav = screen.getByRole('navigation', { name: 'Documentation sections' });
    const state = { scrollLeft: 400 };
    installGeometry(nav, state);
    const first = nav.querySelector('a')!;
    // First tab: left = 24 - 400 = -376; margin 24, so scrollLeft moves by -376 - 24.
    revealInline(nav, first);
    expect(state.scrollLeft).toBe(0);
  });

  it('revealInline honours the writing direction when it applies the scroll-padding margins', () => {
    render(<SectionTabs />);
    const nav = screen.getByRole('navigation', { name: 'Documentation sections' });
    const state = { scrollLeft: 0 };
    installGeometry(nav, state, '24px', 'rtl');
    revealInline(nav, nav.querySelectorAll('a')[4]!);
    expect(state.scrollLeft).toBe(620 - (600 - 24));
  });

  it('reveals a tab that receives keyboard focus, fully inside the row (six tabs, last tab)', async () => {
    const state = { scrollLeft: 0 };
    mocks.tabs = EIGHT_TABS.slice(0, 6);
    mocks.pathname = '/docs/get-started';
    patchGeometry(state);
    render(<SectionTabs />);
    expect(state.scrollLeft).toBe(0);
    const links = screen.getAllByRole('link');
    const user = userEvent.setup();
    for (let i = 0; i < links.length; i += 1) await user.tab();
    expect(document.activeElement).toBe(links[5]);
    // Sixth tab: left = 24 + 5 * 124 = 644, right = 744; with the 24px margin the row must end at 744 + 24.
    expect(state.scrollLeft).toBe(744 - (600 - 24));
    const box = links[5]!.getBoundingClientRect();
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(600);
  });

  it('reveals a focused tab that is cut off at the start edge (the row was scrolled past it)', () => {
    const state = { scrollLeft: 0 };
    mocks.tabs = EIGHT_TABS.slice(0, 6);
    mocks.pathname = '/docs/get-started';
    patchGeometry(state);
    render(<SectionTabs />);
    const links = screen.getAllByRole('link');
    state.scrollLeft = 176;
    act(() => links[0]!.focus());
    expect(state.scrollLeft).toBe(0);
  });

  it('reveals a focused tab in a right-to-left row with the same scrollLeft delta, and never scrolls the page', () => {
    const state = { scrollLeft: 0 };
    mocks.tabs = EIGHT_TABS.slice(0, 6);
    mocks.pathname = '/docs/get-started';
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    render(<SectionTabs />);
    const nav = screen.getByRole('navigation', { name: 'Documentation sections' });
    installGeometry(nav, state, '24px', 'rtl');
    const links = Array.from(nav.querySelectorAll('a'));
    act(() => links[5]!.focus());
    expect(state.scrollLeft).toBe(744 - (600 - 24));
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('never calls scrollIntoView (the page itself must not scroll)', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    mocks.pathname = '/docs/accessibility';
    render(<SectionTabs />);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});

describe('SectionTabs.module.css', () => {
  const css = readFileSync(join(__dirname, 'SectionTabs.module.css'), 'utf8');
  const rule = (selector: string) => new RegExp(`^${selector.replace(/[.[\]()]/g, '\\$&')}\\s*\\{([^}]*)\\}`, 'm').exec(css)?.[1] ?? '';

  it('scrolls the row instead of wrapping or squeezing it', () => {
    const nav = rule('.nav');
    expect(nav).toMatch(/overflow-x:\s*auto/);
    expect(nav).toMatch(/scrollbar-width:\s*thin/);
    expect(nav).toMatch(/scroll-padding-inline:/);
    expect(nav).not.toMatch(/flex-wrap:\s*wrap/);
    expect(rule('.tab')).toMatch(/flex:\s*none/);
    expect(rule('.tab')).toMatch(/white-space:\s*nowrap/);
  });

  it('keeps the scroll padding equal to the inline padding at both widths, so the margin the code reads is the one drawn', () => {
    const pairs = [...css.matchAll(/padding-inline:\s*([^;]+);\s*(?:[^}]*?)scroll-padding-inline:\s*([^;]+);|scroll-padding-inline:\s*([^;]+);\s*padding-block:[^;]+;\s*padding-inline:\s*([^;]+);/g)];
    expect(pairs.length).toBeGreaterThan(0);
    for (const m of pairs) {
      const [a, b] = m[1] !== undefined ? [m[1], m[2]] : [m[4], m[3]];
      expect(a!.trim()).toBe(b!.trim());
    }
    expect(css).toMatch(/@media \(min-width: 1280px\)\s*\{\s*\.nav\s*\{[^}]*scroll-padding-inline: 2rem/);
  });

  it('uses logical properties only', () => {
    const physical = css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .match(/(?:^|[\s;{])(?:margin|padding|border)-(?:left|right|top|bottom)\b|(?:^|[\s;{])(?:left|right|top|bottom)\s*:|border-(?:top|bottom)-(?:left|right)-radius|\bscroll-(?:padding|margin)-(?:left|right|top|bottom)\b/g);
    expect(physical).toBeNull();
  });

  it('draws the focus ring inside the tab, because the row clips its own overflow', () => {
    expect(rule('.tab:focus-visible')).toMatch(/outline-offset:\s*-/);
  });

  it('is hidden below md and never animates the scroll', () => {
    expect(css).toMatch(/@media \(max-width: 767px\)\s*\{\s*\.nav\s*\{\s*display: none/);
    expect(css).not.toMatch(/scroll-behavior:\s*smooth/);
  });
});
