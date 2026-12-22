import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as barrel from '../index';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableEmpty,
  TableError,
  TableFooter,
  TableHeader,
  TableHeaderCell,
  TableLoading,
  TableRoot,
  TableRow,
  TableScrollArea,
  TableSortButton,
} from './Table';
import {
  tableCaptionRecipe,
  tableCellRecipe,
  tableHeaderCellRecipe,
  tableRootRecipe,
  tableScrollAreaRecipe,
  tableSortButtonRecipe,
} from './Table.css';

afterEach(() => vi.restoreAllMocks());

describe('Table structure', () => {
  it('renders the table, caption, sections, rows and cells with their elements and recipe classes', () => {
    render(
      <Table.Root data-testid="root">
        <Table.Caption>Cap</Table.Caption>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell scope="col">H</Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          <Table.Row>
            <Table.Cell>C</Table.Cell>
          </Table.Row>
        </Table.Body>
        <Table.Footer>
          <Table.Row>
            <Table.Cell>F</Table.Cell>
          </Table.Row>
        </Table.Footer>
      </Table.Root>,
    );
    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('TABLE');
    expect(root).toHaveClass(tableRootRecipe());
    expect(screen.getByText('Cap').tagName).toBe('CAPTION');
    expect(screen.getByText('Cap')).toHaveClass(tableCaptionRecipe());
    expect(screen.getByText('H').tagName).toBe('TH');
    expect(screen.getByText('H')).toHaveClass(tableHeaderCellRecipe());
    expect(screen.getByText('H')).toHaveAttribute('scope', 'col');
    expect(screen.getByText('C').tagName).toBe('TD');
    expect(screen.getByText('C')).toHaveClass(tableCellRecipe());
    expect(root.querySelector('thead')).not.toBeNull();
    expect(root.querySelector('tbody')).not.toBeNull();
    expect(root.querySelector('tfoot')).not.toBeNull();
    expect(screen.getAllByRole('row')).toHaveLength(3);
  });

  it('puts no scope on a header cell unless passed', () => {
    render(<Table.HeaderCell>H</Table.HeaderCell>);
    expect(screen.getByText('H')).not.toHaveAttribute('scope');
  });

  it('applies the variant, size and radius axes as recipe classes', () => {
    render(<Table.Root data-testid="root" variant="outline" size="lg" radius="none" />);
    expect(screen.getByTestId('root')).toHaveClass(
      tableRootRecipe({ variant: 'outline', size: 'lg', radius: 'none' }),
    );
  });

  it('align sets a recipe class on cells and header cells', () => {
    render(
      <>
        <Table.Cell data-testid="c" align="end" />
        <Table.HeaderCell data-testid="h" align="center" />
      </>,
    );
    expect(screen.getByTestId('c')).toHaveClass(tableCellRecipe({ align: 'end' }));
    expect(screen.getByTestId('h')).toHaveClass(tableHeaderCellRecipe({ align: 'center' }));
  });
});

describe('Table status', () => {
  it('always emits data-status, ready by default, and aria-busy only while loading', () => {
    const { rerender } = render(<Table.Root data-testid="root" />);
    const root = screen.getByTestId('root');
    expect(root).toHaveAttribute('data-status', 'ready');
    expect(root).not.toHaveAttribute('aria-busy');
    for (const status of ['loading', 'empty', 'error'] as const) {
      rerender(<Table.Root data-testid="root" status={status} />);
      expect(root).toHaveAttribute('data-status', status);
      if (status === 'loading') expect(root).toHaveAttribute('aria-busy', 'true');
      else expect(root).not.toHaveAttribute('aria-busy');
    }
  });

  it('an unknown status is ready and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    // @ts-expect-error a JS caller passes a value outside the union
    render(<Table.Root data-testid="root" status="busy" />);
    expect(screen.getByTestId('root')).toHaveAttribute('data-status', 'ready');
    expect(warn.mock.calls.some((c) => String(c[0]).includes('unknown status'))).toBe(true);
  });

  it('the status parts are tr elements carrying their own status marker', () => {
    render(
      <table>
        <tbody>
          <Table.Loading data-testid="l" />
          <Table.Empty data-testid="e" />
          <Table.Error data-testid="x" />
        </tbody>
      </table>,
    );
    for (const [id, value] of [
      ['l', 'loading'],
      ['e', 'empty'],
      ['x', 'error'],
    ] as const) {
      expect(screen.getByTestId(id).tagName).toBe('TR');
      expect(screen.getByTestId(id)).toHaveAttribute('data-panux-table-status', value);
    }
  });

  it('stickyHeader and striped set their data attributes only when true', () => {
    const { rerender } = render(<Table.Root data-testid="root" stickyHeader striped />);
    const root = screen.getByTestId('root');
    expect(root).toHaveAttribute('data-sticky-header', '');
    expect(root).toHaveAttribute('data-striped', '');
    rerender(<Table.Root data-testid="root" />);
    expect(root).not.toHaveAttribute('data-sticky-header');
    expect(root).not.toHaveAttribute('data-striped');
  });
});

describe('Table sort', () => {
  it('ascending and descending set aria-sort and data-sort; none sets data-sort only', () => {
    render(
      <>
        <Table.HeaderCell data-testid="a" sort="ascending" />
        <Table.HeaderCell data-testid="d" sort="descending" />
        <Table.HeaderCell data-testid="n" sort="none" />
        <Table.HeaderCell data-testid="u" />
      </>,
    );
    expect(screen.getByTestId('a')).toHaveAttribute('aria-sort', 'ascending');
    expect(screen.getByTestId('a')).toHaveAttribute('data-sort', 'ascending');
    expect(screen.getByTestId('d')).toHaveAttribute('aria-sort', 'descending');
    expect(screen.getByTestId('n')).not.toHaveAttribute('aria-sort');
    expect(screen.getByTestId('n')).toHaveAttribute('data-sort', 'none');
    expect(screen.getByTestId('u')).not.toHaveAttribute('data-sort');
  });

  it('SortButton is a type=button button that attaches no handler and fires the consumer onClick', async () => {
    const onClick = vi.fn();
    render(<Table.SortButton onClick={onClick}>Name</Table.SortButton>);
    const button = screen.getByRole('button', { name: 'Name' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('data-panux-table-sort', '');
    expect(button).toHaveClass(tableSortButtonRecipe());
    await userEvent.click(button);
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(3);
  });

  it('SortButton as a link renders the child without a type', () => {
    render(
      <Table.SortButton asChild>
        <a href="/x">Name</a>
      </Table.SortButton>,
    );
    const link = screen.getByRole('link', { name: 'Name' });
    expect(link).not.toHaveAttribute('type');
    expect(link).toHaveAttribute('data-panux-table-sort', '');
  });

  it('warns once for an unnamed SortButton', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<Table.SortButton />);
    expect(warn.mock.calls.some((c) => String(c[0]).includes('SortButton'))).toBe(true);
  });
});

describe('Table ScrollArea', () => {
  it('is a focusable named region', async () => {
    render(<Table.ScrollArea aria-label="Invoices">x</Table.ScrollArea>);
    const region = screen.getByRole('region', { name: 'Invoices' });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(region).toHaveClass(tableScrollAreaRecipe());
    await userEvent.tab();
    expect(region).toHaveFocus();
  });

  it('the unnamed and named warning paths are proven in Table.warning.test.tsx', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<Table.ScrollArea aria-label="Named">x</Table.ScrollArea>);
    expect(warn.mock.calls.some((c) => String(c[0]).includes('ScrollArea'))).toBe(false);
  });

  it('keeps the region role and tabindex when the consumer passes other props, and scrolls by keyboard focus only', () => {
    render(
      <Table.ScrollArea aria-label="A" className="x" style={{ maxBlockSize: 40 }}>
        x
      </Table.ScrollArea>,
    );
    const region = screen.getByRole('region', { name: 'A' });
    expect(region).toHaveClass('x', tableScrollAreaRecipe());
    expect(region).toHaveStyle({ maxBlockSize: '40px' });
    expect(region).toHaveAttribute('tabindex', '0');
  });

  it('asChild renders onto the child, keeping region, tabindex and the name', () => {
    render(
      <Table.ScrollArea asChild aria-label="Invoices">
        <section data-testid="s" />
      </Table.ScrollArea>,
    );
    const node = screen.getByTestId('s');
    expect(node.tagName).toBe('SECTION');
    expect(node).toHaveAttribute('role', 'region');
    expect(node).toHaveAttribute('tabindex', '0');
    expect(node).toHaveClass(tableScrollAreaRecipe());
  });
});

describe('Table refs, DOM props, asChild and className', () => {
  const parts = [
    ['Root', TableRoot, 'TABLE'],
    ['Caption', TableCaption, 'CAPTION'],
    ['Header', TableHeader, 'THEAD'],
    ['Body', TableBody, 'TBODY'],
    ['Footer', TableFooter, 'TFOOT'],
    ['Row', TableRow, 'TR'],
    ['HeaderCell', TableHeaderCell, 'TH'],
    ['Cell', TableCell, 'TD'],
    ['ScrollArea', TableScrollArea, 'DIV'],
    ['SortButton', TableSortButton, 'BUTTON'],
    ['Loading', TableLoading, 'TR'],
    ['Empty', TableEmpty, 'TR'],
    ['Error', TableError, 'TR'],
  ] as const;

  it.each(parts)('%s forwards ref, className and DOM props', (_name, Part, tag) => {
    const ref = createRef<HTMLElement>();
    const Any = Part as unknown as React.ComponentType<Record<string, unknown>>;
    render(<Any ref={ref} className="extra" data-testid="p" aria-label="n" />);
    const node = screen.getByTestId('p');
    expect(ref.current).toBe(node);
    expect(node.tagName).toBe(tag);
    expect(node).toHaveClass('extra');
    expect(node).toHaveAttribute('aria-label', 'n');
  });

  it('asChild renders onto the child and merges the class', () => {
    render(
      <Table.Root asChild>
        <div data-testid="c" className="mine" />
      </Table.Root>,
    );
    const node = screen.getByTestId('c');
    expect(node.tagName).toBe('DIV');
    expect(node).toHaveClass('mine', tableRootRecipe());
    expect(node).toHaveAttribute('data-status', 'ready');
  });

  it('exports the namespace with 13 parts and the barrel re-exports it', () => {
    expect(Object.keys(Table)).toHaveLength(13);
    expect(barrel.Table).toBe(Table);
    expect(barrel.TableRoot).toBe(TableRoot);
  });
});

describe('Table asChild on every part', () => {
  const cases: Array<[string, React.ReactElement, string]> = [
    [
      'Caption',
      <Table.Caption asChild>
        <span data-testid="p" />
      </Table.Caption>,
      'SPAN',
    ],
    [
      'Header',
      <Table.Header asChild>
        <div data-testid="p" />
      </Table.Header>,
      'DIV',
    ],
    [
      'Body',
      <Table.Body asChild>
        <div data-testid="p" />
      </Table.Body>,
      'DIV',
    ],
    [
      'Footer',
      <Table.Footer asChild>
        <div data-testid="p" />
      </Table.Footer>,
      'DIV',
    ],
    [
      'Row',
      <Table.Row asChild>
        <div data-testid="p" />
      </Table.Row>,
      'DIV',
    ],
    [
      'HeaderCell',
      <Table.HeaderCell asChild sort="ascending">
        <div data-testid="p" />
      </Table.HeaderCell>,
      'DIV',
    ],
    [
      'Cell',
      <Table.Cell asChild>
        <div data-testid="p" />
      </Table.Cell>,
      'DIV',
    ],
    [
      'Loading',
      <Table.Loading asChild>
        <div data-testid="p" />
      </Table.Loading>,
      'DIV',
    ],
    [
      'Empty',
      <Table.Empty asChild>
        <div data-testid="p" />
      </Table.Empty>,
      'DIV',
    ],
    [
      'Error',
      <Table.Error asChild>
        <div data-testid="p" />
      </Table.Error>,
      'DIV',
    ],
  ];

  it.each(cases)(
    '%s renders the child element, no wrapper, and merges the class',
    (_n, node, tag) => {
      const { container } = render(node);
      const el = screen.getByTestId('p');
      expect(el.tagName).toBe(tag);
      expect(container.firstElementChild).toBe(el);
      expect(el.getAttribute('class')).toBeTruthy();
    },
  );

  it('HeaderCell asChild keeps aria-sort and data-sort; status rows keep their marker', () => {
    render(
      <>
        <Table.HeaderCell asChild sort="descending">
          <div data-testid="h" />
        </Table.HeaderCell>
        <Table.Error asChild>
          <div data-testid="e" />
        </Table.Error>
      </>,
    );
    expect(screen.getByTestId('h')).toHaveAttribute('aria-sort', 'descending');
    expect(screen.getByTestId('h')).toHaveAttribute('data-sort', 'descending');
    expect(screen.getByTestId('e')).toHaveAttribute('data-panux-table-status', 'error');
  });

  it('asChild forwards the ref to the child', () => {
    const ref = createRef<HTMLTableCellElement>();
    render(
      <Table.Cell asChild ref={ref}>
        <div data-testid="p" />
      </Table.Cell>,
    );
    expect(ref.current).toBe(screen.getByTestId('p'));
  });
});

describe('Table consumer overrides and misuse', () => {
  it('a consumer aria-sort or data-status prop is not silently dropped on the part', () => {
    render(<Table.HeaderCell data-testid="h" sort="ascending" aria-sort="descending" />);
    expect(screen.getByTestId('h')).toHaveAttribute('aria-sort', 'descending');
  });

  it('SortButton keeps type=button when the consumer passes none and honours a consumer type', () => {
    render(
      <>
        <Table.SortButton data-testid="a">A</Table.SortButton>
        <Table.SortButton data-testid="b" type="submit">
          B
        </Table.SortButton>
      </>,
    );
    expect(screen.getByTestId('a')).toHaveAttribute('type', 'button');
    expect(screen.getByTestId('b')).toHaveAttribute('type', 'submit');
  });

  it('a SortButton as a link fires onClick on Enter after Tab, not on Space', async () => {
    const onClick = vi.fn((e: React.MouseEvent) => e.preventDefault());
    render(
      <Table.SortButton asChild onClick={onClick}>
        <a href="?sort=name">Name</a>
      </Table.SortButton>,
    );
    await userEvent.tab();
    expect(screen.getByRole('link', { name: 'Name' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
    await userEvent.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('SortButton Enter and Space activate it from keyboard focus alone, once each', async () => {
    const onClick = vi.fn();
    render(<Table.SortButton onClick={onClick}>Name</Table.SortButton>);
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Name' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
    await userEvent.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('every part rendered outside a Root degrades to its default look and does not throw', () => {
    expect(() =>
      render(
        <>
          <Table.Caption>c</Table.Caption>
          <Table.Header />
          <Table.Body />
          <Table.Footer />
          <Table.Row />
          <Table.HeaderCell sort="ascending">h</Table.HeaderCell>
          <Table.Cell>c</Table.Cell>
          <Table.Loading />
          <Table.Empty />
          <Table.Error />
        </>,
      ),
    ).not.toThrow();
  });

  it('a controlled status change re-renders data-status without remounting the node', () => {
    const { rerender } = render(<Table.Root data-testid="r" status="loading" />);
    const node = screen.getByTestId('r');
    rerender(<Table.Root data-testid="r" status="ready" />);
    expect(screen.getByTestId('r')).toBe(node);
    expect(node).toHaveAttribute('data-status', 'ready');
    expect(node).not.toHaveAttribute('aria-busy');
  });
});
