import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useState, type CSSProperties } from 'react';
import { Progress } from './Progress';

const meta: Meta<typeof Progress.Root> = {
  title: 'PanuxUI/Feedback/Progress',
  component: Progress.Root,
  argTypes: {
    value: { control: { type: 'range', min: 0, max: 100, step: 1 } },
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

type Story = StoryObj<typeof Progress.Root>;

const column: CSSProperties = { display: 'grid', gap: 20, maxInlineSize: 360 };

const Bar = ({
  label,
  ...props
}: { label: string } & Partial<React.ComponentProps<typeof Progress.Root>>) => (
  <Progress.Root value={60} {...props}>
    <Progress.Label>{label}</Progress.Label>
    <Progress.ValueText />
    <Progress.Track>
      <Progress.Indicator />
    </Progress.Track>
  </Progress.Root>
);

export const Default: Story = {
  args: { value: 60, 'aria-label': 'Upload' },
  render: (args) => (
    <div style={column}>
      <Progress.Root {...args}>
        <Progress.Track>
          <Progress.Indicator />
        </Progress.Track>
      </Progress.Root>
    </div>
  ),
};

/** Label and value text above the track. */
export const WithLabel: Story = {
  render: () => (
    <div style={column}>
      <Bar label="Uploading report.pdf" value={42} />
    </div>
  ),
};

/** All three sizes side by side. */
export const Sizes: Story = {
  render: () => (
    <div style={column}>
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <Bar key={size} label={size} size={size} />
      ))}
    </div>
  ),
};

/** All five colour schemes side by side. */
export const ColorSchemes: Story = {
  render: () => (
    <div style={column}>
      {(['accent', 'neutral', 'danger', 'success', 'warning'] as const).map((colorScheme) => (
        <Bar key={colorScheme} label={colorScheme} colorScheme={colorScheme} />
      ))}
    </div>
  ),
};

/** All five radii side by side. */
export const Radii: Story = {
  render: () => (
    <div style={column}>
      {(['none', 'sm', 'md', 'lg', 'full'] as const).map((radius) => (
        <Bar key={radius} label={radius} radius={radius} size="lg" />
      ))}
    </div>
  ),
};

/** Value null: the sweeping segment (a static centred one under reduced motion). */
export const Indeterminate: Story = {
  render: () => (
    <div style={column}>
      <Bar label="Preparing" value={null} />
    </div>
  ),
};

/** The value has reached max: data-complete is present. */
export const Complete: Story = {
  render: () => (
    <div style={column}>
      <Bar label="Finished" value={100} colorScheme="success" />
    </div>
  ),
};

/** A custom getValueText and a custom range. */
export const CustomValueText: Story = {
  render: () => (
    <div style={column}>
      <Bar
        label="Files"
        value={3}
        min={0}
        max={12}
        getValueText={(value, { max }) => `${value} of ${max}`}
      />
    </div>
  ),
};

/** The fill eases to each new value (and jumps under reduced motion). */
export const Live: Story = {
  render: () => {
    const [value, setValue] = useState(0);
    useEffect(() => {
      const id = setInterval(() => setValue((v) => (v >= 100 ? 0 : v + 10)), 800);
      return () => clearInterval(id);
    }, []);
    return (
      <div style={column}>
        <Bar label="Working" value={value} />
      </div>
    );
  },
};

/** Under dir=rtl the fill starts at the inline-start (right) edge. */
export const RightToLeft: Story = {
  render: () => (
    <div dir="rtl" style={column}>
      <Bar label="جارٍ التحميل" value={45} />
    </div>
  ),
};
