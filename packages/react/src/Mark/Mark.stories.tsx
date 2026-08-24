import type { Meta, StoryObj } from '@storybook/react-vite';
import { Heading } from '../Heading/Heading';
import { Text } from '../Text/Text';
import { Mark } from './Mark';

const meta: Meta<typeof Mark> = {
  title: 'PanuxUI/Typography/Mark',
  component: Mark,
  argTypes: {
    colorScheme: {
      control: 'radio',
      options: ['neutral', 'accent', 'danger', 'success', 'warning'],
    },
    as: { control: 'text' },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Mark>;

export const Default: Story = {
  args: { children: 'The container for your interface.' },
};

/** The real Chromatic-relevant gallery — all 5 approved colorScheme values side by side. */
export const ColorSchemeGallery: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {(['neutral', 'accent', 'danger', 'success', 'warning'] as const).map((colorScheme) => (
        <Text key={colorScheme}>
          colorScheme={colorScheme} — Panux is the{' '}
          <Mark colorScheme={colorScheme}>container</Mark> for your interface.
        </Text>
      ))}
    </div>
  ),
};

export const InTextBySize: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {(['xs', 'sm', 'md', 'lg', 'xl'] as const).map((size) => (
        <Text key={size} size={size}>
          size={size} — Panux is the <Mark>container</Mark> for your interface.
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
          weight={weight} — Panux is the <Mark>container</Mark> for your interface.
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
          level={level} — Panux is the <Mark>container</Mark> for your interface.
        </Heading>
      ))}
    </div>
  ),
};

/**
 * `announce` must be visually IDENTICAL to the un-announced version above —
 * the diff is invisible by design, since `VisuallyHidden` clips its content
 * from sighted rendering entirely. The value is only observable via the
 * accessible name / text content (a screen reader, or `textContent` in a
 * test), never on screen.
 */
export const WithAnnounce: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Text>
        Without announce: 3 results for &quot;<Mark>container</Mark>&quot;.
      </Text>
      <Text>
        With announce (visually identical — inspect the accessible name to see
        the difference): 3 results for &quot;
        <Mark announce={{ start: 'highlighted match, ', end: ', end of match' }}>container</Mark>
        &quot;.
      </Text>
    </div>
  ),
};

/**
 * Proves `Mark` has no `truncate` axis of its own (D1) — the same
 * `<Text truncate>` wrapping pattern `Em.stories.tsx`'s equivalent story
 * uses. `Mark` contributes no `display`/`overflow` of its own, so it clips
 * correctly as part of the parent's single-line ellipsis.
 */
export const InsideTruncatedText: Story = {
  render: () => (
    <div style={{ width: 240, background: 'var(--panux-bg-subtle)', padding: 8 }}>
      <Text truncate>
        A much longer line of text than the container can fit, with{' '}
        <Mark>a highlighted term</Mark> somewhere in the middle of it.
      </Text>
    </div>
  ),
};

export const MultipleMarksInParagraph: Story = {
  render: () => (
    <Text as="p">
      Searching for &quot;container&quot; found <Mark colorScheme="warning">container</Mark> in
      the title, <Mark colorScheme="warning">container</Mark> in the description, and one related
      match: <Mark colorScheme="accent">containers</Mark>.
    </Text>
  ),
};

export const AsAndAsChild: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Text>
        Default element: Panux is the <Mark>container</Mark> for your interface.
      </Text>
      <Text>
        Rendered with `as=&quot;span&quot;`: Panux is the{' '}
        <Mark as="span">container</Mark> for your interface.
      </Text>
      <Text>
        Rendered onto a child via `asChild`: Panux is the{' '}
        <Mark asChild>
          <span>container</span>
        </Mark>{' '}
        for your interface.
      </Text>
    </div>
  ),
};
