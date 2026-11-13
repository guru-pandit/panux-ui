import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Announce } from './Announce';

const meta: Meta<typeof Announce> = {
  title: 'PanuxUI/Utilities/Announce',
  component: Announce,
  argTypes: {
    politeness: { control: 'inline-radio', options: ['polite', 'assertive'] },
    clearAfter: { control: 'number' },
  },
};

export default meta;

type Story = StoryObj<typeof Announce>;

function Trigger({ politeness }: { politeness: 'polite' | 'assertive' }) {
  const [count, setCount] = useState(0);
  const message = count === 0 ? '' : `${politeness} message ${count}`;
  return (
    <div style={{ display: 'grid', gap: 8, marginBottom: 16 }}>
      <button type="button" onClick={() => setCount(count + 1)}>
        Announce ({politeness})
      </button>
      {/* Echo for sighted users: the live region itself stays visually hidden. */}
      <p aria-hidden="true" style={{ margin: 0 }}>
        Last {politeness} message: {message === '' ? 'none yet' : message}
      </p>
      <Announce politeness={politeness}>{message}</Announce>
    </div>
  );
}

export const Default: Story = {
  render: (args) => <Announce {...args}>Saved</Announce>,
};

export const PolitenessGallery: Story = {
  render: () => (
    <>
      <Trigger politeness="polite" />
      <Trigger politeness="assertive" />
    </>
  ),
};
