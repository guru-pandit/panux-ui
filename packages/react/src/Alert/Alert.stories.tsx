import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type CSSProperties } from 'react';
import { Alert } from './Alert';

const meta: Meta<typeof Alert.Root> = {
  title: 'PanuxUI/Feedback/Alert',
  component: Alert.Root,
  argTypes: {
    status: { control: 'radio', options: ['info', 'success', 'warning', 'error'] },
    variant: { control: 'radio', options: ['subtle', 'solid', 'outline'] },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    radius: { control: 'radio', options: ['none', 'sm', 'md', 'lg'] },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Alert.Root>;

const STATUSES = ['info', 'success', 'warning', 'error'] as const;
const VARIANTS = ['subtle', 'solid', 'outline'] as const;
const column: CSSProperties = { display: 'grid', gap: 12, maxInlineSize: 520 };

const Message = ({
  title = 'Heads up',
  description = 'Something changed that you may want to look at.',
  closeLabel,
  ...props
}: {
  title?: string;
  description?: string;
  closeLabel?: string;
} & Partial<React.ComponentProps<typeof Alert.Root>>) => (
  <Alert.Root {...props}>
    <Alert.Icon />
    <Alert.Title>{title}</Alert.Title>
    <Alert.Description>{description}</Alert.Description>
    {closeLabel ? <Alert.CloseButton label={closeLabel} onDismiss={() => {}} /> : null}
  </Alert.Root>
);

export const Default: Story = {
  args: { status: 'info', variant: 'subtle', size: 'md', radius: 'md' },
  render: (args) => (
    <div style={column}>
      <Message {...args} />
    </div>
  ),
};

/** All four statuses at every variant: each status has its own glyph shape, so colour is never the only cue. */
export const StatusVariantGrid: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 24, maxInlineSize: 520 }}>
      {VARIANTS.map((variant) => (
        <div key={variant} style={column}>
          {STATUSES.map((status) => (
            <Message
              key={status}
              status={status}
              variant={variant}
              title={`${status} (${variant})`}
            />
          ))}
        </div>
      ))}
    </div>
  ),
};

/** All three sizes side by side. */
export const Sizes: Story = {
  render: () => (
    <div style={column}>
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <Message key={size} size={size} title={`Size ${size}`} closeLabel="Dismiss" />
      ))}
    </div>
  ),
};

/** All four radii side by side. */
export const Radii: Story = {
  render: () => (
    <div style={column}>
      {(['none', 'sm', 'md', 'lg'] as const).map((radius) => (
        <Message key={radius} radius={radius} title={`Radius ${radius}`} />
      ))}
    </div>
  ),
};

/** The close button on every variant: the focus ring is the text colour on solid. */
export const Dismissible: Story = {
  render: () => {
    const [open, setOpen] = useState(true);
    return (
      <div style={column}>
        {open ? (
          <Alert.Root status="success">
            <Alert.Icon />
            <Alert.Title>Changes saved</Alert.Title>
            <Alert.Description>Dismiss this message when you have read it.</Alert.Description>
            <Alert.CloseButton label="Dismiss" onDismiss={() => setOpen(false)} />
          </Alert.Root>
        ) : (
          <button onClick={() => setOpen(true)}>Show the alert again</button>
        )}
        {VARIANTS.map((variant) => (
          <Message
            key={variant}
            variant={variant}
            status="warning"
            title={variant}
            closeLabel="Dismiss"
          />
        ))}
      </div>
    );
  },
};

/** Title only, description only and no icon. */
export const Compositions: Story = {
  render: () => (
    <div style={column}>
      <Alert.Root>
        <Alert.Icon />
        <Alert.Title>Title only</Alert.Title>
      </Alert.Root>
      <Alert.Root>
        <Alert.Icon />
        <Alert.Description>Description only, aligned with the glyph.</Alert.Description>
      </Alert.Root>
      <Alert.Root status="warning">
        <Alert.Title>No icon</Alert.Title>
        <Alert.Description>The content starts at the inline-start edge.</Alert.Description>
      </Alert.Root>
    </div>
  ),
};

/** A custom icon replaces the glyph. */
export const CustomIcon: Story = {
  render: () => (
    <div style={column}>
      <Alert.Root status="success">
        <Alert.Icon>
          <svg viewBox="0 0 16 16" fill="currentColor" focusable="false">
            <path d="M8 1l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L.8 6.3l5-.7z" />
          </svg>
        </Alert.Icon>
        <Alert.Title>Custom icon</Alert.Title>
        <Alert.Description>Any element replaces the status glyph.</Alert.Description>
      </Alert.Root>
    </div>
  ),
};

/** An urgent message inserted after load opts in to a live role: role="alert" announces it. */
export const WithRole: Story = {
  render: () => (
    <div style={column}>
      <Alert.Root status="error" role="alert">
        <Alert.Icon />
        <Alert.Title>Upload failed</Alert.Title>
        <Alert.Description>The file is larger than the limit.</Alert.Description>
      </Alert.Root>
    </div>
  ),
};

/** A heading title through asChild, for the page outline. */
export const HeadingTitle: Story = {
  render: () => (
    <div style={column}>
      <Alert.Root status="info">
        <Alert.Icon />
        <Alert.Title asChild>
          <h3>Section heading</h3>
        </Alert.Title>
        <Alert.Description>The title is an h3 and shows in the heading list.</Alert.Description>
      </Alert.Root>
    </div>
  ),
};

/** Under dir=rtl the glyph sits at the right and the close button at the left. */
export const RightToLeft: Story = {
  render: () => (
    <div dir="rtl" style={column}>
      <Message status="warning" title="تنبيه" description="هذه رسالة تجريبية." closeLabel="إغلاق" />
    </div>
  ),
};
