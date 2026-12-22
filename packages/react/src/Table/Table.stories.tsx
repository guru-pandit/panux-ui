import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { Table } from './Table';

const meta: Meta<typeof Table.Root> = {
  title: 'PanuxUI/Data Display/Table',
  component: Table.Root,
  argTypes: {
    variant: { control: 'radio', options: ['plain', 'outline', 'subtle'] },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    radius: { control: 'radio', options: ['none', 'sm', 'md', 'lg'] },
    status: { control: 'radio', options: ['ready', 'loading', 'empty', 'error'] },
    striped: { control: 'boolean' },
    stickyHeader: { control: 'boolean' },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Table.Root>;

const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 24 };
const rows = [
  ['Ada Lovelace', 'Engineering', '120'],
  ['Grace Hopper', 'Research', '98'],
  ['Alan Turing', 'Research', '143'],
  ['Katherine Johnson', 'Operations', '77'],
];

const sample = (args: React.ComponentProps<typeof Table.Root>) => (
  <Table.Root {...args}>
    <Table.Caption>Team output</Table.Caption>
    <Table.Header>
      <Table.Row>
        <Table.HeaderCell scope="col" sort="ascending">
          <Table.SortButton>Name</Table.SortButton>
        </Table.HeaderCell>
        <Table.HeaderCell scope="col" sort="none">
          <Table.SortButton>Team</Table.SortButton>
        </Table.HeaderCell>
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
      <Table.Loading>
        <Table.Cell colSpan={3}>Loading rows</Table.Cell>
      </Table.Loading>
      <Table.Empty>
        <Table.Cell colSpan={3}>No rows</Table.Cell>
      </Table.Empty>
      <Table.Error>
        <Table.Cell colSpan={3}>Could not load the rows</Table.Cell>
      </Table.Error>
    </Table.Body>
    <Table.Footer>
      <Table.Row>
        <Table.Cell colSpan={2}>Total</Table.Cell>
        <Table.Cell align="end">438</Table.Cell>
      </Table.Row>
    </Table.Footer>
  </Table.Root>
);

export const Default: Story = { render: (args) => sample(args) };

export const Variants: Story = {
  render: () => (
    <div style={column}>
      {(['plain', 'outline', 'subtle'] as const).map((variant) => (
        <div key={variant}>{sample({ variant, striped: true })}</div>
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  render: () => (
    <div style={column}>
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <div key={size}>{sample({ size, variant: 'outline' })}</div>
      ))}
    </div>
  ),
};

export const Radii: Story = {
  render: () => (
    <div style={column}>
      {(['none', 'sm', 'md', 'lg'] as const).map((radius) => (
        <div key={radius}>{sample({ radius, variant: 'outline', striped: true })}</div>
      ))}
    </div>
  ),
};

export const Statuses: Story = {
  render: () => (
    <div style={column}>
      {(['ready', 'loading', 'empty', 'error'] as const).map((status) => (
        <div key={status}>{sample({ status, variant: 'outline' })}</div>
      ))}
    </div>
  ),
};

export const StickyHeaderInScrollArea: Story = {
  render: () => (
    <Table.ScrollArea
      aria-label="Team output"
      style={{ '--panux-table-scroll-max-block-size': '12rem' } as CSSProperties}
    >
      {sample({ variant: 'outline', stickyHeader: true, striped: true })}
    </Table.ScrollArea>
  ),
};
