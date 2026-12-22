import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Table as TableType } from './Table';

/**
 * The development warnings (unnamed ScrollArea, unnamed SortButton, unknown status), their
 * once-only keys and their production gate. `warnOnce` keeps a process-global key set, so
 * each case loads a fresh module graph (`vi.resetModules`); that is why these live apart
 * from Table.test.tsx. Only plain render paths are used (no hooks), so the second module
 * copy of React cannot be reached.
 */
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

async function freshTable(): Promise<typeof TableType> {
  vi.resetModules();
  return (await import('./Table')).Table;
}

const messages = (warn: { mock: { calls: unknown[][] } }) =>
  warn.mock.calls.map((c) => String(c[0]));

describe('Table development warnings', () => {
  it('warns once for an unnamed ScrollArea, however many render', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const Table = await freshTable();
    render(
      <>
        <Table.ScrollArea>a</Table.ScrollArea>
        <Table.ScrollArea>b</Table.ScrollArea>
      </>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(messages(warn)[0]).toMatch(/Table\.ScrollArea .*aria-label.*aria-labelledby/);
  });

  it.each([
    ['aria-label', { 'aria-label': 'Invoices' }],
    ['aria-labelledby', { 'aria-labelledby': 'cap' }],
  ])('does not warn for a ScrollArea named by %s', async (_n, props) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const Table = await freshTable();
    render(<Table.ScrollArea {...props}>x</Table.ScrollArea>);
    expect(warn).not.toHaveBeenCalled();
  });

  it('warns once for an unnamed SortButton and not for text, aria-label or aria-labelledby', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const Table = await freshTable();
    render(
      <>
        <Table.SortButton>Name</Table.SortButton>
        <Table.SortButton aria-label="Sort by amount" />
        <Table.SortButton aria-labelledby="x" />
      </>,
    );
    expect(warn).not.toHaveBeenCalled();
    render(
      <>
        <Table.SortButton />
        <Table.SortButton />
      </>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(messages(warn)[0]).toMatch(/Table\.SortButton needs an accessible name/);
  });

  it('skips the name check under asChild for ScrollArea and SortButton (the child name is the consumer job)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const Table = await freshTable();
    render(
      <>
        <Table.ScrollArea asChild>
          <section aria-label="Invoices" />
        </Table.ScrollArea>
        <Table.SortButton asChild>
          <a href="/x" />
        </Table.SortButton>
      </>,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it('warns once for an unknown status and names the allowed values', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const Table = await freshTable();
    render(
      <>
        {/* @ts-expect-error a JS caller passes a value outside the union */}
        <Table.Root status="busy" />
        {/* @ts-expect-error a JS caller passes a value outside the union */}
        <Table.Root status="busy" />
      </>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(messages(warn)[0]).toMatch(/unknown status "busy".*ready, loading, empty or error/);
  });

  it('a valid table logs nothing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const Table = await freshTable();
    render(
      <Table.ScrollArea aria-label="Invoices">
        <Table.Root status="empty">
          <Table.Caption>Invoices</Table.Caption>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell scope="col" sort="ascending">
                <Table.SortButton>Name</Table.SortButton>
              </Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            <Table.Empty>
              <Table.Cell>None</Table.Cell>
            </Table.Empty>
          </Table.Body>
        </Table.Root>
      </Table.ScrollArea>,
    );
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });
});

describe('Table warnings in production', () => {
  it('logs nothing for any of the three misuse cases', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const Table = await freshTable();
    render(
      <>
        <Table.ScrollArea>x</Table.ScrollArea>
        <Table.SortButton />
        {/* @ts-expect-error a JS caller passes a value outside the union */}
        <Table.Root status="busy" data-testid="root" />
      </>,
    );
    expect(warn).not.toHaveBeenCalled();
  });
});
