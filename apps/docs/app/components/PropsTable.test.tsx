import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PropsTable } from './PropsTable';

// The real file is generated at predev/prebuild and is gitignored; a fixture
// keeps this test about the rendering contract only. The generator's own
// default-value rule (JSDoc @default first, initializer fallback, strings
// quoted) is covered by scripts/generate-props-tables.test.mjs.
vi.mock('../../.generated/props-tables.json', () => ({
  default: {
    Widget: {
      description: null,
      extendsDomProps: true,
      props: {
        as: {
          type: "'div' | 'span'",
          required: false,
          defaultValue: "'div'",
          description: 'Element to render as.',
        },
        size: {
          type: "'sm' | 'md'",
          required: false,
          defaultValue: "'md'",
          description: 'Visual size.',
        },
        label: { type: 'string', required: true, defaultValue: null, description: null },
        align: {
          type: "'left' | 'right'",
          required: false,
          defaultValue: null,
          description: 'Use `left`/`right`, then a stray ` tick.',
        },
        stray: {
          type: 'string',
          required: false,
          defaultValue: null,
          description: '` lone first, then `code` later.',
        },
        fence: {
          type: 'string',
          required: false,
          defaultValue: null,
          description: 'Run ```x``` here.',
        },
      },
    },
    Other: {
      description: null,
      props: { id: { type: 'string', required: true, defaultValue: null, description: null } },
    },
    Bare: { description: null, props: {} },
  },
}));

describe('PropsTable', () => {
  it('renders the columns in the order Prop, Default, Type, Description', () => {
    render(<PropsTable component="Widget" />);
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
    expect(headers).toEqual(['Prop', 'Default', 'Type', 'Description']);
  });

  it('puts each cell under its header: name, default, type, description', () => {
    render(<PropsTable component="Widget" />);
    const row = screen.getByRole('row', { name: /^as\?/ });
    const cells = within(row)
      .getAllByRole('cell')
      .map((cell) => cell.textContent);
    expect(cells).toEqual(['as?', "'div'", "'div' | 'span'", 'Element to render as.']);
  });

  it('shows one quoted string default per source, exactly as the generator emitted it', () => {
    render(<PropsTable component="Widget" />);
    expect(screen.getByText("'div'", { selector: 'td code' })).toBeInTheDocument();
    expect(screen.getByText("'md'", { selector: 'td code' })).toBeInTheDocument();
  });

  it('renders an em dash for a prop with no default and for a missing description, and marks required props without a "?"', () => {
    render(<PropsTable component="Widget" />);
    const row = screen.getByRole('row', { name: /^label/ });
    const cells = within(row)
      .getAllByRole('cell')
      .map((cell) => cell.textContent);
    expect(cells).toEqual(['label', '—', 'string', '—']);
  });

  it('renders the DOM-props footer when the component extends DOM props, and omits it otherwise', () => {
    const { unmount } = render(<PropsTable component="Widget" />);
    expect(screen.getByText(/forwards all standard DOM element props/)).toBeInTheDocument();
    unmount();
    render(<PropsTable component="Bare" />);
    expect(screen.queryByText(/forwards all standard DOM element props/)).not.toBeInTheDocument();
  });

  it('wraps the table in a keyboard-focusable, labelled scroll group (the DocsTable scroller)', () => {
    render(<PropsTable component="Widget" />);
    const scroller = screen.getByRole('group', { name: 'Widget props' });
    expect(scroller).toHaveAttribute('tabindex', '0');
    expect(within(scroller).getByRole('table')).toBeInTheDocument();
  });

  it('renders backtick spans in a description as <code> and leaves unmatched backticks literal', () => {
    render(<PropsTable component="Widget" />);
    const row = screen.getByRole('row', { name: /^align\?/ });
    const codes = within(row).getAllByRole('cell')[3]!.querySelectorAll('code');
    expect(Array.from(codes).map((code) => code.textContent)).toEqual(['left', 'right']);
    expect(row).toHaveTextContent('then a stray ` tick');
    expect(row.textContent).not.toContain('`left`');
  });

  it('pairs backticks left to right: a stray backtick first pairs with the next one, and a 3+ run stays literal around the inner span', () => {
    render(<PropsTable component="Widget" />);
    const stray = within(screen.getByRole('row', { name: /^stray\?/ })).getAllByRole('cell')[3]!;
    expect(Array.from(stray.querySelectorAll('code')).map((c) => c.textContent)).toEqual([
      ' lone first, then ',
    ]);
    expect(stray.textContent).toBe(' lone first, then code` later.');
    const fence = within(screen.getByRole('row', { name: /^fence\?/ })).getAllByRole('cell')[3]!;
    expect(Array.from(fence.querySelectorAll('code')).map((c) => c.textContent)).toEqual(['x']);
    expect(fence.textContent).toBe('Run ``x`` here.');
  });

  it('names each scroller after its component so several tables on one page are distinct', () => {
    render(
      <>
        <PropsTable component="Widget" />
        <PropsTable component="Other" />
      </>,
    );
    expect(screen.getByRole('group', { name: 'Widget props' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Other props' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Scrollable table' })).not.toBeInTheDocument();
  });

  it('renders a role="alert" naming the component when it has no generated props', () => {
    render(<PropsTable component="Missing" />);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('No generated props found for Missing');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
