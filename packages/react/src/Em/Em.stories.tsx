import type { Meta, StoryObj } from '@storybook/react-vite';
import { Heading } from '../Heading/Heading';
import { Text } from '../Text/Text';
import { Em } from './Em';

/**
 * `Em` has NO variant axes (see Em.tsx's header comment, citing the approved
 * Q5 resolution) — so this story file is deliberately an INHERITANCE-MATRIX
 * gallery, not a variant gallery: it shows `Em` inheriting every
 * typographic property from whichever `Text`/`Heading` ancestor renders it,
 * proving the "inherit everything except font-style" contract visually, side
 * by side, across every value of the ANCESTOR's axes. `argTypes` is limited
 * to `as`/`asChild` — there is no variant axis of Em's own to expose.
 */
const meta: Meta<typeof Em> = {
  title: 'PanuxUI/Typography/Em',
  component: Em,
  argTypes: {
    as: { control: 'text' },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Em>;

export const Default: Story = {
  args: { children: 'The container for your interface.' },
};

export const InTextBySize: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {(['xs', 'sm', 'md', 'lg', 'xl'] as const).map((size) => (
        <Text key={size} size={size}>
          size={size} — Panux is the <Em>container</Em> for your interface.
        </Text>
      ))}
    </div>
  ),
};

export const InTextByColorScheme: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {(['neutral', 'muted', 'accent', 'danger', 'success', 'warning'] as const).map((colorScheme) => (
        <Text key={colorScheme} colorScheme={colorScheme}>
          colorScheme={colorScheme} — Panux is the <Em>container</Em> for your interface.
        </Text>
      ))}
    </div>
  ),
};

export const InTextByWeight: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {(['regular', 'medium', 'semibold', 'bold'] as const).map((weight) => (
        <Text key={weight} weight={weight}>
          weight={weight} — Panux is the <Em>container</Em> for your interface.
        </Text>
      ))}
    </div>
  ),
};

export const InHeadingByLevel: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {([1, 2, 3, 4, 5, 6] as const).map((level) => (
        <Heading key={level} level={level}>
          level={level} — Panux is the <Em>container</Em> for your interface.
        </Heading>
      ))}
    </div>
  ),
};

export const AsAndAsChild: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Text>
        Default element: Panux is the <Em>container</Em> for your interface.
      </Text>
      <Text>
        Rendered with `as=&quot;cite&quot;`: Panux is the{' '}
        <Em as="cite">container</Em> for your interface.
      </Text>
      <Text>
        Rendered onto a child via `asChild`: Panux is the{' '}
        <Em asChild>
          <cite>container</cite>
        </Em>{' '}
        for your interface.
      </Text>
    </div>
  ),
};

/**
 * Proves truncation capability is relocated to `Text` (`truncate` prop), not
 * lost by `Em` shipping zero variant axes — `Em` inside a truncated `Text`
 * still italicizes and clips correctly as part of the parent's single-line
 * ellipsis, since `Em` contributes no `display`/`overflow` of its own.
 */
export const InsideTruncatedText: Story = {
  render: () => (
    <div style={{ width: 240, background: 'var(--panux-bg-subtle)', padding: 8 }}>
      <Text truncate>
        A much longer line of text than the container can fit, with <Em>emphasis</Em> somewhere in the middle of it.
      </Text>
    </div>
  ),
};
