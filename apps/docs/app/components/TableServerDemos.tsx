// Live demos for table.mdx that render in a SERVER module (no "use client"): the G5 proof, inside
// a real Next build, that `Table` (Root, Caption, Header, Body, Footer, Row, HeaderCell, Cell,
// ScrollArea, SortButton and the three status rows, including `asChild`) can be imported into a
// Server Component and rendered there. Table has no context and no state, and SortButton attaches
// no handler of its own, so a table with a sort button that carries no callback is plain markup.
// `next build` therefore proves the import graph and the prerender; the pin test
// `serverDemos.test.ts` fails if a directive, a hook, a handler or a ref is added here, so the
// proof cannot be silenced by turning this file into a client module. The demos that hold state
// (sorting, the Announce composition) live in TableDemos.tsx. Only `Example` (the preview chrome)
// is a client component, and only serialisable props cross to it. The demo-source generator globs
// `app/components/*Demos.tsx`, so this file needs no extra registration (see
// scripts/generate-demo-source.mjs).
//
// Galleries sit inside one full-width grid or `Stack`: `Example`'s preview pane is a flex-wrap
// container, so without a full-width wrapper each table would shrink to its content width.

import { Card } from '@panux-ui/react/card';
import { Stack } from '@panux-ui/react/stack';
import { Table } from '@panux-ui/react/table';
import { Tag } from '@panux-ui/react/tag';
import { Text } from '@panux-ui/react/text';
import type { CSSProperties } from 'react';
import dataDisplayStyles from './DataDisplayClassNameDemo.module.css';
import { Example } from './Example';

// `auto-fit` + `minmax(min(100%, ...), 1fr)`: the tables reflow to one column instead of
// overflowing a narrow viewport (390px, 400% zoom).
const gridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 18rem), 1fr))',
  gap: 'var(--panux-space-6)',
  width: '100%',
  alignItems: 'start',
};

export function TableUsageExample() {
  return (
    <Example>
      <Table.ScrollArea aria-label="Team output this quarter, scrolls sideways">
        <Table.Root variant="outline">
          <Table.Caption>Team output this quarter</Table.Caption>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell scope="col">Name</Table.HeaderCell>
              <Table.HeaderCell scope="col">Team</Table.HeaderCell>
              <Table.HeaderCell scope="col" align="end">
                Score
              </Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            <Table.Row>
              <Table.Cell>Ada Lovelace</Table.Cell>
              <Table.Cell>Engineering</Table.Cell>
              <Table.Cell align="end">120</Table.Cell>
            </Table.Row>
            <Table.Row>
              <Table.Cell>Grace Hopper</Table.Cell>
              <Table.Cell>Research</Table.Cell>
              <Table.Cell align="end">98</Table.Cell>
            </Table.Row>
            <Table.Row>
              <Table.Cell>Alan Turing</Table.Cell>
              <Table.Cell>Research</Table.Cell>
              <Table.Cell align="end">143</Table.Cell>
            </Table.Row>
          </Table.Body>
        </Table.Root>
      </Table.ScrollArea>
    </Example>
  );
}

export function TableSizesExample() {
  const rows = [
    ['Ada Lovelace', 'Engineering', '120'],
    ['Grace Hopper', 'Research', '98'],
  ];
  return (
    <Example>
      <div style={gridStyle}>
        {(['sm', 'md', 'lg'] as const).map((size) => (
          <Table.ScrollArea key={size} aria-label={`size ${size}, scrolls sideways`}>
            <Table.Root size={size} variant="outline">
              <Table.Caption>size=&quot;{size}&quot;</Table.Caption>
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell scope="col">Name</Table.HeaderCell>
                  <Table.HeaderCell scope="col">Team</Table.HeaderCell>
                  <Table.HeaderCell scope="col" align="end">
                    Score
                  </Table.HeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {rows.map(([name, team, score]) => (
                  <Table.Row key={name}>
                    <Table.Cell>{name}</Table.Cell>
                    <Table.Cell>{team}</Table.Cell>
                    <Table.Cell align="end">{score}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Table.ScrollArea>
        ))}
      </div>
    </Example>
  );
}

export function TableVariantsExample() {
  const rows = [
    ['Ada Lovelace', 'Engineering', '120'],
    ['Grace Hopper', 'Research', '98'],
  ];
  return (
    <Example>
      <div style={gridStyle}>
        {(['plain', 'outline', 'subtle'] as const).map((variant) => (
          <Table.Root key={variant} variant={variant}>
            <Table.Caption>variant=&quot;{variant}&quot;</Table.Caption>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell scope="col">Name</Table.HeaderCell>
                <Table.HeaderCell scope="col">Team</Table.HeaderCell>
                <Table.HeaderCell scope="col" align="end">
                  Score
                </Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {rows.map(([name, team, score]) => (
                <Table.Row key={name}>
                  <Table.Cell>{name}</Table.Cell>
                  <Table.Cell>{team}</Table.Cell>
                  <Table.Cell align="end">{score}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        ))}
      </div>
    </Example>
  );
}

export function TableRadiusExample() {
  const rows = [
    ['Ada Lovelace', '120'],
    ['Grace Hopper', '98'],
    ['Alan Turing', '143'],
  ];
  return (
    <Example>
      <div style={gridStyle}>
        {(['none', 'sm', 'md', 'lg'] as const).map((radius) => (
          <Table.Root key={radius} radius={radius} variant="outline" size="sm" striped>
            <Table.Caption>radius=&quot;{radius}&quot;</Table.Caption>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell scope="col">Name</Table.HeaderCell>
                <Table.HeaderCell scope="col" align="end">
                  Score
                </Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {rows.map(([name, score]) => (
                <Table.Row key={name}>
                  <Table.Cell>{name}</Table.Cell>
                  <Table.Cell align="end">{score}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        ))}
      </div>
    </Example>
  );
}

export function TableStripedExample() {
  const rows = [
    ['Ada Lovelace', 'Engineering', '120'],
    ['Grace Hopper', 'Research', '98'],
    ['Alan Turing', 'Research', '143'],
    ['Katherine Johnson', 'Operations', '77'],
  ];
  return (
    <Example>
      <div style={gridStyle}>
        {[false, true].map((striped) => (
          <Table.Root key={String(striped)} striped={striped} variant="outline">
            <Table.Caption>striped={String(striped)}</Table.Caption>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell scope="col">Name</Table.HeaderCell>
                <Table.HeaderCell scope="col">Team</Table.HeaderCell>
                <Table.HeaderCell scope="col" align="end">
                  Score
                </Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {rows.map(([name, team, score]) => (
                <Table.Row key={name}>
                  <Table.Cell>{name}</Table.Cell>
                  <Table.Cell>{team}</Table.Cell>
                  <Table.Cell align="end">{score}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        ))}
      </div>
    </Example>
  );
}

export function TableAlignmentExample() {
  return (
    <Example>
      <Table.ScrollArea aria-label="Alignment by column, scrolls sideways">
        <Table.Root variant="outline">
          <Table.Caption>Alignment by column</Table.Caption>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell scope="col" align="start">
                align=&quot;start&quot;
              </Table.HeaderCell>
              <Table.HeaderCell scope="col" align="center">
                align=&quot;center&quot;
              </Table.HeaderCell>
              <Table.HeaderCell scope="col" align="end">
                align=&quot;end&quot;
              </Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            <Table.Row>
              <Table.Cell align="start">Ada Lovelace</Table.Cell>
              <Table.Cell align="center">Engineering</Table.Cell>
              <Table.Cell align="end">1,204.50</Table.Cell>
            </Table.Row>
            <Table.Row>
              <Table.Cell align="start">Grace Hopper</Table.Cell>
              <Table.Cell align="center">Research</Table.Cell>
              <Table.Cell align="end">98.00</Table.Cell>
            </Table.Row>
          </Table.Body>
        </Table.Root>
      </Table.ScrollArea>
    </Example>
  );
}

export function TableCaptionExample() {
  return (
    <Example>
      <div style={gridStyle}>
        <Table.Root variant="outline" size="sm">
          <Table.Caption>Caption names the table</Table.Caption>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell scope="col">Name</Table.HeaderCell>
              <Table.HeaderCell scope="col" align="end">
                Score
              </Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            <Table.Row>
              <Table.Cell>Ada Lovelace</Table.Cell>
              <Table.Cell align="end">120</Table.Cell>
            </Table.Row>
          </Table.Body>
        </Table.Root>
        <div>
          <Text as="p" size="sm" colorScheme="muted" id="scores-name">
            A visible heading can name the table instead
          </Text>
          <Table.Root variant="outline" size="sm" aria-labelledby="scores-name">
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell scope="col">Name</Table.HeaderCell>
                <Table.HeaderCell scope="col" align="end">
                  Score
                </Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              <Table.Row>
                <Table.Cell>Ada Lovelace</Table.Cell>
                <Table.Cell align="end">120</Table.Cell>
              </Table.Row>
            </Table.Body>
          </Table.Root>
        </div>
      </div>
    </Example>
  );
}

export function TableRowHeadersExample() {
  const rows = [
    ['Ada Lovelace', 'Engineering', '120'],
    ['Grace Hopper', 'Research', '98'],
    ['Alan Turing', 'Research', '143'],
  ];
  return (
    <Example>
      <Table.ScrollArea aria-label="Row headers, scrolls sideways">
        <Table.Root variant="outline">
          <Table.Caption>Each row is headed by a name, each column by a title</Table.Caption>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell scope="col">Name (scope=&quot;col&quot;)</Table.HeaderCell>
              <Table.HeaderCell scope="col">Team</Table.HeaderCell>
              <Table.HeaderCell scope="col" align="end">
                Score
              </Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {rows.map(([name, team, score]) => (
              <Table.Row key={name}>
                <Table.HeaderCell scope="row">{name}</Table.HeaderCell>
                <Table.Cell>{team}</Table.Cell>
                <Table.Cell align="end">{score}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      </Table.ScrollArea>
    </Example>
  );
}

export function TableFooterExample() {
  const rows = [
    ['Design review', '4', '480.00'],
    ['Build pipeline', '12', '1,440.00'],
    ['Support rota', '6', '540.00'],
  ];
  return (
    <Example>
      <Table.ScrollArea aria-label="Hours and cost by task, scrolls sideways">
        <Table.Root variant="outline">
          <Table.Caption>Hours and cost by task</Table.Caption>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell scope="col">Task</Table.HeaderCell>
              <Table.HeaderCell scope="col" align="end">
                Hours
              </Table.HeaderCell>
              <Table.HeaderCell scope="col" align="end">
                Cost
              </Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {rows.map(([task, hours, cost]) => (
              <Table.Row key={task}>
                <Table.Cell>{task}</Table.Cell>
                <Table.Cell align="end">{hours}</Table.Cell>
                <Table.Cell align="end">{cost}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
          <Table.Footer>
            <Table.Row>
              <Table.HeaderCell scope="row">Total</Table.HeaderCell>
              <Table.Cell align="end">22</Table.Cell>
              <Table.Cell align="end">2,460.00</Table.Cell>
            </Table.Row>
          </Table.Footer>
        </Table.Root>
      </Table.ScrollArea>
    </Example>
  );
}

export function TableScrollAreaExample() {
  const rows = [
    ['INV-1042', 'Northwind Traders', 'EMEA', 'Team', '24', '2,880.00', 'Paid', '2027-01-10'],
    ['INV-1043', 'Contoso Ltd', 'APAC', 'Business', '120', '14,400.00', 'Open', '2027-01-18'],
    ['INV-1044', 'Fabrikam Inc', 'AMER', 'Team', '8', '960.00', 'Overdue', '2026-12-30'],
  ];
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <Table.ScrollArea aria-label="Invoices, scrolls sideways">
          <Table.Root variant="outline" style={{ minInlineSize: '46rem' }}>
            <Table.Caption>Invoices</Table.Caption>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell scope="col">Invoice</Table.HeaderCell>
                <Table.HeaderCell scope="col">Customer</Table.HeaderCell>
                <Table.HeaderCell scope="col">Region</Table.HeaderCell>
                <Table.HeaderCell scope="col">Plan</Table.HeaderCell>
                <Table.HeaderCell scope="col" align="end">
                  Seats
                </Table.HeaderCell>
                <Table.HeaderCell scope="col" align="end">
                  Amount
                </Table.HeaderCell>
                <Table.HeaderCell scope="col">Status</Table.HeaderCell>
                <Table.HeaderCell scope="col">Due</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {rows.map((row) => (
                <Table.Row key={row[0]}>
                  <Table.HeaderCell scope="row">{row[0]}</Table.HeaderCell>
                  <Table.Cell>{row[1]}</Table.Cell>
                  <Table.Cell>{row[2]}</Table.Cell>
                  <Table.Cell>{row[3]}</Table.Cell>
                  <Table.Cell align="end">{row[4]}</Table.Cell>
                  <Table.Cell align="end">{row[5]}</Table.Cell>
                  <Table.Cell>{row[6]}</Table.Cell>
                  <Table.Cell>{row[7]}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        </Table.ScrollArea>
      </div>
    </Example>
  );
}

export function TableStickyHeaderPageExample() {
  const rows = Array.from({ length: 12 }, (_, index) => `Release 2.${index}.0`);
  return (
    <Example>
      <div
        role="region"
        aria-label="Release list, scrolls vertically"
        tabIndex={0}
        style={{ width: '100%', blockSize: '13rem', overflow: 'auto' }}
      >
        <Table.Root stickyHeader striped>
          <Table.Caption>Releases</Table.Caption>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell scope="col">Release</Table.HeaderCell>
              <Table.HeaderCell scope="col" align="end">
                Downloads
              </Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {rows.map((release, index) => (
              <Table.Row key={release}>
                <Table.Cell>{release}</Table.Cell>
                <Table.Cell align="end">{(index + 1) * 1240}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      </div>
    </Example>
  );
}

export function TableStickyHeaderScrollAreaExample() {
  const rows = Array.from({ length: 12 }, (_, index) => `Release 2.${index}.0`);
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <Table.ScrollArea
          aria-label="Releases, scrolls vertically"
          style={{ '--panux-table-scroll-max-block-size': '13rem' } as CSSProperties}
        >
          <Table.Root stickyHeader variant="outline">
            <Table.Caption>Releases</Table.Caption>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell scope="col">Release</Table.HeaderCell>
                <Table.HeaderCell scope="col" align="end">
                  Downloads
                </Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {rows.map((release, index) => (
                <Table.Row key={release}>
                  <Table.Cell>{release}</Table.Cell>
                  <Table.Cell align="end">{(index + 1) * 1240}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        </Table.ScrollArea>
      </div>
    </Example>
  );
}

export function TableStatusExample() {
  const rows = [
    ['INV-1042', 'Paid'],
    ['INV-1043', 'Open'],
  ];
  return (
    <Example>
      <div style={gridStyle}>
        {(['ready', 'loading', 'empty', 'error'] as const).map((status) => (
          <Table.Root key={status} status={status} variant="outline" size="sm">
            <Table.Caption>status=&quot;{status}&quot;</Table.Caption>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell scope="col">Invoice</Table.HeaderCell>
                <Table.HeaderCell scope="col">State</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {status === 'ready'
                ? rows.map(([invoice, state]) => (
                    <Table.Row key={invoice}>
                      <Table.Cell>{invoice}</Table.Cell>
                      <Table.Cell>{state}</Table.Cell>
                    </Table.Row>
                  ))
                : null}
              <Table.Loading>
                <Table.Cell colSpan={2}>Loading invoices</Table.Cell>
              </Table.Loading>
              <Table.Empty>
                <Table.Cell colSpan={2}>No invoices match the filter</Table.Cell>
              </Table.Empty>
              <Table.Error>
                <Table.Cell colSpan={2}>Invoices could not be loaded</Table.Cell>
              </Table.Error>
            </Table.Body>
          </Table.Root>
        ))}
      </div>
    </Example>
  );
}

export function TableAsChildExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <Table.Root asChild variant="outline" size="sm">
          <table id="asChild-table" data-source="my-own-table">
            <Table.Caption>Root and Row rendered onto your own elements</Table.Caption>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell scope="col">Name</Table.HeaderCell>
                <Table.HeaderCell scope="col">Team</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              <Table.Row asChild>
                <tr id="row-ada" data-owner="ada">
                  <Table.Cell>Ada Lovelace</Table.Cell>
                  <Table.Cell>Engineering</Table.Cell>
                </tr>
              </Table.Row>
              <Table.Row asChild>
                <tr id="row-grace" data-owner="grace">
                  <Table.Cell>Grace Hopper</Table.Cell>
                  <Table.Cell>Research</Table.Cell>
                </tr>
              </Table.Row>
            </Table.Body>
          </table>
        </Table.Root>
      </div>
    </Example>
  );
}

export function TableTagStatusExample() {
  const rows = [
    ['INV-1042', 'Northwind Traders', 'Paid', 'success'],
    ['INV-1043', 'Contoso Ltd', 'Open', 'accent'],
    ['INV-1044', 'Fabrikam Inc', 'Overdue', 'danger'],
  ] as const;
  return (
    <Example>
      <Table.ScrollArea aria-label="Invoices with a status column, scrolls sideways">
        <Table.Root variant="outline">
          <Table.Caption>Invoices with a status column</Table.Caption>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell scope="col">Invoice</Table.HeaderCell>
              <Table.HeaderCell scope="col">Customer</Table.HeaderCell>
              <Table.HeaderCell scope="col">Status</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {rows.map(([invoice, customer, status, scheme]) => (
              <Table.Row key={invoice}>
                <Table.HeaderCell scope="row">{invoice}</Table.HeaderCell>
                <Table.Cell>{customer}</Table.Cell>
                <Table.Cell>
                  <Tag.Root colorScheme={scheme} size="sm">
                    <Tag.Label>{status}</Tag.Label>
                  </Tag.Root>
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      </Table.ScrollArea>
    </Example>
  );
}

export function TableInCardExample() {
  const rows = [
    ['Ada Lovelace', 'Engineering', '120'],
    ['Grace Hopper', 'Research', '98'],
    ['Alan Turing', 'Research', '143'],
  ];
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <Card.Root>
          <Card.Header>
            <Card.Title>Team output</Card.Title>
            <Card.Description>Scores for the current quarter.</Card.Description>
          </Card.Header>
          <Card.Body>
            <Table.Root aria-label="Team output" size="sm">
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell scope="col">Name</Table.HeaderCell>
                  <Table.HeaderCell scope="col">Team</Table.HeaderCell>
                  <Table.HeaderCell scope="col" align="end">
                    Score
                  </Table.HeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {rows.map(([name, team, score]) => (
                  <Table.Row key={name}>
                    <Table.Cell>{name}</Table.Cell>
                    <Table.Cell>{team}</Table.Cell>
                    <Table.Cell align="end">{score}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Card.Body>
        </Card.Root>
      </div>
    </Example>
  );
}

export function TableClassNameStylingExample() {
  return (
    <Example>
      <div style={gridStyle}>
        {[undefined, dataDisplayStyles.upperTableHeader].map((className) => (
          <Table.Root
            key={className ?? 'default'}
            className={className}
            variant="outline"
            size="sm"
          >
            <Table.Caption>{className ? 'With a className' : 'Default'}</Table.Caption>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell scope="col">Name</Table.HeaderCell>
                <Table.HeaderCell scope="col">Team</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              <Table.Row>
                <Table.Cell>Ada Lovelace</Table.Cell>
                <Table.Cell>Engineering</Table.Cell>
              </Table.Row>
            </Table.Body>
          </Table.Root>
        ))}
      </div>
    </Example>
  );
}

export function TableStylingExample() {
  const custom = {
    '--panux-table-header-bg': 'var(--panux-accent-bg)',
    '--panux-table-row-border-color': 'var(--panux-accent-solid)',
    '--panux-table-cell-padding-block': 'var(--panux-space-4)',
    '--panux-table-radius': 'var(--panux-radius-lg)',
  } as CSSProperties;
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Table.ScrollArea aria-label="Custom variables, scrolls sideways">
          <Table.Root variant="outline" style={custom}>
            <Table.Caption>Variables set on one Table.Root</Table.Caption>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell scope="col">Name</Table.HeaderCell>
                <Table.HeaderCell scope="col">Team</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              <Table.Row>
                <Table.Cell>Ada Lovelace</Table.Cell>
                <Table.Cell>Engineering</Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell>Grace Hopper</Table.Cell>
                <Table.Cell>Research</Table.Cell>
              </Table.Row>
            </Table.Body>
          </Table.Root>
        </Table.ScrollArea>
      </Stack>
    </Example>
  );
}
