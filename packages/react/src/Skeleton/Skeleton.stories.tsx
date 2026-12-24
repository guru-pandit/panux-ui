import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type CSSProperties } from 'react';
import { Button } from '../Button/Button';
import { Text } from '../Text/Text';
import { Skeleton } from './Skeleton';

const meta: Meta<typeof Skeleton> = {
  title: 'PanuxUI/Feedback/Skeleton',
  component: Skeleton,
  argTypes: {
    variant: { control: 'radio', options: ['text', 'rect', 'circle'] },
    radius: { control: 'radio', options: ['none', 'sm', 'md', 'lg', 'full'] },
    loading: { control: 'boolean' },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Skeleton>;

const column: CSSProperties = { display: 'grid', gap: 12, maxInlineSize: 320 };
const row: CSSProperties = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16 };

export const Default: Story = {
  args: { variant: 'rect', style: { blockSize: 64 } },
};

/** All three variants side by side. */
export const Variants: Story = {
  render: () => (
    <div style={column}>
      {(['text', 'rect', 'circle'] as const).map((variant) => (
        <div key={variant} style={row}>
          <Skeleton variant={variant} style={variant === 'rect' ? { blockSize: 48 } : undefined} />
          <Text size="sm">{variant}</Text>
        </div>
      ))}
    </div>
  ),
};

/** All five radii side by side (the circle variant always uses full). */
export const Radii: Story = {
  render: () => (
    <div style={row}>
      {(['none', 'sm', 'md', 'lg', 'full'] as const).map((radius) => (
        <div key={radius} style={{ display: 'grid', gap: 4, inlineSize: 96 }}>
          <Skeleton radius={radius} style={{ blockSize: 48 }} />
          <Text size="sm">{radius}</Text>
        </div>
      ))}
    </div>
  ),
};

/** Loading beside loaded: the children size the box while loading, then show. */
export const LoadingStates: Story = {
  render: () => (
    <div style={column}>
      <div aria-busy="true">
        <Skeleton>
          <Text>Quarterly report, final draft</Text>
        </Skeleton>
      </div>
      <div aria-busy="false">
        <Skeleton loading={false}>
          <Text>Quarterly report, final draft</Text>
        </Skeleton>
      </div>
    </div>
  ),
};

/** A card placeholder: avatar, two text lines and a block. */
export const CardPlaceholder: Story = {
  render: () => (
    <div style={column} aria-busy="true">
      <div style={row}>
        <Skeleton variant="circle" style={{ inlineSize: 40 }} />
        <div style={{ display: 'grid', gap: 8, flex: 1 }}>
          <Skeleton variant="text" />
          <Skeleton variant="text" style={{ inlineSize: '60%' }} />
        </div>
      </div>
      <Skeleton style={{ blockSize: 96 }} />
    </div>
  ),
};

/** Toggling loading keeps the same element: the layout does not shift. */
export const Toggle: Story = {
  render: () => {
    const [loading, setLoading] = useState(true);
    return (
      <div style={column} aria-busy={loading}>
        <Skeleton loading={loading}>
          <Text>Content that was loading</Text>
        </Skeleton>
        <Button onClick={() => setLoading((value) => !value)}>
          {loading ? 'Finish loading' : 'Reload'}
        </Button>
      </div>
    );
  },
};
