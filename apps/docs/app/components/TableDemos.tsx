'use client';

// Live demos for table.mdx that hold state or handlers: sorting, link-based sorting and the
// Announce composition. A client module. The demos that render with no state (every style axis,
// the status gallery, the sticky headers, asChild, the Tag and Card compositions) are in
// TableServerDemos.tsx, a server module. The demo-source generator globs
// `app/components/*Demos.tsx`, so this file needs no extra registration (see
// scripts/generate-demo-source.mjs).
//
// Each demo keeps its own state and declares its own data, so its Code tab pastes into a
// consumer project with the imports from the page.

import { Announce, Button, Group, Stack, Table, Text } from '@panux-ui/react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Example } from './Example';

export function TableSortingExample() {
  const people = [
    { name: 'Ada Lovelace', team: 'Engineering', score: 120 },
    { name: 'Grace Hopper', team: 'Research', score: 98 },
    { name: 'Alan Turing', team: 'Research', score: 143 },
    { name: 'Katherine Johnson', team: 'Operations', score: 77 },
  ];
  const columns = [
    { key: 'name', label: 'Name' },
    { key: 'team', label: 'Team' },
    { key: 'score', label: 'Score' },
  ] as const;
  const [sort, setSort] = useState<{
    key: 'name' | 'team' | 'score';
    direction: 'ascending' | 'descending';
  }>({ key: 'name', direction: 'ascending' });

  const sorted = [...people].sort((a, b) => {
    const left = a[sort.key];
    const right = b[sort.key];
    const order =
      typeof left === 'number' && typeof right === 'number'
        ? left - right
        : String(left).localeCompare(String(right));
    return sort.direction === 'ascending' ? order : -order;
  });

  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Table.ScrollArea aria-label="Team output, sortable, scrolls sideways">
          <Table.Root variant="outline">
            <Table.Caption>Team output, sortable</Table.Caption>
            <Table.Header>
              <Table.Row>
                {columns.map(({ key, label }) => (
                  <Table.HeaderCell
                    key={key}
                    scope="col"
                    align={key === 'score' ? 'end' : 'start'}
                    sort={sort.key === key ? sort.direction : 'none'}
                  >
                    <Table.SortButton
                      onClick={() =>
                        setSort((current) => ({
                          key,
                          direction:
                            current.key === key && current.direction === 'ascending'
                              ? 'descending'
                              : 'ascending',
                        }))
                      }
                    >
                      {label}
                    </Table.SortButton>
                  </Table.HeaderCell>
                ))}
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {sorted.map((person) => (
                <Table.Row key={person.name}>
                  <Table.Cell>{person.name}</Table.Cell>
                  <Table.Cell>{person.team}</Table.Cell>
                  <Table.Cell align="end">{person.score}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        </Table.ScrollArea>
        <Text as="p" size="sm" colorScheme="muted">
          Sorted by {sort.key}, {sort.direction}. The table does not sort: your handler orders the
          rows and sets the sort prop of each header cell.
        </Text>
      </Stack>
    </Example>
  );
}

export function TableLinkSortExample() {
  const people = [
    { name: 'Ada Lovelace', team: 'Engineering', score: 120 },
    { name: 'Grace Hopper', team: 'Research', score: 98 },
    { name: 'Alan Turing', team: 'Research', score: 143 },
  ];
  const columns = [
    { key: 'name', label: 'Name' },
    { key: 'team', label: 'Team' },
    { key: 'score', label: 'Score' },
  ] as const;
  const search = useSyncExternalStore(
    () => () => {},
    () => window.location.search,
    () => '',
  );
  const params = new URLSearchParams(search);
  const key = columns.find((column) => column.key === params.get('sort'))?.key ?? 'name';
  const direction = params.get('dir') === 'descending' ? 'descending' : 'ascending';

  const sorted = [...people].sort((a, b) => {
    const left = a[key];
    const right = b[key];
    const order =
      typeof left === 'number' && typeof right === 'number'
        ? left - right
        : String(left).localeCompare(String(right));
    return direction === 'ascending' ? order : -order;
  });

  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Table.ScrollArea aria-label="Team output sorted by links, scrolls sideways">
          <Table.Root variant="outline">
            <Table.Caption>Team output, sorted by links</Table.Caption>
            <Table.Header>
              <Table.Row>
                {columns.map((column) => {
                  const next =
                    key === column.key && direction === 'ascending' ? 'descending' : 'ascending';
                  return (
                    <Table.HeaderCell
                      key={column.key}
                      scope="col"
                      align={column.key === 'score' ? 'end' : 'start'}
                      sort={key === column.key ? direction : 'none'}
                    >
                      <Table.SortButton asChild>
                        <a href={`?sort=${column.key}&dir=${next}#link-based-sort`}>
                          {column.label}
                        </a>
                      </Table.SortButton>
                    </Table.HeaderCell>
                  );
                })}
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {sorted.map((person) => (
                <Table.Row key={person.name}>
                  <Table.Cell>{person.name}</Table.Cell>
                  <Table.Cell>{person.team}</Table.Cell>
                  <Table.Cell align="end">{person.score}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        </Table.ScrollArea>
        <Text as="p" size="sm" colorScheme="muted">
          Each heading is a link whose href holds the order, so it works as a navigation: the page
          reloads with{' '}
          <code>
            ?sort={key}&amp;dir={direction}
          </code>{' '}
          in the address bar. In your own app the server reads the query and returns the rows
          already sorted.
        </Text>
      </Stack>
    </Example>
  );
}

export function TableAnnounceCompositionExample() {
  const invoices = [
    ['INV-1042', 'Northwind Traders', 'Paid'],
    ['INV-1043', 'Contoso Ltd', 'Open'],
    ['INV-1044', 'Fabrikam Inc', 'Overdue'],
  ];
  const [status, setStatus] = useState<'ready' | 'loading' | 'empty' | 'error'>('ready');
  // Empty on the first render: nothing is spoken until the user does something.
  const [message, setMessage] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const reload = () => {
    clearTimeout(timer.current);
    setStatus('loading');
    setMessage('Loading invoices.');
    timer.current = setTimeout(() => {
      setStatus('ready');
      setMessage(`${invoices.length} invoices loaded.`);
    }, 900);
  };
  const show = (next: 'empty' | 'error', text: string) => {
    clearTimeout(timer.current);
    setStatus(next);
    setMessage(text);
  };
  const rows = status === 'ready' ? invoices : [];

  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Group wrap>
          <Button size="sm" variant="outline" onClick={reload}>
            Reload
          </Button>
          <Button size="sm" variant="outline" onClick={() => show('empty', 'No invoices.')}>
            Show none
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => show('error', 'Invoices could not be loaded.')}
          >
            Fail
          </Button>
          <Text as="span" size="sm" colorScheme="muted">
            {rows.length} of {invoices.length} rows shown
          </Text>
        </Group>
        <Table.ScrollArea aria-label="Invoices with live status, scrolls sideways">
          <Table.Root status={status} variant="outline">
            <Table.Caption>Invoices</Table.Caption>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell scope="col">Invoice</Table.HeaderCell>
                <Table.HeaderCell scope="col">Customer</Table.HeaderCell>
                <Table.HeaderCell scope="col">State</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {rows.map(([invoice, customer, state]) => (
                <Table.Row key={invoice}>
                  <Table.Cell>{invoice}</Table.Cell>
                  <Table.Cell>{customer}</Table.Cell>
                  <Table.Cell>{state}</Table.Cell>
                </Table.Row>
              ))}
              <Table.Loading>
                <Table.Cell colSpan={3}>Loading invoices</Table.Cell>
              </Table.Loading>
              <Table.Empty>
                <Table.Cell colSpan={3}>No invoices</Table.Cell>
              </Table.Empty>
              <Table.Error>
                <Table.Cell colSpan={3}>Invoices could not be loaded</Table.Cell>
              </Table.Error>
            </Table.Body>
          </Table.Root>
        </Table.ScrollArea>
        <Announce>{message}</Announce>
      </Stack>
    </Example>
  );
}
