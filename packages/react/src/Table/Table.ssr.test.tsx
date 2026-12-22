// @vitest-environment node
//
// Runs under the real Node environment with no DOM, the way a React Server Component
// render does (see Kbd.ssr.test.tsx for what this does and does not cover). Table has no
// context, no state and no handler, so every part renders to plain markup.
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Table } from './Table';

describe('Table server rendering without a DOM (node environment)', () => {
  it('has no window or document in this environment (so the test is not vacuous)', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('renders every part to a string with the data markers and no handler', () => {
    const html = renderToString(
      <Table.ScrollArea aria-label="Invoices">
        <Table.Root status="loading" striped stickyHeader>
          <Table.Caption>Invoices</Table.Caption>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell scope="col" sort="ascending">
                <Table.SortButton>Name</Table.SortButton>
              </Table.HeaderCell>
              <Table.HeaderCell scope="col" sort="none" align="end">
                <Table.SortButton>Amount</Table.SortButton>
              </Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            <Table.Row>
              <Table.Cell>Ada</Table.Cell>
              <Table.Cell align="end">1</Table.Cell>
            </Table.Row>
            <Table.Loading>
              <Table.Cell colSpan={2}>Loading</Table.Cell>
            </Table.Loading>
            <Table.Empty>
              <Table.Cell colSpan={2}>Empty</Table.Cell>
            </Table.Empty>
            <Table.Error>
              <Table.Cell colSpan={2}>Error</Table.Cell>
            </Table.Error>
          </Table.Body>
          <Table.Footer>
            <Table.Row>
              <Table.Cell>Total</Table.Cell>
              <Table.Cell>1</Table.Cell>
            </Table.Row>
          </Table.Footer>
        </Table.Root>
      </Table.ScrollArea>,
    );
    expect(html).toContain('role="region"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('data-status="loading"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('data-sticky-header=""');
    expect(html).toContain('data-striped=""');
    expect(html).toContain('aria-sort="ascending"');
    expect(html).toContain('data-sort="none"');
    expect(html).not.toContain('aria-sort="none"');
    expect(html).toContain('data-panux-table-sort=""');
    expect(html).toContain('data-panux-table-status="loading"');
    expect(html).toContain('data-panux-table-status="empty"');
    expect(html).toContain('data-panux-table-status="error"');
    expect(html).toContain('type="button"');
    expect(html).not.toContain('onclick');
  });

  it('renders the default root with data-status ready and no aria-busy, and the asChild form', () => {
    const html = renderToString(<Table.Root />);
    expect(html).toContain('data-status="ready"');
    expect(html).not.toContain('aria-busy');
    const link = renderToString(
      <Table.SortButton asChild>
        <a href="/x">Name</a>
      </Table.SortButton>,
    );
    expect(link).toMatch(/^<a [^>]*href="\/x"/);
  });
});
