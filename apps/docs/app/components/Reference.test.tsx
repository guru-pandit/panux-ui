import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, within } from '@testing-library/react';
import { BANNED_WORDS } from '../../lib/bannedWords';
import { COMPETITOR_PATTERNS } from '../../lib/competitorNames';
import { describe, expect, it, vi } from 'vitest';
import { referenceData } from '../../lib/referenceData';
import { manualQa } from '../../lib/manualQa';
import { ManualQaMatrix } from './ManualQaMatrix';
import {
  headingSlug,
  LintRulesReference,
  parseRuleMarkdown,
  RuleInline,
  ruleLinkHref,
  SizeBudgetsReference,
  SpecComponentDetails,
  SpecExplorer,
} from './ReferenceContract';
import {
  ClientEntries,
  CssVariablesReference,
  DataAttributesReference,
  DerivedNote,
  Inline,
  KeyboardReference,
} from './ReferenceLists';
import { ContrastReference, TokensReference } from './ReferenceTokens';

// ServerCodeBlock is an async Server Component (Shiki); the stand-in keeps what the
// page relies on: the code, the language and the accessible name of the scroller.
vi.mock('fumadocs-ui/components/codeblock.rsc', () => ({
  ServerCodeBlock: ({ code, lang, codeblock }: { code: string; lang: string; codeblock?: { viewportProps?: { 'aria-label'?: string } } }) => (
    <figure aria-label={codeblock?.viewportProps?.['aria-label']} data-lang={lang}>
      <pre>{code}</pre>
    </figure>
  ),
}));

const count = <T,>(items: T[], pick: (item: T) => number) => items.reduce((n, item) => n + pick(item), 0);
const inCategory = (category: string) => referenceData.components.filter((c) => c.category === category);

describe('DerivedNote', () => {
  it('states where the page is read from and its count, from the same file', () => {
    render(<DerivedNote of="dataAttributes" />);
    const note = screen.getByText(/Generated at build/).closest('p')!;
    expect(note.textContent).toContain(`${referenceData.counts.dataAttributes} data attributes`);
    expect(note.textContent).toContain('panux.spec.json');
  });

  it('names a pillar and an observable for every kind a page uses', () => {
    for (const kind of ['dataAttributes', 'cssVariables', 'keyboard', 'tokens', 'contrast', 'lintRules', 'sizeBudgets', 'spec'] as const) {
      const { container, unmount } = render(<DerivedNote of={kind} />);
      const lines = [...container.querySelectorAll('p')].map((p) => p.textContent ?? '');
      expect(lines, kind).toHaveLength(2);
      expect(lines[1], kind).toMatch(/^This page serves the pillar/);
      expect(lines[1], kind).toMatch(/The observable is /);
      unmount();
    }
  });

  it('has a source and a count for every kind a page uses', () => {
    for (const kind of ['dataAttributes', 'cssVariables', 'keyboard', 'tokens', 'contrast', 'lintRules', 'sizeBudgets', 'spec'] as const) {
      const { container, unmount } = render(<DerivedNote of={kind} />);
      expect(container.textContent, kind).toMatch(/Generated at build from .+: \d+ /);
      unmount();
    }
  });
});

describe('Inline', () => {
  it('turns backtick spans into code and leaves everything else as text, never as HTML', () => {
    const { container } = render(<p><Inline text={'Set `data-state` to <b>x</b> and `a` or `b`'} /></p>);
    expect([...container.querySelectorAll('code')].map((c) => c.textContent)).toEqual(['data-state', 'a', 'b']);
    expect(container.querySelector('b')).toBeNull();
    expect(container.textContent).toContain('<b>x</b>');
  });
});

describe('DataAttributesReference, CssVariablesReference and KeyboardReference', () => {
  it('render one linked heading and one table per component of the category that has rows', () => {
    render(<DataAttributesReference category="Buttons" />);
    const expected = inCategory('Buttons').filter((c) => c.dataAttributes.length > 0);
    const headings = screen.getAllByRole('heading', { level: 3 });
    expect(headings.map((h) => h.textContent)).toEqual(expected.map((c) => c.name));
    for (const [i, component] of expected.entries()) {
      expect(within(headings[i]!).getByRole('link')).toHaveAttribute('href', component.docsPath);
    }
    expect(screen.getAllByRole('row')).toHaveLength(expected.length + count(expected, (c) => c.dataAttributes.length));
  });

  it('show a value list for an attribute that has one and say so for one that does not', () => {
    render(<DataAttributesReference category="Buttons" />);
    const stateRow = screen.getAllByRole('row').find((r) => within(r).queryByText('data-state'))!;
    expect(within(stateRow).getByText('pending')).toBeInTheDocument();
    const disabledRow = screen.getAllByRole('row').find((r) => within(r).queryByText('data-disabled'))!;
    expect(disabledRow.textContent).toContain('present or absent');
  });

  it('show the four label placements of Field, an always-present attribute, instead of "present or absent"', () => {
    render(<DataAttributesReference category="Forms" />);
    const row = screen.getAllByRole('row').find((r) => within(r).queryByText('data-label-placement'))!;
    const cell = row.querySelectorAll('td')[2]!;
    expect([...cell.querySelectorAll('code')].map((c) => c.textContent)).toEqual(['stacked', 'floating', 'inline', 'inside']);
    expect(cell.textContent).not.toContain('present or absent');
  });

  it('list every CSS variable with its default', () => {
    render(<CssVariablesReference category="Typography" />);
    const expected = inCategory('Typography').filter((c) => c.cssVariables.length > 0);
    expect(screen.getAllByRole('row')).toHaveLength(expected.length + count(expected, (c) => c.cssVariables.length));
    const first = expected[0]!.cssVariables[0]!;
    expect(screen.getAllByText(first.name).length).toBeGreaterThan(0);
  });

  it('list every keyboard entry with its keys', () => {
    render(<KeyboardReference category="Forms" />);
    const expected = inCategory('Forms').filter((c) => c.keyboard.length > 0);
    expect(screen.getAllByRole('row')).toHaveLength(expected.length + count(expected, (c) => c.keyboard.length));
    expect(document.querySelectorAll('kbd').length).toBe(count(expected, (c) => c.keyboard.length));
  });

  it('say so for a category with nothing, and render no table', () => {
    render(<KeyboardReference category="Layout" />);
    expect(screen.getByText('No component in Layout has any.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('every category the page lists has data in the file (the page headings need that)', () => {
    for (const field of ['dataAttributes', 'cssVariables', 'keyboard'] as const) {
      for (const category of referenceData.categories[field]) {
        expect(inCategory(category).some((c) => c[field].length > 0), `${field} ${category}`).toBe(true);
      }
    }
  });
});

describe('the derived pages show every row their note counts', () => {
  const pages = [
    { file: join('styling', 'data-attributes.mdx'), Component: DataAttributesReference, field: 'dataAttributes', noteCount: referenceData.counts.dataAttributes },
    { file: join('styling', 'css-variables.mdx'), Component: CssVariablesReference, field: 'cssVariables', noteCount: referenceData.counts.cssVariables },
    { file: join('accessibility', 'keyboard.mdx'), Component: KeyboardReference, field: 'keyboard', noteCount: referenceData.counts.keyboardEntries },
  ] as const;

  for (const { file, Component, field, noteCount } of pages) {
    it(`${file}: the categories the page renders hold exactly the ${field} rows and components the note states`, () => {
      const source = readFileSync(join(__dirname, '..', '..', 'content', 'docs', file), 'utf8');
      const categories = [...source.matchAll(/<\w+Reference category="([^"]+)"/g)].map((m) => m[1]!);
      expect(categories.length).toBeGreaterThan(0);
      let rows = 0;
      let components = 0;
      for (const category of categories) {
        const { container, unmount } = render(<Component category={category} />);
        rows += container.querySelectorAll('tbody tr').length;
        components += container.querySelectorAll('h3').length;
        unmount();
      }
      const withData = referenceData.components.filter((c) => c[field].length > 0).length;
      expect(rows, 'rendered rows equal the count the note states').toBe(noteCount);
      expect(components, 'rendered component headings equal the number of components the note states').toBe(withData);
    });
  }

  it('the data attributes of ThemeProvider and ThemeScript are on the page, under Theming', () => {
    const { container } = render(<DataAttributesReference category="Theming" />);
    expect([...container.querySelectorAll('h3')].map((h) => h.textContent)).toEqual(['ThemeProvider', 'ThemeScript']);
    for (const name of ['data-theme', 'data-density', 'data-storage-key', 'data-default-theme']) {
      expect(within(container).getByText(name)).toBeInTheDocument();
    }
  });
});

describe('TokensReference', () => {
  it('lists every color token with its three theme values as text, and swatches that are decoration', () => {
    const { container } = render(<TokensReference kind="colors" />);
    const rows = screen.getAllByRole('row').filter((r) => r.querySelector('td'));
    expect(rows).toHaveLength(referenceData.tokens.colors.length);
    const canvas = referenceData.tokens.colors.find((t) => t.name === '--panux-bg-canvas')!;
    const row = rows.find((r) => within(r).queryByText('--panux-bg-canvas'))!;
    expect(row.textContent).toContain(canvas.values.light);
    expect(row.textContent).toContain(canvas.values.dark);
    const swatches = [...container.querySelectorAll<HTMLElement>('[aria-hidden="true"]')];
    expect(swatches).toHaveLength(referenceData.tokens.colors.length * 3);
    expect(swatches.every((s) => s.textContent === '')).toBe(true);
  });

  it('lists the other tokens by group, with the media query that changes one', () => {
    render(<TokensReference kind="static" />);
    expect(screen.getAllByRole('row').filter((r) => r.querySelector('td'))).toHaveLength(referenceData.tokens.static.length);
    const target = screen.getAllByRole('row').find((r) => within(r).queryByText('--panux-target-min'))!;
    expect(target.textContent).toContain('@media (pointer: coarse)');
    const space = screen.getAllByRole('row').find((r) => within(r).queryByText('--panux-space-1'))!;
    expect(space.textContent).toContain('never');
  });

  it('lists the three density multipliers', () => {
    render(<TokensReference kind="density" />);
    expect(screen.getAllByRole('row').filter((r) => r.querySelector('td'))).toHaveLength(3);
    expect(screen.getByText('compact')).toBeInTheDocument();
  });
});

describe('ContrastReference', () => {
  it('shows every pairing in the three themes with its ratio and a pass word, never color alone', () => {
    render(<ContrastReference />);
    const rows = screen.getAllByRole('row').filter((r) => r.querySelector('td'));
    expect(rows).toHaveLength(referenceData.contrast.rows.length);
    for (const [i, source] of referenceData.contrast.rows.entries()) {
      const cells = rows[i]!.querySelectorAll('td');
      expect(cells[0]!.textContent).toContain(source.label);
      expect(cells[1]!.textContent).toBe(`${source.threshold}:1`);
      for (const [j, theme] of (['light', 'dark', 'contrast'] as const).entries()) {
        expect(cells[j + 2]!.textContent).toContain(`${source.themes[theme].ratio}:1`);
        expect(cells[j + 2]!.textContent).toContain('passes');
      }
    }
    expect(screen.queryByText('fails')).toBeNull();
  });

  it('draws a text sample for a 4.5 pairing and a bar for a 3 pairing', () => {
    const { container } = render(<ContrastReference />);
    const samples = [...container.querySelectorAll('td [aria-hidden="true"]')];
    const text = samples.filter((s) => s.textContent === 'Aa').length;
    const threes = referenceData.contrast.rows.filter((r) => r.threshold < 4.5).length;
    expect(text).toBe((referenceData.contrast.rows.length - threes) * 3);
    expect(samples.length - text).toBeGreaterThanOrEqual(threes * 3);
  });
});

describe('SpecExplorer', () => {
  it('renders one closed native disclosure per component of the spec, with its link and import path', () => {
    const { container } = render(<SpecExplorer />);
    const details = [...container.querySelectorAll('details')];
    expect(details).toHaveLength(referenceData.counts.components!);
    expect(details.every((d) => !d.open)).toBe(true);
    const button = details.find((d) => d.querySelector('summary')!.textContent!.startsWith('Button'))!;
    expect(within(button).getByRole('link', { name: 'Button' })).toHaveAttribute('href', '/docs/components/button');
    expect(button.textContent).toContain('@panux-ui/react/button');
    expect(within(button).getByText('variant?')).toBeInTheDocument();
  });

  it('outlines each component as an h3 inside its summary and each part as an h4 under the page h2', () => {
    const { container } = render(<SpecExplorer />);
    const details = [...container.querySelectorAll('details')];
    expect(container.querySelectorAll('h3')).toHaveLength(details.length);
    for (const d of details) {
      expect(d.querySelector(':scope > summary > h3'), d.id).not.toBeNull();
      expect(d.querySelectorAll('h3')).toHaveLength(1);
      expect(d.querySelectorAll('h2, h5, h6')).toHaveLength(0);
    }
    expect(container.querySelectorAll('h4').length).toBeGreaterThan(details.length);
    expect(container.querySelectorAll('summary > h4, :scope > h4')).toHaveLength(0);
  });

  it('shows "not set" for a component whose status is null', () => {
    const base = {
      name: 'Probe', slug: 'probe', category: null, subpath: 'probe', status: null, docsPath: '/docs/components/probe', description: 'A probe.', parts: [],
    };
    const { rerender } = render(<SpecComponentDetails component={base} />);
    expect(screen.getByText('not set')).toBeInTheDocument();
    expect(screen.queryByText('null')).toBeNull();
    rerender(<SpecComponentDetails component={{ ...base, status: 'stable' }} />);
    expect(screen.getByText('stable')).toBeInTheDocument();
    expect(screen.queryByText('not set')).toBeNull();
  });

  it('uses no client script: summaries are plain elements, nothing is a button', () => {
    const { container } = render(<SpecExplorer />);
    expect(container.querySelectorAll('button')).toHaveLength(0);
  });
});

describe('SizeBudgetsReference', () => {
  it('lists every budget as a budget, with none for a missing kind, and shows no measured size', () => {
    render(<SizeBudgetsReference />);
    const rows = screen.getAllByRole('row').filter((r) => r.querySelector('td'));
    expect(rows).toHaveLength(referenceData.sizeBudgets.length);
    const index = rows.find((r) => within(r).queryByText('index'))!;
    // Read from the generated data, not a typed number: every re-baselined budget would otherwise break this row.
    const indexBudget = referenceData.sizeBudgets.find((b) => b.name === 'index')!;
    expect(index.textContent).toContain(`${indexBudget.js!.toLocaleString('en-US')} B`);
    const announce = rows.find((r) => within(r).queryByText('announce'))!;
    expect(announce.textContent).toContain('none');
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Entry', 'JS budget (ESM)', 'JS budget (CJS)', 'CSS budget']);
  });
});

describe('LintRulesReference', () => {
  it('renders each rule with its id, level, components and message ids', () => {
    render(<LintRulesReference />);
    const headings = screen.getAllByRole('heading', { level: 3 });
    expect(headings.map((h) => h.textContent)).toEqual(referenceData.lintRules.map((r) => r.id));
    expect(screen.getAllByText('error').length).toBe(referenceData.lintRules.length);
    for (const rule of referenceData.lintRules) {
      for (const id of rule.messageIds) expect(screen.getAllByText(id).length, `${rule.id} ${id}`).toBeGreaterThan(0);
    }
  });

  it('renders every fenced example of every rule document as a named code block', () => {
    const { container } = render(<LintRulesReference />);
    const expected = count(referenceData.lintRules, (r) => parseRuleMarkdown(r.markdown).filter((b) => b.type === 'code').length);
    const figures = [...container.querySelectorAll('figure')];
    expect(figures).toHaveLength(expected);
    expect(expected).toBeGreaterThan(20);
    const names = figures.map((f) => f.getAttribute('aria-label'));
    expect(new Set(names).size).toBe(names.length);
  });

  it('gives every id on the page once, and scopes the links of a rule to its own headings', () => {
    const { container } = render(<LintRulesReference />);
    const ids = [...container.querySelectorAll('[id]')].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const anchor of container.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) {
      const id = anchor.getAttribute('href')!.slice(1);
      expect(container.querySelector(`[id="${id}"]`), `link ${id} has a target`).not.toBeNull();
    }
  });
});

describe('parseRuleMarkdown and RuleInline', () => {
  it('splits headings, paragraphs, lists and fences, keeping a fence body verbatim', () => {
    const blocks = parseRuleMarkdown('# t\n\nOne\ntwo.\n\n## H\n\n- a\n- b\n\n```tsx\n# not a heading\n- not a list\n```\nafter\n');
    expect(blocks).toEqual([
      { type: 'heading', level: 1, text: 't' },
      { type: 'paragraph', text: 'One two.' },
      { type: 'heading', level: 2, text: 'H' },
      { type: 'list', items: ['a', 'b'] },
      { type: 'code', lang: 'tsx', code: '# not a heading\n- not a list' },
      { type: 'paragraph', text: 'after' },
    ]);
  });

  it('slugs a heading the way the document links expect', () => {
    expect(headingSlug('`iconOnlyButtonNoName`')).toBe('icononlybuttonnoname');
    expect(headingSlug('What it does not report')).toBe('what-it-does-not-report');
  });

  it('renders double and single backtick code and scopes a hash link to the rule', () => {
    const { container } = render(<p><RuleInline scope="r" text={'``label={`  `}`` and `x` see [Above](#what) and [site](/docs/x)'} /></p>);
    expect([...container.querySelectorAll('code')].map((c) => c.textContent)).toEqual(['label={`  `}', 'x']);
    const links = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(['#r-what', '/docs/x']);
  });
});

describe('ruleLinkHref and the links of a rule document', () => {
  it('allows only a #anchor, a site path and an https URL', () => {
    expect(ruleLinkHref('#what', 'r')).toBe('#r-what');
    expect(ruleLinkHref('/docs/x', 'r')).toBe('/docs/x');
    expect(ruleLinkHref('/docs/x#y', 'r')).toBe('/docs/x#y');
    expect(ruleLinkHref('https://example.com/a', 'r')).toBe('https://example.com/a');
  });

  it.each([
    ['javascript:void'],
    ['javascript:alert(1)'],
    ['JavaScript:void'],
    ['java\tscript:void'],
    [' javascript:void'],
    ['data:text/html,<b>x</b>'],
    ['//evil.example/x'],
    ['/\\evil.example/x'],
    ['../other.md'],
    ['other.md'],
    ['http://example.com'],
    ['https://'],
    ['mailto:a@b.c'],
  ])('renders %j as plain text, not a link', (href) => {
    expect(ruleLinkHref(href, 'r')).toBeNull();
    if (href.includes('(')) return;
    const { container } = render(<p><RuleInline scope="r" text={`see [the \`doc\`](${href}) now`} /></p>);
    expect(container.querySelectorAll('a')).toHaveLength(0);
    expect(container.textContent).toBe('see the doc now');
    expect(container.querySelector('code')?.textContent).toBe('doc');
  });
});

describe('ClientEntries', () => {
  it('lists each client entry of the built package as an import path', () => {
    render(<ClientEntries />);
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(referenceData.clientEntries.map((e) => `@panux-ui/react/${e}`));
    expect(referenceData.clientEntries).toEqual(expect.arrayContaining(['form', 'announce', 'theme-provider']));
  });
});

describe('ManualQaMatrix', () => {
  it('shows each cell as the word its recorded status gives, one cell per component and check', () => {
    render(<ManualQaMatrix />);
    const cells = screen.getAllByRole('cell');
    expect(cells).toHaveLength(manualQa.surfaces.length * manualQa.checks.length);
    const word = { 'not-run': 'Not yet run', passed: 'Passed', failed: 'Failed' } as const;
    const expected = manualQa.surfaces.flatMap((s) => manualQa.checks.map((c) => word[manualQa.cells[s.slug]![c.id]!.status]));
    expect(cells.map((c) => c.textContent)).toEqual(expected);
    expect(screen.getAllByRole('rowheader').map((h) => h.textContent)).toEqual(manualQa.surfaces.map((s) => s.label));
  });

  it('shows a recorded result as its own word (the seam), so a pass cannot read as not run', () => {
    const data = JSON.parse(JSON.stringify(manualQa)) as typeof manualQa;
    for (const s of data.surfaces) for (const c of data.checks) data.cells[s.slug]![c.id] = { status: 'not-run' };
    data.cells.button!['nvda-firefox'] = { status: 'passed', evidence: { by: 'A', date: '2027-01-02', with: 'x', notes: 'y' } };
    render(<ManualQaMatrix data={data} />);
    expect(screen.getAllByText('Passed')).toHaveLength(1);
  });
});

describe('the text the reference components author keeps the site voice', () => {
  // The descriptions inside the generated tables come from each component's own JSDoc and the
  // rule documents (one says "just above 0", one "as just \"button\""); they are the component
  // pages' text, which the voice test does not scan, so they are not scanned here either. What
  // these components write themselves is: the notes, the headings, the column names, the
  // labels and the manual matrix.
  it('carries no banned word, no "coming soon" and no other library name', () => {
    const { container } = render(
      <>
        {(['dataAttributes', 'cssVariables', 'keyboard', 'tokens', 'contrast', 'lintRules', 'sizeBudgets', 'spec'] as const).map((kind) => (
          <DerivedNote key={kind} of={kind} />
        ))}
        <TokensReference kind="density" />
        <ContrastReference />
        <SizeBudgetsReference />
        <ManualQaMatrix />
        <ClientEntries />
      </>,
    );
    const text = container.textContent ?? '';
    expect(text.length).toBeGreaterThan(500);
    const bs = String.fromCharCode(92);
    for (const word of BANNED_WORDS) expect(text, `banned word: ${word}`).not.toMatch(new RegExp(`${bs}b${word}${bs}b`, 'i'));
    for (const { name, pattern } of COMPETITOR_PATTERNS) expect(text, `competitor: ${name}`).not.toMatch(pattern);
  });
});
