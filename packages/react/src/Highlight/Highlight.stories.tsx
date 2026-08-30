import type { Meta, StoryObj } from '@storybook/react-vite';
import { Heading } from '../Heading/Heading';
import { Text } from '../Text/Text';
import { Highlight } from './Highlight';

const meta: Meta<typeof Highlight> = {
  title: 'PanuxUI/Typography/Highlight',
  component: Highlight,
  argTypes: {
    colorScheme: {
      control: 'radio',
      options: ['neutral', 'accent', 'danger', 'success', 'warning'],
    },
    caseSensitive: { control: 'boolean' },
    as: { control: 'text' },
  },
};

export default meta;

type Story = StoryObj<typeof Highlight>;

export const Default: Story = {
  args: {
    query: 'container',
    children: 'Panux is the container for your interface.',
  },
};

/** Chromatic-relevant gallery — a single-term query with multiple hits. */
export const MultipleHits: Story = {
  args: {
    query: 'the',
    children: 'The quick fox jumps over the lazy dog near the riverbank.',
  },
};

/** A `string[]` query — every listed term is matched, each its own run. */
export const MultiTermQuery: Story = {
  args: {
    query: ['quick', 'fox', 'lazy', 'dog'],
    children: 'The quick brown fox jumps over the lazy dog.',
  },
};

/** The real Chromatic-relevant gallery — all 5 approved colorScheme values side by side. */
export const ColorSchemeGallery: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {(['neutral', 'accent', 'danger', 'success', 'warning'] as const).map((colorScheme) => (
        <Text key={colorScheme}>
          colorScheme={colorScheme} —{' '}
          <Highlight query="container" colorScheme={colorScheme}>
            Panux is the container for your interface.
          </Highlight>
        </Text>
      ))}
    </div>
  ),
};

export const CaseSensitivity: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Text>
        caseSensitive=false (default) —{' '}
        <Highlight query="Fox">the quick fox jumps over the FOX.</Highlight>
      </Text>
      <Text>
        caseSensitive=true —{' '}
        <Highlight query="Fox" caseSensitive>
          the quick fox jumps over the FOX and one real Fox.
        </Highlight>
      </Text>
    </div>
  ),
};

/**
 * Adjacent/contiguous matches merge into one `<mark>` — no visible double
 * `padding-inline` seam (D6.3, pinned by `highlightMatches.test.ts`).
 */
export const AdjacentMatchesMerge: Story = {
  args: {
    query: ['data', 'base'],
    children: 'A database is not the same as a data lake.',
  },
};

export const NoMatch: Story = {
  args: {
    query: 'zzz-not-present',
    children: 'Panux is the container for your interface.',
  },
};

/**
 * `announce` must be visually IDENTICAL to the un-announced version above —
 * `VisuallyHidden` clips its content from sighted rendering entirely; the
 * difference is only observable via accessible text content.
 */
export const WithAnnounce: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Text>
        Without announce —{' '}
        <Highlight query="container">Panux is the container for your interface.</Highlight>
      </Text>
      <Text>
        With announce (visually identical — inspect the accessible name to see the
        difference) —{' '}
        <Highlight
          query="container"
          announce={{ start: 'highlighted match, ', end: ', end of match' }}
        >
          Panux is the container for your interface.
        </Highlight>
      </Text>
    </div>
  ),
};

export const InsideHeading: Story = {
  render: () => (
    <Heading level={2}>
      <Highlight query="container">Panux is the container for your interface.</Highlight>
    </Heading>
  ),
};

export const AsAnotherElement: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Text>
        Default element (`span`):{' '}
        <Highlight query="container">Panux is the container for your interface.</Highlight>
      </Text>
      <Highlight as="p" query="container">
        Rendered with `as=&quot;p&quot;`: Panux is the container for your interface.
      </Highlight>
    </div>
  ),
};
