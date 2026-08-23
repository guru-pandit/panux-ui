import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from './Text';

const meta: Meta<typeof Text> = {
  title: 'PanuxUI/Typography/Text',
  component: Text,
  argTypes: {
    size: { control: 'radio', options: ['xs', 'sm', 'md', 'lg', 'xl'] },
    weight: { control: 'radio', options: ['regular', 'medium', 'semibold', 'bold'] },
    colorScheme: {
      control: 'radio',
      options: ['neutral', 'muted', 'accent', 'danger', 'success', 'warning'],
    },
    align: { control: 'radio', options: [undefined, 'start', 'center', 'end', 'justify'] },
    truncate: { control: 'boolean' },
    lineClamp: { control: 'number' },
  },
};

export default meta;

type Story = StoryObj<typeof Text>;

export const Default: Story = {
  args: { children: 'The container for your interface.' },
};

export const VariantGallery: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {(['xs', 'sm', 'md', 'lg', 'xl'] as const).map((size) =>
        (['regular', 'medium', 'semibold', 'bold'] as const).map((weight) => (
          <Text key={`${size}-${weight}`} size={size} weight={weight}>
            size={size} weight={weight}
          </Text>
        )),
      )}
    </div>
  ),
};

export const ColorSchemeGallery: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {(['neutral', 'muted', 'accent', 'danger', 'success', 'warning'] as const).map((colorScheme) => (
        <Text key={colorScheme} colorScheme={colorScheme}>
          colorScheme={colorScheme}
        </Text>
      ))}
    </div>
  ),
};

export const AlignGallery: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {/*
        `align` requires a block-level rendered element to have any visible
        effect — `text-align` only applies within a block container's own
        line boxes, and Text's default `<span>` never establishes one (see
        Text.tsx's `align` JSDoc and Text.css.ts's `align` variant comment).
        `as="p"` is what actually makes each row below visually distinct;
        without it every row would render identically (the exact bug this
        gallery was previously masking).
      */}
      {(['start', 'center', 'end', 'justify'] as const).map((align) => (
        <div key={align} style={{ width: 240, background: 'var(--panux-bg-subtle)', padding: 8 }}>
          <Text as="p" align={align}>
            align={align} — Panux UI is the container for your interface.
          </Text>
        </div>
      ))}
      {/*
        Logical values (`start`/`end`, never `left`/`right`) must flip under
        `dir="rtl"` — this block demonstrates that: under RTL, `align="start"`
        renders flush with the visual RIGHT edge, not the left, matching the
        RTL correctness the `align` prop's JSDoc promises (see Text.tsx).
        Also uses `as="p"`, same block-level requirement as the rows above.
      */}
      <div dir="rtl" style={{ width: 240, background: 'var(--panux-bg-subtle)', padding: 8 }}>
        <Text as="p" align="start">
          dir=&quot;rtl&quot; align=&quot;start&quot; — flips to the visual right edge
        </Text>
      </div>
    </div>
  ),
};

export const TruncateAndLineClamp: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {/*
        Unlike `align` above, `truncate` works standalone on Text's default
        `<span>` — no `as="p"` needed. The `truncate` recipe variant sets
        `display: inline-block; max-width: 100%` (see Text.css.ts), so this
        240px wrapper is the "constrained container" the prop's docs
        describe; the ellipsis below is a real rendered ellipsis, not a
        visual approximation.
      */}
      <div style={{ width: 240, background: 'var(--panux-bg-subtle)', padding: 8 }}>
        <Text truncate>
          A much longer line of text than the container can fit on one line, truncated with an ellipsis.
        </Text>
      </div>
      <div style={{ width: 240, background: 'var(--panux-bg-subtle)', padding: 8 }}>
        <Text lineClamp={2}>
          A much longer paragraph of text than the container can fit on two lines — line-clamped with an ellipsis on
          the final visible line.
        </Text>
      </div>
    </div>
  ),
};
