import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DocsTable, createDocsPre } from './mdxElements';

describe('createDocsPre', () => {
  it('names every code block region with a distinct, position-based name and keeps the scroller focusable', () => {
    const Pre = createDocsPre();
    render(
      <>
        <Pre>
          <code>one</code>
        </Pre>
        <Pre>
          <code>two</code>
        </Pre>
      </>,
    );
    const regions = screen.getAllByRole('region');
    expect(regions.map((region) => region.getAttribute('aria-label'))).toEqual([
      'Code block 1',
      'Code block 2',
    ]);
    regions.forEach((region) => expect(region).toHaveAttribute('tabindex', '0'));
  });

  it('starts numbering at 1 for each page render (the counter is not shared)', () => {
    const firstPage = createDocsPre();
    const secondPage = createDocsPre();
    const First = firstPage;
    const Second = secondPage;
    const { unmount } = render(
      <First>
        <code>a</code>
      </First>,
    );
    expect(screen.getByRole('region')).toHaveAttribute('aria-label', 'Code block 1');
    unmount();
    render(
      <Second>
        <code>b</code>
      </Second>,
    );
    expect(screen.getByRole('region')).toHaveAttribute('aria-label', 'Code block 1');
  });

  it('keeps the code content and the figure left-to-right', () => {
    const Pre = createDocsPre();
    render(
      <Pre>
        <code>const x = 1;</code>
      </Pre>,
    );
    expect(screen.getByText('const x = 1;').closest('figure')).toHaveAttribute('dir', 'ltr');
  });
});

describe('DocsTable props', () => {
  it('forwards table props (className, id, data attributes) to the <table>, not the wrapper', () => {
    render(
      <DocsTable id="props" className="custom" data-testid="tbl">
        <tbody>
          <tr>
            <td>cell</td>
          </tr>
        </tbody>
      </DocsTable>,
    );
    const table = screen.getByTestId('tbl');
    expect(table.tagName).toBe('TABLE');
    expect(table).toHaveAttribute('id', 'props');
    expect(table).toHaveClass('custom');
    expect(screen.getByRole('group', { name: 'Scrollable table' })).not.toHaveAttribute('id');
  });
});

describe('DocsTable', () => {
  it('wraps the table in a focusable labelled scroller and keeps the table', () => {
    render(
      <DocsTable>
        <tbody>
          <tr>
            <td>cell</td>
          </tr>
        </tbody>
      </DocsTable>,
    );
    const group = screen.getByRole('group', { name: 'Scrollable table' });
    expect(group).toHaveAttribute('tabindex', '0');
    expect(group.querySelector('table')).not.toBeNull();
  });

  it('uses the optional label as the scroller name instead of the default', () => {
    render(
      <DocsTable label="Things props">
        <tbody>
          <tr>
            <td>cell</td>
          </tr>
        </tbody>
      </DocsTable>,
    );
    expect(screen.getByRole('group', { name: 'Things props' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Scrollable table' })).not.toBeInTheDocument();
  });
});
