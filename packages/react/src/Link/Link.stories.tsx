import { VisuallyHidden } from '@panux-ui/core/visually-hidden';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { Heading } from '../Heading/Heading';
import { Text } from '../Text/Text';
import { Link } from './Link';

const meta: Meta<typeof Link> = {
  title: 'PanuxUI/Typography/Link',
  component: Link,
  argTypes: {
    variant: { control: 'radio', options: ['inline', 'standalone'] },
    colorScheme: {
      control: 'select',
      options: ['neutral', 'muted', 'accent', 'danger', 'success', 'warning'],
    },
    external: { control: 'boolean' },
    as: { control: 'text' },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Link>;

const variants = ['inline', 'standalone'] as const;
const colorSchemes = ['neutral', 'muted', 'accent', 'danger', 'success', 'warning'] as const;

export const Default: Story = {
  args: { href: '/docs', children: 'Read the docs' },
};

/** The Chromatic-relevant gallery: all 2 variants x all 6 colorSchemes (12 combinations) side by side. */
export const VariantGallery: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {variants.map((variant) => (
        <div key={variant} style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          {colorSchemes.map((colorScheme) => (
            <Link key={colorScheme} href="/docs" variant={variant} colorScheme={colorScheme}>
              {variant} / {colorScheme}
            </Link>
          ))}
        </div>
      ))}
    </div>
  ),
};

/**
 * The external-link treatment: explicit `external`, inferred from
 * `target="_blank"`, an explicit `external={false}` that suppresses the
 * inference, and the consumer-composed VisuallyHidden new-tab announcement.
 * Inspect the DOM: external rows carry `data-external` and
 * `rel="noopener noreferrer"`; the `external={false}` row carries neither.
 */
export const ExternalLinks: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Link href="https://example.com" external>
        external (explicit)
      </Link>
      <Link href="https://example.com" target="_blank">
        inferred from target=&quot;_blank&quot;
      </Link>
      <Link href="https://example.com" target="_blank" external={false}>
        external={'{false}'} beats target=&quot;_blank&quot;
      </Link>
      <Link href="https://example.com" target="_blank" rel="noreferrer">
        consumer rel kept as given
      </Link>
      <Link href="https://example.com" target="_blank">
        With an announcement
        <VisuallyHidden> (opens in a new tab)</VisuallyHidden>
      </Link>
    </div>
  ),
};

const RouterLink = forwardRef<HTMLAnchorElement, ComponentPropsWithoutRef<'a'>>(
  function RouterLink(props, ref) {
    return <a ref={ref} {...props} />;
  },
);

/** Polymorphism: `asChild` onto a router-style child, and `as` a component. */
export const AsChildAndAs: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Link asChild>
        <RouterLink href="/docs">asChild onto a router-like child</RouterLink>
      </Link>
      <Link as={RouterLink} href="/docs">
        as a router-like component
      </Link>
      <Link asChild>
        <a href="https://example.com" target="_blank">
          asChild, target read from the child
        </a>
      </Link>
    </div>
  ),
};

/**
 * Load-bearing proof for "font metrics inherit" and the always-underlined
 * inline default: a link inside running text at every Text size, and inside a
 * Heading, takes the surrounding size and stays underlined.
 */
export const InRunningText: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {(['xs', 'sm', 'md', 'lg', 'xl'] as const).map((size) => (
        <Text key={size} as="p" size={size}>
          size={size} - Read the <Link href="/docs">documentation</Link> to get started.
        </Text>
      ))}
      <Heading level={3}>
        A heading with a <Link href="/docs">link</Link> inside
      </Heading>
    </div>
  ),
};

/** Every colorScheme on a `bg.subtle` surface, the pairing the contrast tests cover. */
export const OnSubtleSurface: Story = {
  render: () => (
    <div
      style={{
        display: 'flex',
        gap: 16,
        flexWrap: 'wrap',
        background: 'var(--panux-bg-subtle)',
        padding: 16,
      }}
    >
      {colorSchemes.map((colorScheme) => (
        <Link key={colorScheme} href="/docs" colorScheme={colorScheme}>
          {colorScheme}
        </Link>
      ))}
    </div>
  ),
};

/** Link has no directional geometry of its own; under `dir="rtl"` it follows the inline direction. */
export const RightToLeft: Story = {
  render: () => (
    <div dir="rtl" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Text as="p">
        Read the <Link href="/docs">documentation</Link> to get started.
      </Text>
      <Link href="/docs" variant="standalone">
        standalone
      </Link>
    </div>
  ),
};

/**
 * Keyboard focus: Tab onto each link to see the shared `:focus-visible` ring
 * (and the appearing underline on `standalone`). Not a state that can be
 * forced with a prop, so this story is for manual and Chromatic-interaction
 * use.
 */
export const FocusRing: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 16 }}>
      <Link href="/docs">inline</Link>
      <Link href="/docs" variant="standalone">
        standalone
      </Link>
    </div>
  ),
};
