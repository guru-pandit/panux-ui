import type { Meta, StoryObj } from '@storybook/react-vite';
import { Heading } from './Heading';

const meta: Meta<typeof Heading> = {
  title: 'PanuxUI/Typography/Heading',
  component: Heading,
  argTypes: {
    level: { control: 'radio', options: [1, 2, 3, 4, 5, 6] },
    size: { control: 'radio', options: ['xs', 'sm', 'md', 'lg', 'xl', '2xl'] },
    weight: { control: 'radio', options: ['semibold', 'bold'] },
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

type Story = StoryObj<typeof Heading>;

export const Default: Story = {
  args: { level: 2, children: 'The container for your interface.' },
};

export const VariantGallery: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {([1, 2, 3, 4, 5, 6] as const).map((level) => (
        <Heading key={level} level={level}>
          Heading level {level}
        </Heading>
      ))}
      {(['xs', 'sm', 'md', 'lg', 'xl', '2xl'] as const).map((size) => (
        <Heading key={size} level={2} size={size}>
          size={size}
        </Heading>
      ))}
    </div>
  ),
};

export const ColorSchemeGallery: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {(['neutral', 'muted', 'accent', 'danger', 'success', 'warning'] as const).map((colorScheme) => (
        <Heading key={colorScheme} level={2} colorScheme={colorScheme}>
          colorScheme={colorScheme}
        </Heading>
      ))}
    </div>
  ),
};

export const AlignGallery: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {/*
        Unlike Text, `align` works natively here with no `as` needed —
        <h1>-<h6> are `display: block` by default, so `text-align` already
        applies to Heading's own block box (see Heading.tsx's `align` JSDoc).
      */}
      {(['start', 'center', 'end', 'justify'] as const).map((align) => (
        <div key={align} style={{ width: 240, background: 'var(--panux-bg-subtle)', padding: 8 }}>
          <Heading level={3} size="sm" align={align}>
            align={align}
          </Heading>
        </div>
      ))}
      <div dir="rtl" style={{ width: 240, background: 'var(--panux-bg-subtle)', padding: 8 }}>
        <Heading level={3} size="sm" align="start">
          dir=&quot;rtl&quot; align=&quot;start&quot;
        </Heading>
      </div>
    </div>
  ),
};

export const TruncateAndLineClamp: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {/*
        Heading's `truncate` variant is ONLY `white-space: nowrap; overflow:
        hidden; text-overflow: ellipsis` — no `display: inline-block` (see
        Heading.css.ts's `truncate` variant comment). A block box already
        establishes its own block container, so no display change is needed
        the way Text's inline `<span>` needs one.
      */}
      <div style={{ width: 240, background: 'var(--panux-bg-subtle)', padding: 8 }}>
        <Heading level={3} size="sm" truncate>
          A much longer heading than the container can fit on one line, truncated with an ellipsis.
        </Heading>
      </div>
      <div style={{ width: 240, background: 'var(--panux-bg-subtle)', padding: 8 }}>
        <Heading level={3} size="sm" lineClamp={2}>
          A much longer heading than the container can fit on two lines — line-clamped with an ellipsis on the final
          visible line.
        </Heading>
      </div>
    </div>
  ),
};
