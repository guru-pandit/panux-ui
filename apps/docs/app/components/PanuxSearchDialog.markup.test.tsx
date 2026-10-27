import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderSafeMarkdown } from './PanuxSearchDialog';
import { SearchHarness, router, type SearchItemFixture } from './PanuxSearchDialog.harness';

// Same seam as PanuxSearchDialog.test.tsx: only the Orama client is replaced.
// Here it returns hostile and highlighted result text, as the real client would
// if markup ever reached the index (Fumadocs' highlighter inserts <mark> tags as
// unescaped HTML into that text).
const search = vi.hoisted(() => ({
  impl: async (_query: string): Promise<SearchItemFixture[]> => [],
}));
vi.mock('fumadocs-core/search/client/orama-static', () => ({
  oramaStaticClient: () => ({ deps: [], search: (query: string) => search.impl(query) }),
}));

const HOSTILE = [
  '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
  '<img src=x onerror=alert(1)>',
  '<style>body{display:none}</style>',
  '<form action="https://evil.example"><input name=x></form>',
  '<script>alert(1)</script>',
  '<a href="javascript:alert(1)">click</a>',
  '&lt;b&gt;entity&lt;/b&gt;',
];

beforeEach(() => {
  router.push.mockClear();
});

async function resultsFor(items: SearchItemFixture[]) {
  search.impl = async () => items;
  const user = userEvent.setup();
  render(<SearchHarness />);
  await user.click(await screen.findByRole('button', { name: 'Search' }));
  await user.type(await screen.findByRole('combobox'), 'text');
  const listbox = await screen.findByRole('listbox');
  return { listbox, user };
}

describe('PanuxSearchDialog result text is inert', () => {
  it.each(HOSTILE)('renders %s as literal text and creates no element from it', async (markup) => {
    const { listbox } = await resultsFor([
      { id: 'a', type: 'text', content: markup, url: '/docs/a', breadcrumbs: [] },
      { id: 'b', type: 'text', content: `before ${markup} after`, url: '/docs/b', breadcrumbs: [] },
    ]);
    const options = within(listbox).getAllByRole('option');
    expect(options).toHaveLength(2);
    expect(options[0]).toHaveTextContent(markup);
    expect(options[1]).toHaveTextContent(`before ${markup} after`);
    expect(listbox.querySelector('iframe, img, style, form, script, input, a, b')).toBeNull();
    // Nothing but the option buttons' own spans and code elements exists below the listbox.
    for (const element of listbox.querySelectorAll('*')) {
      expect(['BUTTON', 'DIV', 'SPAN', 'CODE', 'svg', 'path', 'line', 'polyline']).toContain(element.tagName);
    }
    // No attribute an injected tag would carry was applied to any element.
    expect(listbox.querySelector('[onerror], [srcdoc], [action], [href]')).toBeNull();
  });

  it('a hostile breadcrumb is text as well', async () => {
    const { listbox } = await resultsFor([
      {
        id: 'a',
        type: 'text',
        content: 'plain',
        url: '/docs/a',
        breadcrumbs: ['<img src=x onerror=alert(1)>'],
      },
    ]);
    expect(listbox.querySelector('img')).toBeNull();
    expect(within(listbox).getByRole('option')).toHaveTextContent('<img src=x onerror=alert(1)>');
  });

  it('still highlights the match: <mark> text becomes an underlined span', async () => {
    const { listbox } = await resultsFor([
      { id: 'a', type: 'text', content: 'size <mark>line</mark>Clamp <mark>Text</mark>', url: '/docs/a', breadcrumbs: [] },
    ]);
    const marks = listbox.querySelectorAll('span.underline');
    expect([...marks].map((m) => m.textContent)).toEqual(['line', 'Text']);
    expect(listbox.querySelector('mark')).toBeNull();
    expect(within(listbox).getByRole('option')).toHaveTextContent('size lineClamp Text');
  });

  it('keeps backtick code spans as code elements whose content is text', async () => {
    const { listbox } = await resultsFor([
      { id: 'a', type: 'text', content: 'Use `<img onerror=1>` and `lineClamp`', url: '/docs/a', breadcrumbs: [] },
    ]);
    const codes = [...listbox.querySelectorAll('code')].map((c) => c.textContent);
    expect(codes).toEqual(['<img onerror=1>', 'lineClamp']);
    expect(listbox.querySelector('img')).toBeNull();
  });

  it('a mark that wraps hostile text still renders that text inertly', async () => {
    const { listbox } = await resultsFor([
      { id: 'a', type: 'text', content: '<mark><img src=x onerror=alert(1)></mark>', url: '/docs/a', breadcrumbs: [] },
    ]);
    expect(listbox.querySelector('img')).toBeNull();
    expect(listbox.querySelector('span.underline')?.textContent).toBe('<img src=x onerror=alert(1)>');
  });
});

describe('renderSafeMarkdown', () => {
  it('returns only text, spans and code elements for any input', () => {
    const { container } = render(<>{renderSafeMarkdown('a <b>b</b> <mark>c</mark> `<i>d</i>` <script>x</script>')}</>);
    expect(container.querySelector('b, i, script')).toBeNull();
    expect(container.textContent).toBe('a <b>b</b> c <i>d</i> <script>x</script>');
  });
});
