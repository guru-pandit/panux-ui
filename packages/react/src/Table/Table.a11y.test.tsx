import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { Prose } from '../Prose/Prose';
import { Table } from './Table';

/**
 * jsdom has no layout engine, so axe-core's `color-contrast` rule does not run under
 * jest-axe: these assertions prove each documented state renders with no structural
 * violation. The contrast of the header band, the stripe, the sort glyph and the focus
 * rings is gated numerically in `packages/tokens/src/primitives/colors.dataDisplay.test.ts`.
 */
const table = (props: React.ComponentProps<typeof Table.Root> = {}) => (
  <Table.Root {...props}>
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
        <Table.HeaderCell scope="row">Ada</Table.HeaderCell>
        <Table.Cell align="end">10</Table.Cell>
      </Table.Row>
      <Table.Loading>
        <Table.Cell colSpan={2}>Loading</Table.Cell>
      </Table.Loading>
      <Table.Empty>
        <Table.Cell colSpan={2}>No invoices</Table.Cell>
      </Table.Empty>
      <Table.Error>
        <Table.Cell colSpan={2}>Could not load</Table.Cell>
      </Table.Error>
    </Table.Body>
    <Table.Footer>
      <Table.Row>
        <Table.Cell>Total</Table.Cell>
        <Table.Cell align="end">10</Table.Cell>
      </Table.Row>
    </Table.Footer>
  </Table.Root>
);

describe('Table a11y', () => {
  it.each(['plain', 'outline', 'subtle'] as const)('variant="%s"', async (variant) => {
    const { container } = render(table({ variant }));
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(['sm', 'md', 'lg'] as const)('size="%s"', async (size) => {
    const { container } = render(table({ size }));
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(['ready', 'loading', 'empty', 'error'] as const)('status="%s"', async (status) => {
    const { container } = render(table({ status }));
    expect(await axe(container)).toHaveNoViolations();
  });

  it('striped with a sticky header', async () => {
    const { container } = render(table({ striped: true, stickyHeader: true }));
    expect(await axe(container)).toHaveNoViolations();
  });

  it('inside a named, focusable scroll area', async () => {
    const { container } = render(
      <Table.ScrollArea aria-label="Invoices scroll area">{table()}</Table.ScrollArea>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('the sort button as a link', async () => {
    const { container } = render(
      <Table.Root aria-label="Sortable">
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell scope="col" sort="descending">
              <Table.SortButton asChild>
                <a href="?sort=name">Name</a>
              </Table.SortButton>
            </Table.HeaderCell>
          </Table.Row>
        </Table.Header>
      </Table.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(['light', 'dark', 'contrast'] as const)(
    'inside the %s theme, in every status',
    async (theme) => {
      for (const status of ['ready', 'loading', 'empty', 'error'] as const) {
        const { container, unmount } = render(
          <div className="panux-ui-theme" data-theme={theme}>
            {table({ status, variant: 'outline', striped: true })}
          </div>,
        );
        expect(await axe(container)).toHaveNoViolations();
        unmount();
      }
    },
  );

  it('sorted descending, with row headers and every size, striped and sticky', async () => {
    for (const size of ['sm', 'md', 'lg'] as const) {
      const { container, unmount } = render(
        <Table.Root size={size} striped stickyHeader aria-label="Sorted">
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell scope="col" sort="descending">
                <Table.SortButton>Name</Table.SortButton>
              </Table.HeaderCell>
              <Table.HeaderCell scope="col">Plain</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            <Table.Row>
              <Table.HeaderCell scope="row">Ada</Table.HeaderCell>
              <Table.Cell>1</Table.Cell>
            </Table.Row>
          </Table.Body>
        </Table.Root>,
      );
      expect(await axe(container)).toHaveNoViolations();
      unmount();
    }
  });

  it('named by aria-label with no caption', async () => {
    const { container } = render(
      <Table.Root aria-label="No caption">
        <Table.Body>
          <Table.Row>
            <Table.Cell>x</Table.Cell>
          </Table.Row>
        </Table.Body>
      </Table.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('inside Prose, as a raw table and as Table.Root', async () => {
    const { container } = render(
      <Prose>
        <table>
          <caption>Raw</caption>
          <thead>
            <tr>
              <th scope="col">A</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>1</td>
            </tr>
          </tbody>
        </table>
        {table()}
      </Prose>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
