import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { Button } from '../Button/Button';
import { Text } from '../Text/Text';
import { Spinner } from './Spinner';

const meta: Meta<typeof Spinner> = {
  title: 'PanuxUI/Feedback/Spinner',
  component: Spinner,
  argTypes: {
    size: { control: 'radio', options: ['inherit', 'sm', 'md', 'lg'] },
    label: { control: 'text' },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Spinner>;

const row: CSSProperties = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16 };

export const Default: Story = {
  args: { size: 'md', label: 'Loading' },
};

/** All four sizes side by side; inherit follows the text size around it. */
export const Sizes: Story = {
  render: () => (
    <div style={row}>
      {(['inherit', 'sm', 'md', 'lg'] as const).map((size) => (
        <span key={size} style={row}>
          <Spinner size={size} />
          <Text size="sm">{size}</Text>
        </span>
      ))}
    </div>
  ),
};

/** Decorative (hidden from assistive technology) beside labelled (an indeterminate progressbar with a name). */
export const Label: Story = {
  render: () => (
    <div style={row}>
      <Spinner size="md" />
      <Spinner size="md" label="Loading results" />
    </div>
  ),
};

/** The ring is currentColor: it takes the text colour of its container. */
export const Colour: Story = {
  render: () => (
    <div style={row}>
      <Text size="lg" style={{ color: 'var(--panux-color-accent-text)' }}>
        <Spinner size="lg" />
      </Text>
      <Text size="lg" style={{ color: 'var(--panux-color-danger-text)' }}>
        <Spinner size="lg" />
      </Text>
    </div>
  ),
};

/** Inherit follows the font size of running text. */
export const InText: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 8 }}>
      <Text size="sm">
        Saving <Spinner />
      </Text>
      <Text size="xl">
        Saving <Spinner />
      </Text>
    </div>
  ),
};

/** A decorative spinner beside the text that names the action. */
export const InButton: Story = {
  render: () => (
    <div style={row}>
      <Button>
        <Spinner />
        Saving
      </Button>
      <Button variant="outline">
        <Spinner size="sm" />
        Loading
      </Button>
    </div>
  ),
};
