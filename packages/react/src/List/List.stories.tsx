import { colorVars } from '@panux-ui/tokens';
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { Prose } from '../Prose/Prose';
import { List } from './List';

const meta: Meta<typeof List.Root> = {
  title: 'PanuxUI/Data Display/List',
  component: List.Root,
  argTypes: {
    ordered: { control: 'boolean' },
    variant: { control: 'radio', options: ['plain', 'divided'] },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    marker: { control: 'radio', options: ['default', 'none'] },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof List.Root>;

const row: CSSProperties = { display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 32 };
const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 };

const sample = (label: string) => (
  <>
    <List.Item>{label} one</List.Item>
    <List.Item>{label} two</List.Item>
    <List.Item>{label} three</List.Item>
  </>
);

export const Default: Story = {
  render: (args) => <List.Root {...args}>{sample('Item')}</List.Root>,
};

/** All three sizes side by side. */
export const Sizes: Story = {
  render: () => (
    <div style={row}>
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <List.Root key={size} size={size}>
          {sample(size)}
        </List.Root>
      ))}
    </div>
  ),
};

/** Both variants side by side. */
export const Variants: Story = {
  render: () => (
    <div style={row}>
      {(['plain', 'divided'] as const).map((variant) => (
        <List.Root
          key={variant}
          variant={variant}
          marker={variant === 'divided' ? 'none' : 'default'}
        >
          {sample(variant)}
        </List.Root>
      ))}
    </div>
  ),
};

/** Unordered and ordered side by side, plus an ordered list that starts at 5 and one that counts down. */
export const OrderedAndUnordered: Story = {
  render: () => (
    <div style={row}>
      <List.Root>{sample('Bullet')}</List.Root>
      <List.Root ordered>{sample('Number')}</List.Root>
      <List.Root ordered start={5}>
        {sample('From five')}
      </List.Root>
      <List.Root ordered reversed>
        {sample('Reversed')}
      </List.Root>
    </div>
  ),
};

/** Both marker settings side by side. */
export const Markers: Story = {
  render: () => (
    <div style={row}>
      {(['default', 'none'] as const).map((marker) => (
        <List.Root key={marker} marker={marker}>
          {sample(marker)}
        </List.Root>
      ))}
    </div>
  ),
};

/** An Indicator turns an item into a two-column row. Use it with marker="none". */
export const WithIndicator: Story = {
  render: () => (
    <List.Root marker="none">
      {[
        'Install the package',
        'Import the styles',
        'Render a list that wraps onto a second line when the container is narrow',
      ].map((text) => (
        <List.Item key={text}>
          <List.Indicator>✓</List.Indicator>
          {text}
        </List.Item>
      ))}
    </List.Root>
  ),
};

/** Lists nest inside an Item; each Root sets its own size. */
export const Nested: Story = {
  render: () => (
    <List.Root>
      <List.Item>
        Fruit
        <List.Root size="sm">
          <List.Item>Apple</List.Item>
          <List.Item>Pear</List.Item>
        </List.Root>
      </List.Item>
      <List.Item>
        Steps
        <List.Root ordered size="sm">
          <List.Item>Wash</List.Item>
          <List.Item>Cut</List.Item>
        </List.Root>
      </List.Item>
    </List.Root>
  ),
};

/** Every part renders onto its child. */
export const AsChild: Story = {
  render: () => (
    <List.Root asChild marker="none">
      <nav aria-label="Sections">
        <List.Item asChild>
          <a href="#one">One</a>
        </List.Item>
        <List.Item asChild>
          <a href="#two">Two</a>
        </List.Item>
      </nav>
    </List.Root>
  ),
};

/** Every row sets its own canvas and text colour, so the list is judged on its own theme. */
export const Themes: Story = {
  render: () => (
    <div style={column}>
      {(['light', 'dark', 'contrast'] as const).map((theme) => (
        <div
          key={theme}
          className="panux-ui-theme"
          data-theme={theme}
          style={{
            ...row,
            padding: 16,
            background: colorVars.bg.canvas,
            color: colorVars.fg.default,
          }}
        >
          <List.Root>{sample(theme)}</List.Root>
          <List.Root ordered variant="divided">
            {sample(theme)}
          </List.Root>
        </div>
      ))}
    </div>
  ),
};

/** Right to left: the indent and the indicator column flip with the direction. */
export const Rtl: Story = {
  render: () => (
    <div dir="rtl" lang="ar" style={row}>
      <List.Root>
        <List.Item>واحد</List.Item>
        <List.Item>اثنان</List.Item>
      </List.Root>
      <List.Root marker="none">
        <List.Item>
          <List.Indicator>✓</List.Indicator>
          تم
        </List.Item>
        <List.Item>
          <List.Indicator>✓</List.Indicator>
          تم أيضا
        </List.Item>
      </List.Root>
    </div>
  ),
};

/** Inside Prose a bare list and the component sit side by side, and the indicator rows keep their alignment. */
export const InsideProse: Story = {
  render: () => (
    <Prose>
      <ul>
        <li>A bare list item, styled by Prose</li>
        <li>Another</li>
      </ul>
      <List.Root marker="none">
        <List.Item>
          <List.Indicator>✓</List.Indicator>
          <span>First line</span>
          <span>Second child, no Prose margin</span>
        </List.Item>
        <List.Item>
          <List.Indicator>✓</List.Indicator>A second row
        </List.Item>
      </List.Root>
    </Prose>
  ),
};
