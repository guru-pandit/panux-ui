import { colorVars } from '@panux-ui/tokens';
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { Card } from './Card';

const meta: Meta<typeof Card.Root> = {
  title: 'PanuxUI/Data Display/Card',
  component: Card.Root,
  argTypes: {
    variant: { control: 'radio', options: ['outline', 'subtle', 'elevated'] },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    radius: { control: 'radio', options: ['none', 'sm', 'md', 'lg', 'full'] },
    interactive: { control: 'boolean' },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Card.Root>;

const row: CSSProperties = { display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 24 };
const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 };
const cell: CSSProperties = { inlineSize: 260 };

const content = (
  <>
    <Card.Header>
      <Card.Title>Pro plan</Card.Title>
      <Card.Description>For growing teams</Card.Description>
    </Card.Header>
    <Card.Body>Unlimited projects, priority support and audit logs.</Card.Body>
    <Card.Footer>Billed monthly</Card.Footer>
  </>
);

export const Default: Story = {
  render: (args) => (
    <Card.Root {...args} style={cell}>
      {content}
    </Card.Root>
  ),
};

/** All three variants side by side. */
export const Variants: Story = {
  render: () => (
    <div style={row}>
      {(['outline', 'subtle', 'elevated'] as const).map((variant) => (
        <Card.Root key={variant} variant={variant} style={cell}>
          {content}
        </Card.Root>
      ))}
    </div>
  ),
};

/** All three sizes side by side. */
export const Sizes: Story = {
  render: () => (
    <div style={row}>
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <Card.Root key={size} size={size} style={cell}>
          {content}
        </Card.Root>
      ))}
    </div>
  ),
};

/** All five radii side by side. */
export const Radii: Story = {
  render: () => (
    <div style={row}>
      {(['none', 'sm', 'md', 'lg', 'full'] as const).map((radius) => (
        <Card.Root key={radius} radius={radius} style={{ inlineSize: 200 }}>
          <Card.Header>
            <Card.Title>{radius}</Card.Title>
          </Card.Header>
          <Card.Footer>Footer band</Card.Footer>
        </Card.Root>
      ))}
    </div>
  ),
};

/** The whole Card is one hit area; the Footer button stays independently clickable. */
export const Interactive: Story = {
  render: () => (
    <div style={row}>
      {(['outline', 'subtle', 'elevated'] as const).map((variant) => (
        <Card.Root key={variant} interactive variant={variant} style={cell}>
          <Card.Header>
            <Card.Title>
              <a href="#plan">Pro plan</a>
            </Card.Title>
            <Card.Description>For growing teams</Card.Description>
          </Card.Header>
          <Card.Body>Unlimited projects.</Card.Body>
          <Card.Footer>
            <button type="button">Compare</button>
          </Card.Footer>
        </Card.Root>
      ))}
    </div>
  ),
};

/** A button in the Title instead of a link. */
export const InteractiveButton: Story = {
  render: () => (
    <Card.Root interactive style={cell}>
      <Card.Header>
        <Card.Title>
          <button type="button">Open settings</button>
        </Card.Title>
        <Card.Description>Opens a panel</Card.Description>
      </Card.Header>
    </Card.Root>
  ),
};

/** Every part renders onto its child; Title asChild only swaps the heading element. */
export const AsChild: Story = {
  render: () => (
    <Card.Root asChild style={cell}>
      <article>
        <Card.Header asChild>
          <header>
            <Card.Title asChild>
              <h2>Article card</h2>
            </Card.Title>
          </header>
        </Card.Header>
        <Card.Body>Body</Card.Body>
      </article>
    </Card.Root>
  ),
};

/** Every row sets its own canvas and text colour, so the Card is judged on its own theme. */
export const Themes: Story = {
  render: () => (
    <div style={column}>
      {(['light', 'dark', 'contrast'] as const).map((theme) => (
        <div
          key={theme}
          className="panux-ui-theme"
          data-theme={theme}
          style={{
            ...row,
            padding: 16,
            background: colorVars.bg.canvas,
            color: colorVars.fg.default,
          }}
        >
          {(['outline', 'subtle', 'elevated'] as const).map((variant) => (
            <Card.Root key={variant} variant={variant} style={{ inlineSize: 220 }}>
              {content}
            </Card.Root>
          ))}
        </div>
      ))}
    </div>
  ),
};

/** Right to left: the Footer band and the insets mirror. */
export const Rtl: Story = {
  render: () => (
    <div dir="rtl" lang="ar">
      <Card.Root style={cell}>
        <Card.Header>
          <Card.Title>الخطة الاحترافية</Card.Title>
          <Card.Description>للفرق المتنامية</Card.Description>
        </Card.Header>
        <Card.Body>مشاريع غير محدودة.</Card.Body>
        <Card.Footer>يُدفع شهريًا</Card.Footer>
      </Card.Root>
    </div>
  ),
};
