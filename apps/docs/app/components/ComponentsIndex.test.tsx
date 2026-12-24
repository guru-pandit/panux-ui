import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { componentRegistry } from '../../lib/component-registry';
import { ComponentsIndex } from './ComponentsIndex';

/**
 * Interaction coverage for the `/docs/components` searchable card grid — a
 * new client-side surface with no coverage before this pass. Focused on:
 *   - default render matches the real registry (one card per entry)
 *   - search field has an accessible name and actually filters
 *   - category pills form a named group, report aria-pressed and filter
 *   - sections group the cards by category, in registry order, with counts
 *   - results count is announced politely (role="status")
 *   - "no results" state is announced as text, not just an empty grid
 *   - exactly one focusable element (the card's own link) per card — the
 *     thumbnail must not be independently tab-reachable
 * See .claude/context/testing-strategy.md and docs-page-pattern.md §2.
 */
describe('ComponentsIndex', () => {
  it('renders one link per registry entry, named after the component', () => {
    render(<ComponentsIndex />);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(componentRegistry.length);
    // Each card's accessible name is its visible text content (name +
    // description, per ComponentsIndex.tsx's markup) — assert it starts
    // with the component's display name and the href matches its slug.
    for (const entry of componentRegistry) {
      const link = links.find((el) => el.getAttribute('href') === `/docs/components/${entry.slug}`);
      expect(link, `no card link for slug "${entry.slug}"`).toBeTruthy();
      expect(link).toHaveAccessibleName(new RegExp(`^${entry.name}`));
    }
  });

  it('never renders an empty category: every section has cards and every pill a count above zero', () => {
    render(<ComponentsIndex />);
    for (const region of screen.getAllByRole('region')) {
      expect(within(region).getAllByRole('link').length).toBeGreaterThan(0);
    }
    const group = screen.getByRole('group', { name: /filter by category/i });
    for (const pill of within(group).getAllByRole('button')) {
      expect(pill.textContent).not.toMatch(/\b0\b/);
    }
    // A category only exists through a registry entry that names it (Forms has none yet).
    const present = new Set(componentRegistry.map((entry) => entry.category));
    expect(screen.queryByRole('region', { name: 'Forms' }) === null).toBe(!present.has('Forms'));
  });

  it('exposes an accessible name for the search field', () => {
    render(<ComponentsIndex />);
    expect(screen.getByRole('searchbox', { name: /search components/i })).toBeInTheDocument();
  });

  it('exposes the category pills as a named group, with All pressed by default', () => {
    render(<ComponentsIndex />);
    const group = screen.getByRole('group', { name: /filter by category/i });
    const categories = Array.from(new Set(componentRegistry.map((entry) => entry.category)));
    expect(within(group).getAllByRole('button')).toHaveLength(categories.length + 1);
    expect(within(group).getByRole('button', { name: /^All/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('groups cards into one headed section per category, and no redundant lead sentence', () => {
    render(<ComponentsIndex />);
    const categories = Array.from(new Set(componentRegistry.map((entry) => entry.category)));
    for (const cat of categories) {
      const section = screen.getByRole('region', { name: cat });
      const expected = componentRegistry.filter((entry) => entry.category === cat).length;
      expect(within(section).getAllByRole('link')).toHaveLength(expected);
      expect(within(section).getByRole('heading', { level: 2, name: cat })).toBeInTheDocument();
    }
    expect(screen.queryByText(/Every preview is the real component/)).not.toBeInTheDocument();
    expect(screen.queryByText(/ in \d+ categories\./)).not.toBeInTheDocument();
  });

  it('announces the visible count politely and updates it as the search narrows', async () => {
    const user = userEvent.setup();
    render(<ComponentsIndex />);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(`Showing ${componentRegistry.length} components`);
    await user.type(screen.getByRole('searchbox', { name: /search components/i }), 'polymorphic');
    expect(status).toHaveTextContent('Showing 1 component');
  });

  it('filters the card grid as the user types in search', async () => {
    const user = userEvent.setup();
    render(<ComponentsIndex />);
    const search = screen.getByRole('searchbox', { name: /search components/i });

    await user.type(search, 'container');

    expect(screen.getByRole('link', { name: /Container/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Box/ })).not.toBeInTheDocument();
  });

  it('search matches on description text as well as name', async () => {
    const user = userEvent.setup();
    render(<ComponentsIndex />);
    const search = screen.getByRole('searchbox', { name: /search components/i });

    // "Box" entry's description contains "polymorphic" — verifies the
    // filter isn't name-only.
    await user.type(search, 'polymorphic');

    expect(screen.getByRole('link', { name: /^Box/ })).toBeInTheDocument();
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('shows a text "no results" message, not an empty silent grid, when nothing matches', async () => {
    const user = userEvent.setup();
    render(<ComponentsIndex />);
    const search = screen.getByRole('searchbox', { name: /search components/i });

    await user.type(search, 'zzz-does-not-exist-zzz');

    expect(screen.queryAllByRole('link')).toHaveLength(0);
    // The one polite status carries the message, so it is announced and not duplicated.
    expect(screen.getByRole('status')).toHaveTextContent('No components match "zzz-does-not-exist-zzz".');
    expect(screen.getAllByText(/No components match/)).toHaveLength(1);
  });

  it('gives each category section a slugified heading id that its region points at', () => {
    render(<ComponentsIndex />);
    for (const region of screen.getAllByRole('region')) {
      const heading = within(region).getByRole('heading', { level: 2 });
      expect(heading.id).toMatch(/-[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(heading.id).not.toMatch(/\s/);
      expect(region).toHaveAttribute('aria-labelledby', heading.id);
    }
  });

  it('filters the card grid by category', async () => {
    const user = userEvent.setup();
    render(<ComponentsIndex />);

    const pill = screen.getByRole('button', { name: /^Typography/ });
    await user.click(pill);
    expect(pill).toHaveAttribute('aria-pressed', 'true');

    const links = screen.getAllByRole('link');
    const typographySlugs = componentRegistry
      .filter((entry) => entry.category === 'Typography')
      .map((entry) => entry.slug);
    expect(links).toHaveLength(typographySlugs.length);
    for (const link of links) {
      const href = link.getAttribute('href') ?? '';
      expect(typographySlugs.some((slug) => href.endsWith(slug))).toBe(true);
    }
  });

  it('combines search and category filters', async () => {
    const user = userEvent.setup();
    render(<ComponentsIndex />);
    const search = screen.getByRole('searchbox', { name: /search components/i });

    await user.click(screen.getByRole('button', { name: /^Typography/ }));
    await user.type(search, 'container'); // Layout-only term, wrong category

    expect(screen.queryAllByRole('link')).toHaveLength(0);
    expect(screen.getByText(/No components match/)).toBeInTheDocument();
  });

  it('has exactly one focusable element per card — the thumbnail is not a separate tab stop', () => {
    render(<ComponentsIndex />);
    const links = screen.getAllByRole('link');
    for (const link of links) {
      // The thumbnail wrapper is marked aria-hidden and carries no
      // interactive descendants; assert the card's only tabbable/queryable
      // interactive element is the link itself.
      // A plain DOM query, not a role query: role queries skip aria-hidden
      // subtrees, and the thumbnail is aria-hidden, so `queryAllByRole('link')`
      // could never see a real <a> rendered inside it (a nested-interactive
      // violation nobody would notice). This selector sees everything.
      // The one exception is a subtree marked `inert` (the Slider thumbnail: a Slider.Thumb always
      // holds a native range input, so its preview is inert and cannot take focus or a press).
      const nested = Array.from(
        link.querySelectorAll('a, button, input, select, textarea, [href]'),
      ).filter((el) => el.closest('[inert]') === null);
      expect(nested).toHaveLength(0); // no interactive elements nested inside the card link
      const thumbnail = link.querySelector('[aria-hidden="true"]');
      expect(thumbnail).not.toBeNull();
      // Nothing inside the aria-hidden thumbnail should carry a tabindex
      // that would pull it back into the tab order.
      // (An inert subtree is exempt, as above: the F4 thumbnails hold a native radio or a trigger button and
      // its hidden select, which carries tabindex -1, and inert keeps all of them out of the tab order.)
      const tabbable = Array.from(thumbnail?.querySelectorAll('[tabindex]') ?? []).filter(
        (el) => el.closest('[inert]') === null,
      );
      expect(tabbable).toHaveLength(0);
    }
  });

  it('renders the blockquote thumbnail from the real component, inside a not-prose wrapper, with no anchors', () => {
    render(<ComponentsIndex />);
    const card = screen
      .getAllByRole('link')
      .find((el) => el.getAttribute('href') === '/docs/components/blockquote');
    expect(card).toBeTruthy();
    const figure = card?.querySelector('figure');
    expect(figure).not.toBeNull();
    expect(figure?.querySelector('blockquote')).not.toBeNull();
    expect(figure?.querySelector('figcaption')).not.toBeNull();
    // The prose typography on the MDX page styles blockquote and figure; the
    // thumbnail must opt out, as Example does.
    expect(figure?.closest('.not-prose')).not.toBeNull();
  });

  it('renders the form thumbnail from the real Form: a form with a Field and a submit, and nothing interactive inside the link', () => {
    render(<ComponentsIndex />);
    const card = screen
      .getAllByRole('link')
      .find((el) => el.getAttribute('href') === '/docs/components/form');
    expect(card).toBeTruthy();
    const form = card?.querySelector('[aria-hidden="true"] form');
    expect(form).not.toBeNull();
    expect(form).toHaveAttribute('data-state', 'idle');
    expect(form?.querySelector('[type="submit"][data-state="idle"]')).not.toBeNull();
    expect(form?.querySelector('[data-label-placement]')).not.toBeNull();
    expect(form?.querySelectorAll('a, button, input, textarea, label, [href], [tabindex]')).toHaveLength(0);
  });

  it.each([
    ['checkbox', '[data-checked]', 'input[type="checkbox"], [type="checkbox"]'],
    ['radio', '[role="radiogroup"] [data-checked]', '[type="radio"]'],
    ['switch', '[data-state="idle"]', '[type="checkbox"]'],
  ])(
    'renders the %s thumbnail from the real component, with no native input, label or tab stop inside the link',
    (slug, drawn) => {
      render(<ComponentsIndex />);
      const card = screen
        .getAllByRole('link')
        .find((el) => el.getAttribute('href') === `/docs/components/${slug}`);
      expect(card).toBeTruthy();
      const preview = card?.querySelector('[aria-hidden="true"]');
      expect(preview).not.toBeNull();
      // The real recipe is on the page: a part carries the state attribute the recipe draws from.
      expect(preview?.querySelector(drawn), `${slug}: a part carries ${drawn}`).not.toBeNull();
      expect(preview?.querySelector('[class*="panux-"]')).not.toBeNull();
      expect(
        preview?.querySelectorAll('a, button, input, textarea, select, label, [href], [tabindex]'),
      ).toHaveLength(0);
    },
  );

  it.each([
    ['native-select', '[data-panux-control~="select"]'],
  ])(
    'renders the %s thumbnail from the real component, with no native control, label or tab stop inside the link',
    (slug, drawn) => {
      render(<ComponentsIndex />);
      const card = screen
        .getAllByRole('link')
        .find((el) => el.getAttribute('href') === `/docs/components/${slug}`);
      expect(card).toBeTruthy();
      const preview = card?.querySelector('[aria-hidden="true"]');
      expect(preview).not.toBeNull();
      // The real recipe is on the page: a part carries the hook the recipe and the Field read.
      expect(preview?.querySelector(drawn), `${slug}: a part carries ${drawn}`).not.toBeNull();
      expect(preview?.querySelector('[class*="panux-"]')).not.toBeNull();
      expect(
        preview?.querySelectorAll('a, button, input, textarea, select, label, [href], [tabindex]'),
      ).toHaveLength(0);
    },
  );

  it('renders the slider thumbnail from the real component, as an inert subtree', () => {
    render(<ComponentsIndex />);
    const card = screen
      .getAllByRole('link')
      .find((el) => el.getAttribute('href') === '/docs/components/slider');
    expect(card).toBeTruthy();
    const preview = card?.querySelector('[inert]');
    expect(preview).not.toBeNull();
    // A Slider.Thumb holds a native range input (visually hidden, focusable). The whole preview is
    // inert, so none of them can take focus or a press, and a range of two thumbs is drawn as well.
    expect(preview).toHaveAttribute('inert');
    expect(preview?.querySelectorAll('[data-orientation]').length).toBeGreaterThan(0);
    const inputs = preview?.querySelectorAll('input[type="range"]') ?? [];
    expect(inputs.length).toBe(3);
    for (const input of inputs) expect(input.closest('[inert]')).toBe(preview);
    expect(preview?.querySelector('a, button, select, textarea, [href]')).toBeNull();
    expect(preview?.querySelector('[class*="panux-"]')).not.toBeNull();
  });

  it.each([
    ['segmented-control', '[role="radiogroup"][data-orientation]', 'input[type="radio"]'],
    ['select', 'button[role="combobox"][data-panux-control~="select"]', 'button'],
    // A real input and real steppers: a stand-in span cannot hold the input ref, and the Root warns about it (ISSUE-F4-6).
    ['number-input', 'input[role="spinbutton"][data-panux-control~="number-input"]', 'input'],
  ])(
    'renders the %s thumbnail from the real component, as an inert subtree',
    (slug, drawn, nativeControl) => {
      render(<ComponentsIndex />);
      const card = screen
        .getAllByRole('link')
        .find((el) => el.getAttribute('href') === `/docs/components/${slug}`);
      expect(card).toBeTruthy();
      const preview = card?.querySelector('[inert]');
      expect(preview).not.toBeNull();
      expect(preview).toHaveAttribute('aria-hidden', 'true');
      // The real recipe is on the page, and the native control it holds (a radio, or the trigger
      // button) sits inside the inert subtree, so it can take neither focus nor a press.
      expect(preview?.querySelector(drawn), `${slug}: a part carries ${drawn}`).not.toBeNull();
      expect(preview?.querySelector('[class*="panux-"]')).not.toBeNull();
      const controls = preview?.querySelectorAll(nativeControl) ?? [];
      expect(controls.length).toBeGreaterThan(0);
      for (const control of controls) expect(control.closest('[inert]')).toBe(preview);
      expect(preview?.querySelector('a, textarea, [href]')).toBeNull();
    },
  );

  it('renders the prose thumbnail from the real component, inside a not-prose wrapper, with no anchors', () => {
    render(<ComponentsIndex />);
    const card = screen
      .getAllByRole('link')
      .find((el) => el.getAttribute('href') === '/docs/components/prose');
    expect(card).toBeTruthy();
    const heading = card?.querySelector('[aria-hidden="true"] h3');
    expect(heading).not.toBeNull();
    // The Prose root is the heading's parent: a real recipe class, not a plain div.
    const root = heading?.parentElement;
    expect(root?.className).toMatch(/panux-/);
    expect(root?.querySelector('p')).not.toBeNull();
    expect(root?.querySelector('ul > li')).not.toBeNull();
    // Interactive content nested in the card link is invalid; none may be in the thumbnail.
    expect(root?.querySelectorAll('a, button, input, [href], [tabindex]')).toHaveLength(0);
    // The prose typography on the MDX page styles these elements; opt out, as Example does.
    expect(root?.closest('.not-prose')).not.toBeNull();
  });

  it('draws outline-only previews (Aspect Ratio, Container, Box) with a solid teal stroke, not a faint dashed one', () => {
    render(<ComponentsIndex />);
    for (const slug of ['aspect-ratio', 'container', 'box']) {
      const card = screen.getAllByRole('link').find((el) => el.getAttribute('href') === `/docs/components/${slug}`)!;
      const strokes = Array.from(card.querySelectorAll<HTMLElement>('[style]')).map((el) => el.getAttribute('style') ?? '').filter((style) => /border: /.test(style));
      expect(strokes.length, slug).toBeGreaterThan(0);
      for (const style of strokes) {
        expect(style, slug).toContain('2px solid var(--panux-accent-solid)');
        expect(style, slug).not.toContain('dashed');
      }
    }
  });

  it('renders the four Data Display thumbnails from the real components, in a not-prose wrapper, with no link or control inside (R5)', () => {
    render(<ComponentsIndex />);
    const expected: Record<string, string> = {
      card: 'h3',
      'data-list': 'dl',
      kbd: 'kbd',
      list: 'ul',
    };
    for (const [slug, selector] of Object.entries(expected)) {
      const card = screen
        .getAllByRole('link')
        .find((el) => el.getAttribute('href') === `/docs/components/${slug}`);
      expect(card, slug).toBeTruthy();
      const preview = card?.querySelector('[aria-hidden="true"]');
      expect(preview?.querySelector(selector), slug).not.toBeNull();
      expect(preview?.querySelector('.not-prose') ?? preview?.closest('.not-prose'), slug).not.toBeNull();
      expect(
        preview?.querySelectorAll('a, button, input, textarea, select, [href], [tabindex]'),
        slug,
      ).toHaveLength(0);
    }
    // The Card thumbnail is a static Card: no interactive marker either.
    const cardLink = screen.getAllByRole('link').find((el) => el.getAttribute('href') === '/docs/components/card');
    expect(cardLink?.querySelector('[data-interactive]')).toBeNull();
  });

  it('renders the Icon thumbnail from real Icon svgs, in a not-prose wrapper, with no link or control inside (D2)', () => {
    render(<ComponentsIndex />);
    const card = screen
      .getAllByRole('link')
      .find((el) => el.getAttribute('href') === '/docs/components/icon');
    expect(card).toBeTruthy();
    const preview = card?.querySelector('[aria-hidden="true"]');
    // Several real Icons: each one is an svg that is itself aria-hidden (decorative).
    expect(preview?.querySelectorAll('svg[viewBox="0 0 24 24"]').length).toBeGreaterThanOrEqual(3);
    expect(preview?.querySelector('.not-prose') ?? preview?.closest('.not-prose')).not.toBeNull();
    expect(preview?.querySelectorAll('a, button, input, textarea, select, [href], [tabindex]')).toHaveLength(0);
  });

  it('renders the Tag thumbnail from real Tags, with the remove button as a span through asChild and nothing focusable (D2)', () => {
    render(<ComponentsIndex />);
    const card = screen
      .getAllByRole('link')
      .find((el) => el.getAttribute('href') === '/docs/components/tag');
    expect(card).toBeTruthy();
    const preview = card?.querySelector('[aria-hidden="true"]');
    expect(preview?.querySelectorAll('[data-panux-tag-remove]').length).toBeGreaterThanOrEqual(1);
    for (const remove of Array.from(preview?.querySelectorAll('[data-panux-tag-remove]') ?? [])) {
      expect(remove.tagName).toBe('SPAN');
    }
    expect(preview?.querySelector('.not-prose') ?? preview?.closest('.not-prose')).not.toBeNull();
    expect(preview?.querySelectorAll('a, button, input, textarea, select, [href], [tabindex]')).toHaveLength(0);
  });

  it('renders the Table thumbnail from a real Table with a sort state on a header cell and nothing focusable (D3)', () => {
    render(<ComponentsIndex />);
    const card = screen
      .getAllByRole('link')
      .find((el) => el.getAttribute('href') === '/docs/components/table');
    expect(card).toBeTruthy();
    const preview = card?.querySelector('[aria-hidden="true"]');
    expect(preview?.querySelector('table')).not.toBeNull();
    expect(preview?.querySelector('th[data-sort="ascending"][aria-sort="ascending"]')).not.toBeNull();
    expect(preview?.querySelector('.not-prose') ?? preview?.closest('.not-prose')).not.toBeNull();
    expect(preview?.querySelectorAll('a, button, input, textarea, select, [href], [tabindex]')).toHaveLength(0);
  });

  it('renders the Spinner thumbnail from real decorative Spinners and nothing focusable (FB1)', () => {
    render(<ComponentsIndex />);
    const card = screen
      .getAllByRole('link')
      .find((el) => el.getAttribute('href') === '/docs/components/spinner');
    expect(card).toBeTruthy();
    const preview = card?.querySelector('[aria-hidden="true"]');
    expect(preview?.querySelectorAll('span[aria-hidden="true"][class*="spinner"]').length).toBeGreaterThanOrEqual(3);
    expect(preview?.querySelector('.not-prose') ?? preview?.closest('.not-prose')).not.toBeNull();
    expect(preview?.querySelectorAll('a, button, input, textarea, select, [href], [tabindex]')).toHaveLength(0);
  });

  it('renders the Skeleton thumbnail from real loading Skeletons and nothing focusable (FB1)', () => {
    render(<ComponentsIndex />);
    const card = screen
      .getAllByRole('link')
      .find((el) => el.getAttribute('href') === '/docs/components/skeleton');
    expect(card).toBeTruthy();
    const preview = card?.querySelector('[aria-hidden="true"]');
    expect(preview?.querySelectorAll('span[data-loading][aria-hidden="true"]').length).toBeGreaterThanOrEqual(3);
    expect(preview?.querySelector('.not-prose') ?? preview?.closest('.not-prose')).not.toBeNull();
    expect(preview?.querySelectorAll('a, button, input, textarea, select, [href], [tabindex]')).toHaveLength(0);
  });

  it('renders the Progress thumbnail from real named bars and nothing focusable (FB1)', () => {
    render(<ComponentsIndex />);
    const card = screen
      .getAllByRole('link')
      .find((el) => el.getAttribute('href') === '/docs/components/progress');
    expect(card).toBeTruthy();
    const preview = card?.querySelector('[aria-hidden="true"]');
    expect(preview?.querySelectorAll('[role="progressbar"][aria-valuenow]').length).toBeGreaterThanOrEqual(3);
    expect(preview?.querySelector('.not-prose') ?? preview?.closest('.not-prose')).not.toBeNull();
    expect(preview?.querySelectorAll('a, button, input, textarea, select, [href], [tabindex]')).toHaveLength(0);
  });

  it('renders the Alert thumbnail from real Alerts in two statuses and nothing focusable (FB1)', () => {
    render(<ComponentsIndex />);
    const card = screen
      .getAllByRole('link')
      .find((el) => el.getAttribute('href') === '/docs/components/alert');
    expect(card).toBeTruthy();
    const preview = card?.querySelector('[aria-hidden="true"]');
    expect(preview?.querySelector('[data-status="success"]')).not.toBeNull();
    expect(preview?.querySelector('[data-status="error"]')).not.toBeNull();
    expect(preview?.querySelector('.not-prose') ?? preview?.closest('.not-prose')).not.toBeNull();
    expect(preview?.querySelectorAll('a, button, input, textarea, select, [href], [tabindex]')).toHaveLength(0);
  });
});
