import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type CSSProperties } from 'react';
import { Text } from '../Text/Text';
import { Tag } from './Tag';

const meta: Meta<typeof Tag.Root> = {
  title: 'PanuxUI/Data Display/Tag',
  component: Tag.Root,
  argTypes: {
    variant: { control: 'radio', options: ['solid', 'subtle', 'outline'] },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    colorScheme: {
      control: 'radio',
      options: ['accent', 'neutral', 'danger', 'success', 'warning'],
    },
    radius: { control: 'radio', options: ['none', 'sm', 'md', 'lg', 'full'] },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Tag.Root>;

const row: CSSProperties = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 };
const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 12 };
const variants = ['solid', 'subtle', 'outline'] as const;
const schemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

export const Default: Story = {
  render: (args) => (
    <Tag.Root {...args}>
      <Tag.Label>Design</Tag.Label>
    </Tag.Root>
  ),
};

/** Every variant against every colour scheme. */
export const Gallery: Story = {
  render: () => (
    <div style={column}>
      {variants.map((variant) => (
        <div key={variant} style={row}>
          {schemes.map((colorScheme) => (
            <Tag.Root key={colorScheme} variant={variant} colorScheme={colorScheme}>
              <Tag.Label>{colorScheme}</Tag.Label>
            </Tag.Root>
          ))}
        </div>
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  render: () => (
    <div style={row}>
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <Tag.Root key={size} size={size}>
          <Tag.Label>{size}</Tag.Label>
          <Tag.RemoveButton label={`Remove ${size}`} />
        </Tag.Root>
      ))}
    </div>
  ),
};

export const Radius: Story = {
  render: () => (
    <div style={row}>
      {(['none', 'sm', 'md', 'lg', 'full'] as const).map((radius) => (
        <Tag.Root key={radius} radius={radius} variant="outline">
          <Tag.Label>{radius}</Tag.Label>
        </Tag.Root>
      ))}
    </div>
  ),
};

/** A removable group: focus moves to the next tag, else the previous, else the group. */
export const Removable: Story = {
  render: function Render() {
    const [items, setItems] = useState(['Design', 'Docs', 'Accessibility', 'Release']);
    return (
      <Tag.Group aria-label="Selected topics">
        {items.map((item) => (
          <Tag.Root key={item} colorScheme="accent">
            <Tag.Label>{item}</Tag.Label>
            <Tag.RemoveButton
              label={`Remove ${item}`}
              onRemove={() => setItems((all) => all.filter((x) => x !== item))}
            />
          </Tag.Root>
        ))}
      </Tag.Group>
    );
  },
};

export const Disabled: Story = {
  render: () => (
    <Tag.Root>
      <Tag.Label>Locked</Tag.Label>
      <Tag.RemoveButton label="Remove Locked" disabled />
    </Tag.Root>
  ),
};

export const Truncated: Story = {
  render: () => (
    <div style={{ inlineSize: 140 }}>
      <Tag.Root>
        <Tag.Label>A very long label that has to be truncated</Tag.Label>
      </Tag.Root>
    </div>
  ),
};

/** The remove button sits at the inline end and the X is never mirrored. */
export const Rtl: Story = {
  render: () => (
    <div dir="rtl" style={column}>
      <Text size="sm">rtl</Text>
      <Tag.Root variant="solid" colorScheme="accent">
        <Tag.Label>تصميم</Tag.Label>
        <Tag.RemoveButton label="إزالة" />
      </Tag.Root>
    </div>
  ),
};
