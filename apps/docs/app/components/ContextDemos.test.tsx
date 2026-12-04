import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { axe } from 'jest-axe';
import { ThemeProvider } from '@panux-ui/react/theme-provider';
import { describe, expect, it, vi } from 'vitest';
import {
  ContextCoarsePointerExample,
  ContextDensityExample,
  ContextDirectionExample,
  ContextMotionExample,
  ContextThemesExample,
} from './ContextDemos';

// `Example` renders its Code tab through Shiki; the other demo tests mock the same module.
vi.mock('../../lib/highlight', () => ({
  highlightCode: vi.fn(async (code: string) => `<pre><code>${code}</code></pre>`),
}));

const roots = () => [...document.querySelectorAll<HTMLElement>('.panux-ui-theme')];
const rootOf = (name: string) => screen.getByRole('group', { name }).closest('.panux-ui-theme') as HTMLElement;

describe('ContextDensityExample', () => {
  it('renders one named pane per density, each in its own provider root', () => {
    render(<ContextDensityExample />);
    for (const density of ['compact', 'comfortable', 'spacious']) {
      expect(rootOf(density)).toHaveAttribute('data-density', density);
      expect(within(screen.getByRole('group', { name: density })).getByRole('button', { name: 'Save' })).toBeInTheDocument();
      expect(within(screen.getByRole('group', { name: density })).getByRole('textbox')).toBeInTheDocument();
    }
  });

  it('reads out a measured height under each pane (hidden from assistive technology)', () => {
    render(<ContextDensityExample />);
    const readouts = [...document.querySelectorAll('p[aria-hidden="true"]')].filter((p) => p.textContent?.startsWith('height:'));
    expect(readouts).toHaveLength(3);
  });
});

describe('ContextCoarsePointerExample', () => {
  it('labels the coarse pane as a simulation and sets only the target-size token on it', () => {
    render(<ContextCoarsePointerExample />);
    const fine = rootOf('fine pointer (the default)');
    const coarse = rootOf('coarse pointer (simulated)');
    expect(fine.style.getPropertyValue('--panux-target-min')).toBe('');
    expect(coarse.style.getPropertyValue('--panux-target-min')).toBe('max(44px, 2.75rem)');
  });
});

describe('ContextDirectionExample', () => {
  it('shows a left-to-right and a right-to-left pane at once, ignoring the site direction', () => {
    render(<ContextDirectionExample />);
    expect(rootOf('left to right')).toHaveAttribute('dir', 'ltr');
    expect(rootOf('right to left')).toHaveAttribute('dir', 'rtl');
    expect(within(screen.getByRole('group', { name: 'right to left' })).getByRole('textbox', { name: 'Search, right to left' })).toBeInTheDocument();
  });
});

describe('ContextThemesExample', () => {
  it('renders the three modes side by side, each with its own data-theme', () => {
    render(<ContextThemesExample />);
    for (const mode of ['light', 'dark', 'contrast']) expect(rootOf(mode)).toHaveAttribute('data-theme', mode);
  });

  it('writes nothing to storage and renders no script (the roots are controlled with no key)', () => {
    window.localStorage.clear();
    const { container } = render(<ContextThemesExample />);
    expect(window.localStorage.length).toBe(0);
    expect(container.querySelectorAll('script')).toHaveLength(0);
  });
});

describe('ContextMotionExample', () => {
  it('labels the reduced pane as a simulation and moves both squares from one button', async () => {
    const user = userEvent.setup();
    render(<ContextMotionExample />);
    const allowed = rootOf('motion allowed (the default)');
    const reduced = rootOf('reduced motion (simulated)');
    expect(allowed.style.getPropertyValue('--panux-duration-normal')).toBe('');
    expect(reduced.style.getPropertyValue('--panux-duration-normal')).toBe('0.01ms');
    const squares = () => [allowed, reduced].map((root) => root.querySelector('[data-moved]'));
    expect(squares()).toEqual([null, null]);
    const button = screen.getByRole('button', { name: 'Move both squares' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    await user.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(squares().every((square) => square !== null)).toBe(true);
    await user.click(button);
    expect(squares()).toEqual([null, null]);
  });
});

describe('the Context page says what is simulated', () => {
  const page = readFileSync(join(process.cwd(), 'content', 'docs', 'theming', 'context.mdx'), 'utf8');

  it('labels the coarse pointer and reduced motion panes as simulations, and says real Windows High Contrast is untested', () => {
    const sections = Object.fromEntries(page.split(/^## /m).slice(1).map((part) => [part.split(/\r?\n/)[0], part]));
    for (const title of ['Coarse pointers', 'Reduced motion']) {
      expect(sections[title], title).toMatch(/<Callout title="[^"]*simulation">/);
      expect(sections[title], title).toMatch(/sets `--panux-[a-z-]+` to its (coarse-pointer|reduced) value by hand/);
    }
    for (const title of ['Density', 'Text direction', 'Light, dark and contrast']) expect(sections[title], title).not.toMatch(/simulat/i);
    expect(page).toMatch(/Windows High Contrast has not been tested/);
  });

  it('every demo the page renders exists, and the page renders each one once', () => {
    for (const name of ['ContextDensityExample', 'ContextCoarsePointerExample', 'ContextDirectionExample', 'ContextThemesExample', 'ContextMotionExample']) {
      expect(page.match(new RegExp(`<${name} />`, 'g')), name).toHaveLength(1);
    }
  });
});

describe.each(['light', 'dark', 'contrast'] as const)('the Context demos in the %s site mode', (mode) => {
  it.each([
    ['density', <ContextDensityExample key="a" />],
    ['coarse pointer', <ContextCoarsePointerExample key="b" />],
    ['direction', <ContextDirectionExample key="c" />],
    ['themes', <ContextThemesExample key="d" />],
    ['motion', <ContextMotionExample key="e" />],
  ])('%s has zero axe violations, left to right and right to left', async (_name, demo) => {
    for (const dir of ['ltr', 'rtl'] as const) {
      const { container, unmount } = render(
        <ThemeProvider theme={mode}>
          <main dir={dir}>
            <h1>Context</h1>
            {demo}
          </main>
        </ThemeProvider>,
      );
      expect(roots().length).toBeGreaterThan(1);
      expect(await axe(container)).toHaveNoViolations();
      unmount();
    }
  });
});

describe('pane layout and direction-neutral text', () => {
  it('lets three panes share one row: the grid track minimum is 10rem, so 3 panes and 2 gaps fit the 1280 px content column', () => {
    const css = readFileSync(join(process.cwd(), 'app', 'components', 'ContextDemos.module.css'), 'utf8');
    const row = /\.row\s*\{([^}]*)\}/.exec(css)![1]!;
    expect(row).toMatch(/grid-template-columns:\s*repeat\(auto-fit,\s*minmax\(10rem,\s*1fr\)\)/);
  });

  it('wraps the English sample in <bdi> in both direction panes, so its period stays at the end in the right-to-left pane', () => {
    render(<ContextDirectionExample />);
    for (const name of ['left to right', 'right to left']) {
      const bdi = within(screen.getByRole('group', { name })).getByText('The rule sits on the start edge.');
      expect(bdi.tagName).toBe('BDI');
    }
  });
});
