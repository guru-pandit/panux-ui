import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { Button } from '../Button/Button';
import { Text } from '../Text/Text';
import { Icon } from './Icon';

const meta: Meta<typeof Icon> = {
  title: 'PanuxUI/Data Display/Icon',
  component: Icon,
  argTypes: {
    size: { control: 'radio', options: ['inherit', 'sm', 'md', 'lg'] },
    label: { control: 'text' },
    mirror: { control: 'boolean' },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Icon>;

const row: CSSProperties = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16 };

const plus = (
  <>
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </>
);
const arrow = (
  <>
    <path d="M5 12h14" />
    <path d="M13 6l6 6-6 6" />
  </>
);

export const Default: Story = {
  args: { children: plus },
};

/** All four sizes side by side; inherit follows the text size around it. */
export const Sizes: Story = {
  render: () => (
    <div style={row}>
      {(['inherit', 'sm', 'md', 'lg'] as const).map((size) => (
        <span key={size} style={row}>
          <Icon size={size}>{plus}</Icon>
          <Text size="sm">{size}</Text>
        </span>
      ))}
    </div>
  ),
};

/** Decorative (hidden from assistive technology) beside labelled (an image with a name). */
export const Label: Story = {
  render: () => (
    <div style={row}>
      <Icon size="md">{plus}</Icon>
      <Icon size="md" label="Add item">
        {plus}
      </Icon>
    </div>
  ),
};

/** Mirror flips only in a right-to-left context. */
export const Mirror: Story = {
  render: () => (
    <div style={row}>
      <div dir="ltr" style={row}>
        <Icon size="md" mirror>
          {arrow}
        </Icon>
        <Text size="sm">ltr</Text>
      </div>
      <div dir="rtl" style={row}>
        <Icon size="md" mirror>
          {arrow}
        </Icon>
        <Text size="sm">rtl</Text>
      </div>
    </div>
  ),
};

/** The icon takes the text colour of its container, and a Button sizes a default icon. */
export const InButton: Story = {
  render: () => (
    <div style={row}>
      <Button>
        <Icon>{plus}</Icon>
        Add
      </Button>
      <Button variant="outline" colorScheme="danger">
        <Icon size="lg">{plus}</Icon>
        Explicit lg
      </Button>
    </div>
  ),
};
