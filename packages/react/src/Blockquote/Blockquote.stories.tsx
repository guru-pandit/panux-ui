import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { Blockquote } from './Blockquote';

const meta: Meta<typeof Blockquote.Root> = {
  title: 'PanuxUI/Typography/Blockquote',
  component: Blockquote.Root,
  argTypes: {
    variant: { control: 'radio', options: ['rule', 'subtle', 'plain'] },
    colorScheme: {
      control: 'select',
      options: ['neutral', 'muted', 'accent', 'danger', 'success', 'warning'],
    },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Blockquote.Root>;

const variants = ['rule', 'subtle', 'plain'] as const;
const colorSchemes = ['neutral', 'muted', 'accent', 'danger', 'success', 'warning'] as const;
const sizes = ['sm', 'md', 'lg'] as const;

const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 24 };
const grid: CSSProperties = {
  display: 'grid',
  gap: 24,
  gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
};

const QUOTE = 'The details are not the details. They make the design.';
const SOURCE = 'Charles Eames';

export const Default: Story = {
  render: (args) => (
    <Blockquote.Root {...args}>
      <Blockquote.Content>{QUOTE}</Blockquote.Content>
      <Blockquote.Caption>{SOURCE}</Blockquote.Caption>
    </Blockquote.Root>
  ),
};

/** All 3 variants, each with and without a caption, side by side. */
export const VariantGallery: Story = {
  render: () => (
    <div style={grid}>
      {variants.flatMap((variant) => [
        <Blockquote.Root key={`${variant}-caption`} variant={variant}>
          <Blockquote.Content>{variant} with a caption</Blockquote.Content>
          <Blockquote.Caption>{SOURCE}</Blockquote.Caption>
        </Blockquote.Root>,
        <Blockquote.Root key={`${variant}-bare`} variant={variant}>
          <Blockquote.Content>{variant} without a caption</Blockquote.Content>
        </Blockquote.Root>,
      ])}
    </div>
  ),
};

/** The Chromatic-relevant gallery: all 3 variants x all 6 colour schemes (18 combinations). The colour changes the rule only. */
export const ColorGallery: Story = {
  render: () => (
    <div style={column}>
      {variants.map((variant) => (
        <div key={variant} style={grid}>
          {colorSchemes.map((colorScheme) => (
            <Blockquote.Root key={colorScheme} variant={variant} colorScheme={colorScheme}>
              <Blockquote.Content>
                {variant} / {colorScheme}
              </Blockquote.Content>
              <Blockquote.Caption>{SOURCE}</Blockquote.Caption>
            </Blockquote.Root>
          ))}
        </div>
      ))}
    </div>
  ),
};

/** All 3 sizes; the caption is one font-scale step smaller than the quotation at each size. */
export const SizeGallery: Story = {
  render: () => (
    <div style={column}>
      {sizes.map((size) => (
        <Blockquote.Root key={size} size={size}>
          <Blockquote.Content>
            size {size}: {QUOTE}
          </Blockquote.Content>
          <Blockquote.Caption>{SOURCE}</Blockquote.Caption>
        </Blockquote.Root>
      ))}
    </div>
  ),
};

/** The caption can come first or last in the DOM; the spacing is the same either way. */
export const CaptionPlacement: Story = {
  render: () => (
    <div style={column}>
      <Blockquote.Root>
        <Blockquote.Content>Caption after the quotation.</Blockquote.Content>
        <Blockquote.Caption>{SOURCE}</Blockquote.Caption>
      </Blockquote.Root>
      <Blockquote.Root>
        <Blockquote.Caption>{SOURCE}</Blockquote.Caption>
        <Blockquote.Content>Caption before the quotation.</Blockquote.Content>
      </Blockquote.Root>
    </div>
  ),
};

/**
 * The cite URL is machine-readable only (no browser shows it), so the visible
 * source lives in the caption, with a cite element around the title of a work.
 * Inspect the DOM: the blockquote carries the cite attribute.
 */
export const WithCitation: Story = {
  render: () => (
    <Blockquote.Root>
      <Blockquote.Content cite="https://example.com/understanding-media">
        <p>The medium is the message.</p>
      </Blockquote.Content>
      <Blockquote.Caption>
        Marshall McLuhan, <cite>Understanding Media</cite>
      </Blockquote.Caption>
    </Blockquote.Root>
  ),
};

/**
 * The rule, the indent and the caption alignment use logical properties, so
 * they follow the writing direction. Both rows pin their direction with an
 * explicit dir attribute instead of relying on the page: the rule sits on the
 * left in the first row and on the right in the second, and the caption stays
 * aligned with its quotation in both.
 */
export const RightToLeft: Story = {
  render: () => (
    <div style={column}>
      <div dir="ltr">
        <Blockquote.Root variant="subtle" colorScheme="accent">
          <Blockquote.Content>Left to right: the rule sits at the start edge.</Blockquote.Content>
          <Blockquote.Caption>{SOURCE}</Blockquote.Caption>
        </Blockquote.Root>
      </div>
      <div dir="rtl" lang="ar">
        <Blockquote.Root variant="subtle" colorScheme="accent">
          <Blockquote.Content>العلم نور والجهل ظلام</Blockquote.Content>
          <Blockquote.Caption>مثل عربي</Blockquote.Caption>
        </Blockquote.Root>
      </div>
    </div>
  ),
};

/** asChild on each part: the figure, the blockquote and the caption each render onto the child element. */
export const AsChild: Story = {
  render: () => (
    <div style={column}>
      <Blockquote.Root asChild>
        <section aria-label="Quotation">
          <Blockquote.Content>Root rendered as a section.</Blockquote.Content>
          <Blockquote.Caption>{SOURCE}</Blockquote.Caption>
        </section>
      </Blockquote.Root>
      <Blockquote.Root>
        <Blockquote.Content asChild>
          <blockquote cite="https://example.com/source" lang="en">
            Content rendered onto a child blockquote that carries its own attributes.
          </blockquote>
        </Blockquote.Content>
        <Blockquote.Caption>{SOURCE}</Blockquote.Caption>
      </Blockquote.Root>
      <Blockquote.Root>
        <Blockquote.Content>Caption rendered as a paragraph.</Blockquote.Content>
        <Blockquote.Caption asChild>
          <p>{SOURCE}</p>
        </Blockquote.Caption>
      </Blockquote.Root>
    </div>
  ),
};

/** A quotation inside a quotation: the inner Root resets every variable, so it never inherits the outer fill or rule colour. */
export const Nested: Story = {
  render: () => (
    <Blockquote.Root variant="subtle" colorScheme="danger">
      <Blockquote.Content>
        <p>She replied:</p>
        <Blockquote.Root>
          <Blockquote.Content>The inner quotation is a default one.</Blockquote.Content>
          <Blockquote.Caption>Inner source</Blockquote.Caption>
        </Blockquote.Root>
      </Blockquote.Content>
      <Blockquote.Caption>Outer source</Blockquote.Caption>
    </Blockquote.Root>
  ),
};

/**
 * The no-Tailwind reference rendering. A figure and a blockquote both carry UA
 * margins, which a CSS reset (such as the docs site's Tailwind preflight)
 * hides. The paragraphs above and below sit flush against the component, so a
 * missing margin reset shows up as extra space inside the figure rather than
 * going unnoticed.
 */
export const UAResetReference: Story = {
  render: () => (
    <div>
      <p style={{ margin: 0, background: 'var(--panux-bg-subtle)' }}>Paragraph above.</p>
      <Blockquote.Root>
        <Blockquote.Content>No margin above, below, or around the figure.</Blockquote.Content>
        <Blockquote.Caption>{SOURCE}</Blockquote.Caption>
      </Blockquote.Root>
      <p style={{ margin: 0, background: 'var(--panux-bg-subtle)' }}>Paragraph below.</p>
    </div>
  ),
};

/**
 * Degraded rendering, for reference only: Content and Caption outside a Root.
 * Nothing throws and every variable falls back to its default, but a figcaption
 * outside a figure is invalid HTML. The panux/blockquote-parts rule in @panux-ui/eslint-plugin catches the provable cases.
 */
export const WithoutRoot: Story = {
  render: () => (
    <div style={column}>
      <Blockquote.Content>Content with no Root.</Blockquote.Content>
      <Blockquote.Caption>Caption with no Root (invalid HTML).</Blockquote.Caption>
    </div>
  ),
};
