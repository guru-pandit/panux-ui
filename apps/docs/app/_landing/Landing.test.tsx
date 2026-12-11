import { ThemeProvider } from '@panux-ui/react';
import type { ThemeMode } from '@panux-ui/tokens';
import { render, screen, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { axe } from 'jest-axe';
import { describe, expect, it, vi } from 'vitest';
import { BANNED_WORDS } from '../../lib/bannedWords';
import { SUBLINE, TAGLINE } from '../../scripts/lib/site.mjs';
import { loadFacts } from './facts';

vi.mock('../../lib/highlight', () => ({
  highlightCode: vi.fn(async (code: string) => `<pre class="shiki" tabindex="0"><code>${code}</code></pre>`),
}));

import HomePage from '../page';

async function renderLanding(theme: ThemeMode = 'light') {
  const page = await HomePage();
  return render(<ThemeProvider theme={theme}>{page}</ThemeProvider>);
}

describe('landing page', () => {
  it('has one h1 that is the tagline, with the subline from the same source beneath it', async () => {
    await renderLanding();
    const h1s = screen.getAllByRole('heading', { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent(TAGLINE);
    expect(screen.getByText(SUBLINE)).toBeInTheDocument();
  });

  it('has the header, main and footer landmarks and a heading order that never skips a level', async () => {
    await renderLanding();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    const levels = screen.getAllByRole('heading').map((h) => Number(h.tagName.slice(1)));
    expect(levels[0]).toBe(1);
    levels.forEach((level, index) => {
      if (index > 0) expect(level - (levels[index - 1] ?? 0)).toBeLessThanOrEqual(1);
    });
  });

  it('names the wordmark link exactly panux-ui and links the hero actions', async () => {
    await renderLanding();
    const header = screen.getByRole('banner');
    expect(within(header).getByRole('link', { name: 'panux-ui' })).toHaveAttribute('href', '/');
    const getStarted = screen.getAllByRole('link', { name: 'Get started' });
    expect(getStarted.length).toBeGreaterThanOrEqual(1);
    for (const link of getStarted) expect(link).toHaveAttribute('href', '/docs/get-started');
    expect(screen.getByRole('link', { name: 'Browse components' })).toHaveAttribute(
      'href',
      '/docs/components',
    );
  });

  it('renders the four numbered pillars and an inventory taken from the registry', async () => {
    await renderLanding();
    const facts = loadFacts();
    for (const title of ['Lifecycle', 'Contract', 'Styling', 'Context']) {
      expect(screen.getByRole('heading', { level: 3, name: title })).toBeInTheDocument();
    }
    expect(screen.getByText('01')).toBeInTheDocument();
    expect(screen.getByText('04')).toBeInTheDocument();
    for (const category of facts.categories) {
      for (const component of category.components) {
        expect(screen.getByRole('link', { name: component.name })).toHaveAttribute(
          'href',
          component.href,
        );
      }
    }
    expect(
      screen.getByText(`${facts.specEntryCount} entries`, { exact: false }),
    ).toBeInTheDocument();
  });

  it('shows the pillar visuals as real Buttons: four forced states and two real densities', async () => {
    const { container } = await renderLanding();
    const stateList = screen.getByRole('list', { name: 'The four lifecycle states' });
    const states = within(stateList);
    for (const state of loadFacts().lifecycle.states) {
      expect(stateList.querySelector(`[data-state="${state}"]`), state).toBeInTheDocument();
      expect(states.getByText(state)).toBeInTheDocument();
    }
    const densities = container.querySelectorAll('[data-density]');
    expect([...densities].map((node) => node.getAttribute('data-density'))).toEqual([
      'compact',
      'comfortable',
    ]);
    for (const node of densities) expect(node.querySelector('button')).not.toBeNull();
    expect(screen.getByText('--panux-accent-solid')).toBeInTheDocument();
  });

  it('states the lifecycle components from the spec and calls the size figure a budget', async () => {
    await renderLanding();
    const facts = loadFacts();
    expect(
      screen.getByText(/onAction sets data-state to idle, pending, success or error/),
    ).toHaveTextContent(facts.lifecycle.components[0]!.name);
    expect(document.body.textContent).toMatch(/largest budget on a component entry/);
    expect(screen.getByRole('heading', { level: 3, name: /^Layout \d+$/ })).toBeInTheDocument();
  });

  it('names the validation components from the spec in pillar 01, in the house voice', async () => {
    await renderLanding();
    const facts = loadFacts();
    const names = facts.validation.components.map((component) => component.name);
    expect(names.length).toBeGreaterThan(0);
    const sentence = screen.getByText(/Validity is data-invalid on /);
    for (const name of names) expect(sentence).toHaveTextContent(name);
    expect(sentence).toHaveTextContent(', and a Field owns it for its control.');
    // Nothing from a later Forms family is named before it is built (landing rule): Checkbox, Radio, Switch, Native Select, Number Input and Slider are built, so they are named from the spec above.
    // The F4 Select is not built: "Select" may appear only inside "Native Select".
    const text = document.body.textContent ?? '';
    expect(text.replace(/Native Select/g, ''), 'Select').not.toContain('Select');
    expect(text, 'Segmented').not.toContain('Segmented');
  });

  it('shows a real Form.Submit following a forced pending Form, and makes no claim beyond the repo', async () => {
    const { container } = await renderLanding();
    const form = container.querySelector('form[data-state="pending"]');
    expect(form).not.toBeNull();
    const submit = form!.querySelector('button[type="submit"]');
    expect(submit).not.toBeNull();
    expect(submit).toHaveAttribute('data-state', 'pending');
    // Inert and unseen by assistive technology: it carries no accessible name and no announcement label.
    expect(form).not.toHaveAttribute('aria-label');
    expect(form!.closest('[inert]')).not.toBeNull();
    expect(document.querySelector('[data-panux-announcer] [aria-live="polite"]')?.textContent ?? '').toBe('');
    expect(screen.getByText(/A Form runs its fields' validation before onAction/)).toBeInTheDocument();
    expect(screen.getByText('Forms', { exact: false, selector: 'h3' })).toBeInTheDocument();
    const text = document.body.textContent ?? '';
    expect(text).not.toMatch(/Server Action/i);
    expect(text).not.toMatch(/zod|valibot|yup/i);
  });

  it('states the Context pillar from what the components do: container queries as well as size tokens', async () => {
    await renderLanding();
    expect(document.body.textContent).toMatch(/container queries \(an inline Field label stacks/);
  });

  it('labels every install command pre-release and links no repository or licence', async () => {
    await renderLanding();
    expect(screen.getAllByText('Pre-release: not on npm yet').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('pnpm add @panux-ui/react @panux-ui/tokens')).toBeInTheDocument();
    const hrefs = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
    expect(hrefs.some((href) => /github\.com/i.test(href ?? ''))).toBe(false);
    expect(document.body.textContent).not.toMatch(/licen[cs]e/i);
  });

  it('contains no banned hype words', async () => {
    await renderLanding();
    const text = (document.body.textContent ?? '').toLowerCase();
    for (const word of BANNED_WORDS) {
      expect(text, `banned word: ${word}`).not.toMatch(new RegExp(`\\b${word}\\b`));
    }
  });

  it('keeps app/page.tsx a directive-free Server Component with the barrel import', () => {
    const source = readFileSync(join(process.cwd(), 'app', 'page.tsx'), 'utf8').trimStart();
    expect(source).not.toMatch(/^['"]use (client|server)['"]/);
    expect(source).toMatch(/from\s+['"]@panux-ui\/react['"]/);
  });

  it('has client islands that import react subpaths and never the barrel', () => {
    for (const file of ['LifecycleDemo.tsx', 'FormStateMiniature.tsx', 'CopyButton.tsx', 'liveDom.ts']) {
      const source = readFileSync(join(process.cwd(), 'app', '_landing', file), 'utf8');
      expect(source, file).not.toMatch(/from\s+['"]@panux-ui\/react['"]/);
    }
  });

  it('centres the Form miniature caption so it matches the other captions when it wraps at 360px (ISSUE-F1B-8)', () => {
    const css = readFileSync(join(process.cwd(), 'app', '_landing', 'landing.module.css'), 'utf8');
    const start = css.indexOf('.visualCaption {');
    expect(start).toBeGreaterThanOrEqual(0);
    expect(css.slice(start, css.indexOf('}', start))).toMatch(/text-align:\s*center\s*;/);
  });

  it.each<ThemeMode>(['light', 'contrast'])(
    'has zero axe violations in the %s theme (structure rules; contrast is checked in the browser)',
    async (theme) => {
      const { container } = await renderLanding(theme);
      expect(await axe(container)).toHaveNoViolations();
    },
  );
});
